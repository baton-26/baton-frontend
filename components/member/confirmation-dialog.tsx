"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Action } from "./ui";

/** 네이티브 대화상자로 초점 이동, 모달 경계와 Escape 닫기를 제공한다. */
export function ConfirmationDialog({
  title,
  children,
  confirmLabel = "확인",
  closeLabel = "취소",
  onConfirm,
  onClose,
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  closeLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  disabled?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      className="svc2-modal member-dialog"
      ref={dialog}
      aria-labelledby="member-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        className="svc2-modal-close"
        type="button"
        onClick={onClose}
        aria-label="닫기"
      >
        <X size={18} />
      </button>
      <h2 id="member-dialog-title">{title}</h2>
      {children}
      <div className="member-dialog-actions">
        <Action onClick={onConfirm} disabled={disabled}>
          {confirmLabel}
        </Action>
        <Action variant="quiet" onClick={onClose}>
          {closeLabel}
        </Action>
      </div>
    </dialog>
  );
}
