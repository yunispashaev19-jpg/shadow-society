import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Coins, Gamepad2, LayoutGrid, LogOut, Settings, ShoppingBag, Trophy, User, Users } from "lucide-react";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand";
import { PlayerAvatar } from "@/components/player-avatar";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { levelProgress } from "@/lib/game/engine";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", icon: Gamepad2, key: "nav.play" },
  { to: "/rooms", icon: LayoutGrid, key: "nav.rooms" },
  { to: "/leaderboard", icon: Trophy, key: "nav.leaderboard" },
  { to: "/shop", icon: ShoppingBag, key: "nav.shop" },
  { to: "/profile", icon: User, key: "nav.profile" },
  { to: "/friends", icon: Users, key: "nav.friends" },
] as const;

export function AppShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const progress = levelProgress(profile?.xp ?? 0);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="hero-surface min-h-screen">
      <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
        <div
          className={cn(
            "mx-auto flex h-16 items-center gap-4 px-4 sm:px-6",
            wide ? "max-w-[1600px]" : "max-w-6xl",
          )}
        >
          <Link to="/dashboard" className="shrink-0">
            <BrandMark />
          </Link>

          <nav className="ml-4 hidden items-center gap-1 xl:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-xl px-3 py-2 font-display text-sm font-semibold text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                activeProps={{ className: "btn-3d btn-felt text-foreground" }}
              >
                {t(item.key)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden items-center gap-1.5 btn-3d btn-felt px-3 py-1.5 text-sm sm:inline-flex">
              <Coins className="size-4 text-warning" aria-hidden />
              {profile?.coins ?? 0}
            </span>
            <Link to="/settings" aria-label={t("nav.settings")} className="hidden sm:block">
              <Settings className="size-5 text-muted-foreground transition-colors hover:text-foreground" />
            </Link>
            <button onClick={signOut} aria-label={t("nav.signOut")} className="hidden sm:block">
              <LogOut className="size-5 text-muted-foreground transition-colors hover:text-foreground" />
            </button>
            <Link to="/profile" className="flex items-center gap-2">
              <div className="hidden text-right leading-tight sm:block">
                <div className="text-sm font-semibold">{profile?.username ?? "…"}</div>
                <div className="text-[11px] text-muted-foreground">
                  {t("profile.level")} {progress.level}
                </div>
              </div>
              <PlayerAvatar
                name={profile?.username ?? "?"}
                avatarKey={profile?.avatar_key}
                frameKey={profile?.frame_key}
                size="sm"
              />
            </Link>
          </div>
        </div>
      </header>

      <main
        className={cn(
          "mx-auto w-full px-4 pb-28 pt-6 sm:px-6 xl:pb-12",
          wide ? "max-w-[1600px]" : "max-w-6xl",
        )}
      >
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6 xl:hidden">
        <div className="bottom-dock mx-auto grid max-w-2xl grid-cols-6 gap-1 p-1.5 sm:gap-2 sm:p-2">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="dock-item flex min-h-14 min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl px-0.5 py-2 text-[10px] font-bold leading-tight sm:min-h-16 sm:text-xs"
              activeProps={{ "aria-current": "page" }}
            >
              <item.icon className="size-[22px] shrink-0" strokeWidth={2} aria-hidden />
              <span className="max-w-full">{t(item.key)}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
