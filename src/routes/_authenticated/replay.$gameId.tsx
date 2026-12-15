import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Flag,
  HeartPulse,
  History,
  Moon,
  Pause,
  Play,
  Skull,
  Sun,
  Vote,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { PlayerAvatar } from "@/components/player-avatar";
import { Button } from "@/components/ui/button";
import { getMatchReplay } from "@/lib/api.functions";
import { useI18n } from "@/lib/i18n";
import { eliminatedPlayerIds, type ReplayEntry } from "@/lib/game/replay";
import { ROLE_META, type Phase } from "@/lib/game/engine";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/replay/$gameId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Match replay — Mafia" },
      {
        name: "description",
        content: "Replay the actions, votes and turning points of a completed Mafia match.",
      },
      { property: "og:title", content: "Match replay — Mafia" },
      {
        property: "og:description",
        content: "Replay the actions, votes and turning points of a completed Mafia match.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReplayPage,
});

function EntryIcon({ entry }: { entry: ReplayEntry }) {
  const className = "size-5";
  if (entry.kind === "kill" || entry.kind === "death")
    return <Skull className={className} aria-hidden />;
  if (entry.kind === "heal") return <HeartPulse className={className} aria-hidden />;
  if (entry.kind === "investigate" || entry.kind === "investigation") {
    return <Eye className={className} aria-hidden />;
  }
  if (entry.kind === "vote" || entry.kind === "lynch")
    return <Vote className={className} aria-hidden />;
  if (entry.kind === "end") return <Flag className={className} aria-hidden />;
  if (entry.phase === "night") return <Moon className={className} aria-hidden />;
  return <Sun className={className} aria-hidden />;
}

function ReplayPage() {
  const { gameId } = Route.useParams();
  const { t } = useI18n();
  const fetchReplay = useServerFn(getMatchReplay);
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);

  const replay = useQuery({
    queryKey: ["match-replay", gameId],
    queryFn: () => fetchReplay({ data: { gameId } }),
    staleTime: Infinity,
  });
  const entries = replay.data?.entries ?? [];
  const currentIndex = Math.min(selected, Math.max(0, entries.length - 1));
  const current = entries[currentIndex] ?? null;

  useEffect(() => {
    if (!playing || entries.length === 0) return;
    if (currentIndex >= entries.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setSelected((index) => index + 1), 1600);
    return () => window.clearTimeout(timer);
  }, [playing, currentIndex, entries.length]);

  if (replay.isPending) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      </AppShell>
    );
  }

  if (replay.isError || !replay.data) {
    return (
      <AppShell>
        <div className="plaque p-8 text-center" role="alert">
          <h1 className="font-display text-2xl">{t("replay.unavailable")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("replay.unavailableBody")}</p>
          <Button asChild className="mt-5">
            <Link to="/results/$gameId" params={{ gameId }}>
              {t("replay.back")}
            </Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const players = replay.data.players;
  const playerById = new Map(players.map((player) => [player.userId, player]));
  const eliminated = eliminatedPlayerIds(entries, currentIndex);

  const phaseLabel = (phase: Phase) => {
    if (phase === "night") return t("game.night");
    if (phase === "day") return t("game.day");
    if (phase === "voting") return t("game.voting");
    if (phase === "results") return t("game.results");
    return t("game.ended");
  };

  const describe = (entry: ReplayEntry) => {
    const actor = entry.actorId
      ? (playerById.get(entry.actorId)?.username ?? t("replay.unknown"))
      : "";
    const target = entry.targetId
      ? (playerById.get(entry.targetId)?.username ?? t("replay.unknown"))
      : "";
    if (entry.source === "event") return entry.message ?? t("replay.phaseEvent");
    if (entry.kind === "kill") return t("replay.action.kill", { actor, target });
    if (entry.kind === "heal") return t("replay.action.heal", { actor, target });
    if (entry.kind === "investigate") return t("replay.action.investigate", { actor, target });
    if (entry.kind === "vote") {
      return entry.targetId
        ? t("replay.action.vote", { actor, target })
        : t("replay.action.abstain", { actor });
    }
    return t("replay.phaseEvent");
  };

  function togglePlayback() {
    if (entries.length === 0) return;
    if (!playing && currentIndex >= entries.length - 1) setSelected(0);
    setPlaying((value) => !value);
  }

  return (
    <AppShell wide>
      <section className="plaque flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="font-mono-label text-[11px] text-primary">{t("replay.eyebrow")}</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl">{t("replay.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {replay.data.game.winner === "mafia" ? t("results.mafiaWin") : t("results.townWin")}
            {" · "}
            {t("game.round", { n: replay.data.game.round })}
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/results/$gameId" params={{ gameId }}>
            <ArrowLeft aria-hidden />
            {t("replay.back")}
          </Link>
        </Button>
      </section>

      {current ? (
        <>
          <section className="card-face mt-5 p-5 sm:p-7" aria-live="polite" aria-atomic="true">
            <div className="flex items-start gap-4">
              <span className="chip-gold grid size-12 shrink-0 place-items-center rounded-full text-primary-foreground">
                <EntryIcon entry={current} />
              </span>
              <div className="min-w-0">
                <p className="font-mono-label text-[11px] text-muted-foreground">
                  {t("game.round", { n: current.round })} · {phaseLabel(current.phase)} ·{" "}
                  {new Date(current.at).toLocaleTimeString()}
                </p>
                <h2 className="mt-2 font-display text-2xl leading-tight sm:text-3xl">
                  {describe(current)}
                </h2>
              </div>
            </div>
          </section>

          <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_360px]">
            <section className="felt-table p-4 sm:p-5">
              <h2 className="font-display text-xl">{t("replay.table")}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{t("replay.tableHint")}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {players.map((player) => {
                  const isEliminated = eliminated.has(player.userId);
                  const isActor = current.actorId === player.userId;
                  const isTarget = current.targetId === player.userId;
                  return (
                    <div
                      key={player.userId}
                      className={cn(
                        "card-face relative flex flex-col items-center gap-2 p-4 pt-6 text-center",
                        isActor && "outline-2 outline-primary outline-offset-2",
                        isTarget && "outline-2 outline-accent outline-offset-2",
                        isEliminated && "opacity-55 saturate-0",
                      )}
                    >
                      <PlayerAvatar
                        name={player.username}
                        avatarKey={player.avatarKey}
                        frameKey={player.frameKey}
                        dimmed={isEliminated}
                      />
                      <span className="w-full truncate text-sm font-semibold">
                        {player.username}
                      </span>
                      <span className={cn("text-xs capitalize", ROLE_META[player.role].tokenClass)}>
                        {player.role}
                      </span>
                      <span className="font-mono-label text-[10px] text-muted-foreground">
                        {isEliminated ? t("game.dead") : t("game.alive")}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="plaque max-h-[540px] overflow-y-auto p-4">
              <h2 className="font-display text-xl">{t("replay.timeline")}</h2>
              <ol className="mt-3 space-y-1.5">
                {entries.map((entry, index) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      aria-current={index === currentIndex ? "step" : undefined}
                      onClick={() => {
                        setPlaying(false);
                        setSelected(index);
                      }}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2",
                        index === currentIndex
                          ? "bg-surface-2 text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      <span className="mt-0.5 shrink-0 text-primary">
                        <EntryIcon entry={entry} />
                      </span>
                      <span>
                        <span className="block font-mono-label text-[10px] text-primary/80">
                          R{entry.round} · {phaseLabel(entry.phase)}
                        </span>
                        <span className="mt-0.5 block">{describe(entry)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <section className="plaque mt-5 p-4 sm:p-5" aria-label={t("replay.controls")}>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={t("replay.previous")}
                  disabled={currentIndex === 0}
                  onClick={() => {
                    setPlaying(false);
                    setSelected((index) => Math.max(0, index - 1));
                  }}
                >
                  <ArrowLeft />
                </Button>
                <Button
                  onClick={togglePlayback}
                  aria-label={playing ? t("replay.pause") : t("replay.play")}
                >
                  {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
                  {playing ? t("replay.pause") : t("replay.play")}
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={t("replay.next")}
                  disabled={currentIndex >= entries.length - 1}
                  onClick={() => {
                    setPlaying(false);
                    setSelected((index) => Math.min(entries.length - 1, index + 1));
                  }}
                >
                  <ArrowRight />
                </Button>
              </div>
              <span className="font-mono-label text-[11px] text-muted-foreground">
                {t("replay.step", { current: currentIndex + 1, total: entries.length })}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={entries.length - 1}
              value={currentIndex}
              aria-label={t("replay.seek")}
              onChange={(event) => {
                setPlaying(false);
                setSelected(Number(event.target.value));
              }}
              className="mt-4 w-full accent-[var(--primary)]"
            />
          </section>
        </>
      ) : (
        <section className="plaque mt-5 p-8 text-center">
          <History className="mx-auto size-7 text-primary" aria-hidden />
          <h2 className="mt-3 font-display text-xl">{t("replay.empty")}</h2>
        </section>
      )}
    </AppShell>
  );
}
