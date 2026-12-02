"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X, type LucideIcon } from "lucide-react";

/** 모바일 메뉴 항목의 목적지와 아이콘. */
type MenuItem = { label: string; href: string; icon: LucideIcon };

/** 역할별 모바일 메뉴에 표시할 링크와 현재 위치. */
type MobileMenuDrawerProps = {
  items: MenuItem[];
  current: string;
  title: string;
};

/** 업무 화면의 모바일 메뉴를 열고 키보드 포커스를 관리한다. */
export function MobileMenuDrawer({
  items,
  current,
  title,
}: MobileMenuDrawerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    /** 열린 메뉴의 키보드 이동 대상을 DOM 순서대로 읽는다. */
    const getFocusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled])",
        ) ?? [],
      );
    document.body.style.overflow = "hidden";
    getFocusable()[0]?.focus();

    // Keep keyboard focus inside the modal navigation until it closes.
    /** Escape로 메뉴를 닫고 탭 이동 범위를 모달 안에 유지한다. */
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      (previousFocus ?? trigger)?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="svc-mobile-menu-trigger"
        aria-label={`${title} 메뉴 열기`}
        aria-expanded={open}
        aria-controls="svc-mobile-navigation"
        onClick={() => setOpen((value) => !value)}
      >
        <Menu size={21} aria-hidden="true" />
      </button>
      {open && (
        <div
          className="svc-mobile-menu-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setOpen(false)
          }
        >
          <nav
            ref={dialogRef}
            id="svc-mobile-navigation"
            className="svc-mobile-menu-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`${title} 메뉴`}
          >
            <div className="svc-mobile-menu-heading">
              <span>{title}</span>
              <button
                type="button"
                aria-label="메뉴 닫기"
                onClick={() => setOpen(false)}
              >
                <X size={21} aria-hidden="true" />
              </button>
            </div>
            <div className="svc-mobile-menu-items">
              {items.map(({ label, href, icon: Icon }) => (
                <Link
                  key={`${label}-${href}`}
                  href={href}
                  aria-current={current === label ? "page" : undefined}
                  className={current === label ? "active" : ""}
                  onClick={() => setOpen(false)}
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
