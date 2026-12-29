"use client";

import {
  type Announcements,
  closestCenter,
  closestCorners,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  type UniqueIdentifier,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useState } from "react";
import { CardPreview, ItemCard } from "@/components/ItemCard";
import { STATUS_LABEL } from "@/lib/labels";
import { nextInColumn, placeItem } from "@/lib/order";
import { type Item, STATUSES, type Status } from "@/types/item";

const isStatus = (id: UniqueIdentifier): id is Status => STATUSES.includes(id as Status);

/** 포인터가 있는 컬럼에서 가장 가까운 카드를 찾는다. 빈 컬럼이면 컬럼 자체를 돌려준다. */
const detectCollision: CollisionDetection = (args) => {
  if (!args.pointerCoordinates) return closestCorners(args); // 키보드
  const column = pointerWithin(args).find(({ id }) => isStatus(id));
  if (!column) return [];
  const cards = args.droppableContainers.filter(
    ({ data }) => data.current?.sortable?.containerId === column.id,
  );
  return cards.length > 0 ? closestCenter({ ...args, droppableContainers: cards }) : [column];
};

interface Props {
  items: Item[];
  /** 지정하면 그 상태의 컬럼만 보여준다. */
  filter: Status | null;
  savingIds: ReadonlySet<string>;
  /** beforeId 앞에 놓는다. null이면 컬럼 맨 뒤 */
  onMove: (item: Item, status: Status, beforeId: string | null) => void;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
}

export function Board({ items, filter, savingIds, onMove, onEdit, onDelete }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  // 드래그 중 다른 컬럼으로 넘어간 카드를 미리 보여주는 배치
  const [draft, setDraft] = useState<Item[] | null>(null);
  const sensors = useSensors(
    // 조금 움직여야 드래그로 보고, 터치는 길게 눌러야 시작해 스크롤을 막지 않는다.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const shown = draft ?? items;
  const findItem = (id: UniqueIdentifier | null) => shown.find((item) => item.id === id);
  const statusOf = (id: UniqueIdentifier) => (isStatus(id) ? id : findItem(id)?.status);
  const active = findItem(activeId);

  function endDrag() {
    setActiveId(null);
    setDraft(null);
  }

  /** 다른 컬럼 위로 오면 그 컬럼의 놓일 자리로 옮긴 배치를, 같은 컬럼이면 현재 배치를 돌려준다. */
  function crossColumn({ active, over }: DragOverEvent): Item[] {
    const status = over && statusOf(over.id);
    if (!over || !status || statusOf(active.id) === status) return shown;
    let beforeId: string | null = null;
    if (!isStatus(over.id)) {
      const top = active.rect.current.translated?.top ?? 0;
      const below = top > over.rect.top + over.rect.height / 2;
      beforeId = below ? nextInColumn(shown, String(over.id)) : String(over.id);
    }
    return placeItem(shown, String(active.id), status, beforeId);
  }

  function handleDragOver(event: DragOverEvent) {
    const next = crossColumn(event);
    if (next !== shown) setDraft(next);
  }

  function handleDragEnd(event: DragEndEvent) {
    const id = String(event.active.id);
    const before = items.find((item) => item.id === id);
    if (event.over && before) {
      const placed = crossColumn(event);
      const status = placed.find((item) => item.id === id)?.status ?? before.status;
      let column = placed.filter((item) => item.status === status).map((item) => item.id);
      const overIndex = column.indexOf(String(event.over.id));
      // 컬럼을 넘어온 순간에는 이미 자리가 정해졌으므로 같은 컬럼 안에서 움직였을 때만 옮긴다.
      if (placed === shown && overIndex !== -1) column = arrayMove(column, column.indexOf(id), overIndex);
      const beforeId = column[column.indexOf(id) + 1] ?? null;
      if (status !== before.status || beforeId !== nextInColumn(items, id)) onMove(before, status, beforeId);
    }
    endDrag();
  }

  const name = (id: UniqueIdentifier) => findItem(id)?.title ?? "카드";
  const place = (id: UniqueIdentifier) => {
    const status = statusOf(id);
    if (!status) return "보드";
    const index = shown.filter((item) => item.status === status).findIndex((item) => item.id === id);
    return `${STATUS_LABEL[status]} 컬럼${index === -1 ? "" : ` ${index + 1}번째`}`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `${name(active.id)} 카드를 들었습니다.`,
    onDragOver: ({ over }) => (over ? `${place(over.id)} 위치에 있습니다.` : "컬럼 밖에 있습니다."),
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} 카드를 ${place(over.id)} 위치에 놓았습니다.` : "이동을 취소했습니다.",
    onDragCancel: () => "이동을 취소했습니다.",
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectCollision}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: "스페이스로 카드를 들고 방향키로 옮긴 뒤 스페이스로 놓습니다. Esc로 취소합니다.",
        },
      }}
      onDragStart={({ active }) => setActiveId(String(active.id))}
      onDragOver={handleDragOver}
      onDragCancel={endDrag}
      onDragEnd={handleDragEnd}
    >
      <div className={`grid gap-4 ${filter ? "" : "md:grid-cols-3"}`}>
        {STATUSES.filter((status) => !filter || status === filter).map((status) => {
          const column = shown.filter((item) => item.status === status);
          return (
            <Column
              key={status}
              status={status}
              ids={column.map((item) => item.id)}
              isTarget={active?.status === status}
            >
              {column.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  saving={savingIds.has(item.id)}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>{active && <CardPreview item={active} />}</DragOverlay>
    </DndContext>
  );
}

interface ColumnProps {
  status: Status;
  ids: string[];
  isTarget: boolean;
  children: React.ReactNode;
}

function Column({ status, ids, isTarget, children }: ColumnProps) {
  const { setNodeRef } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABEL[status]}
      data-testid={`column-${status}`}
      className={`p-3 transition-colors md:min-h-72 ${isTarget ? "bg-strong" : "bg-soft"}`}
    >
      <h2 className="mb-3 flex justify-between px-1 text-base">
        {STATUS_LABEL[status]}
        <span className="font-light tabular-nums text-muted">{ids.length}</span>
      </h2>
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        {ids.length === 0 ? (
          <p className="px-1 py-4 text-sm text-muted">항목이 없습니다.</p>
        ) : (
          <ul className="space-y-2">{children}</ul>
        )}
      </SortableContext>
    </section>
  );
}
