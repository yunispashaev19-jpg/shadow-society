import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="btn-3d btn-red grid size-8 place-items-center rounded-lg font-display text-sm">
        ♠
      </span>
      <span className="font-display text-xl font-black leading-none tracking-[0.12em]">MAFIA</span>
    </span>
  );
}
