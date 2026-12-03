import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("new-player starting balance", () => {
  it("sets the database default to 10,000 coins without resetting existing balances", () => {
    const directory = new URL("../../drizzle/migrations/", import.meta.url);
    const migrations = readdirSync(directory).filter((name) => name.endsWith(".sql")).sort();
    const defaults = migrations.flatMap((name) => {
      const sql = readFileSync(new URL(name, directory), "utf8");
      return [...sql.matchAll(/ALTER\s+TABLE\s+public\.profiles\s+ALTER\s+COLUMN\s+coins\s+SET\s+DEFAULT\s+(\d+)/gi)].map((match) => Number(match[1]));
    });
    expect(defaults.at(-1)).toBe(10_000);
    const change = readFileSync(new URL("0007_new_player_starting_coins.sql", directory), "utf8");
    expect(change).not.toMatch(/\bUPDATE\s+(?:public\.)?profiles\b/i);
  });
});