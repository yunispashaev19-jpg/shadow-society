import type { Phase, Role } from "./engine";

export interface ReplayPlayer {
  userId: string;
  username: string;
  avatarKey: string;
  frameKey: string;
  role: Role;
  survived: boolean;
  seat: number;
}

export interface ReplayEntry {
  id: string;
  at: string;
  round: number;
  phase: Phase;
  source: "action" | "event";
  kind: string;
  actorId: string | null;
  targetId: string | null;
  message: string | null;
}

export interface MatchReplay {
  game: {
    id: string;
    round: number;
    winner: "mafia" | "town";
    startedAt: string;
    endedAt: string | null;
  };
  players: ReplayPlayer[];
  entries: ReplayEntry[];
}

/** Rebuilds eliminations as they stood immediately after the selected entry. */
export function eliminatedPlayerIds(
  entries: readonly ReplayEntry[],
  selectedIndex: number,
): Set<string> {
  const eliminated = new Set<string>();
  for (let i = 0; i <= selectedIndex; i++) {
    const entry = entries[i];
    if (
      entry?.source === "event" &&
      (entry.kind === "death" || entry.kind === "lynch") &&
      entry.targetId
    ) {
      eliminated.add(entry.targetId);
    }
  }
  return eliminated;
}
