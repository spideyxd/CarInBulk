/**
 * Development seed: creates demo buyers so search pages show real results.
 * Usage:  npm run db:seed
 * Safe to re-run (users are upserted by phone; duplicate active listings skipped).
 * NEVER run against production.
 */
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/server/db/schema";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

type Demo = {
  phone: string;
  name: string;
  brand: string;
  model: string;
  city: string;
  area: string;
  timeline: (typeof schema.timelineEnum.enumValues)[number];
  fuel?: (typeof schema.fuelEnum.enumValues)[number];
};

const DEMO: Demo[] = [
  { phone: "+919000000001", name: "Rahul Sharma", brand: "hyundai", model: "creta", city: "bengaluru", area: "Whitefield", timeline: "within_1_month", fuel: "petrol" },
  { phone: "+919000000002", name: "Priya Nair", brand: "hyundai", model: "creta", city: "bengaluru", area: "Koramangala", timeline: "1_to_3_months", fuel: "diesel" },
  { phone: "+919000000003", name: "Arjun Mehta", brand: "hyundai", model: "creta", city: "bengaluru", area: "Whitefield", timeline: "within_1_month" },
  { phone: "+919000000004", name: "Sneha Patil", brand: "tata", model: "nexon", city: "pune", area: "Baner", timeline: "within_1_month", fuel: "petrol" },
  { phone: "+919000000005", name: "Vikram Singh", brand: "mahindra", model: "xuv700", city: "delhi", area: "Dwarka", timeline: "1_to_3_months", fuel: "diesel" },
  { phone: "+919000000006", name: "Ananya Rao", brand: "maruti-suzuki", model: "brezza", city: "hyderabad", area: "Gachibowli", timeline: "3_plus_months" },
];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  for (const d of DEMO) {
    const [user] = await db
      .insert(schema.users)
      .values({ phone: d.phone, name: d.name })
      .onConflictDoUpdate({ target: schema.users.phone, set: { name: d.name } })
      .returning({ id: schema.users.id });

    await db
      .insert(schema.listings)
      .values({
        userId: user.id,
        brandSlug: d.brand,
        modelSlug: d.model,
        citySlug: d.city,
        area: d.area,
        timeline: d.timeline,
        fuel: d.fuel,
      })
      .onConflictDoNothing();
  }

  console.log(`Seeded ${DEMO.length} demo buyers.`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
