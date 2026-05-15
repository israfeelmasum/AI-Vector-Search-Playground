// ============================================================
// lib/embeddings.ts — Text → Vector Conversion
// ============================================================
// An "embedding" is a list of numbers (a vector) that represents
// the meaning of a piece of text.
//
// Two texts with similar meanings will have vectors that are
// mathematically close to each other — even if they use
// completely different words!
//
// Supported providers (set via environment variables):
//
//   OpenAI (default)
//     OPENAI_BASE_URL=https://api.openai.com/v1
//     OPENAI_API_KEY=sk-...
//     EMBEDDING_MODEL=text-embedding-3-small   ← 1536 dimensions
//
//   Ollama (free, runs locally — no API key needed)
//     OPENAI_BASE_URL=http://localhost:11434/v1
//     OPENAI_API_KEY=ollama                    ← any non-empty string
//     EMBEDDING_MODEL=nomic-embed-text         ← 768 dimensions
//
// IMPORTANT: if you switch providers the vector dimensions change.
// You must update vector(1536) in database/init.sql to match and
// recreate the database (docker compose down -v && docker compose up -d).

export async function generateEmbedding(text: string): Promise<number[]> {
  const baseUrl = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
  const model   = process.env.EMBEDDING_MODEL  ?? "text-embedding-3-small";
  const apiKey  = process.env.OPENAI_API_KEY   ?? "";

  // Both OpenAI and Ollama speak the same /embeddings API format.
  // Ollama ignores the Authorization header but requires it to be present.
  const response = await fetch(`${baseUrl}/embeddings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ input: text, model }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Embedding API error (${response.status}): ${error}`);
  }

  const data = await response.json();

  // The API returns { data: [{ embedding: [...] }] }
  // We only sent one text, so we take the first result.
  return data.data[0].embedding as number[];
}
