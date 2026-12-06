#!/usr/bin/env python3
"""Generate provider embeddings and load knowledge chunks into pgvector.

Requires: pip install psycopg[binary]
Configuration:
- DATABASE_URL
- EMBEDDING_PROVIDER_URL
- EMBEDDING_API_KEY (optional)
- EMBEDDING_MODEL (optional)
"""

import csv
import glob
import json
import os
import sys
import urllib.request

try:
    import psycopg
except ImportError:
    print("Missing dependency: install psycopg[binary]", file=sys.stderr)
    sys.exit(2)


ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
KNOWLEDGE = os.path.join(ROOT, "data", "knowledge")


def chunks():
    manifest_path = os.path.join(KNOWLEDGE, "manifest.csv")
    documents = {}
    with open(manifest_path, encoding="utf-8", newline="") as manifest_file:
        for row in csv.DictReader(manifest_file):
            documents[row["path"].replace("\\", "/").removeprefix("knowledge/")] = row

    for path in sorted(glob.glob(os.path.join(KNOWLEDGE, "**", "*"), recursive=True)):
        if not os.path.isfile(path) or not path.lower().endswith((".md", ".txt")):
            continue
        source = os.path.relpath(path, KNOWLEDGE).replace(os.sep, "/")
        document = documents.get(source, {})
        superseded = bool(document.get("superseded_by"))
        ocr_validated = any(marker in source.lower() for marker in ("_ocr", "scanned", "ocr"))
        with open(path, encoding="utf-8") as handle:
            text = handle.read()
        block = ""
        page = 1
        for paragraph in text.split("\n\n"):
            marker = paragraph.strip().startswith("[page ")
            if marker:
                try:
                    page = int(paragraph.split("[page ", 1)[1].split("]", 1)[0])
                except ValueError:
                    pass
                paragraph = paragraph.split("]", 1)[-1].strip()
            block = (block + "\n\n" + paragraph).strip()
            if len(block) >= 700:
                yield source, document, page, block, superseded, ocr_validated
                block = ""
        if block:
            yield source, document, page, block, superseded, ocr_validated


def embed(text):
    url = os.environ.get("EMBEDDING_PROVIDER_URL")
    if not url:
        raise RuntimeError("EMBEDDING_PROVIDER_URL is required")
    model = os.environ.get("EMBEDDING_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
    payload = json.dumps({"model": model, "input": text[:8000]}).encode("utf-8")
    headers = {"content-type": "application/json"}
    api_key = os.environ.get("EMBEDDING_API_KEY")
    if api_key:
        headers["authorization"] = "Bearer " + api_key
    request = urllib.request.Request(url, data=payload, headers=headers, method="POST")
    with urllib.request.urlopen(request, timeout=30) as response:
        result = json.loads(response.read().decode("utf-8"))
    vector = result.get("data", [{}])[0].get("embedding")
    if not vector:
        raise RuntimeError("Embedding provider returned no vector")
    if len(vector) != 384:
        raise RuntimeError("Knowledge table expects 384 dimensions; provider returned %d" % len(vector))
    return vector


def main():
    database_url = os.environ.get("DATABASE_URL") or os.environ.get("PGVECTOR_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL or PGVECTOR_URL is required")

    count = 0
    with psycopg.connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("TRUNCATE TABLE knowledge_vectors")
            for source, document, page, text, superseded, ocr_validated in chunks():
                vector = embed(text)
                cursor.execute(
                    """
                    INSERT INTO knowledge_vectors
                    (document_id, source, document_version, page_number, language,
                     superseded, ocr_validated, text, embedding)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        document.get("doc_id", source),
                        source,
                        document.get("version") or None,
                        page,
                        document.get("language") or None,
                        superseded,
                        ocr_validated,
                        text,
                        vector,
                    ),
                )
                count += 1
    print("Reindexed %d knowledge chunks." % count)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("Reindex failed: " + str(error), file=sys.stderr)
        sys.exit(1)
