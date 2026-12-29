"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

/** 선택 목록이 열려 있으면 Esc는 목록만 닫는다. */
const isPickerOpen = () =>
  CSS.supports("selector(select:open)") && document.querySelector("select:open") !== null;

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** 열려 있는 동안만 렌더링하는 모달. Esc로 닫힌다. */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  // Chrome은 Esc를 연달아 누르면 cancel을 막아도 창을 닫으므로 키 입력에서 먼저 처리한다.
  // 저장 버튼이 비활성화되면 포커스가 창 밖으로 나가므로 document에서 받는다.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || isPickerOpen()) return;
      event.preventDefault();
      onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] bg-white p-6 text-body"
    >
      <h2 id={titleId} className="mb-6 text-2xl">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
