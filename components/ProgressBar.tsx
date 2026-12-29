import type { Progress } from "@/types/item";

export function ProgressBar({ progress, label }: { progress: Progress; label: string }) {
  const { done, total, percent } = progress;
  return (
    <div className="flex items-center gap-3 text-xs font-normal tabular-nums text-muted">
      <div
        role="progressbar"
        aria-label={`${label} 진행률`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 flex-1 overflow-hidden bg-strong"
      >
        <div className="h-full bg-ink transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
      <span>
        {done}/{total}
      </span>
      <span className="w-9 text-right font-bold text-ink">{percent}%</span>
    </div>
  );
}
