"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ItemActions } from "@/components/ItemActions";
import { CompactProgress } from "@/components/ProgressBar";
import type { Item } from "@/types/item";

function CardBody({ item }: { item: Item }) {
  return (
    <div className="flex items-baseline gap-2">
      <p
        title={item.title}
        className={`truncate text-sm font-bold ${item.status === "done" ? "text-muted line-through" : "text-ink"}`}
      >
        {item.title}
      </p>
      {/* 좁은 태블릿 컬럼에서는 제목이 먼저 보이도록 상위 이름을 숨긴다. */}
      {item.parentTitle && (
        <p title={item.parentTitle} className="max-w-[45%] shrink-0 truncate text-xs text-muted md:max-lg:hidden">
          {item.parentTitle}
        </p>
      )}
      {item.progress && <CompactProgress progress={item.progress} label={item.title} />}
    </div>
  );
}

interface Props {
  item: Item;
  saving: boolean;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
}

export function ItemCard({ item, saving, onEdit, onDelete }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: item.id,
      disabled: { draggable: saving },
    });

  return (
    <li
      ref={setNodeRef}
      data-testid="card"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`panel relative flex items-center ${isDragging ? "opacity-40" : ""}`}
    >
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`${item.title} 옮기기`}
        className="min-w-0 flex-1 cursor-grab touch-manipulation py-3 pl-3.5 select-none md:max-lg:pl-2.5"
      >
        <CardBody item={item} />
      </div>
      <div className="shrink-0 px-1.5 md:max-lg:px-0.5">
        <ItemActions item={item} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </li>
  );
}

/** 드래그하는 동안 포인터를 따라다니는 카드 */
export function CardPreview({ item }: { item: Item }) {
  return (
    <div className="relative cursor-grabbing border-2 border-primary bg-white px-3.5 py-3">
      <CardBody item={item} />
    </div>
  );
}
