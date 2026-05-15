# Vector Search Playground

A beginner-friendly, one-page app that teaches you how AI embeddings and vector databases work — by actually using them.

![Vector Search Playground — live demo showing search results powered by Ollama + pgvector](docs/screenshots/preview.png)

You write notes, the app converts them into vectors using an AI model, stores them in PostgreSQL with pgvector, and lets you search by *meaning*, not keywords.

Works with **OpenAI** (cloud, paid) or **Ollama** (free, runs fully on your own machine).

---

## What This Project Teaches

- What a **vector** is and why it matters
- What an **embedding** is and how AI models generate them
- What **pgvector** is and how it adds vector search to PostgreSQL
- The difference between **keyword search** and **semantic (meaning-based) search**
- How to call an **embedding API** (OpenAI or Ollama) from a backend
- How to use **cosine similarity** to rank results by meaning
- How to set up a local PostgreSQL database with **Docker Compose**

---

## What is a Vector?

A **vector** is a list of numbers. For example:

```
[0.12, -0.34, 0.87, 0.01, -0.55, ...]
```

Each number is a coordinate in a high-dimensional space. Two texts with **similar meanings** end up at **nearby coordinates**. Two texts with **different meanings** end up far apart — even if they share the same words.

---

## What is an Embedding?

An **embedding** is a vector that represents the *meaning* of a piece of text. An AI model reads your text and outputs hundreds of numbers that capture what the text is *about* — not just which words it uses.

**Example:**

| Text | What the model "understands" |
|------|------------------------------|
| `"I love dogs"` | pets, animals, affection |
| `"Canines are my favorite animals"` | pets, animals, affection (very similar!) |
| `"The stock market crashed"` | finance, economics (very different) |

Even though *"I love dogs"* and *"Canines are my favorite animals"* share **zero words**, their embeddings are mathematically close because they mean the same thing.

---

## What is pgvector?

**pgvector** is a PostgreSQL extension that adds:
- A `vector(N)` column type to store embeddings
- Operators like `<=>` (cosine distance) for similarity search
- Index types like `ivfflat` for fast nearest-neighbor search

This means you get vector search *inside* the same SQL database you already know — no separate system needed.

---

## Embedding Providers

This project supports two providers. You choose via environment variables — no code changes needed.

### Option A — OpenAI (default)

Requires an API key. Fast, accurate, costs a small amount per request.

| Model | Dimensions | Notes |
|-------|-----------|-------|
| `text-embedding-3-small` | 1536 | Recommended, cheap |
| `text-embedding-ada-002` | 1536 | Older model |
| `text-embedding-3-large` | 3072 | Higher accuracy |

### Option B — Ollama (free, local)

Runs entirely on your own machine. No API key, no cost, no internet needed after the initial model download.

| Model | Dimensions | Pull command |
|-------|-----------|-------------|
| `nomic-embed-text` | 768 | `ollama pull nomic-embed-text` |
| `mxbai-embed-large` | 1024 | `ollama pull mxbai-embed-large` |
| `all-minilm` | 384 | `ollama pull all-minilm` |

> **Important:** The database schema stores vectors with a fixed dimension (e.g., `vector(1536)`). If you switch providers, the dimension changes and you must recreate the database. Instructions are in the [Ollama Setup](#ollama-setup-free--local) section.

---

## How the App Works

```
User types text
      ↓
POST /api/notes
      ↓
Embedding API (OpenAI or Ollama)  →  vector [n1, n2, n3, ...]
      ↓
INSERT INTO notes (content, embedding) VALUES (...)
      ↓
PostgreSQL + pgvector stores both the text and its vector
```

When searching:

```
User types a question
      ↓
POST /api/search
      ↓
Embedding API  →  query vector
      ↓
SELECT ... FROM notes ORDER BY embedding <=> $query_vector LIMIT 5
      ↓
pgvector returns the 5 notes whose vectors are closest
      ↓
Results shown with similarity scores
```

---

## Backends Available

This project includes two backend implementations that do exactly the same thing:

| Backend | Language | Start command | Docs |
|---------|----------|--------------|------|
| **Next.js** (default) | TypeScript | `npm run dev` | Built into the app |
| **Python / FastAPI** | Python | `uvicorn main:app --reload` | `http://localhost:8000/docs` |

Both backends expose the same two routes (`POST /api/notes`, `POST /api/search`) and work with the same PostgreSQL database.

---

## Setup — Next.js Backend (TypeScript)

### 1. Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- OpenAI API key **or** [Ollama](https://ollama.com) installed

### 2. Clone and install

```bash
git clone https://github.com/israfeelmasum/AI-Vector-Search-Playground.git
cd AI-Vector-Search-Playground
npm install
```

### 3. Environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local` — choose OpenAI or Ollama (see examples in the file).

### 4. Start the database

```bash
docker compose up -d postgres
```

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Setup — Python Backend (FastAPI)

### 1. Prerequisites

- Python 3.11+
- Docker Desktop (for the database — same container as above)

### 2. Install Python dependencies

```bash
cd python-backend
pip install -r requirements.txt
```

### 3. Environment variables

```bash
cp .env.example .env
```

Edit `.env` with your values.

### 4. Start the database (if not already running)

```bash
docker compose up -d postgres
```

### 5. Run the Python server

```bash
uvicorn main:app --reload --port 8000
```

- API: [http://localhost:8000](http://localhost:8000)
- Interactive docs: [http://localhost:8000/docs](http://localhost:8000/docs)

The Python backend exposes the same `/api/notes` and `/api/search` routes. You can point the Next.js frontend at it by setting `NEXT_PUBLIC_API_URL=http://localhost:8000` if you want to mix and match.

---

## Ollama Setup (Free & Local)

Ollama lets you run embedding models entirely on your own machine — no API key, no internet needed after the first download.

### Step 1: Install Ollama

Download from [ollama.com](https://ollama.com). It starts automatically as a background service on port 11434.

**Or** use the Docker Compose profile (no local install needed):

```bash
docker compose --profile ollama up -d
```

Then pull a model inside the container:

```bash
docker exec -it ai-vector-paly-ollama-1 ollama pull nomic-embed-text
```

### Step 2: Update your environment

In `.env.local` (Next.js) or `python-backend/.env` (Python), comment out the OpenAI block and uncomment the Ollama block:

```env
OPENAI_API_KEY=ollama
OPENAI_BASE_URL=http://localhost:11434/v1
EMBEDDING_MODEL=nomic-embed-text
```

### Step 3: Update the database dimension

`nomic-embed-text` outputs **768** dimensions, not 1536. Edit `database/init.sql`:

```sql
-- Change this line:
embedding  vector(1536),
-- To:
embedding  vector(768),
```

Then recreate the database so the column matches:

```bash
docker compose down -v
docker compose up -d postgres
```

> The `-v` flag deletes the old data volume. Any notes you saved before are gone — you are starting fresh with the new dimension.

### Step 4: Run the app

Everything else stays the same. The code automatically uses whatever `OPENAI_BASE_URL` is set — Ollama's API is 100% compatible with OpenAI's format.

---

## Environment Variables

| Variable | Description | OpenAI default | Ollama value |
|----------|-------------|----------------|--------------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/vector_playground` | same |
| `OPENAI_API_KEY` | API key | `sk-...` | `ollama` (any string) |
| `OPENAI_BASE_URL` | API base URL | `https://api.openai.com/v1` | `http://localhost:11434/v1` |
| `EMBEDDING_MODEL` | Model name | `text-embedding-3-small` | `nomic-embed-text` |

---

## API Routes

### `POST /api/notes`

**Request:**
```json
{ "content": "Dogs are loyal and love to play fetch." }
```

**Response:**
```json
{ "id": 1 }
```

### `POST /api/search`

**Request:**
```json
{ "query": "What animals make good companions?" }
```

**Response:**
```json
{
  "results": [
    { "id": 1, "content": "Dogs are loyal and love to play fetch.", "similarity": 0.87 }
  ]
}
```

---

## Database Schema

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE notes (
  id         SERIAL PRIMARY KEY,
  content    TEXT NOT NULL,
  embedding  vector(1536),   -- change to match your model's dimensions
  created_at TIMESTAMP DEFAULT NOW()
);
```

**The similarity search SQL:**

```sql
SELECT
  id,
  content,
  1 - (embedding <=> $1) AS similarity   -- 1 - distance = similarity
FROM notes
ORDER BY embedding <=> $1                -- <=> is cosine distance
LIMIT 5;
```

- `<=>` computes **cosine distance** (0 = same direction = same meaning)
- `1 - distance` converts it to **similarity** (1 = identical)

---

## Example Search Flow

Add these notes:
1. `"Dogs are loyal pets that love to play fetch."`
2. `"Cats are independent animals that groom themselves."`
3. `"Machine learning uses data to train predictive models."`
4. `"The Amazon rainforest is home to millions of species."`

Search: `"What animals are good companions?"`

Results:
1. Note 1 — similarity ~0.85 (dogs → companion animals)
2. Note 2 — similarity ~0.78 (cats → also companion animals)
3. Note 4 — similarity ~0.42 (rainforest animals, loosely related)
4. Note 3 — similarity ~0.31 (ML is unrelated)

Notes 1 and 2 ranked high even though your query didn't use the words "dog" or "cat"!

---

## Learning Exercises

1. **Add 10 diverse notes** on different topics (cooking, history, animals, tech). Search with different words and see what comes up.

2. **Compare keyword vs semantic search.** Search for `"canine companion"` — you'll find dog notes even if you never used those words. Try the same term with a SQL `LIKE` query to see the difference.

3. **Change the result limit.** In `app/api/search/route.ts` or `python-backend/main.py`, change `LIMIT 5` to `LIMIT 10`. Watch how lower-ranked results become less relevant.

4. **Print a raw embedding.** Add `console.log(embedding.slice(0, 10))` in `lib/embeddings.ts` or `print(embedding[:10])` in `main.py`. The numbers won't "look like" anything — they're just coordinates.

5. **Switch from OpenAI to Ollama.** Follow the Ollama setup steps above. Use `nomic-embed-text` for free local embeddings and notice the quality difference.

6. **Add a `tags` column.** Add `tags TEXT[]` to the table and a tag input in the UI. This teaches you how to combine SQL `WHERE tags @> '{"python"}'` with vector search — called **hybrid filtering**.

7. **Try Qdrant.** Replace the PostgreSQL calls with [Qdrant](https://qdrant.tech/)'s HTTP API. You'll see how a dedicated vector database compares to pgvector.

8. **Add PDF upload.** Accept a PDF, split it into paragraphs ("chunks"), embed each chunk, and store them. This is the foundation of **RAG (Retrieval-Augmented Generation)** — the technique behind most AI chatbots.

---

## Open-Source Vector Database Alternatives

| Database | Best for |
|----------|---------|
| **PostgreSQL + pgvector** | Beginners. SQL + vector search in one tool. Start here. |
| **[Qdrant](https://qdrant.tech/)** | Clean REST API, rich metadata filtering, easy Docker setup. |
| **[Weaviate](https://weaviate.io/)** | Hybrid search (keyword + vector), GraphQL API. |
| **[Milvus](https://milvus.io/)** | Large-scale workloads, billions of vectors. |
| **[Chroma](https://www.trychroma.com/)** | Lightweight, runs in-process, great for local RAG experiments. |
| **[FAISS](https://github.com/facebookresearch/faiss)** | Low-level library from Meta. Good for learning the math. Not a full DB. |

---

## Project Structure

```
AI-Vector-Search-Playground/
├── README.md
├── .env.example               ← copy to .env.local (OpenAI or Ollama config)
├── .gitignore
├── docker-compose.yml         ← PostgreSQL + optional Ollama
├── package.json
├── tsconfig.json
├── next.config.mjs
│
├── database/
│   └── init.sql               ← creates the notes table + index
│
├── app/                       ← Next.js frontend + API routes
│   ├── layout.tsx
│   ├── globals.css
│   ├── page.tsx               ← entire UI in one file
│   └── api/
│       ├── notes/route.ts     ← POST /api/notes
│       └── search/route.ts    ← POST /api/search
│
├── lib/                       ← shared TypeScript helpers
│   ├── db.ts                  ← PostgreSQL connection pool
│   └── embeddings.ts          ← text → vector (OpenAI or Ollama)
│
└── python-backend/            ← Python/FastAPI alternative backend
    ├── main.py                ← same two routes, same logic
    ├── requirements.txt
    └── .env.example
```

---

## Troubleshooting

**"Could not reach the server"** — Make sure `npm run dev` (or `uvicorn`) is running.

**"Embedding API error"** — Check your `OPENAI_API_KEY` and `OPENAI_BASE_URL` in `.env.local`.

**Ollama connection refused** — Make sure Ollama is running (`ollama serve` or Docker profile). Check `http://localhost:11434` in your browser — it should say "Ollama is running".

**"operator does not exist: vector <=> vector"** — The vector dimensions in your `.env` and `init.sql` don't match. Recreate the DB with the correct dimension.

**"No notes found"** — Add some notes in Section 2 first, then search.

**Index error on small datasets** — The `ivfflat` index needs ~100 rows to be effective. For learning with small data, you can remove the `CREATE INDEX` line from `init.sql` — the search still works, just without the index speedup.

---

*Happy learning! The best way to understand vector search is to use it.*
