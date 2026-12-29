import type { Item, Status } from "@/types/item";

/** 항목을 status 컬럼의 beforeId 앞에 놓는다. beforeId가 null이면 컬럼 맨 뒤에 놓는다. */
export function placeItem(items: Item[], id: string, status: Status, beforeId: string | null): Item[] {
  const item = items.find((other) => other.id === id);
  if (!item) return items;
  const rest = items.filter((other) => other.id !== id);
  const index = rest.findIndex((other) => other.id === beforeId);
  return rest.toSpliced(index === -1 ? rest.length : index, 0, { ...item, status });
}

/** 같은 컬럼에서 바로 다음에 있는 항목. 마지막이면 null */
export function nextInColumn(items: Item[], id: string): string | null {
  const status = items.find((item) => item.id === id)?.status;
  const column = items.filter((item) => item.status === status);
  return column[column.findIndex((item) => item.id === id) + 1]?.id ?? null;
}
