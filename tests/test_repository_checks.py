"""Deterministic regression tests for the research integrity checker."""
import json
import os
from pathlib import Path
import sys
import subprocess
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from check_repository import check_link, markdown_without_fences, unindexed_documents, verify_repository, CONTROL_IDS


class ResearchIntegrityTests(unittest.TestCase):
    def test_control_set(self):
        self.assertEqual(len(CONTROL_IDS), 20)
        self.assertEqual(len(set(CONTROL_IDS)), 20)

    def test_json_example(self):
        root = Path(__file__).resolve().parents[1]
        p = root / "research/2026-11-agent-repository-operations/examples/search-result-contract.json"
        self.assertIn("query", json.loads(p.read_text(encoding="utf-8")))

    def test_valid_relative_link(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            file = root / "docs" / "one.md"
            file.parent.mkdir()
            file.write_text("x", encoding="utf-8")
            (root / "README.md").write_text("ok", encoding="utf-8")
            self.assertIsNone(check_link(root, file, "../README.md#intro"))

    def test_relative_root_and_source_helper_inputs(self):
        with TemporaryDirectory(dir=".") as tmp:
            root = Path(tmp)
            (root / "README.md").write_text("ok", encoding="utf-8")
            self.assertIsNone(check_link(root, root / "README.md", "./README.md"))

    def test_missing_link(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self.assertIn("missing", check_link(root, root / "docs.md", "./missing.md"))

    def test_traversal(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self.assertIn("escapes", check_link(root, root / "README.md", "../../outside"))

    def test_external_link_not_fetched(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self.assertIsNone(check_link(root, root / "README.md", "https://example.com"))
            self.assertIsNone(check_link(root, root / "README.md", "mailto:a@example.com"))

    def test_code_fence_with_info_is_not_a_closer(self):
        text = "````md\n````json\n[example](missing.md)\n````\n[real](README.md)\n"
        actual = markdown_without_fences(text)
        self.assertIn("[real](README.md)", actual)
        self.assertNotIn("[example](missing.md)", actual)

    def test_code_fences(self):
        text = "See [real](README.md)\n\n" + "```md\n[example](missing.md)\n```\n"
        actual = markdown_without_fences(text)
        self.assertIn("[real](README.md)", actual)
        self.assertNotIn("[example](missing.md)", actual)


class DocumentIndexTests(unittest.TestCase):
    def _repo(self, root: Path, index_text):
        (root / "site").mkdir()
        (root / "docs" / "governance").mkdir(parents=True)
        (root / "site" / "ALPHA.md").write_text("a", encoding="utf-8")
        (root / "site" / "BETA.md").write_text("b", encoding="utf-8")
        (root / "docs" / "governance" / "OPS.md").write_text("o", encoding="utf-8")
        if index_text is not None:
            (root / "site" / "DOCS-INDEX.md").write_text(index_text, encoding="utf-8")
        subprocess.check_call(["git", "init", "-q"], cwd=root)
        subprocess.check_call(["git", "add", "-A"], cwd=root)

    @staticmethod
    def rows(*targets):
        return "| 文件 | 狀態 | 用途 |\n| --- | --- | --- |\n" + "\n".join(
            f"| [{Path(path).name}]({path}) | 現行 | fixture |" for path in targets)

    def test_unclassified_documents_are_reported(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._repo(root, self.rows("./ALPHA.md", "../docs/governance/OPS.md", "./DOCS-INDEX.md"))
            self.assertEqual(unindexed_documents(root),
                             ["site/BETA.md: not classified in site/DOCS-INDEX.md"])

    def test_fully_classified_documents_pass(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._repo(root, self.rows("./ALPHA.md", "./BETA.md", "../docs/governance/OPS.md", "./DOCS-INDEX.md"))
            self.assertEqual(unindexed_documents(root), [])

    def test_missing_index_fails_when_managed_docs_exist(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._repo(root, None)
            self.assertIn("required tracked document index missing", unindexed_documents(root)[0])

    def test_untracked_index_cannot_approve_managed_docs(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._repo(root, None)
            (root / "site/DOCS-INDEX.md").write_text(self.rows(
                "./ALPHA.md", "./BETA.md", "../docs/governance/OPS.md", "./DOCS-INDEX.md"), encoding="utf-8")
            self.assertIn("required tracked document index missing", unindexed_documents(root)[0])

    def test_name_mention_wrong_path_bad_status_and_inactive_rows_do_not_classify(self):
        cases = ["BETA.md", self.rows("./archive/BETA.md"),
                 "| [BETA.md](./BETA.md) | ??? | fixture |",
                 "```md\n" + self.rows("./BETA.md") + "\n```",
                 "<!--\n" + self.rows("./BETA.md") + "\n-->"]
        for bogus in cases:
            with self.subTest(bogus=bogus), TemporaryDirectory() as tmp:
                root = Path(tmp).resolve()
                proper = self.rows("./ALPHA.md", "../docs/governance/OPS.md", "./DOCS-INDEX.md")
                self._repo(root, proper + "\n" + bogus)
                self.assertEqual(unindexed_documents(root),
                                 ["site/BETA.md: not classified in site/DOCS-INDEX.md"])

    def test_duplicate_classification_rows_fail(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            rows = self.rows("./ALPHA.md", "./BETA.md", "../docs/governance/OPS.md", "./DOCS-INDEX.md")
            self._repo(root, rows + "\n| [same](./BETA.md) | 歷史快照 | fixture |")
            self.assertEqual(unindexed_documents(root), ["site/BETA.md: multiple classifications in site/DOCS-INDEX.md"])

    def test_check_is_inactive_when_there_are_no_managed_documents(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            subprocess.check_call(["git", "init", "-q"], cwd=root)
            self.assertEqual(unindexed_documents(root), [])


class FullGateTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        subprocess.check_call(["git", "init", "-q"], cwd=self.root)
        self.standard = self.root / "research/2026-11-agent-repository-operations/EAG-100.md"
        self.standard.parent.mkdir(parents=True)
        self.standard.write_text("\n".join(
            ["| area | weight | control | evidence |", "| --- | --- | --- | --- |"]
            + [f"| area | weight | **{cid}**：explanation | evidence |" for cid in CONTROL_IDS]
            + ["", "| gate | requirements | evidence |", "| --- | --- | --- |"]
            + [f"| **P0-{pid}** | requirement | verification |" for pid in range(1, 6)]), encoding="utf-8")
        self.stage()

    def stage(self):
        subprocess.check_call(["git", "add", "-A"], cwd=self.root)

    def test_fixture_passes(self):
        self.assertEqual(verify_repository(self.root), [])

    def test_duplicate_json_keys_and_nonstandard_constants_fail(self):
        for bad in ('{"outer":{"x":1,"x":2}}', '{"x":NaN}', '{"x":Infinity}', '{"x":-Infinity}'):
            with self.subTest(bad=bad):
                (self.root / "data.json").write_text(bad, encoding="utf-8")
                self.stage()
                self.assertTrue(any("invalid JSON" in finding for finding in verify_repository(self.root)))
        (self.root / "data.json").write_text('{"x":0.01,"inner":{"x":2}}', encoding="utf-8")
        self.stage()
        self.assertEqual(verify_repository(self.root), [])

    def test_untracked_link_target_rejected_until_tracked(self):
        (self.root / "README.md").write_text("[local](./new.md)", encoding="utf-8")
        self.stage()
        (self.root / "new.md").write_text("new", encoding="utf-8")
        self.assertIn("README.md: untracked local target: ./new.md", verify_repository(self.root))
        self.stage()
        self.assertEqual(verify_repository(self.root), [])

    def test_tracked_symlink_and_parent_symlink_rejected(self):
        with TemporaryDirectory() as outside:
            external = Path(outside) / "README.md"
            external.write_text("[must not read](missing.md)", encoding="utf-8")
            (self.root / "one.md").symlink_to(external)
            self.stage()
            regular = self.root / "replace" / "README.md"
            regular.parent.mkdir()
            regular.write_text("safe", encoding="utf-8")
            self.stage()
            regular.unlink()
            regular.parent.rmdir()
            regular.parent.symlink_to(Path(outside), target_is_directory=True)
            self.assertEqual(verify_repository(self.root), [
                "one.md: missing, non-regular or symlinked tracked path",
                "replace/README.md: missing, non-regular or symlinked tracked path"])

    def test_symlink_loop_and_non_utf8_git_filename_rejected(self):
        loop = self.root / "loop.md"
        loop.symlink_to(loop.name)
        self.stage()
        self.assertIn("loop.md: missing, non-regular or symlinked tracked path", verify_repository(self.root))
        loop.unlink()
        filename = os.fsencode(self.root) + b"/bad-\xff.md"
        with open(filename, "wb") as file:
            file.write(b"safe")
        self.stage()
        self.assertEqual(verify_repository(self.root), ["Git index contains a non-UTF-8 path"])

    def test_non_utf8_markdown_and_json_rejected(self):
        for extension in ("md", "json"):
            (self.root / f"invalid.{extension}").write_bytes(b"\xff")
        self.stage()
        errors = verify_repository(self.root)
        self.assertTrue(any("invalid.md: unreadable or non-UTF-8 markdown" in finding for finding in errors))
        self.assertTrue(any("invalid.json: invalid JSON" in finding for finding in errors))

    def test_missing_control_row_and_duplicate_gate_rejected(self):
        content = self.standard.read_text(encoding="utf-8")
        content = content.replace("| area | weight | **A1**：explanation | evidence |", "A1 is **A1**")
        content += "\n| **P0-5** | duplicate | verification |"
        self.standard.write_text(content, encoding="utf-8")
        self.stage()
        self.assertIn("EAG-100 must contain exactly one control row A1", verify_repository(self.root))
        self.assertIn("EAG-100 must contain exactly one gate row P0-5", verify_repository(self.root))


if __name__ == "__main__":
    unittest.main()
