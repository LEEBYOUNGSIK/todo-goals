import { PencilIcon, TrashIcon } from "@/components/icons";
import type { Item } from "@/types/item";

interface Props {
  item: Item;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
}

export function ItemActions({ item, onEdit, onDelete }: Props) {
  return (
    <div className="ml-auto flex w-fit">
      <button
        type="button"
        className="btn-ghost"
        aria-label={`${item.title} 수정`}
        title="수정"
        onClick={() => onEdit(item)}
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        className="btn-ghost hover:text-danger"
        aria-label={`${item.title} 삭제`}
        title="삭제"
        onClick={() => onDelete(item)}
      >
        <TrashIcon />
      </button>
    </div>
  );
}
