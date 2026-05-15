"""
============================================================
python-backend/main.py — Vector Search Playground (Python)
============================================================
This is a Python/FastAPI alternative to the Next.js backend.
It provides the same two API routes:

  POST /api/notes   — save a note + its embedding
  POST /api/search  — search notes by meaning

Works with both OpenAI and Ollama (set env vars in .env).

Run:
  pip install -r requirements.txt
  uvicorn main:app --reload --port 8000

Then open http://localhost:8000/docs to see the interactive API.
"""

import os
import httpx
import psycopg2
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

app = FastAPI(
    title="Vector Search Playground API",
    description="Learn how embeddings and vector search work.",
    version="1.0.0",
)

# Serve the UI from the static/ folder
_static = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=_static), name="static")

# Allow the Next.js frontend (localhost:3000) to call this backend.
# In a real app you'd restrict this to specific origins.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


# ============================================================
# Database helper
# ============================================================

def get_connection():
    """
    Open a new PostgreSQL connection.
    We open and close one per request to keep things simple.
    (In production you'd use a connection pool like asyncpg or psycopg3.)
    """
    url = os.environ.get("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/vector_playground")
    return psycopg2.connect(url)


# ============================================================
# Embedding helper
# ============================================================

async def generate_embedding(text: str) -> list[float]:
    """
    Convert text into a vector (list of numbers) using an embedding model.

    Works with:
      - OpenAI: set OPENAI_BASE_URL=https://api.openai.com/v1
      - Ollama: set OPENAI_BASE_URL=http://localhost:11434/v1

    Both providers use the same API format, so no code changes needed
    when you switch — just update your environment variables.
    """
    base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")
    model    = os.environ.get("EMBEDDING_MODEL",  "text-embedding-3-small")
    api_key  = os.environ.get("OPENAI_API_KEY",   "")

    # httpx is Python's modern async HTTP client (like fetch in JS)
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            f"{base_url}/embeddings",
            headers={
                "Content-Type":  "application/json",
                "Authorization": f"Bearer {api_key}",
                # Ollama ignores this header but it must be present
            },
            json={"input": text, "model": model},
        )

    if response.status_code != 200:
        raise HTTPException(
            status_code=500,
            detail=f"Embedding API error ({response.status_code}): {response.text}",
        )

    data = response.json()
    # data["data"][0]["embedding"] is the list of floats
    return data["data"][0]["embedding"]


def embedding_to_pg(vector: list[float]) -> str:
    """
    Format a Python list as a pgvector string: [0.1, -0.2, ...]
    pgvector expects this exact format when inserting or querying.
    """
    return "[" + ",".join(str(x) for x in vector) + "]"


# ============================================================
# Request/response models (Pydantic validates the JSON for us)
# ============================================================

class NoteRequest(BaseModel):
    content: str

class SearchRequest(BaseModel):
    query: str


# ============================================================
# Routes
# ============================================================

@app.get("/")
def root():
    """Serve the UI."""
    return FileResponse(os.path.join(_static, "index.html"))


@app.post("/api/notes")
async def save_note(request: NoteRequest):
    """
    Save a note and its embedding to PostgreSQL.

    Steps:
      1. Validate content is not empty
      2. Generate an embedding vector from the text
      3. Store both in the notes table
      4. Return the new note's ID
    """
    if not request.content.strip():
        raise HTTPException(status_code=400, detail="Note content cannot be empty.")

    # Step 1: Generate the embedding
    embedding = await generate_embedding(request.content.strip())
    pg_vector = embedding_to_pg(embedding)

    # Step 2: Insert into PostgreSQL
    # psycopg2 uses %s as the placeholder (not $1 like node-postgres)
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO notes (content, embedding) VALUES (%s, %s) RETURNING id",
                (request.content.strip(), pg_vector),
            )
            note_id = cur.fetchone()[0]
        conn.commit()
    finally:
        conn.close()

    return {"id": note_id}


@app.post("/api/search")
async def search_notes(request: SearchRequest):
    """
    Search notes by semantic similarity.

    Steps:
      1. Validate query is not empty
      2. Generate an embedding for the query
      3. Use pgvector's <=> operator (cosine distance) to find similar notes
      4. Return the top 5 results with similarity scores
    """
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Search query cannot be empty.")

    # Step 1: Embed the search query
    embedding = await generate_embedding(request.query.strip())
    pg_vector = embedding_to_pg(embedding)

    # Step 2: Cosine similarity search
    #
    #   embedding <=> $vector   →  cosine DISTANCE (lower = more similar)
    #   1 - (embedding <=> $v)  →  cosine SIMILARITY (higher = more similar)
    #
    # We pass pg_vector twice: once for the ORDER BY, once for the SELECT.
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # ivfflat.probes controls how many index buckets to scan.
            # Higher = more accurate but slower. 10 is good for small datasets.
            cur.execute("SET ivfflat.probes = 10;")
            cur.execute(
                """
                SELECT
                    id,
                    content,
                    1 - (embedding <=> %s) AS similarity
                FROM notes
                ORDER BY embedding <=> %s
                LIMIT 5
                """,
                (pg_vector, pg_vector),
            )
            rows = cur.fetchall()
    finally:
        conn.close()

    results = [
        {"id": row[0], "content": row[1], "similarity": round(float(row[2]), 4)}
        for row in rows
    ]

    return {"results": results}
