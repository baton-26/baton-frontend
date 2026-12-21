"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Menu, X, type LucideIcon } from "lucide-react";

/** 모바일 메뉴 항목의 목적지와 아이콘. */
type MenuItem = { label: string; href: string; icon: LucideIcon };

/** 역할별 모바일 링크와 학원 전환처럼 메뉴 안에서 실행하는 동작. */
type MobileMenuDrawerProps = {
  items: MenuItem[];
  current: string;
  title: string;
  children?: (close: () => void) => ReactNode;
};

/** 기본 대화상자로 배경 조작을 막고 닫을 때 메뉴 버튼으로 포커스를 돌린다. */
export function MobileMenuDrawer({
  items,
  current,
  title,
  children,
}: MobileMenuDrawerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  /** 화면 전환을 시작하거나 사용자가 직접 닫으면 하위 메뉴도 초기화한다. */
  function close() {
    setOpen(false);
  }

  /** 브라우저 주소창으로 빠져나가지 않도록 마지막 링크와 닫기 버튼 사이를 순환한다. */
  function cycleFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>(
      "button:not(:disabled), a[href]",
    );
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    const mobile = window.matchMedia("(max-width: 720px)");
    dialog.showModal();
    document.body.style.overflow = "hidden";
    // 가로 회전으로 사이드바가 나타나면 사라진 메뉴가 본문 조작을 막지 않게 한다.
    mobile.addEventListener("change", close);
    return () => {
      mobile.removeEventListener("change", close);
      document.body.style.overflow = previousOverflow;
      dialog.close();
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="svc-mobile-menu-trigger"
        aria-label={title + " 열기"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu size={21} aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        className="svc-mobile-menu-backdrop"
        aria-label={title}
        onKeyDown={cycleFocus}
        onCancel={close}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {open && (
          <nav className="svc-mobile-menu-dialog" aria-label={title}>
            <div className="svc-mobile-menu-heading">
              <span>{title}</span>
              <button type="button" aria-label="메뉴 닫기" onClick={close}>
                <X size={21} aria-hidden="true" />
              </button>
            </div>
            {children?.(close)}
            <div className="svc-mobile-menu-items">
              {items.map(({ label, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-current={current === label ? "page" : undefined}
                  className={current === label ? "active" : ""}
                  onClick={close}
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          </nav>
        )}
      </dialog>
    </>
  );
}
