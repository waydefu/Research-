"""Integration tests for the repo-local FTS5 index, freshness and fail-closed results."""
from pathlib import Path
import hashlib
import os
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import research_search
from research_search import create_index, verify, search, IndexErrorState


def run(root: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(root), *args], stdout=subprocess.DEVNULL,
                   stderr=subprocess.PIPE, check=True)


class ResearchSearchTests(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.root = Path(self.tmp.name)
        run(self.root, "init", "-q")
        (self.root / "notes").mkdir()
        (self.root / "notes" / "sources.md").write_text(
            "# 研究\n索引資料庫需要驗證新鮮度。\nSecret example tokens are NOT real credentials.\n",
            encoding="utf-8")
        run(self.root,"add","notes/sources.md")
        run(self.root,"-c","user.name=CI","-c","user.email=ci@example.invalid","commit","-qm","initial")
        self.db = self.root / ".cache" / "search.sqlite"

    def tearDown(self):
        self.tmp.cleanup()

    def test_index_and_chinese_search(self):
        a = create_index(self.root,self.db)
        self.assertEqual(a["docs"],1)
        self.assertEqual(verify(self.root,self.db)["status"],"fresh")
        found = search("索引資料庫",root=self.root,db_path=self.db)
        self.assertEqual(len(found["results"]),1)
        self.assertEqual(found["results"][0]["line"],2)
        self.assertEqual(found["complete"],False)

    def test_short_substring_search(self):
        create_index(self.root,self.db)
        result = search("資料",root=self.root,db_path=self.db)
        self.assertEqual(len(result["results"]),1)

    def test_stale_index_rejected(self):
        create_index(self.root,self.db)
        (self.root / "notes" / "sources.md").write_text("# modified\n",encoding="utf-8")
        with self.assertRaisesRegex(IndexErrorState,"stale"):
            verify(self.root,self.db)
        with self.assertRaisesRegex(IndexErrorState,"stale"):
            search("索引",root=self.root,db_path=self.db)

    def test_coverage_rejects_new_file(self):
        create_index(self.root,self.db)
        (self.root / "notes" / "new.md").write_text("new",encoding="utf-8")
        run(self.root,"add","notes/new.md")
        with self.assertRaisesRegex(IndexErrorState,"stale"):
            verify(self.root,self.db)

    def test_index_absence_rejected(self):
        with self.assertRaisesRegex(IndexErrorState,"absent"):
            search("test",root=self.root,db_path=self.db)

    def test_query_validation(self):
        create_index(self.root,self.db)
        with self.assertRaises(ValueError):
            search("",root=self.root,db_path=self.db)
        with self.assertRaises(ValueError):
            search("test",limit=200,root=self.root,db_path=self.db)

    def test_literal_wildcards_do_not_broaden_query(self):
        create_index(self.root,self.db)
        result = search("%",root=self.root,db_path=self.db)
        self.assertEqual(result["results"],[])

    def add_document(self, name, content):
        path = self.root / name
        path.write_text(content, encoding="utf-8")
        run(self.root, "add", name)
        return path

    def test_literal_match_operators_and_ascii_case(self):
        path = self.add_document("wild.md", 'x\n"a" %_ literal \\text AND "X" end\n')
        create_index(self.root, self.db)
        for query in ['"a"', "%_ literal", "\\TEXT", 'AND "x"', "literal"]:
            with self.subTest(query=query):
                results = search(query, root=self.root, db_path=self.db)["results"]
                self.assertEqual([r["path"] for r in results], ["wild.md"])
                self.assertEqual(results[0]["line"], 2)
                self.assertEqual(results[0]["sha256"], hashlib.sha256(path.read_bytes()).hexdigest())
        self.assertEqual(search('NOT "missing"', root=self.root, db_path=self.db)["results"], [])

    def test_unicode_casefold_does_not_shift_original_offset(self):
        self.add_document("offset.md", "ß" * 80 + "\nneedle\n")
        create_index(self.root, self.db)
        result = search("NEEDLE", root=self.root, db_path=self.db)["results"][0]
        self.assertEqual(result["line"], 2)
        self.assertIn("needle", result["snippet"])

    def test_unicode_candidates_filtered_before_limit(self):
        # FTS5's Unicode folding finds Kelvin-sign K as well as ASCII K.
        # The historical LIKE contract only folds ASCII.
        self.add_document("a.md", "Key")
        self.add_document("b.md", "KEY")
        create_index(self.root, self.db)
        result = search("key", limit=1, root=self.root, db_path=self.db)["results"]
        self.assertEqual([r["path"] for r in result], ["b.md"])
        result = search("Key", root=self.root, db_path=self.db)["results"]
        self.assertEqual([r["path"] for r in result], ["a.md"])

    def test_nul_query_uses_literal_source_matching(self):
        self.add_document("nul.md", "pre\0post")
        create_index(self.root, self.db)
        self.assertEqual(verify(self.root, self.db)["status"], "fresh")
        self.assertEqual(search("pre", root=self.root, db_path=self.db)["results"][0]["path"], "nul.md")
        result = search("e\0p", root=self.root, db_path=self.db)["results"]
        self.assertEqual([r["path"] for r in result], ["nul.md"])
        self.assertEqual(search("post", root=self.root, db_path=self.db)["results"][0]["path"], "nul.md")

    def test_tampered_body_rejected_even_when_manifest_unchanged(self):
        create_index(self.root, self.db)
        with sqlite3.connect(self.db) as con:
            con.execute("UPDATE research SET body='changed content'")
        with self.assertRaisesRegex(IndexErrorState, "indexed path or content"):
            verify(self.root, self.db)
        with self.assertRaisesRegex(IndexErrorState, "indexed path or content"):
            search("索引", root=self.root, db_path=self.db)

    def test_tampered_path_rejected_even_when_count_unchanged(self):
        create_index(self.root, self.db)
        with sqlite3.connect(self.db) as con:
            con.execute("UPDATE research SET path='other.md'")
        with self.assertRaisesRegex(IndexErrorState, "indexed path or content"):
            search("索引資料庫", root=self.root, db_path=self.db)

    def test_cleared_postings_rejected_despite_correct_rows(self):
        create_index(self.root, self.db)
        with sqlite3.connect(self.db) as con:
            con.execute("CREATE VIRTUAL TABLE empty USING fts5(path UNINDEXED, body, tokenize='trigram')")
            # Fault injection: replace only the index's postings with an empty
            # index, leaving the research content and manifest rows untouched.
            for suffix in ("data", "idx"):
                con.execute(f"DELETE FROM research_{suffix}")
                con.execute(f"INSERT INTO research_{suffix} SELECT * FROM empty_{suffix}")
        with self.assertRaises(IndexErrorState):
            verify(self.root, self.db)
        with self.assertRaises(IndexErrorState):
            search("索引資料庫", root=self.root, db_path=self.db)

    @unittest.skipIf(os.name == "nt", "symlink creation may require privileges")
    def test_missing_or_symlinked_ancestor_rejected(self):
        create_index(self.root, self.db)
        with TemporaryDirectory() as external:
            outside = Path(external)
            (outside / "sources.md").write_bytes((self.root / "notes/sources.md").read_bytes())
            (self.root / "notes/sources.md").unlink()
            (self.root / "notes").rmdir()
            (self.root / "notes").symlink_to(outside, target_is_directory=True)
            with self.assertRaisesRegex(IndexErrorState, "symlinked"):
                verify(self.root, self.db)
            with self.assertRaisesRegex(IndexErrorState, "symlinked"):
                create_index(self.root, self.db)

    @unittest.skipIf(os.name == "nt", "symlink creation may require privileges")
    def test_staged_symlink_rejected_even_if_worktree_is_regular(self):
        path = self.root / "notes/sources.md"
        path.unlink()
        path.symlink_to("../other")
        run(self.root, "add", "notes/sources.md")
        path.unlink()
        path.write_text("regular working tree file", encoding="utf-8")
        with self.assertRaisesRegex(IndexErrorState, "symlinked"):
            create_index(self.root, self.db)

    def test_unmerged_stages_rejected(self):
        oid = subprocess.check_output(
            ["git", "-C", str(self.root), "rev-parse", "HEAD:notes/sources.md"],
            text=True,
        ).strip()
        run(self.root, "rm", "--cached", "notes/sources.md")
        # Reproduce an unresolved merge without touching the tracked working
        # tree: the Git index has stage 1 and stage 2 entries for this path.
        subprocess.run(
            ["git", "-C", str(self.root), "update-index", "--index-info"],
            input=f"100644 {oid} 1\tnotes/sources.md\n100644 {oid} 2\tnotes/sources.md\n",
            text=True,
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        with self.assertRaisesRegex(IndexErrorState, "Unmerged"):
            create_index(self.root, self.db)

    def test_verify_and_search_never_modify_index_file(self):
        create_index(self.root, self.db)
        original = self.db.read_bytes()
        self.assertEqual(verify(self.root, self.db)["status"], "fresh")
        self.assertTrue(search("索引資料庫", root=self.root, db_path=self.db)["results"])
        self.assertEqual(self.db.read_bytes(), original)
        self.assertEqual(list(self.db.parent.iterdir()), [self.db])

    def test_non_utf8_and_bounded_read_rejected(self):
        path = self.root / "notes/sources.md"
        path.write_bytes(b"x\xff")
        with self.assertRaisesRegex(IndexErrorState, "Non UTF-8"):
            create_index(self.root, self.db)
        path.write_bytes(b"x" * 20)
        with patch("research_search.MAX_DOCUMENT_BYTES", 10):
            with self.assertRaisesRegex(IndexErrorState, "safety limit"):
                create_index(self.root, self.db)

    def test_source_drift_during_build_preserves_previous_database(self):
        create_index(self.root, self.db)
        old = self.db.read_bytes()
        original = research_search.snapshot
        snapshots = 0

        def changed(root):
            nonlocal snapshots
            snapshots += 1
            if snapshots == 2:
                (root / "notes/sources.md").write_text("changed during build", encoding="utf-8")
            return original(root)

        with patch("research_search.snapshot", changed):
            with self.assertRaisesRegex(IndexErrorState, "Sources changed"):
                create_index(self.root, self.db)
        self.assertEqual(self.db.read_bytes(), old)
        self.assertEqual(list(self.db.parent.glob("*.tmp")), [])

    def test_failed_replacement_preserves_previous_database(self):
        create_index(self.root, self.db)
        old = self.db.read_bytes()
        with patch("research_search.os.replace", side_effect=OSError("simulated failure")):
            with self.assertRaisesRegex(IndexErrorState, "not replaced"):
                create_index(self.root, self.db)
        self.assertEqual(self.db.read_bytes(), old)
        self.assertEqual(list(self.db.parent.glob("*.tmp")), [])
        self.assertEqual(verify(self.root, self.db)["status"], "fresh")

    @unittest.skipIf(os.name == "nt", "replacing an open SQLite file is POSIX-specific")
    def test_search_uses_verified_connection_across_atomic_replacement(self):
        create_index(self.root, self.db)
        replacement = self.db.with_name("replacement.sqlite")
        create_index(self.root, replacement)
        with sqlite3.connect(replacement) as con:
            con.execute("UPDATE research SET body='bogus replacement'")
        original_verify = research_search.verify_connection

        def replaced(con, source_snapshot):
            info = original_verify(con, source_snapshot)
            os.replace(replacement, self.db)
            return info

        with patch("research_search.verify_connection", replaced):
            results = search("索引資料庫", root=self.root, db_path=self.db)["results"]
        self.assertEqual(results[0]["line"], 2)
        with self.assertRaisesRegex(IndexErrorState, "indexed path or content"):
            verify(self.root, self.db)


if __name__=="__main__":
    unittest.main()
