"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ItemActions } from "@/components/ItemActions";
import { ProgressBar } from "@/components/ProgressBar";
import type { Item } from "@/types/item";

function CardBody({ item }: { item: Item }) {
  return (
    <>
      <p className={`text-base leading-snug font-bold ${item.status === "done" ? "text-muted line-through" : "text-ink"}`}>
        {item.title}
      </p>
      {item.parentTitle && <p className="mt-1 text-sm text-muted">{item.parentTitle}</p>}
      {item.progress && (
        <div className="mt-3">
          <ProgressBar progress={item.progress} label={item.title} />
        </div>
      )}
    </>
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
      className={`panel ${isDragging ? "opacity-40" : ""}`}
    >
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`${item.title} 옮기기`}
        className="cursor-grab touch-manipulation px-4 pt-4 select-none"
      >
        <CardBody item={item} />
      </div>
      <div className="px-2 pb-2">
        <ItemActions item={item} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </li>
  );
}

/** 드래그하는 동안 포인터를 따라다니는 카드 */
export function CardPreview({ item }: { item: Item }) {
  return (
    <div className="cursor-grabbing border-2 border-primary bg-white p-[15px]">
      <CardBody item={item} />
    </div>
  );
}
