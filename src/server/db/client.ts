/**
 * PostgreSQL connection pool + Drizzle client (singleton).
 *
 * - One pool per server instance; size via DATABASE_POOL_MAX.
 * - Cached on globalThis in development so hot reloads don't leak connections.
 * - Slow queries (> SLOW_QUERY_MS) are logged with the request context so
 *   performance regressions are traceable to the exact request.
 */
import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/server/env";
import { getLogger } from "@/server/observability/logger";
import * as schema from "./schema";

const log = getLogger("db");
const SLOW_QUERY_MS = 300;

type Db = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __cibPool?: Pool; __cibDb?: Db };

function createPool(): Pool {
  const pool = new Pool({
    connectionString: env().DATABASE_URL,
    max: env().DATABASE_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  pool.on("error", (err) => log.error({ err }, "idle postgres client error"));
  return pool;
}

/** Returns the shared Drizzle client, creating the pool on first use. */
export function db(): Db {
  if (globalForDb.__cibDb) return globalForDb.__cibDb;
  const pool = globalForDb.__cibPool ?? createPool();
  const instance = drizzle(pool, {
    schema,
    logger: {
      logQuery(query) {
        log.trace({ query }, "sql");
      },
    },
  });
  globalForDb.__cibPool = pool;
  globalForDb.__cibDb = instance;
  return instance;
}

/** Times a DB operation and logs it when it is slow. */
export async function timed<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await fn();
  } finally {
    const ms = Math.round(performance.now() - start);
    if (ms > SLOW_QUERY_MS) log.warn({ label, durationMs: ms }, "slow query");
  }
}

/** Lightweight connectivity check used by /api/health. */
export async function pingDb(): Promise<boolean> {
  const pool = globalForDb.__cibPool ?? (db(), globalForDb.__cibPool!);
  const res = await pool.query("select 1 as ok");
  return res.rows[0]?.ok === 1;
}

export { schema };
