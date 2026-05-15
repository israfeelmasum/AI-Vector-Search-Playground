-- ============================================================
-- Vector Search Playground — Database Initialization
-- ============================================================
-- This file runs automatically when the Docker container starts.

-- Step 1: Enable the pgvector extension.
-- Without this, PostgreSQL has no idea what a "vector" type is.
CREATE EXTENSION IF NOT EXISTS vector;

-- Step 2: Create the notes table.
--
-- The embedding column dimension must match your embedding model:
--
--   Provider  | Model                | Dimensions
--   ----------|----------------------|------------
--   OpenAI    | text-embedding-3-small| 1536  ← default
--   OpenAI    | text-embedding-ada-002| 1536
--   Ollama    | nomic-embed-text     | 768
--   Ollama    | mxbai-embed-large    | 1024
--   Ollama    | all-minilm           | 384
--
-- Change vector(1536) below to match your chosen model,
-- then recreate the DB:  docker compose down -v && docker compose up -d

CREATE TABLE IF NOT EXISTS notes (
  id         SERIAL PRIMARY KEY,
  content    TEXT NOT NULL,
  embedding  vector(768),     -- nomic-embed-text (Ollama) = 768 dims; OpenAI text-embedding-3-small = 1536
  created_at TIMESTAMP DEFAULT NOW()
);

-- Step 3 (OPTIONAL): Add a vector index for fast search on large datasets.
--
-- For learning with < 100 notes: leave this commented out.
-- pgvector will use a sequential scan, which is perfectly fast and
-- returns CORRECT results for small datasets.
--
-- For production with 1000+ notes: uncomment to speed up searches.
-- ivfflat divides vectors into clusters (lists). During search it only
-- scans a subset of clusters (probes). More probes = more accurate but slower.
--
-- CREATE INDEX notes_embedding_idx
--   ON notes
--   USING ivfflat (embedding vector_cosine_ops)
--   WITH (lists = 100);   -- tune lists ≈ sqrt(num_rows)
