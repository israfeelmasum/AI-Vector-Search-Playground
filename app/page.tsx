"use client";

// ============================================================
// app/page.tsx — Vector Search Playground
// ============================================================
// This is the entire frontend. One page, three sections:
//   1. Introduction — explains the concepts
//   2. Add Note     — saves text + its embedding to the database
//   3. Search       — finds notes by meaning, not keywords
//
// "use client" means this component runs in the browser,
// which lets us use React state (useState) and event handlers.

import { useState } from "react";

// ---- Types ----
// TypeScript interfaces describe the shape of our data.

interface SearchResult {
  id: number;
  content: string;
  similarity: number; // 0.0 (unrelated) → 1.0 (identical meaning)
}

// ============================================================
// Main Page Component
// ============================================================
export default function Home() {
  // ---- State for the "Add Note" section ----
  const [noteText, setNoteText] = useState("");
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteStatus, setNoteStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // ---- State for the "Search" section ----
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(
    null
  );
  const [searchError, setSearchError] = useState<string | null>(null);

  // ----------------------------------------------------------
  // handleSaveNote — called when user clicks "Save & Embed"
  // ----------------------------------------------------------
  async function handleSaveNote() {
    if (!noteText.trim()) return;

    setNoteLoading(true);
    setNoteStatus(null);

    try {
      const response = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: noteText }),
      });

      const data = await response.json();

      if (!response.ok) {
        setNoteStatus({ type: "error", message: data.error });
      } else {
        setNoteStatus({
          type: "success",
          message: `Note saved! (ID: ${data.id}) The embedding was generated and stored in PostgreSQL.`,
        });
        setNoteText(""); // clear the textarea after saving
      }
    } catch {
      setNoteStatus({
        type: "error",
        message: "Could not reach the server. Is it running?",
      });
    } finally {
      setNoteLoading(false);
    }
  }

  // ----------------------------------------------------------
  // handleSearch — called when user clicks "Search Similar Notes"
  // ----------------------------------------------------------
  async function handleSearch() {
    if (!searchQuery.trim()) return;

    setSearchLoading(true);
    setSearchResults(null);
    setSearchError(null);

    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });

      const data = await response.json();

      if (!response.ok) {
        setSearchError(data.error);
      } else {
        setSearchResults(data.results);
      }
    } catch {
      setSearchError("Could not reach the server. Is it running?");
    } finally {
      setSearchLoading(false);
    }
  }

  // ----------------------------------------------------------
  // Helper: format similarity as a readable percentage label
  // ----------------------------------------------------------
  function similarityLabel(score: number): string {
    const pct = Math.round(score * 100);
    if (pct >= 90) return `${pct}% — Very similar`;
    if (pct >= 70) return `${pct}% — Similar`;
    if (pct >= 50) return `${pct}% — Somewhat related`;
    return `${pct}% — Loosely related`;
  }

  // ----------------------------------------------------------
  // Render
  // ----------------------------------------------------------
  return (
    <div className="page-wrapper">
      {/* ======================================================
          HEADER
      ====================================================== */}
      <header className="site-header">
        <h1>Vector Search Playground</h1>
        <p>
          Learn how AI embeddings and vector databases work — hands-on.
        </p>
      </header>

      {/* ======================================================
          SECTION 1 — Introduction
          Explains the core concepts in plain language.
      ====================================================== */}
      <section className="section">
        <span className="section-label">Section 1</span>
        <h2>What is Vector Search?</h2>

        <div className="concept-grid">
          {/* Card 1: Vector */}
          <div className="concept-card">
            <div className="icon">📐</div>
            <h3>What is a Vector?</h3>
            <p>
              A vector is just a list of numbers, like{" "}
              <code>[0.12, -0.34, 0.87, ...]</code>. Each number is a
              coordinate in a high-dimensional space. Think of it as GPS
              coordinates — but with 1,536 dimensions instead of 3.
            </p>
          </div>

          {/* Card 2: Embedding */}
          <div className="concept-card">
            <div className="icon">🧠</div>
            <h3>What is an Embedding?</h3>
            <p>
              An embedding is a vector that represents the <em>meaning</em>{" "}
              of text. An AI model reads your text and outputs ~1,536 numbers
              that capture what the text is about. Similar meanings → similar
              numbers.
            </p>
          </div>

          {/* Card 3: Vector Database */}
          <div className="concept-card">
            <div className="icon">🗄️</div>
            <h3>What is a Vector Database?</h3>
            <p>
              A regular database stores text and numbers. A vector database
              also stores vectors and can search them by <em>similarity</em>.
              Here we use PostgreSQL + pgvector, which adds vector support to
              a regular SQL database.
            </p>
          </div>

          {/* Card 4: Semantic vs Keyword */}
          <div className="concept-card">
            <div className="icon">🔍</div>
            <h3>Semantic vs Keyword Search</h3>
            <p>
              Keyword search finds exact word matches. Semantic search finds
              notes with similar <em>meaning</em>. Searching "canine pet"
              will still find a note about "dog care" — no shared words
              needed!
            </p>
          </div>
        </div>

        {/* Flow diagram showing the full pipeline */}
        <div style={{ marginTop: 24 }}>
          <p
            style={{
              fontSize: "0.82rem",
              fontWeight: 600,
              color: "var(--text-muted)",
              marginBottom: 8,
            }}
          >
            How this app works, step by step:
          </p>
          <div className="flow-diagram">
            <span className="flow-step">Your text</span>
            <span className="flow-arrow">→</span>
            <span className="flow-step">OpenAI Embeddings API</span>
            <span className="flow-arrow">→</span>
            <span className="flow-step">1,536 numbers (vector)</span>
            <span className="flow-arrow">→</span>
            <span className="flow-step">PostgreSQL + pgvector</span>
            <span className="flow-arrow">→</span>
            <span className="flow-step">Cosine similarity search</span>
            <span className="flow-arrow">→</span>
            <span className="flow-step">Ranked results</span>
          </div>
        </div>
      </section>

      {/* ======================================================
          SECTION 2 — Add Note
          User writes text → we generate an embedding → store both.
      ====================================================== */}
      <section className="section">
        <span className="section-label">Section 2</span>
        <h2>Add a Note</h2>

        <label className="field-label" htmlFor="note-input">
          Write a short note or document:
        </label>
        <textarea
          id="note-input"
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Example: Dogs are loyal pets that love to play fetch and go on walks."
          disabled={noteLoading}
        />
        <p className="field-hint">
          Behind the scenes: your text will be sent to the embedding API, which
          returns 1,536 numbers. Those numbers are stored alongside your text in
          PostgreSQL using the <code>vector(1536)</code> column type.
        </p>

        <button
          className="btn btn-primary"
          onClick={handleSaveNote}
          disabled={noteLoading || !noteText.trim()}
        >
          {noteLoading ? (
            <>
              <span className="spinner" /> Generating embedding…
            </>
          ) : (
            "Save & Embed"
          )}
        </button>

        {/* Success or error message after saving */}
        {noteStatus && (
          <div
            className={`status ${
              noteStatus.type === "success" ? "status-success" : "status-error"
            }`}
          >
            {noteStatus.type === "success" ? "✅ " : "❌ "}
            {noteStatus.message}
          </div>
        )}
      </section>

      {/* ======================================================
          SECTION 3 — Semantic Search
          User types a question → we embed it → pgvector finds closest notes.
      ====================================================== */}
      <section className="section">
        <span className="section-label">Section 3</span>
        <h2>Search by Meaning</h2>

        <label className="field-label" htmlFor="search-input">
          Ask a question or describe what you are looking for:
        </label>
        <input
          id="search-input"
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Example: What animals make good companions?"
          disabled={searchLoading}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
        />
        <p className="field-hint">
          Your query is converted into a vector, then pgvector runs:{" "}
          <code>ORDER BY embedding &lt;=&gt; $query_vector LIMIT 5</code>. The{" "}
          <code>&lt;=&gt;</code> operator is cosine distance — it measures how
          different two vectors point in direction.
        </p>

        <button
          className="btn btn-primary"
          onClick={handleSearch}
          disabled={searchLoading || !searchQuery.trim()}
        >
          {searchLoading ? (
            <>
              <span className="spinner" /> Searching…
            </>
          ) : (
            "Search Similar Notes"
          )}
        </button>

        {/* Error message */}
        {searchError && (
          <div className="status status-error">❌ {searchError}</div>
        )}

        {/* Search results */}
        {searchResults !== null && (
          <div className="results-list">
            {searchResults.length === 0 ? (
              <div className="empty-state">
                No notes found. Add some notes in Section 2 first!
              </div>
            ) : (
              searchResults.map((result, index) => (
                <div key={result.id} className="result-card">
                  <div className="result-header">
                    <span className="result-rank">
                      #{index + 1} — Note ID {result.id}
                    </span>
                    {/* Similarity score: 1.0 = identical, 0.0 = unrelated */}
                    <span className="similarity-badge">
                      {similarityLabel(result.similarity)}
                    </span>
                  </div>

                  <div className="result-content">{result.content}</div>

                  <div className="result-explanation">
                    💡 This matched because its meaning is close to your query.
                    Similarity is measured by cosine distance between the two
                    vectors in 1,536-dimensional space.
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* ======================================================
          FOOTER
      ====================================================== */}
      <footer className="site-footer">
        <p>
          Vector Search Playground — built for learning.{" "}
          <a
            href="https://github.com/pgvector/pgvector"
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--primary)" }}
          >
            pgvector on GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
