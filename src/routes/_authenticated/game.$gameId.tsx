import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, HeartPulse, Moon, Skull, Sun, Users, Vote } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ChatPanel } from "@/components/chat-panel";
import { VoiceChat } from "@/components/voice-chat";
import { PlayerAvatar } from "@/components/player-avatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getGameState, submitNightAction, submitVote } from "@/lib/api.functions";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { ROLE_META, type Role } from "@/lib/game/engine";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/game/$gameId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Live match — Mafia" },
      {
        name: "description",
        content: "An active Mafia match: night actions, discussion and voting.",
      },
      { property: "og:title", content: "Live match — Mafia" },
      {
        property: "og:description",
        content: "An active Mafia match: night actions, discussion and voting.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: GamePage,
});

const ROLE_ICON: Record<Role, typeof Moon> = {
  mafia: Skull,
  detective: Eye,
  doctor: HeartPulse,
  civilian: Users,
};

const ROLE_BRIEF: Record<Role, string> = {
  mafia: "Choose a victim each night. By day, blend in.",
  detective: "Investigate one player each night to learn if they are Mafia.",
  doctor: "Protect one player each night. You may protect yourself.",
  civilian: "You have no night action. Listen, reason and vote.",
};

function GamePage() {
  const { gameId } = Route.useParams();
  const { t } = useI18n();
  const { userId } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchState = useServerFn(getGameState);
  const doNight = useServerFn(submitNightAction);
  const doVote = useServerFn(submitVote);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const state = useQuery({
    queryKey: ["game", gameId],
    // The poll doubles as the phase driver: the server advances the match when
    // the timer has expired, guarded by an optimistic lock.
    refetchInterval: 2000,
    queryFn: () => fetchState({ data: { gameId } }),
  });

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel(`game-${gameId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "games", filter: `id=eq.${gameId}` },
        () => queryClient.invalidateQueries({ queryKey: ["game", gameId] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "game_players", filter: `game_id=eq.${gameId}` },
        () => queryClient.invalidateQueries({ queryKey: ["game", gameId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId, queryClient]);

  const events = useQuery({
    queryKey: ["game-events", gameId],
    refetchInterval: 3000,
    queryFn: async () => {
      const { data } = await supabase
        .from("game_events")
        .select("id, round, phase, kind, message, created_at")
        .eq("game_id", gameId)
        .order("created_at", { ascending: false })
        .limit(40);
      return data ?? [];
    },
  });

  const s = state.data;

  useEffect(() => {
    if (s?.game.phase === "ended") {
      navigate({ to: "/results/$gameId", params: { gameId }, replace: true });
    }
  }, [s?.game.phase, gameId, navigate]);

  if (state.isLoading || !s) {
    return (
      <AppShell wide>
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      </AppShell>
    );
  }

  const phase = s.game.phase;
  const secondsLeft = Math.max(0, Math.ceil((new Date(s.game.phaseEndsAt).getTime() - now) / 1000));
  const total =
    phase === "night"
      ? s.game.settings.nightSeconds
      : phase === "day"
        ? s.game.settings.discussionSeconds
        : phase === "voting"
          ? s.game.settings.votingSeconds
          : s.game.settings.resultsSeconds;
  const pct = Math.max(0, Math.min(100, (secondsLeft / Math.max(1, total)) * 100));

  const myRole = s.me.role as Role;
  const RoleIcon = ROLE_ICON[myRole];
  const canActAtNight = phase === "night" && s.me.alive && ROLE_META[myRole].actsAtNight;
  const canVote = phase === "voting" && s.me.alive;
  const selectable = canActAtNight || canVote;

  async function pick(targetId: string | null) {
    setBusy(true);
    try {
      if (canActAtNight) await doNight({ data: { gameId, targetId } });
      else if (canVote) await doVote({ data: { gameId, targetId } });
      queryClient.invalidateQueries({ queryKey: ["game", gameId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  const phaseLabel =
    phase === "night"
      ? t("game.night")
      : phase === "day"
        ? t("game.day")
        : phase === "voting"
          ? t("game.voting")
          : t("game.results");
  const PhaseIcon = phase === "night" ? Moon : phase === "voting" ? Vote : Sun;
  const isNight = phase === "night";

  return (
    <AppShell wide>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* Dealer plaque: phase, round and the clock that runs the table. */}
          <section
            className={cn(
              "plaque relative overflow-hidden p-5 sm:p-6",
              isNight && "outline-2 outline-night/45 outline-offset-2",
              phase === "voting" && "outline-2 outline-accent/55 outline-offset-2",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid size-12 place-items-center rounded-full",
                    isNight
                      ? "chip-red text-accent-foreground"
                      : "chip-gold text-primary-foreground",
                  )}
                >
                  <PhaseIcon className="size-5" aria-hidden />
                </span>
                <div>
                  <h1 className="font-display text-3xl leading-none text-gradient sm:text-4xl">
                    {phaseLabel}
                  </h1>
                  <p className="mt-1.5 font-mono-label text-[11px] text-muted-foreground">
                    {t("game.round", { n: s.game.round })} · {s.aliveCount} {t("game.alive")}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div
                  className={cn(
                    "font-display text-5xl leading-none tabular-nums",
                    secondsLeft <= 5 ? "text-destructive" : "text-foreground",
                  )}
                >
                  {secondsLeft}
                  <span className="ml-0.5 text-xl text-muted-foreground">s</span>
                </div>
                {phase === "voting" && (
                  <p className="mt-1 font-mono-label text-[11px] text-muted-foreground">
                    {s.votedCount}/{s.aliveCount} voted
                  </p>
                )}
              </div>
            </div>
            <div
              className="mt-5 rounded-full bg-black/40 p-1 shadow-[inset_0_2px_4px_oklch(0_0_0/50%)]"
              role="progressbar"
              aria-label={t("game.phaseProgress")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pct)}
              aria-valuetext={t("game.timeLeft", { seconds: secondsLeft })}
            >
              <div
                className={cn(
                  "h-2.5 rounded-full transition-[width] duration-200 ease-linear",
                  isNight ? "bg-night" : "accent-surface",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </section>

          {/* Your card: the role you were dealt. */}
          <section className="card-face flex items-start gap-4 p-5">
            <span
              className={cn(
                "grid size-14 shrink-0 place-items-center rounded-full chip-gold",
                ROLE_META[myRole].tokenClass,
              )}
            >
              <RoleIcon
                className={cn(
                  "size-6",
                  myRole === "mafia" ? "text-mafia" : "text-primary-foreground",
                )}
                aria-hidden
              />
            </span>
            <div className="min-w-0">
              <p className="font-mono-label text-[11px] text-muted-foreground">
                {t("game.yourRole")}
              </p>
              <h2
                className={cn(
                  "font-display text-2xl capitalize leading-tight",
                  ROLE_META[myRole].tokenClass,
                )}
              >
                {myRole}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{ROLE_BRIEF[myRole]}</p>
              {!s.me.alive && (
                <p className="mt-2 text-sm text-destructive">{t("game.spectating")}</p>
              )}
            </div>
          </section>

          {/* The table: every seat is a card, playable ones lift. */}
          <section className="felt-table p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-xl sm:text-2xl">{t("game.table")}</h2>
                {selectable && !s.me.actedThisRound && (
                  <span className="rounded-full border border-primary/45 bg-primary/12 px-3 py-1 font-mono-label text-primary">
                    {phase === "night" ? t("game.act.night") : t("game.act.vote")}
                  </span>
                )}
              </div>
              {canVote && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="btn-3d btn-felt"
                  disabled={busy}
                  onClick={() => pick(null)}
                >
                  {t("game.skip")}
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {s.players.map((p, i) => {
                const isTarget = s.me.myTarget === p.userId;
                const clickable =
                  selectable &&
                  p.alive &&
                  !(canActAtNight && myRole !== "doctor" && p.userId === userId) &&
                  !(canActAtNight && myRole === "mafia" && p.role === "mafia");
                return (
                  <button
                    key={p.userId}
                    type="button"
                    disabled={!clickable || busy}
                    onClick={() => pick(p.userId)}
                    className={cn(
                      "card-face seat-lift relative flex flex-col items-center gap-2 p-4 pt-6 text-center",
                      clickable && "outline-2 outline-primary/50 outline-offset-2",
                      isTarget && "outline-3 outline-primary outline-offset-2",
                      !p.alive && "opacity-70 saturate-0",
                    )}
                  >
                    <span className="card-pip">{i + 1}</span>
                    <PlayerAvatar
                      name={p.username}
                      avatarKey={p.avatarKey}
                      frameKey={p.frameKey}
                      size="lg"
                      dimmed={!p.alive}
                    />
                    <span className="w-full truncate text-sm font-semibold">{p.username}</span>
                    {p.role ? (
                      <span
                        className={cn("text-xs capitalize", ROLE_META[p.role as Role].tokenClass)}
                      >
                        {p.role}
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          p.alive
                            ? "bg-success/15 text-success"
                            : "bg-destructive/15 text-destructive",
                        )}
                      >
                        {p.alive ? t("game.alive") : t("game.dead")}
                      </span>
                    )}
                    {phase === "voting" && !s.game.settings.anonymousVoting && p.votes > 0 && (
                      <span className="chip-gold mt-1 grid size-7 place-items-center rounded-full text-xs font-extrabold text-primary-foreground">
                        {p.votes}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {selectable && s.me.actedThisRound && (
              <p className="mt-4 text-center text-sm text-muted-foreground">
                {t("game.waitOthers")}
              </p>
            )}
          </section>

          <section className="plaque p-5">
            <h2 className="font-display text-lg">{t("game.log")}</h2>
            <div className="gold-rule mt-3" />
            <ul className="mt-3 space-y-2 text-sm">
              {(events.data ?? []).map((e) => (
                <li key={e.id} className="flex gap-3 text-muted-foreground">
                  <span className="shrink-0 rounded bg-black/25 px-1.5 py-0.5 font-mono-label text-[10px] text-primary/80">
                    R{e.round}
                  </span>
                  <span>{e.message}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          {userId && phase !== "ended" && (
            <VoiceChat
              gameId={gameId}
              userId={userId}
              peerIds={s.players.map((p) => p.userId)}
              canSpeak={s.me.alive && (phase !== "night" || myRole === "mafia")}
              listeners={
                phase === "night"
                  ? s.players
                      .filter((p) => p.role === "mafia" && p.userId !== userId)
                      .map((p) => p.userId)
                  : null
              }
              statusHint={s.me.alive ? "The town is asleep" : "Eliminated players can listen only"}
            />
          )}
          <ChatPanel
            roomId={s.game.roomId}
            gameId={gameId}
            disabled={phase === "night" && myRole !== "mafia" && s.me.alive}
            disabledHint="The town is asleep"
            className="h-[60vh] lg:h-[calc(100vh-16rem)]"
          />
        </div>
      </div>
    </AppShell>
  );
}
