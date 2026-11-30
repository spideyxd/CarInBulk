/**
 * Drizzle Kit configuration.
 * - `npm run db:generate` creates SQL migrations from src/server/db/schema.ts
 * - `npm run db:migrate`  applies pending migrations to DATABASE_URL
 */
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });
config();

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
});
