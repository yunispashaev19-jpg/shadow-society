import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, HeartPulse, Moon, Users } from "lucide-react";

import heroTable from "@/assets/hero-table.jpg";
import { BrandMark } from "@/components/brand";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Mafia — Online Social Deduction Game" },
      {
        name: "description",
        content:
          "Play Mafia online with friends. Hidden roles, timed night and day phases, live rooms for 4 to 16 players.",
      },
      { property: "og:title", content: "Mafia — Online Social Deduction Game" },
      {
        property: "og:description",
        content:
          "Play Mafia online with friends. Hidden roles, timed night and day phases, live rooms for 4 to 16 players.",
      },
    ],
  }),
  component: Landing,
});

const ROLES = [
  { icon: Moon, name: "Mafia", body: "Wake at night, pick a target, and lie convincingly by day.", tone: "text-mafia" },
  { icon: Eye, name: "Detective", body: "Investigate one player each night and learn their allegiance.", tone: "text-detective" },
  { icon: HeartPulse, name: "Doctor", body: "Protect one player each night — including yourself.", tone: "text-doctor" },
  { icon: Users, name: "Civilian", body: "No power but your voice. Read the table and vote well.", tone: "text-civilian" },
];

function Landing() {
  const { t } = useI18n();
  const { session } = useAuth();
  const target = session ? "/dashboard" : "/auth";

  return (
    <div className="hero-surface min-h-screen">
      <header className="rule-line mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <BrandMark />
        <Link
          to={target}
          className="font-mono-label border border-border px-4 py-2 text-xs transition-colors hover:border-primary hover:text-primary"
        >
          {session ? t("nav.play") : t("nav.signIn")}
        </Link>
      </header>

      <section className="grain relative overflow-hidden">
        <img
          src={heroTable}
          alt="An empty lamp-lit table in a dark room"
          width={1920}
          height={1088}
          className="absolute inset-0 size-full object-cover opacity-40 grayscale-[35%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/20" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-24 sm:px-6 sm:py-32 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="rise-in font-mono-label flex items-center gap-3 text-xs text-primary">
              <span className="h-px w-10 bg-primary" aria-hidden />
              {t("app.tagline")}
            </p>
            <h1 className="rise-in mt-6 font-display text-6xl leading-[0.95] text-balance sm:text-8xl">
              <span className="text-gradient">{t("landing.headline")}</span>
            </h1>
            <p className="rise-in mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("landing.sub")}
            </p>
            <div className="rise-in mt-10 flex flex-col gap-3 sm:flex-row">
              <Link
                to={target}
                className="bg-primary px-8 py-3.5 text-center text-base font-semibold text-primary-foreground transition-colors hover:bg-foreground"
              >
                {t("landing.play")}
              </Link>
              <Link
                to="/how-to-play"
                className="border border-border px-8 py-3.5 text-center text-base font-medium transition-colors hover:border-foreground"
              >
                {t("landing.how")}
              </Link>
            </div>
          </div>
          <aside className="rise-in hidden self-end border-l border-accent/60 pl-6 lg:block">
            <p className="font-mono-label text-[11px] text-accent">Case file 04–16</p>
            <p className="mt-3 font-display text-3xl italic leading-snug">
              “Someone at this table is lying. By morning, one of us will be gone.”
            </p>
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid border-t border-border sm:grid-cols-3">
          {[
            { n: "01", title: t("landing.feature.roles.title"), body: t("landing.feature.roles.body") },
            { n: "02", title: t("landing.feature.live.title"), body: t("landing.feature.live.body") },
            { n: "03", title: t("landing.feature.fair.title"), body: t("landing.feature.fair.body") },
          ].map((f) => (
            <div key={f.n} className="border-b border-border py-8 sm:border-b-0 sm:border-r sm:px-6 sm:first:pl-0 sm:last:border-r-0">
              <span className="font-mono-label text-xs text-primary">{f.n}</span>
              <h2 className="mt-3 font-display text-3xl">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <p className="font-mono-label text-xs text-muted-foreground">Four roles</p>
        <h2 className="mt-2 font-display text-5xl sm:text-6xl">The table</h2>
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {ROLES.map((r) => (
            <li key={r.name} className="group grid items-baseline gap-2 py-6 sm:grid-cols-[3rem_14rem_1fr]">
              <r.icon className={`size-5 ${r.tone}`} aria-hidden />
              <h3 className={`font-display text-3xl transition-colors group-hover:${r.tone}`}>{r.name}</h3>
              <p className="text-muted-foreground">{r.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-border py-8 text-center">
        <p className="font-mono-label text-[11px] text-muted-foreground">Mafia — an original online social deduction game.</p>
      </footer>
    </div>
  );
}
