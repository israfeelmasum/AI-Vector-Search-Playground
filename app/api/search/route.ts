// ============================================================
// app/api/search/route.ts — POST /api/search
// ============================================================
// This API route performs semantic (meaning-based) search.
//
// Flow:
//   1. User types a question in the browser
//   2. Browser sends the question here (POST request)
//   3. We convert the question into a vector (embedding)
//   4. We ask PostgreSQL: "which stored vectors are closest to this?"
//   5. We return the top 5 most similar notes with similarity scores
//
// The key insight: we never compare words — we compare VECTORS.
// Two texts can match even if they share zero words in common!

import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { generateEmbedding } from "@/lib/embeddings";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    // Validate: don't allow empty queries
    if (!query || query.trim() === "") {
      return NextResponse.json(
        { error: "Search query cannot be empty." },
        { status: 400 }
      );
    }

    // Step 1: Convert the search query into a vector.
    // This uses the SAME embedding model as when we saved the notes.
    // Using the same model is crucial — otherwise the vectors won't
    // be in the same "space" and comparisons won't make sense.
    const queryEmbedding = await generateEmbedding(query.trim());
    const embeddingStr = `[${queryEmbedding.join(",")}]`;

    // Step 2: Search PostgreSQL using cosine distance.
    //
    // The <=> operator is pgvector's cosine distance operator.
    // Cosine distance = how different two vectors point directions.
    //   distance of 0   → vectors point the same way → identical meaning
    //   distance of 1   → vectors point opposite ways → opposite meaning
    //   distance of 0.5 → somewhere in between
    //
    // We use (1 - distance) to get similarity instead:
    //   similarity of 1.0 → perfect match
    //   similarity of 0.0 → completely unrelated
    //
    // ORDER BY embedding <=> $1 sorts by most similar first.
    // LIMIT 5 returns only the top 5 results.
    // SET ivfflat.probes = 10 improves recall for small datasets.
    // The default is 1 (fast but misses results when < 100 rows exist).
    await pool.query("SET ivfflat.probes = 10");
    const result = await pool.query(
      `SELECT
        id,
        content,
        1 - (embedding <=> $1) AS similarity
      FROM notes
      ORDER BY embedding <=> $1
      LIMIT 5`,
      [embeddingStr]
    );

    return NextResponse.json({ results: result.rows });
  } catch (error) {
    console.error("Error searching notes:", error);
    return NextResponse.json(
      { error: "Search failed. Check your API key and database connection." },
      { status: 500 }
    );
  }
}
