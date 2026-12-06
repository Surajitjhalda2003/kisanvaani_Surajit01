#!/usr/bin/env python3
"""Apply additive SQL migrations to the configured PostgreSQL database."""

import glob
import os
import sys

try:
    import psycopg
except ImportError:
    print("Missing dependency: install psycopg[binary]", file=sys.stderr)
    sys.exit(2)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MIGRATIONS = os.path.join(ROOT, "docker", "migrations")

connection_string = os.environ.get("DATABASE_URL") or os.environ.get("PGVECTOR_URL")
if not connection_string:
    print("DATABASE_URL or PGVECTOR_URL is required", file=sys.stderr)
    sys.exit(2)

try:
    with psycopg.connect(connection_string, autocommit=False) as connection:
        with connection.cursor() as cursor:
            for path in sorted(glob.glob(os.path.join(MIGRATIONS, "*.sql"))):
                with open(path, encoding="utf-8") as handle:
                    cursor.execute(handle.read())
                print("Applied %s" % os.path.basename(path))
except Exception as error:
    print("Migration failed: %s" % error, file=sys.stderr)
    sys.exit(1)
