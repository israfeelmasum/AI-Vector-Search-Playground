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
  embedding  vector(1536),   -- ← change this number to match your model
  created_at TIMESTAMP DEFAULT NOW()
);

-- Step 3: Create an index for fast similarity search.
-- "ivfflat" is an approximate nearest-neighbor index.
-- "vector_cosine_ops" = use cosine distance (best for text embeddings).
-- Note: this index only speeds things up once you have 100+ rows.
CREATE INDEX IF NOT EXISTS notes_embedding_idx
  ON notes
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
