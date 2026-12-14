import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Crown, LogOut, Share2 } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ChatPanel } from "@/components/chat-panel";
import { PlayerAvatar } from "@/components/player-avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { joinRoom, leaveRoom, setReady, startGame, updateRoomSettings } from "@/lib/api.functions";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { MIN_PLAYERS, maxMafiaFor, normalizeSettings } from "@/lib/game/engine";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/room/$code")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Room — Mafia" },
      { name: "description", content: "Your Mafia table: players, settings and the start button." },
      { property: "og:title", content: "Room — Mafia" },
      {
        property: "og:description",
        content: "Your Mafia table: players, settings and the start button.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RoomPage,
});

function RoomPage() {
  const { code } = Route.useParams();
  const { t } = useI18n();
  const { userId } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const doReady = useServerFn(setReady);
  const doJoin = useServerFn(joinRoom);
  const doLeave = useServerFn(leaveRoom);
  const doStart = useServerFn(startGame);
  const doSettings = useServerFn(updateRoomSettings);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const room = useQuery({
    queryKey: ["room", code],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data } = await supabase
        .from("rooms")
        .select(
          "id, code, name, host_id, is_private, status, max_players, settings, current_game_id, room_players(user_id, seat, is_ready, profiles(username, avatar_key, frame_key, level))",
        )
        .eq("code", code.toUpperCase())
        .maybeSingle();
      return data;
    },
  });

  const data = room.data;
  const roomId = data?.id;

  useEffect(() => {
    if (!roomId) return;
    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        (payload) => {
          // Turning a room private issues a new code — follow it so nobody gets stranded.
          const next = (payload.new as { code?: string } | null)?.code;
          if (next && next !== code.toUpperCase()) {
            navigate({ to: "/room/$code", params: { code: next }, replace: true });
            return;
          }
          queryClient.invalidateQueries({ queryKey: ["room", code] });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "room_players", filter: `room_id=eq.${roomId}` },
        () => queryClient.invalidateQueries({ queryKey: ["room", code] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, code, queryClient, navigate]);

  // Opening a shared room link seats you at the table (the server still
  // enforces capacity, room status and privacy).
  const seated = Boolean(
    userId && (data?.room_players as PlayerRow[] | undefined)?.some((p) => p.user_id === userId),
  );
  const [joinError, setJoinError] = useState<string | null>(null);
  const joining = useRef(false);
  useEffect(() => {
    // Private rooms stay hidden until you're seated, so a missing row means "try to join".
    if (room.isLoading || seated || joining.current || joinError) return;
    if (data && data.status !== "lobby") return;
    joining.current = true;
    doJoin({ data: { code: code.toUpperCase() } })
      .then(() => queryClient.invalidateQueries({ queryKey: ["room", code] }))
      .catch((err: unknown) =>
        setJoinError(err instanceof Error ? err.message : "Could not join this room."),
      )
      .finally(() => {
        joining.current = false;
      });
  }, [data, room.isLoading, seated, code, joinError, doJoin, queryClient]);

  // Reconnect / auto-follow: when the room enters a match, everyone joins it.
  useEffect(() => {
    if (data?.status === "in_game" && data.current_game_id && seated) {
      navigate({ to: "/game/$gameId", params: { gameId: data.current_game_id } });
    }
  }, [data?.status, data?.current_game_id, seated, navigate]);

  if (room.isLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      </AppShell>
    );
  }

  if (!data || joinError) {
    return (
      <AppShell>
        <div className="plaque p-8 text-center">
          <h1 className="font-display text-2xl">{joinError ?? "Room not found"}</h1>
          <Button className="btn-3d btn-gold mt-4" onClick={() => navigate({ to: "/rooms" })}>
            Browse rooms
          </Button>
        </div>
      </AppShell>
    );
  }

  const players = [...(data.room_players as PlayerRow[])].sort((a, b) => a.seat - b.seat);
  const isHost = data.host_id === userId;
  const me = players.find((p) => p.user_id === userId);
  const settings = normalizeSettings(data.settings, Math.max(players.length, MIN_PLAYERS));
  const enoughPlayers = players.length >= MIN_PLAYERS;
  const allReady = players.every((p) => p.is_ready || p.user_id === data.host_id);

  async function guard(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      queryClient.invalidateQueries({ queryKey: ["room", code] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  async function shareInvite() {
    if (!data) return;
    const url = `${window.location.origin}/room/${data.code}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: data.name,
          text: t("room.inviteText", { code: data.code }),
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success(t("room.inviteCopied"));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      toast.error(t("room.shareError"));
    }
  }

  return (
    <AppShell wide>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* Table marquee: name, seats and the code that gets people in. */}
          <div className="plaque flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <h1 className="font-display text-3xl leading-none">{data.name}</h1>
              <p className="mt-2 font-mono-label text-[11px] text-muted-foreground">
                {players.length}/{data.max_players} {t("rooms.players")} ·{" "}
                {data.is_private ? "Private" : "Public"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={shareInvite}>
                <Share2 aria-hidden />
                {t("room.share")}
              </Button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(data.code);
                  setCopied(true);
                  toast.success(t("room.copied"));
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="card-face flex items-center gap-3 px-4 py-2.5 font-mono text-lg tracking-[0.3em] text-primary transition-transform hover:-translate-y-0.5"
                aria-label={t("room.copy")}
              >
                {data.code}
                {copied ? (
                  <Check className="size-4 text-success" />
                ) : (
                  <Copy className="size-4 text-muted-foreground" />
                )}
              </button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("room.leave")}
                disabled={busy}
                onClick={() =>
                  guard(async () => {
                    await doLeave({ data: { roomId: data.id } });
                    navigate({ to: "/rooms" });
                  })
                }
              >
                <LogOut className="size-5" />
              </Button>
            </div>
          </div>

          {/* Seats: dealt cards plus the empty ones still waiting. */}
          <div className="felt-table p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {players.map((p, i) => (
                <div
                  key={p.user_id}
                  className="card-face relative flex min-h-36 flex-col items-center justify-center gap-2 p-4 pt-6 text-center"
                >
                  <span className="card-pip">{i + 1}</span>
                  <PlayerAvatar
                    name={p.profiles?.username ?? "?"}
                    avatarKey={p.profiles?.avatar_key}
                    frameKey={p.profiles?.frame_key}
                  />
                  <div className="w-full min-w-0">
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="truncate font-semibold">{p.profiles?.username}</span>
                      {p.user_id === data.host_id && (
                        <Crown
                          className="size-3.5 shrink-0 text-warning"
                          aria-label={t("room.host")}
                        />
                      )}
                    </div>
                    <span className="font-mono-label text-[10px] text-muted-foreground">
                      {t("profile.level")} {p.profiles?.level ?? 1}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold",
                      p.is_ready || p.user_id === data.host_id
                        ? "bg-success/20 text-success shadow-[inset_0_1px_0_oklch(1_0_0/20%)]"
                        : "bg-black/30 text-muted-foreground",
                    )}
                  >
                    {p.is_ready || p.user_id === data.host_id
                      ? t("room.ready")
                      : t("room.notReady")}
                  </span>
                </div>
              ))}
              {Array.from({ length: Math.max(0, data.max_players - players.length) }).map(
                (_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="seat-empty flex min-h-36 items-center justify-center text-sm font-semibold text-muted-foreground/70"
                  >
                    {t("room.emptySeat")}
                  </div>
                ),
              )}
            </div>
          </div>

          {/* House rules. */}
          <div className="plaque p-5">
            <h2 className="font-display text-xl">{t("room.settings")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {isHost ? "Only you can change these." : "Set by the host."}
            </p>
            <div className="gold-rule mt-4" />

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <SettingSlider
                label="Mafia"
                value={settings.mafiaCount}
                min={1}
                max={maxMafiaFor(Math.max(players.length, MIN_PLAYERS))}
                disabled={!isHost || busy}
                onCommit={(v) =>
                  guard(() =>
                    doSettings({ data: { roomId: data.id, settings: { mafiaCount: v } } }),
                  )
                }
              />
              <SettingSlider
                label="Night seconds"
                value={settings.nightSeconds}
                min={15}
                max={120}
                step={5}
                disabled={!isHost || busy}
                onCommit={(v) =>
                  guard(() =>
                    doSettings({ data: { roomId: data.id, settings: { nightSeconds: v } } }),
                  )
                }
              />
              <SettingSlider
                label="Discussion seconds"
                value={settings.discussionSeconds}
                min={30}
                max={300}
                step={10}
                disabled={!isHost || busy}
                onCommit={(v) =>
                  guard(() =>
                    doSettings({ data: { roomId: data.id, settings: { discussionSeconds: v } } }),
                  )
                }
              />
              <SettingSlider
                label="Voting seconds"
                value={settings.votingSeconds}
                min={20}
                max={180}
                step={5}
                disabled={!isHost || busy}
                onCommit={(v) =>
                  guard(() =>
                    doSettings({ data: { roomId: data.id, settings: { votingSeconds: v } } }),
                  )
                }
              />
            </div>

            <div className="mt-5 space-y-2">
              <Label htmlFor="stake" className="flex justify-between">
                <span>Stake per player</span>
                <span className="text-muted-foreground">
                  Pot: {(settings.stakeCoins * Math.max(players.length, 1)).toLocaleString()}
                </span>
              </Label>
              <select
                id="stake"
                className="card-face h-11 w-full bg-transparent px-3 text-sm disabled:opacity-50"
                value={settings.stakeCoins}
                disabled={!isHost || busy}
                onChange={(e) =>
                  guard(() =>
                    doSettings({
                      data: { roomId: data.id, settings: { stakeCoins: Number(e.target.value) } },
                    }),
                  )
                }
              >
                {STAKE_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {v.toLocaleString()} coins
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Winners split the pot evenly.</p>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Toggle
                id="detective"
                label="Detective"
                checked={settings.detective}
                disabled={!isHost || busy}
                onChange={(v) =>
                  guard(() => doSettings({ data: { roomId: data.id, settings: { detective: v } } }))
                }
              />
              <Toggle
                id="doctor"
                label="Doctor"
                checked={settings.doctor}
                disabled={!isHost || busy}
                onChange={(v) =>
                  guard(() => doSettings({ data: { roomId: data.id, settings: { doctor: v } } }))
                }
              />
              <Toggle
                id="anon"
                label="Anonymous voting"
                checked={settings.anonymousVoting}
                disabled={!isHost || busy}
                onChange={(v) =>
                  guard(() =>
                    doSettings({ data: { roomId: data.id, settings: { anonymousVoting: v } } }),
                  )
                }
              />
              <Toggle
                id="private"
                label="Private room"
                checked={data.is_private}
                disabled={!isHost || busy}
                onChange={(v) =>
                  guard(async () => {
                    const res = await doSettings({ data: { roomId: data.id, isPrivate: v } });
                    if (res.code !== data.code) {
                      navigate({ to: "/room/$code", params: { code: res.code }, replace: true });
                    }
                  })
                }
              />
            </div>
          </div>

          {/* The deal button. */}
          <div className="plaque flex flex-wrap items-center justify-between gap-3 p-5">
            {isHost ? (
              <>
                <p className="text-sm text-muted-foreground">
                  {!enoughPlayers
                    ? t("room.needPlayers", { n: MIN_PLAYERS })
                    : !allReady
                      ? "Waiting for everyone to be ready"
                      : "Everyone is ready."}
                </p>
                <Button
                  size="lg"
                  variant="secondary"
                  className="btn-3d btn-gold px-8 text-base disabled:opacity-50"
                  disabled={busy || !enoughPlayers || !allReady}
                  onClick={() =>
                    guard(async () => {
                      const res = (await doStart({ data: { roomId: data.id } })) as {
                        gameId: string | null;
                      };
                      if (res.gameId)
                        navigate({ to: "/game/$gameId", params: { gameId: res.gameId } });
                    })
                  }
                >
                  {t("room.start")}
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">{t("room.waiting")}</p>
                <Button
                  size="lg"
                  variant="secondary"
                  className={cn("btn-3d px-8 text-base", me?.is_ready ? "btn-felt" : "btn-gold")}
                  disabled={busy}
                  onClick={() =>
                    guard(() => doReady({ data: { roomId: data.id, ready: !me?.is_ready } }))
                  }
                >
                  {me?.is_ready ? t("room.notReady") : t("room.ready")}
                </Button>
              </>
            )}
          </div>
        </div>

        <ChatPanel
          roomId={data.id}
          className="h-[60vh] lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)]"
        />
      </div>
    </AppShell>
  );
}

interface PlayerRow {
  user_id: string;
  seat: number;
  is_ready: boolean;
  profiles: { username: string; avatar_key: string; frame_key: string; level: number } | null;
}

const STAKE_OPTIONS = [
  1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 25_000_000,
  50_000_000,
];

function SettingSlider({
  label,
  value,
  min,
  max,
  step = 1,
  disabled,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onCommit: (value: number) => void;
}) {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  const id = `setting-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="card-face space-y-2 p-3.5">
      <Label htmlFor={id} className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-mono-label text-xs text-primary">{local}</span>
      </Label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={local}
        disabled={disabled}
        onChange={(e) => setLocal(Number(e.target.value))}
        onPointerUp={() => local !== value && onCommit(local)}
        onKeyUp={() => local !== value && onCommit(local)}
        className="w-full accent-[var(--primary)] disabled:opacity-50"
      />
    </div>
  );
}

function Toggle({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="card-face flex items-center justify-between px-3.5 py-3">
      <Label htmlFor={id}>{label}</Label>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  );
}
