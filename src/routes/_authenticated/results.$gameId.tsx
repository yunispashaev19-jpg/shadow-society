import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coins, History, Sparkles } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ChatAnalysisPanel } from "@/components/chat-analysis-panel";
import { PlayerAvatar } from "@/components/player-avatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { ROLE_META, type Role } from "@/lib/game/engine";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/results/$gameId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Match results — Mafia" },
      { name: "description", content: "Who won, who lied, and what everyone earned." },
      { property: "og:title", content: "Match results — Mafia" },
      { property: "og:description", content: "Who won, who lied, and what everyone earned." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Results,
});

function Results() {
  const { gameId } = Route.useParams();
  const { t } = useI18n();
  const { userId, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const summary = useQuery({
    queryKey: ["results", gameId],
    queryFn: async () => {
      const [{ data: game, error: gameError }, { data: results, error: resultsError }] =
        await Promise.all([
          supabase
            .from("games")
            .select("id, winner, round, room_id, rooms!games_room_id_fkey(code)")
            .eq("id", gameId)
            .maybeSingle(),
          supabase
            .from("match_results")
            .select(
              "user_id, role, won, xp_earned, coins_earned, survived, profiles(username, avatar_key, frame_key)",
            )
            .eq("game_id", gameId),
        ]);
      if (gameError) throw gameError;
      if (resultsError) throw resultsError;
      refreshProfile();
      return { game, results: results ?? [] };
    },
  });

  const game = summary.data?.game;
  const results = summary.data?.results ?? [];
  const mine = results.find((r) => r.user_id === userId);
  const winner = game?.winner as "mafia" | "town" | null | undefined;

  if (summary.isPending)
    return (
      <AppShell>
        <p>{t("common.loading")}</p>
      </AppShell>
    );
  if (summary.isError || !game || !winner) {
    return (
      <AppShell>
        <p role="alert">{t("common.error")}</p>
      </AppShell>
    );
  }

  const mafiaWon = winner === "mafia";

  return (
    <AppShell>
      {/* The verdict: a plaque the colour of the side that took the table. */}
      <section
        className={cn(
          "plaque p-8 text-center",
          mafiaWon
            ? "outline-2 outline-mafia/45 outline-offset-2"
            : "outline-2 outline-success/35 outline-offset-2",
        )}
      >
        <p className="font-mono-label text-[11px] text-muted-foreground">{t("results.summary")}</p>
        <h1
          className={cn(
            "mt-3 font-display text-5xl leading-none sm:text-6xl",
            mafiaWon ? "text-mafia" : "text-success",
          )}
        >
          {mafiaWon ? t("results.mafiaWin") : t("results.townWin")}
        </h1>
        {mine && (
          <p className="mt-4 text-sm text-muted-foreground">
            You played as <span className="capitalize text-foreground">{mine.role}</span> and{" "}
            {mine.won ? "won" : "lost"}.
          </p>
        )}

        {mine && (
          <div className="mx-auto mt-7 grid max-w-sm grid-cols-2 gap-3">
            <div className="card-face p-4">
              <Sparkles className="mx-auto size-4 text-primary" aria-hidden />
              <div className="mt-2 font-display text-2xl tabular-nums">+{mine.xp_earned}</div>
              <div className="font-mono-label text-[10px] text-muted-foreground">
                {t("results.xp")}
              </div>
            </div>
            <div className="card-face p-4">
              <Coins className="mx-auto size-4 text-warning" aria-hidden />
              <div className="mt-2 font-display text-2xl tabular-nums">+{mine.coins_earned}</div>
              <div className="font-mono-label text-[10px] text-muted-foreground">
                {t("results.coins")}
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="px-7">
            <Link to="/replay/$gameId" params={{ gameId }}>
              <History aria-hidden />
              {t("results.replay")}
            </Link>
          </Button>
          {game?.rooms && (
            <Button
              size="lg"
              variant="secondary"
              className="btn-3d btn-felt px-7"
              onClick={() =>
                navigate({
                  to: "/room/$code",
                  params: { code: (game.rooms as { code: string }).code },
                })
              }
            >
              {t("results.again")}
            </Button>
          )}
          <Button
            size="lg"
            variant="secondary"
            className="btn-3d btn-felt px-7"
            onClick={() => navigate({ to: "/dashboard" })}
          >
            {t("nav.play")}
          </Button>
        </div>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        {results.map((r) => {
          const profile = r.profiles as {
            username: string;
            avatar_key: string;
            frame_key: string;
          } | null;
          return (
            <div key={r.user_id} className="card-face flex items-center gap-3 p-4">
              <PlayerAvatar
                name={profile?.username ?? "?"}
                avatarKey={profile?.avatar_key}
                frameKey={profile?.frame_key}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{profile?.username}</div>
                <div className={cn("text-xs capitalize", ROLE_META[r.role as Role].tokenClass)}>
                  {r.role}
                  {r.survived ? " · survived" : ""}
                </div>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold",
                  r.won ? "bg-success/20 text-success" : "bg-destructive/15 text-destructive",
                )}
              >
                {r.won ? "Win" : "Loss"}
              </span>
              <span className="shrink-0 font-mono-label text-[10px] text-muted-foreground">
                +{r.xp_earned} XP
              </span>
            </div>
          );
        })}
      </section>

      <ChatAnalysisPanel gameId={gameId} />
    </AppShell>
  );
}
