// ============================================================
// app/api/notes/route.ts — POST /api/notes
// ============================================================
// This API route saves a new note to the database.
//
// Flow:
//   1. User writes a note in the browser
//   2. Browser sends the text here (POST request)
//   3. We convert the text into a vector (embedding)
//   4. We store the text + vector in PostgreSQL
//   5. We return the new note's ID

import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { generateEmbedding } from "@/lib/embeddings";

export async function POST(request: NextRequest) {
  try {
    // Parse the JSON body sent by the browser
    const body = await request.json();
    const { content } = body;

    // Validate: don't allow empty notes
    if (!content || content.trim() === "") {
      return NextResponse.json(
        { error: "Note content cannot be empty." },
        { status: 400 }
      );
    }

    // Step 1: Convert the text into a vector (embedding).
    // This is the "AI" part — the model reads the text and
    // produces 1536 numbers that capture its meaning.
    const embedding = await generateEmbedding(content.trim());

    // Step 2: Format the embedding as a pgvector string.
    // pgvector expects the format: '[0.1, 0.2, 0.3, ...]'
    const embeddingStr = `[${embedding.join(",")}]`;

    // Step 3: Insert the note and its embedding into PostgreSQL.
    // $1 = content text, $2 = embedding vector
    const result = await pool.query(
      "INSERT INTO notes (content, embedding) VALUES ($1, $2) RETURNING id",
      [content.trim(), embeddingStr]
    );

    // Return the ID of the newly created note
    return NextResponse.json({ id: result.rows[0].id });
  } catch (error) {
    console.error("Error saving note:", error);
    return NextResponse.json(
      { error: "Failed to save the note. Check your API key and database connection." },
      { status: 500 }
    );
  }
}
