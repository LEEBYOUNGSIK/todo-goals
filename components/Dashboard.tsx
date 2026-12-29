import { ItemActions } from "@/components/ItemActions";
import { ProgressBar } from "@/components/ProgressBar";
import { buildTree, type ItemNode, summarize } from "@/lib/dashboard";
import { formatPeriod } from "@/lib/dates";
import { PERIOD_LABEL, STATUS_LABEL } from "@/lib/labels";
import { calcProgress } from "@/lib/progress";
import { type Item, type Period, STATUSES, type Status } from "@/types/item";

const SECTIONS: { period: Period; title: string }[] = [
  { period: "yearly", title: "1년 목표별" },
  { period: "weekly", title: "목표에 연결되지 않은 주간계획" },
  { period: "daily", title: "주간계획에 연결되지 않은 할 일" },
];

const STATUS_STYLE: Record<Status, string> = {
  todo: "border-line-strong text-muted",
  doing: "border-ink text-ink",
  done: "border-ink bg-ink text-white",
};

interface RowActions {
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
}

interface Props extends RowActions {
  /** 날짜와 관계없는 전체 항목 */
  items: Item[];
  /** 목록에만 적용한다. 요약은 항상 전체 기준이다. */
  filter: Status | null;
}

export function Dashboard({ items, filter, ...actions }: Props) {
  const tree = buildTree(items, filter);
  return (
    <div className="space-y-8">
      <Summary items={items} />
      {tree.length === 0 && <p className="text-sm text-muted">이 상태의 항목이 없습니다.</p>}
      {SECTIONS.map(({ period, title }) => {
        const nodes = tree.filter(({ item }) => item.period === period);
        return (
          nodes.length > 0 && (
            <section key={period} aria-label={title}>
              <h2 className="mb-4 text-2xl">{title}</h2>
              <ul className="space-y-2">
                {nodes.map((node) => (
                  <li key={node.item.id} className="panel px-4 py-2 md:px-6">
                    <Row node={node} {...actions} />
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
    </div>
  );
}

function Summary({ items }: { items: Item[] }) {
  return (
    <section aria-label="전체 요약" className="panel overflow-x-auto p-6">
      <table className="w-full min-w-md text-left text-sm tabular-nums">
        <thead className="text-sm text-muted">
          <tr>
            <th className="pb-2 font-bold">기간</th>
            {STATUSES.map((status) => (
              <th key={status} className="px-3 pb-2 text-right font-bold">
                {STATUS_LABEL[status]}
              </th>
            ))}
            <th className="w-2/5 pb-2 pl-6 font-bold">완료율</th>
          </tr>
        </thead>
        <tbody>
          {summarize(items).map(({ period, counts, total }) => (
            <tr key={period} className="border-t border-line">
              <th className="py-3 font-bold whitespace-nowrap text-ink">{PERIOD_LABEL[period]}</th>
              {STATUSES.map((status) => (
                <td key={status} className="px-3 text-right">
                  {counts[status]}
                </td>
              ))}
              <td className="pl-6">
                <ProgressBar
                  progress={calcProgress(counts.done, total)}
                  label={`${PERIOD_LABEL[period]} 전체`}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Row({ node: { item, children }, onEdit, onDelete }: { node: ItemNode } & RowActions) {
  return (
    <>
      <div data-testid="dashboard-row" className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
        <span
          className={`w-16 shrink-0 border py-1 text-center text-xs font-normal tracking-[0.5px] ${STATUS_STYLE[item.status]}`}
        >
          {STATUS_LABEL[item.status]}
        </span>
        <div className="flex min-w-40 flex-1 flex-wrap items-baseline gap-x-3">
          <p className={`text-sm font-bold ${item.status === "done" ? "text-muted line-through" : "text-ink"}`}>
            {item.title}
          </p>
          <p className="text-xs text-muted">{formatPeriod(item.period, item.date)}</p>
        </div>
        {item.progress && (
          <div className="w-48">
            <ProgressBar progress={item.progress} label={item.title} />
          </div>
        )}
        <ItemActions item={item} onEdit={onEdit} onDelete={onDelete} />
      </div>
      {children.length > 0 && (
        <ul className="mb-2 ml-2 border-l border-line pl-4 sm:ml-8">
          {children.map((child) => (
            <li key={child.item.id}>
              <Row node={child} onEdit={onEdit} onDelete={onDelete} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
