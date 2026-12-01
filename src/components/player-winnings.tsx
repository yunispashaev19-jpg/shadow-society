import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

/** All-time and current-season (calendar month, UTC) pot winnings for any player. */
export function PlayerWinnings({ playerId, compact = false }: { playerId: string; compact?: boolean }) {
  const { t } = useI18n();
  const q = useQuery({
    queryKey: ["winnings", playerId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("player_winnings", { _player: playerId });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });
  const all = Number(q.data?.all_time ?? 0).toLocaleString();
  const season = Number(q.data?.season ?? 0).toLocaleString();
  const seasonName = q.data ? new Date(q.data.season_start).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" }) : "";
  if (compact) {
    return <p className="font-mono-label text-[11px] text-muted-foreground">{t("winnings.season")} {season} · {t("winnings.allTime")} {all}</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="panel p-4">
        <div className="font-mono-label text-[11px] text-muted-foreground">{t("winnings.allTime")}</div>
        <div className="mt-1 font-display text-3xl">{all}</div>
      </div>
      <div className="panel p-4">
        <div className="font-mono-label text-[11px] text-muted-foreground">{t("winnings.season")} · {seasonName}</div>
        <div className="mt-1 font-display text-3xl text-primary">{season}</div>
      </div>
    </div>
  );
}
