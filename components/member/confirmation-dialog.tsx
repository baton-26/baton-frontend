"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Action } from "./ui";

/** 네이티브 대화상자로 초점 이동, 모달 경계와 Escape 닫기를 제공한다. */
export function ConfirmationDialog({
  title,
  children,
  className = "",
  confirmLabel = "확인",
  closeLabel = "취소",
  secondaryAction,
  onConfirm,
  onClose,
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  confirmLabel?: string;
  closeLabel?: string;
  /** 취소와 구분되는 두 번째 제출 방법이 있을 때만 표시한다. */
  secondaryAction?: { label: string; onClick: () => void };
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
      className={`svc2-modal member-dialog ${className}`}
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
        {secondaryAction && (
          <Action
            variant="outline"
            onClick={secondaryAction.onClick}
            disabled={disabled}
          >
            {secondaryAction.label}
          </Action>
        )}
        <Action
          variant={secondaryAction ? "outline" : "quiet"}
          onClick={onClose}
        >
          {closeLabel}
        </Action>
      </div>
    </dialog>
  );
}
