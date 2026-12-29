import type { Progress } from "@/types/item";

/** 한 줄 카드용. 숫자는 줄 안에, 막대는 카드 아래쪽 테두리에 그린다. 부모가 relative여야 한다. */
export function CompactProgress({ progress, label }: { progress: Progress; label: string }) {
  const { done, total, percent } = progress;
  return (
    <span
      role="progressbar"
      aria-label={`${label} 진행률`}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      title={`${done}/${total} 완료`}
      className="ml-auto shrink-0 text-xs font-bold tabular-nums text-ink"
    >
      {percent}%
      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-strong">
        <span className="block h-full bg-ink transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
}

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
