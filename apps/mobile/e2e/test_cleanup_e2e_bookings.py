"""Fast stdlib-only unit tests for apps/mobile/e2e/cleanup_e2e_bookings.py."""

from __future__ import annotations

import io
import subprocess
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

import cleanup_e2e_bookings as helper


class MarkerValidationTests(unittest.TestCase):
    def test_valid_markers(self) -> None:
        for marker in ("E2E ", "E2E-", "E2E_RUN_1 ", "smoke-test"):
            with self.subTest(marker=marker):
                self.assertEqual(helper.validate_marker(marker), marker)

    def test_rejects_empty_and_whitespace(self) -> None:
        for marker in ("", " ", "\t\n  "):
            with self.subTest(marker=marker):
                with self.assertRaises(ValueError):
                    helper.validate_marker(marker)

    def test_rejects_wildcard_only_markers(self) -> None:
        for marker in ("%", "_", "%%", "__", "%_%", "\\", "% \\ _"):
            with self.subTest(marker=marker):
                with self.assertRaises(ValueError):
                    helper.validate_marker(marker)

    def test_rejects_too_short_or_non_alnum_markers(self) -> None:
        for marker in ("a", "ab", "E2", "%a%", "_ab_", "---", "!!!"):
            with self.subTest(marker=marker):
                with self.assertRaises(ValueError):
                    helper.validate_marker(marker)


class SqlEscapingTests(unittest.TestCase):
    def test_escapes_quotes_and_like_wildcards(self) -> None:
        raw = r"E2E's 100%_test\run "
        expected = r"E2E''s 100\%\_test\\run "
        self.assertEqual(helper.escape_sql_like_prefix(raw), expected)


class SqlBuilderTests(unittest.TestCase):
    def test_cleanup_sql_invariants(self) -> None:
        sql = helper.build_cleanup_sql("E2E ")
        self.assertIn("FROM public.bookings", sql)
        self.assertIn("meeting_location LIKE 'E2E %' ESCAPE '\\'", sql)
        self.assertIn("seeker_notes LIKE 'E2E %' ESCAPE '\\'", sql)
        self.assertIn("reference_code NOT LIKE 'KA-SEED%'", sql)
        self.assertIn("UPDATE public.helper_availability_slots", sql)
        self.assertIn("SET is_booked = false", sql)
        self.assertIn("DELETE FROM public.bookings", sql)
        self.assertIn("AS deleted_bookings", sql)
        self.assertIn("AS released_slots", sql)

    def test_cleanup_sql_escapes_custom_marker(self) -> None:
        sql = helper.build_cleanup_sql("E2E's_100% ")
        self.assertIn("meeting_location LIKE 'E2E''s\\_100\\% %' ESCAPE '\\'", sql)
        self.assertIn("seeker_notes LIKE 'E2E''s\\_100\\% %' ESCAPE '\\'", sql)

    def test_verify_slots_sql_invariants(self) -> None:
        sql = helper.build_verify_slots_sql()
        self.assertIn("FROM public.profiles AS p", sql)
        self.assertIn("LEFT JOIN public.helper_availability_slots AS s", sql)
        self.assertIn("s.is_booked = false", sql)
        self.assertIn("s.starts_at >= now()", sql)
        self.assertIn("p.role = 'helper'", sql)
        self.assertIn("p.is_active = true", sql)


class CliTests(unittest.TestCase):
    def test_dry_run_cleanup_prints_sql(self) -> None:
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            exit_code = helper.main(["--dry-run"])
        self.assertEqual(exit_code, 0)
        self.assertEqual(stdout.getvalue(), helper.build_cleanup_sql("E2E "))

    def test_dry_run_verify_slots_prints_sql(self) -> None:
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            exit_code = helper.main(["--dry-run", "--verify-slots"])
        self.assertEqual(exit_code, 0)
        self.assertEqual(stdout.getvalue(), helper.build_verify_slots_sql())

    def test_mutually_exclusive_and_required_mode_flags(self) -> None:
        for argv in ([], ["--dry-run", "--execute"]):
            with self.subTest(argv=argv):
                stderr = io.StringIO()
                with redirect_stderr(stderr):
                    with self.assertRaises(SystemExit) as ctx:
                        helper.main(argv)
                self.assertEqual(ctx.exception.code, 2)

    def test_invalid_marker_returns_exit_code_2(self) -> None:
        stderr = io.StringIO()
        with redirect_stderr(stderr):
            exit_code = helper.main(["--dry-run", "--marker", "%"])
        self.assertEqual(exit_code, 2)
        self.assertIn("error:", stderr.getvalue())

    def test_execute_cleanup_invokes_supabase_script(self) -> None:
        repo_root = Path("/tmp/k-assist-repo").resolve()
        expected_sql = helper.build_cleanup_sql("E2E ")
        expected_cmd = [
            "node",
            str(repo_root / "scripts" / "supabase.mjs"),
            "db",
            "query",
            "--remote",
            "--yes",
            expected_sql,
        ]
        completed = subprocess.CompletedProcess(args=expected_cmd, returncode=0)

        with mock.patch("cleanup_e2e_bookings.subprocess.run", return_value=completed) as run_mock:
            exit_code = helper.main(["--execute", "--repo-root", str(repo_root)])

        self.assertEqual(exit_code, 0)
        run_mock.assert_called_once_with(expected_cmd, cwd=str(repo_root), check=False)

    def test_execute_verify_slots_uses_read_only_and_propagates_error(self) -> None:
        repo_root = Path("/tmp/k-assist-repo").resolve()
        expected_sql = helper.build_verify_slots_sql()
        expected_cmd = [
            "node",
            str(repo_root / "scripts" / "supabase.mjs"),
            "db",
            "query",
            "--remote",
            "--read-only",
            expected_sql,
        ]
        completed = subprocess.CompletedProcess(args=expected_cmd, returncode=17)

        with mock.patch("cleanup_e2e_bookings.subprocess.run", return_value=completed) as run_mock:
            exit_code = helper.main(["--execute", "--verify-slots", "--repo-root", str(repo_root)])

        self.assertEqual(exit_code, 17)
        run_mock.assert_called_once_with(expected_cmd, cwd=str(repo_root), check=False)


if __name__ == "__main__":
    unittest.main()
