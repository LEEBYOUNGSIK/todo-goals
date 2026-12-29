"use client";

import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { deleteItem } from "@/lib/api";
import type { ChildPolicy, Item } from "@/types/item";

interface Props {
  item: Item;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

export function DeleteDialog({ item, onClose, onDeleted }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove(policy: ChildPolicy) {
    setBusy(true);
    setError(null);
    try {
      const { deletedCount, unlinkedCount } = await deleteItem(item.id, policy);
      onDeleted(
        unlinkedCount
          ? `삭제했습니다. 연결 ${unlinkedCount}개를 해제했습니다.`
          : `${deletedCount}개 항목을 삭제했습니다.`,
      );
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  }

  const hasChildren = item.childCount > 0;
  return (
    <Dialog title="항목 삭제" onClose={() => !busy && onClose()}>
      <p className="text-sm">
        <strong>{item.title}</strong> 항목을 삭제합니다. 되돌릴 수 없습니다.
      </p>
      {hasChildren && (
        <p className="mt-3 text-sm">
          바로 아래 연결된 항목이 {item.childCount}개 있습니다. 하위까지 삭제하면 모두 {item.descendantCount}
          개가 함께 삭제됩니다.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn" disabled={busy} onClick={onClose}>
          취소
        </button>
        {hasChildren && (
          <button type="button" className="btn" disabled={busy} onClick={() => remove("unlink")}>
            연결만 해제
          </button>
        )}
        <button
          type="button"
          className="btn btn-danger"
          disabled={busy}
          onClick={() => remove(hasChildren ? "delete" : "unlink")}
        >
          {hasChildren ? "하위까지 삭제" : "삭제"}
        </button>
      </div>
    </Dialog>
  );
}
