import { describe, expect, it } from "vitest";
import { eliminatedPlayerIds, type ReplayEntry } from "./replay";

const entry = (overrides: Partial<ReplayEntry>): ReplayEntry => ({
  id: "entry",
  at: "2026-12-14T12:00:00Z",
  round: 1,
  phase: "day",
  source: "event",
  kind: "phase",
  actorId: null,
  targetId: null,
  message: null,
  ...overrides,
});

describe("match replay reconstruction", () => {
  it("shows a night elimination only after its event is reached", () => {
    const entries = [
      entry({ id: "action", source: "action", kind: "kill", phase: "night", targetId: "p2" }),
      entry({ id: "death", kind: "death", targetId: "p2" }),
    ];
    expect([...eliminatedPlayerIds(entries, 0)]).toEqual([]);
    expect([...eliminatedPlayerIds(entries, 1)]).toEqual(["p2"]);
  });

  it("tracks separate night and vote eliminations without removing them later", () => {
    const entries = [
      entry({ id: "death", kind: "death", targetId: "p2" }),
      entry({ id: "lynch", kind: "lynch", phase: "results", targetId: "p3" }),
      entry({ id: "end", kind: "end", phase: "ended" }),
    ];
    expect([...eliminatedPlayerIds(entries, 2)].sort()).toEqual(["p2", "p3"]);
  });

  it("does not treat a target of an action as eliminated", () => {
    const entries = [entry({ source: "action", kind: "heal", phase: "night", targetId: "p2" })];
    expect(eliminatedPlayerIds(entries, 0).size).toBe(0);
  });
});
