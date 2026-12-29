import { type Item, PERIODS, type Period, STATUSES, type Status } from "@/types/item";

export interface PeriodSummary {
  period: Period;
  counts: Record<Status, number>;
  total: number;
}

export function summarize(items: Item[]): PeriodSummary[] {
  return PERIODS.map((period) => {
    const own = items.filter((item) => item.period === period);
    const counts = Object.fromEntries(
      STATUSES.map((status) => [status, own.filter((item) => item.status === status).length]),
    ) as Record<Status, number>;
    return { period, counts, total: own.length };
  });
}

export interface ItemNode {
  item: Item;
  children: ItemNode[];
}

/**
 * 상위 연결대로 묶는다. 상위가 없는 항목은 맨 위에 온다.
 * status를 주면 그 상태의 항목과, 그 항목이 어디에 속하는지 보여줄 상위만 남긴다.
 */
export function buildTree(items: Item[], status: Status | null): ItemNode[] {
  const ids = new Set(items.map((item) => item.id));
  const byParent = Map.groupBy(items, ({ parentId }) => (parentId && ids.has(parentId) ? parentId : null));
  const nodesOf = (parentId: string | null): ItemNode[] =>
    (byParent.get(parentId) ?? [])
      .map((item) => ({ item, children: nodesOf(item.id) }))
      .filter(({ item, children }) => !status || item.status === status || children.length > 0);
  return nodesOf(null);
}
