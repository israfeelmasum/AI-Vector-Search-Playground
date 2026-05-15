// ============================================================
// lib/db.ts — PostgreSQL Connection Pool
// ============================================================
// A "pool" keeps a set of open database connections ready to use.
// Instead of opening a new connection for every request (slow!),
// the pool reuses existing ones.
//
// We use the "pg" library (node-postgres) to talk to PostgreSQL.

import { Pool } from "pg";

// Create the pool using the DATABASE_URL from your .env.local file.
// The URL contains: host, port, database name, username, and password.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export default pool;
