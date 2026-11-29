#!/usr/bin/env python3
"""Local, offline index for tracked Markdown research. Never sends data to a service.

Commands:
    python3 scripts/research_search.py build
    python3 scripts/research_search.py verify
    python3 scripts/research_search.py search "索引資料庫" --limit 5

Explicit rebuild after content changes. Search refuses stale or incomplete indices.
The repository's working tree, NOT an embedding/vector database, is the truth.
"""
from __future__ import annotations

import argparse
from contextlib import closing, contextmanager
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB = ROOT / ".cache" / "research-index.sqlite"
MAX_DOCUMENT_BYTES = 8 * 1024 * 1024


class IndexErrorState(Exception):
    pass


def git(root: Path, *args: str) -> bytes:
    return subprocess.check_output(["git", "-C", str(root), *args], stderr=subprocess.DEVNULL)


def snapshot(root: Path) -> tuple[str, list[tuple[str, str, str]]]:
    """Return (HEAD, sorted [(path, sha256, content)]); strict on bad sources."""
    try:
        root = root.resolve()
        commit = git(root, "rev-parse", "HEAD").decode().strip()
        entries = git(root, "ls-files", "--stage", "-z", "--", "*.md").split(b"\0")
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        raise IndexErrorState("Git repository with HEAD required") from exc

    docs: list[tuple[str, str, str]] = []
    seen: set[str] = set()
    for entry in entries:
        if not entry:
            continue
        try:
            header, raw_name = entry.split(b"\t", 1)
            mode, _, stage = header.split()
            name = raw_name.decode("utf-8")
        except ValueError as exc:
            raise IndexErrorState("Invalid tracked Markdown entry") from exc
        if stage != b"0" or name in seen:
            raise IndexErrorState(f"Unmerged or duplicate tracked Markdown: {name}")
        if mode not in (b"100644", b"100755"):
            raise IndexErrorState(f"Missing or symlinked tracked Markdown: {name}")
        seen.add(name)
        file = root / name
        try:
            # resolve() also catches symlinked ancestor directories; testing only
            # file.is_symlink() would permit reading outside the repository.
            if file.resolve(strict=True) != file or not file.is_file():
                raise IndexErrorState(f"Missing or symlinked tracked Markdown: {name}")
            with file.open("rb") as stream:
                raw_content = stream.read(MAX_DOCUMENT_BYTES + 1)
        except (OSError, RuntimeError) as exc:
            raise IndexErrorState(f"Unreadable tracked Markdown: {name}") from exc
        if len(raw_content) > MAX_DOCUMENT_BYTES:
            raise IndexErrorState(f"Markdown exceeds per-file safety limit: {name}")
        try:
            body = raw_content.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise IndexErrorState(f"Non UTF-8 markdown: {name}") from exc
        docs.append((name, hashlib.sha256(raw_content).hexdigest(), body))
    return commit, sorted(docs)


def create_index(root: Path = ROOT, db_path: Path = DEFAULT_DB) -> dict:
    commit, docs = snapshot(root)
    tmp = db_path.parent / (db_path.name + "." + uuid.uuid4().hex + ".tmp")
    try:
        db_path.parent.mkdir(parents=True, exist_ok=True)
        # The connection context manager commits but does not close the database.
        # Close before replacement, including on platforms that lock open files.
        with closing(sqlite3.connect(str(tmp))) as con, con:
            try:
                con.execute("CREATE VIRTUAL TABLE research USING fts5(path UNINDEXED, body, tokenize='trigram')")
            except sqlite3.OperationalError as exc:
                raise IndexErrorState("SQLite FTS5 trigram unavailable; require SQLite 3.34+ with FTS5") from exc
            con.execute("CREATE TABLE manifest (path TEXT PRIMARY KEY, sha256 TEXT NOT NULL)")
            con.execute("CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
            con.executemany("INSERT INTO research(path,body) VALUES(?,?)", [(p,t) for p,h,t in docs])
            con.executemany("INSERT INTO manifest(path,sha256) VALUES(?,?)", [(p,h) for p,h,t in docs])
            con.executemany("INSERT INTO metadata(key,value) VALUES (?,?)", [
                ("commit",commit), ("doc_count",str(len(docs))), ("status","complete"),
                ("built_at",dt.datetime.now(dt.timezone.utc).isoformat())])
            # FTS5 validates its postings against the original indexed content.
            con.execute("INSERT INTO research(research,rank) VALUES('integrity-check',1)")
        if snapshot(root) != (commit, docs):
            raise IndexErrorState("Sources changed during index build; retry explicit build.")
        os.replace(tmp, db_path)
    except (OSError, sqlite3.DatabaseError) as exc:
        raise IndexErrorState("Index build failed; existing index not replaced") from exc
    finally:
        try:
            tmp.unlink(missing_ok=True)
        except OSError as exc:
            raise IndexErrorState("Could not clean up temporary index") from exc
    return {"status":"built","commit":commit,"docs":len(docs),"index_path":str(db_path.relative_to(root)) if db_path.is_relative_to(root) else str(db_path)}


@contextmanager
def open_index(db_path: Path):
    """Use one read-only transaction for verification and its dependent search."""
    if not db_path.is_file():
        raise IndexErrorState("Index absent. Run: python3 scripts/research_search.py build")
    try:
        uri = db_path.resolve().as_uri() + "?mode=ro"
        with closing(sqlite3.connect(uri, uri=True)) as con:
            con.execute("BEGIN")
            yield con
    except (OSError, sqlite3.DatabaseError) as exc:
        raise IndexErrorState("Index database corrupt or schema invalid; rebuild") from exc


def verify_connection(con: sqlite3.Connection, source_snapshot: tuple[str, list[tuple[str, str, str]]]) -> dict:
    commit, docs = source_snapshot
    metadata = con.execute("SELECT key,value FROM metadata").fetchall()
    m = dict(metadata)
    stored = con.execute("SELECT path,sha256 FROM manifest ORDER BY path").fetchall()
    current = [(p, h) for p, h, _ in docs]
    if len(m) != len(metadata) or m.get("commit") != commit or m.get("status") != "complete" or m.get("doc_count") != str(len(docs)) or stored != current:
        raise IndexErrorState("Index stale/incomplete (HEAD, file hashes or coverage differ). Run explicit build.")
    # Count and manifest alone only prove that the manifest matches; the actual
    # indexed rows could have been changed, removed or duplicated independently.
    expected = {path: body for path, _, body in docs}
    for path, body in con.execute("SELECT path,body FROM research"):
        if path not in expected or expected.pop(path) != body:
            raise IndexErrorState("Index stale/incomplete (indexed path or content differs). Run explicit build.")
    if expected:
        raise IndexErrorState("Index stale/incomplete (missing indexed rows). Run explicit build.")
    return {"status":"fresh","source_commit":commit,"coverage":"tracked Markdown files only","documents":len(docs)}


def verify(root: Path = ROOT, db_path: Path = DEFAULT_DB) -> dict:
    with open_index(db_path) as con:
        info = verify_connection(con, snapshot(root))
        # FTS5's full integrity check uses an INSERT command. Run it on a
        # disposable SQLite backup, not the index on disk (also works on
        # SQLite versions without FTS5 support in PRAGMA integrity_check).
        with closing(sqlite3.connect("")) as copy:
            con.backup(copy)
            copy.execute("INSERT INTO research(research,rank) VALUES('integrity-check',1)")
        return info


def search(query: str, limit: int = 5, root: Path = ROOT, db_path: Path = DEFAULT_DB) -> dict:
    if not query.strip() or len(query) > 256:
        raise ValueError("Search query must be 1..256 characters")
    if not 1 <= limit <= 20:
        raise ValueError("limit must be 1..20")
    results = []
    # Keep SQLite LIKE's original ASCII-insensitive substring semantics, but
    # match original characters so Unicode case-fold expansions cannot offset
    # snippets/line numbers (and FTS's Unicode folding cannot broaden results).
    pattern = re.compile(re.escape(query), re.IGNORECASE | re.ASCII)
    with open_index(db_path) as con:
        source_snapshot = snapshot(root)
        info = verify_connection(con, source_snapshot)
        docs = source_snapshot[1]
        if len(query) >= 3 and "\0" not in query:
            # A quoted MATCH phrase enables the trigram index; LIKE ... ESCAPE
            # prevents FTS5 from using it. Treat all FTS syntax as literal text.
            phrase = '"' + query.replace('"', '""') + '"'
            candidates = {p for (p,) in con.execute("SELECT path FROM research WHERE body MATCH ?", (phrase,))}
        else:
            # The trigram tokenizer cannot represent one/two-character terms or
            # reliably handle a NUL in query syntax. The verified snapshot suffices.
            candidates = None
        for path, digest, body in docs:
            match = pattern.search(body)
            if match is None:
                continue
            # An intact stored body is not proof of intact FTS postings. Never
            # let a missing candidate silently suppress an exact source match.
            # Older supported SQLite trigram tokenizers stop at an embedded NUL.
            # The verified source is authoritative for matches beyond that
            # boundary; requiring a posting there would reject a healthy index.
            nul_at = body.find("\0")
            indexed_prefix = nul_at == -1 or match.end() <= nul_at
            if candidates is not None and path not in candidates and indexed_prefix:
                raise IndexErrorState("Index stale/incomplete (missing matching postings). Run explicit build.")
            at = match.start()
            line = body.count("\n",0,at)+1
            snippet = body[max(0,at-65):match.end()+65].replace("\n"," ").strip()
            results.append({"path":path,"line":line,"sha256":digest,"snippet":snippet[:180]})
            if len(results) == limit:
                break
    return {"status":"ok","query":query,"source_commit":info["source_commit"],
            "coverage":"tracked Markdown only; top files, not exhaustive callers",
            "results":results,"result_limit":limit,"complete":False,
            "zero_results_means_absent":False}


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    commands = p.add_subparsers(dest="command",required=True)
    commands.add_parser("build")
    commands.add_parser("verify")
    finder = commands.add_parser("search")
    finder.add_argument("query")
    finder.add_argument("--limit",type=int,default=5)
    args = p.parse_args()
    try:
        if args.command == "build":
            result = create_index()
        elif args.command == "verify":
            result = verify()
        else:
            result = search(args.query,args.limit)
        print(json.dumps(result,ensure_ascii=False,indent=2))
        return 0
    except (IndexErrorState,ValueError) as exc:
        print(json.dumps({"status":"fail_closed","error":str(exc)},ensure_ascii=False),file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
