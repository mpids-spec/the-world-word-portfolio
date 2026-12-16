#!/usr/bin/env node
/**
 * Applies one SQL migration to the Supabase database in SUPABASE_DB_URL
 * (from .env.local), inside a transaction, then reloads the API schema cache.
 *
 *   npm run db:apply -- 20261119000700_comments.sql
 *   npm run db:status
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const envFile = path.join(root, ".env.local");
const env = Object.fromEntries(
  fs
    .readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
if (!env.SUPABASE_DB_URL) {
  console.error("SUPABASE_DB_URL is empty in .env.local (Supabase → Connect → Direct → Session pooler).");
  process.exit(1);
}

const client = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
await client.connect();

const arg = process.argv[2];
try {
  if (!arg || arg === "--status") {
    const tables = await client.query(
      "select table_name from information_schema.tables where table_schema = 'public' order by 1",
    );
    const counts = await client.query(
      "select (select count(*) from issues)::int issues, (select count(*) from applications)::int applications",
    );
    console.log("tables:", tables.rows.map((r) => r.table_name).join(", "));
    console.log("rows:", counts.rows[0]);
  } else {
    const file = path.join(root, "supabase", "migrations", path.basename(arg));
    const sql = fs.readFileSync(file, "utf8");
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("commit");
      console.log("APPLIED", path.basename(file));
    } catch (err) {
      await client.query("rollback");
      console.error("ERROR", path.basename(file), "-", err.message);
      process.exitCode = 1;
    }
    await client.query("notify pgrst, 'reload schema'");
  }
} finally {
  await client.end();
}
