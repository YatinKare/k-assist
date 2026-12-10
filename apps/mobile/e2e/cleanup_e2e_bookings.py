#!/usr/bin/env python3
"""Deterministic Supabase E2E booking cleanup and slot verification helper."""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path
from typing import Sequence

DEFAULT_MARKER = "E2E "
MIN_MARKER_LITERAL_CHARS = 3


def validate_marker(marker: str) -> str:
    """Validate that the E2E marker prefix is non-empty and safe for LIKE matching."""
    if not isinstance(marker, str) or not marker:
        raise ValueError("Marker must be a non-empty string.")

    stripped = marker.strip()
    if not stripped:
        raise ValueError("Marker must not be whitespace-only.")

    # Strip LIKE wildcards, escape char, and whitespace to verify enough literal characters remain.
    literal_chars = "".join(ch for ch in stripped if ch not in {"%", "_", "\\"} and not ch.isspace())
    if not literal_chars:
        raise ValueError("Marker must not consist only of SQL LIKE wildcards or escape characters.")

    if len(literal_chars) < MIN_MARKER_LITERAL_CHARS:
        raise ValueError(
            f"Marker must contain at least {MIN_MARKER_LITERAL_CHARS} literal non-wildcard characters."
        )

    if not any(ch.isalnum() for ch in literal_chars):
        raise ValueError("Marker must contain at least one alphanumeric character.")

    return marker


def escape_sql_like_prefix(marker: str) -> str:
    """Escape SQL single quotes and LIKE wildcards (\\, %, _) for ESCAPE '\\'."""
    escaped = marker.replace("\\", "\\\\")
    escaped = escaped.replace("%", "\\%")
    escaped = escaped.replace("_", "\\_")
    escaped = escaped.replace("'", "''")
    return escaped


def build_cleanup_sql(marker: str = DEFAULT_MARKER) -> str:
    """Build deterministic single-statement CTE SQL to clean up E2E bookings and release slots."""
    validated = validate_marker(marker)
    escaped_prefix = escape_sql_like_prefix(validated)
    return (
        "WITH target_bookings AS (\n"
        "  SELECT id, availability_slot_id\n"
        "  FROM public.bookings\n"
        "  WHERE (\n"
        f"    meeting_location LIKE '{escaped_prefix}%' ESCAPE '\\'\n"
        f"    OR seeker_notes LIKE '{escaped_prefix}%' ESCAPE '\\'\n"
        "  )\n"
        "    AND reference_code NOT LIKE 'KA-SEED%'\n"
        "),\n"
        "released_slots AS (\n"
        "  UPDATE public.helper_availability_slots\n"
        "  SET is_booked = false\n"
        "  WHERE id IN (\n"
        "    SELECT availability_slot_id\n"
        "    FROM target_bookings\n"
        "    WHERE availability_slot_id IS NOT NULL\n"
        "  )\n"
        "  RETURNING id\n"
        "),\n"
        "deleted_bookings AS (\n"
        "  DELETE FROM public.bookings\n"
        "  WHERE id IN (SELECT id FROM target_bookings)\n"
        "  RETURNING id\n"
        ")\n"
        "SELECT\n"
        "  (SELECT count(*) FROM deleted_bookings) AS deleted_bookings,\n"
        "  (SELECT count(*) FROM released_slots) AS released_slots;\n"
    )


def build_verify_slots_sql() -> str:
    """Build deterministic SQL to inspect open future availability slots per active helper."""
    return (
        "SELECT\n"
        "  p.slug AS helper_slug,\n"
        "  p.display_name AS helper_name,\n"
        "  count(s.id) AS open_future_slots,\n"
        "  min(s.starts_at) AS next_open_slot_at\n"
        "FROM public.profiles AS p\n"
        "LEFT JOIN public.helper_availability_slots AS s\n"
        "  ON s.helper_id = p.id\n"
        "  AND s.is_booked = false\n"
        "  AND s.starts_at >= now()\n"
        "WHERE p.role = 'helper'\n"
        "  AND p.is_active = true\n"
        "GROUP BY p.id, p.slug, p.display_name\n"
        "ORDER BY p.slug ASC;\n"
    )


def default_repo_root() -> Path:
    """Auto-detect the repository root from this file's location (apps/mobile/e2e/<file>)."""
    return Path(__file__).resolve().parents[3]


def build_supabase_command(
    sql: str,
    repo_root: Path,
    *,
    read_only: bool = False,
) -> list[str]:
    """Build the node scripts/supabase.mjs db query command."""
    script_path = repo_root / "scripts" / "supabase.mjs"
    cmd = ["node", str(script_path), "db", "query", "--remote"]
    if read_only:
        cmd.append("--read-only")
    else:
        cmd.append("--yes")
    cmd.append(sql)
    return cmd


def execute_sql(
    sql: str,
    repo_root: Path,
    *,
    read_only: bool = False,
) -> int:
    """Execute SQL against the linked remote Supabase database via scripts/supabase.mjs."""
    cmd = build_supabase_command(sql, repo_root, read_only=read_only)
    completed = subprocess.run(cmd, cwd=str(repo_root), check=False)
    return completed.returncode


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Clean up deterministic E2E bookings or verify open helper availability slots."
    )
    parser.add_argument(
        "--marker",
        default=DEFAULT_MARKER,
        help=f"Prefix used to identify E2E bookings (default: {DEFAULT_MARKER!r}).",
    )
    mode_group = parser.add_mutually_exclusive_group(required=True)
    mode_group.add_argument(
        "--dry-run",
        action="store_true",
        help="Print the generated SQL to stdout without executing it.",
    )
    mode_group.add_argument(
        "--execute",
        action="store_true",
        help="Execute the generated SQL against remote Supabase via scripts/supabase.mjs.",
    )
    parser.add_argument(
        "--verify-slots",
        action="store_true",
        help="Query open future availability slots per active helper instead of cleaning up bookings.",
    )
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=None,
        help="Optional repository root override (defaults to auto-detecting from this script).",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        if args.verify_slots:
            sql = build_verify_slots_sql()
        else:
            sql = build_cleanup_sql(args.marker)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    if args.dry_run:
        sys.stdout.write(sql)
        return 0

    repo_root = args.repo_root.resolve() if args.repo_root is not None else default_repo_root()
    return execute_sql(sql, repo_root, read_only=args.verify_slots)


if __name__ == "__main__":
    raise SystemExit(main())
