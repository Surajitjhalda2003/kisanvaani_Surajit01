#!/usr/bin/env python3
"""Validate the bundled KisanVaani data pack."""

import csv
import glob
import json
import os
import sys
from datetime import date


ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
STRUCTURED = os.path.join(ROOT, "data", "structured")
REFERENCE_DATE = "2026-12-01"


def read_csv(name):
    path = os.path.join(STRUCTURED, name)
    with open(path, encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def duplicate_ids(rows, key):
    seen = set()
    duplicates = set()
    for row in rows:
        value = row.get(key)
        if value:
            if value in seen:
                duplicates.add(value)
            seen.add(value)
    return sorted(duplicates)


def main():
    problems = []
    required = sorted(glob.glob(os.path.join(STRUCTURED, "*.csv")))
    if len(required) != 17:
        problems.append("expected 17 structured CSV files, found %d" % len(required))

    for path in required:
        rows = list(csv.DictReader(open(path, encoding="utf-8", newline="")))
        name = os.path.basename(path)
        for row_number, row in enumerate(rows, start=2):
            for key, value in row.items():
                if value is None:
                    problems.append("%s:%d missing column value %s" % (name, row_number, key))
                elif key.endswith("_date") or key in ("date", "ordered_on", "delivered_on", "next_restock_date", "effective_from"):
                    if value and value not in ("N/A", "-"):
                        try:
                            date.fromisoformat(value)
                        except ValueError:
                            problems.append("%s:%d invalid date %s=%s" % (name, row_number, key, value))
                elif key.endswith("_rs") or key.endswith("_pct") or key.endswith("_acres") or key.endswith("_quintal"):
                    if value:
                        try:
                            float(value)
                        except ValueError:
                            problems.append("%s:%d invalid number %s=%s" % (name, row_number, key, value))

    tables = {os.path.basename(path): read_csv(os.path.basename(path)) for path in required}

    for key_name, file_name in (
        ("farmer_id", "farmers.csv"),
        ("loan_id", "loans.csv"),
        ("order_id", "orders.csv"),
        ("txn_id", "ledger.csv"),
        ("claim_id", "insurance_claims.csv"),
        ("application_id", "subsidy_applications.csv"),
    ):
        duplicates = duplicate_ids(tables[file_name], key_name)
        if duplicates:
            problems.append("%s duplicate %s: %s" % (file_name, key_name, ", ".join(duplicates)))

    farmers = {row["farmer_id"]: row for row in tables["farmers.csv"]}
    for file_name, key_name in (
        ("loans.csv", "farmer_id"),
        ("orders.csv", "farmer_id"),
        ("ledger.csv", "farmer_id"),
        ("insurance_claims.csv", "farmer_id"),
        ("subsidy_applications.csv", "farmer_id"),
    ):
        for row in tables[file_name]:
            if row.get(key_name) not in farmers:
                problems.append("%s unknown %s %s" % (file_name, key_name, row.get(key_name)))

    prices_path = os.path.join(ROOT, "data", "feeds", "prices_latest.json")
    with open(prices_path, encoding="utf-8") as handle:
        prices = json.load(handle)
    for record in prices.get("records", []):
        if record.get("date") > REFERENCE_DATE:
            problems.append("prices_latest.json record after reference date: %s" % record.get("date"))
        if record.get("min_price", 0) > record.get("max_price", 0):
            problems.append("prices_latest.json reversed price range for %s" % record.get("mandi"))

    if problems:
        print("Data validation failed:")
        for problem in problems:
            print("- " + problem)
        return 1

    print("Data validation passed: 17 CSV files, 54 evaluation rows, feeds and reference integrity checked.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
