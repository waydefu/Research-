#!/usr/bin/env python3
"""Offline integrity checks for a research-only repository; no dependencies."""
from __future__ import annotations

from collections import Counter
from decimal import InvalidOperation
from os.path import normpath
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

from strict_json import loads

ROOT = Path(__file__).resolve().parents[1]
LINK = re.compile(r'(?<!!)\[[^\]\n]+\]\((<?[^)\s>]+>?)(?:\s+"[^"]*")?\)')
FENCE = re.compile(r"^\s*(`{3,}|~{3,})")
CONTROL_IDS = ("A1", "A2", "A3", "A4", "G1", "G2", "G3", "S1",
               "S2", "T1", "T2", "I1", "I2", "D1", "D2", "C1", "C2",
               "O1", "O2", "R1")


def tracked_entries(root: Path) -> list[tuple[Path, str, int]]:
    raw = subprocess.check_output(["git", "ls-files", "--stage", "-z"], cwd=root)
    entries = []
    for entry in raw.split(b"\0"):
        if not entry:
            continue
        header, name = entry.split(b"\t", 1)
        mode, _oid, stage = header.decode("ascii").split()
        entries.append((root / name.decode("utf-8"), mode, int(stage)))
    return entries


def tracked_paths(root: Path = ROOT) -> list[Path]:
    return [path for path, _mode, _stage in tracked_entries(root)]


def markdown_without_fences(source: str) -> str:
    result = []
    fence_marker = None
    for line in source.splitlines():
        match = FENCE.match(line)
        if match:
            marker = match.group(1)
            if fence_marker is None:
                fence_marker = marker
            elif (marker[0] == fence_marker[0] and len(marker) >= len(fence_marker)
                  and not line[match.end():].strip()):
                fence_marker = None
            result.append("")
        else:
            result.append(line if fence_marker is None else "")
    return "\n".join(result)


TABLE_SEPARATOR = re.compile(r"^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$")


def _table_rows(content: str):
    """Yield live rows from the pipe tables used by our specification files."""
    source = re.sub(r"<!--.*?(?:-->|$)", "", markdown_without_fences(content), flags=re.DOTALL)
    possible_header = False
    in_table = False
    for line in source.splitlines():
        stripped = line.strip()
        if not (stripped.startswith("|") and stripped.endswith("|")):
            possible_header = in_table = False
        elif TABLE_SEPARATOR.fullmatch(line):
            in_table = possible_header
        else:
            if in_table:
                yield line
            possible_header = True


def _local_target(root: Path, source: Path, raw_link: str) -> Path | None:
    link = raw_link.strip("<>")
    if link.startswith(("#", "//")):
        return None
    url = urlsplit(link)
    if url.scheme or url.netloc or not url.path:
        return None
    relative = unquote(url.path)
    base = root if relative.startswith("/") else source.parent
    target = base / relative.lstrip("/")
    # A local alias must not let an untracked symlink stand in for a checked path.
    resolved = target.resolve()
    if Path(normpath(target.absolute())) != resolved:
        raise ValueError("symlinked local target")
    return resolved


def check_link(root: Path, source: Path, raw_link: str,
               tracked_targets: set[Path] | None = None) -> str | None:
    """Return an error or None. External URLs are not checked."""
    try:
        target = _local_target(root, source, raw_link)
    except (ValueError, OSError, RuntimeError):
        return f"{source.relative_to(root)}: invalid local target: {raw_link}"
    if target is None:
        return None
    try:
        target.relative_to(root.resolve())
    except ValueError:
        return f"{source.relative_to(root)}: link escapes repository: {raw_link}"
    if not target.exists():
        return f"{source.relative_to(root)}: missing local target: {raw_link}"
    if tracked_targets is not None and target not in tracked_targets:
        return f"{source.relative_to(root)}: untracked local target: {raw_link}"
    return None


DOCS_INDEX = "site/DOCS-INDEX.md"
DOC_STATUS = {"現行", "規格／協定", "歷史快照", "封存"}
DOC_ROW = re.compile(r"^\s*\|\s*(\[[^\]\n]+\]\([^\n]+?\))\s*\|\s*([^|]+?)\s*\|")


def _regular_path(path: Path) -> bool:
    try:
        return path.is_file() and path.resolve() == path
    except (OSError, RuntimeError):
        return False


def _managed_document(path: Path, root: Path) -> bool:
    rel = path.relative_to(root).as_posix()
    return path.suffix.lower() == ".md" and (
        (rel.startswith("site/") and rel.count("/") == 1)
        or (rel.startswith("docs/governance/") and rel.count("/") == 2)
    )


def unindexed_documents(root: Path = ROOT, paths: list[Path] | None = None) -> list[str]:
    """Require exact, valid classification rows for each managed Markdown path."""
    root = root.resolve()
    if paths is None:
        paths = tracked_paths(root)
    managed = {path for path in paths if _managed_document(path, root)}
    if not managed:
        return []
    index = root / DOCS_INDEX
    if index not in managed or not _regular_path(index):
        return [f"{DOCS_INDEX}: required tracked document index missing or unsafe"]
    try:
        content = index.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        return [f"{DOCS_INDEX}: unreadable document index"]
    listed = Counter()
    for line in _table_rows(content):
        row = DOC_ROW.match(line)
        if not row or row.group(2) not in DOC_STATUS:
            continue
        link = LINK.fullmatch(row.group(1))
        if link is None:
            continue
        try:
            path = _local_target(root, index, link.group(1))
        except (ValueError, OSError, RuntimeError):
            continue
        if path is not None:
            listed[path] += 1
    return [f"{path.relative_to(root)}: not classified in {DOCS_INDEX}"
            if listed[path] == 0 else
            f"{path.relative_to(root)}: multiple classifications in {DOCS_INDEX}"
            for path in sorted(managed) if listed[path] != 1]


def verify_repository(root: Path = ROOT) -> list[str]:
    root = root.resolve()
    errors = []
    paths = []
    try:
        entries = tracked_entries(root)
    except UnicodeDecodeError:
        return ["Git index contains a non-UTF-8 path"]
    tracked_targets = {path for path, mode, stage in entries
                       if mode in {"100644", "100755"} and stage == 0}
    tracked_targets.update(parent for path in tuple(tracked_targets) for parent in path.parents
                           if parent.is_relative_to(root))
    for path, mode, stage in entries:
        if stage != 0:
            errors.append(f"{path.relative_to(root)}: unmerged tracked path (stage {stage})")
            continue
        paths.append(path)
        if mode not in {"100644", "100755"} or not _regular_path(path):
            errors.append(f"{path.relative_to(root)}: missing, non-regular or symlinked tracked path")
            continue
        if path.suffix.lower() == ".md":
            try:
                content = path.read_text(encoding="utf-8")
            except (UnicodeDecodeError, OSError):
                errors.append(f"{path.relative_to(root)}: unreadable or non-UTF-8 markdown")
                continue
            for found in LINK.finditer(markdown_without_fences(content)):
                problem = check_link(root, path, found.group(1), tracked_targets)
                if problem:
                    errors.append(problem)
        elif path.suffix.lower() == ".json":
            try:
                loads(path.read_text(encoding="utf-8"))
            except (ValueError, UnicodeDecodeError, InvalidOperation, OSError) as exc:
                errors.append(f"{path.relative_to(root)}: invalid JSON: {exc}")

    errors.extend(unindexed_documents(root, paths))

    standard = root / "research/2026-11-agent-repository-operations/EAG-100.md"
    if standard not in tracked_targets or not _regular_path(standard):
        errors.append("EAG-100 governance standard is missing")
    else:
        try:
            content = standard.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            errors.append("EAG-100 governance standard is unreadable")
            return errors
        # EAG identifiers must occur in the actual specification tables, not
        # only in a heading, prose, or example. This checks structure, not merits.
        rows = list(_table_rows(content))
        controls = [m.group(1) for line in rows if (m := re.match(
            r"^\s*\|[^|]*\|[^|]*\|\s*\*\*([A-Z][0-9]+)\*\*：", line))]
        gates = [m.group(1) for line in rows if (m := re.match(
            r"^\s*\|\s*\*\*(P0-[0-9]+)\*\*\s*\|", line))]
        for cid in CONTROL_IDS:
            if controls.count(cid) != 1:
                errors.append(f"EAG-100 must contain exactly one control row {cid}")
        for pid in range(1, 6):
            if gates.count(f"P0-{pid}") != 1:
                errors.append(f"EAG-100 must contain exactly one gate row P0-{pid}")
    return errors


def main() -> int:
    errors = verify_repository()
    if errors:
        print(f"Research integrity FAIL ({len(errors)} findings)")
        for err in errors:
            # Keep arbitrary tracked paths or input text within one annotation.
            escaped = err.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
            print(f"::error::{escaped}")
        return 1
    print("Research integrity PASS: Markdown local links, JSON, EAG control IDs, document index.")
    print("Note: external URLs, live security, model behavior and permissions NOT validated.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
