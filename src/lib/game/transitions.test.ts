import { describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  game: { id: "match", phase: "day", round: 1, version: 0, settings: {}, phase_ends_at: "2000-01-01T00:00:00Z" },
  events: [] as unknown[],
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      let patch: Record<string, unknown> | undefined;
      const filters: Record<string, unknown> = {};
      const query = {
        select() { return query; },
        eq(key: string, value: unknown) { filters[key] = value; return query; },
        order() { return query; },
        update(value: Record<string, unknown>) { patch = value; return query; },
        insert(value: unknown) { store.events.push(value); return Promise.resolve({ error: null }); },
        maybeSingle() { return Promise.resolve({ data: { ...store.game }, error: null }); },
        then(resolve: (value: unknown) => unknown) {
          if (table === "games" && patch) {
            if (store.game.version !== filters["version"] || store.game.phase !== filters["phase"]) {
              return Promise.resolve({ data: [] }).then(resolve);
            }
            Object.assign(store.game, patch);
            return Promise.resolve({ data: [{ id: store.game.id }] }).then(resolve);
          }
          const data = table === "game_players"
            ? [{ user_id: "one", alive: true, left_game: false }]
            : [];
          return Promise.resolve({ data }).then(resolve);
        },
      };
      return query;
    },
  },
}));

import { advanceIfDue } from "./core.server";

describe("concurrent phase advancement", () => {
  it("changes phase once and logs one event when several players poll an expired phase", async () => {
    await Promise.all([advanceIfDue("match"), advanceIfDue("match"), advanceIfDue("match")]);
    await advanceIfDue("match");
    expect(store.game.phase).toBe("voting");
    expect(store.game.version).toBe(1);
    expect(store.events).toHaveLength(1);
  });
});