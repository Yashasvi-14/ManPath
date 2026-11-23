"""
Export the backend's OpenAPI document to frontend/openapi.json.

Read-only with respect to the backend: it imports the FastAPI app (which loads
the ML artifacts but never connects to a database) and serialises its schema.
Run from the frontend/ directory with an interpreter that has the backend's
requirements installed:

    python scripts/export-openapi.py            # or: npm run openapi:export
"""

import json
import os
import sys
from pathlib import Path

FRONTEND_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = FRONTEND_DIR.parent / "backend"

# Settings requires these at import time; the values are never used to connect.
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://placeholder:placeholder@localhost:5432/placeholder")
os.environ.setdefault("JWT_SECRET_KEY", "openapi-export-only-secret-not-used-for-anything-real")

sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

output = FRONTEND_DIR / "openapi.json"
output.write_text(json.dumps(app.openapi(), indent=2), encoding="utf-8")
print(f"Wrote {output.relative_to(FRONTEND_DIR.parent)}")
