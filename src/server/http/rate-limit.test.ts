import { describe, expect, it } from "vitest";
import { MemoryRateLimitStore } from "./rate-limit";

describe("MemoryRateLimitStore", () => {
  it("allows up to the limit within a window, then blocks", async () => {
    const store = new MemoryRateLimitStore();
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await store.consume("k", 3, 60_000));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[3].remaining).toBe(0);
  });

  it("tracks keys independently and resets after the window", async () => {
    const store = new MemoryRateLimitStore();
    expect((await store.consume("a", 1, 1)).allowed).toBe(true);
    expect((await store.consume("b", 1, 60_000)).allowed).toBe(true);
    await new Promise((r) => setTimeout(r, 5));
    expect((await store.consume("a", 1, 1)).allowed).toBe(true);
  });
});
