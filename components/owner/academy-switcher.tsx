"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Building2, Check, ChevronDown, Plus } from "lucide-react";
import { selectAcademy } from "@/app/owner/_lib/academy-actions";
import { announceAcademyChange, useOwnerAcademy } from "./academy-context";
import { pendingExampleId, statusLabel } from "./academy-types";

/** 본문을 밀지 않는 메뉴에서 학원을 바꾸거나 빈 인증 신청서를 연다. */
export function AcademySwitcher({
  state,
  onNavigate,
}: {
  state?: string;
  onNavigate?: () => void;
}) {
  const { academy, academies } = useOwnerAcademy();
  const items =
    state === "branch-pending" &&
    !academies.some((a) => a.id === pendingExampleId)
      ? [
          ...academies,
          {
            id: pendingExampleId,
            label: "인동별관",
            region: "경상북도 구미시 인동동",
            status: "pending" as const,
          },
        ]
      : academies;
  const [open, setOpen] = useState(
    state === "branch" || state === "branch-pending",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusOnOpen = useRef(false);
  const id = useId();
  const path = usePathname();
  const router = useRouter();

  useLayoutEffect(() => {
    if (open && focusOnOpen.current) {
      focusOnOpen.current = false;
      root.current
        ?.querySelector<HTMLElement>(".oa-menu [aria-pressed=true]")
        ?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    /** 외부 클릭 시 포커스는 사용자가 누른 요소에 남긴다. */
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  /** 전환 후 학원 정보는 같은 화면에, 다른 학원의 공고를 보던 경우에는 홈에 착지한다. */
  async function choose(academyId: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await selectAcademy(academyId);
      if (!result.ok) {
        setError(result.errors.form || "학원을 전환하지 못했어요.");
        return;
      }
      announceAcademyChange();
      setOpen(false);
      trigger.current?.focus();
      onNavigate?.();
      router.replace(path === "/owner/academy" ? "/owner/academy" : "/owner", {
        scroll: false,
      });
    } catch {
      setError("학원을 전환하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="oa-switch"
      ref={root}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget as Node)
        )
          setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          setOpen(false);
          trigger.current?.focus();
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (!open) {
            focusOnOpen.current = true;
            setOpen(true);
            return;
          }
          const choices = Array.from(
            root.current?.querySelectorAll<HTMLElement>(
              ".oa-menu button:not(:disabled), .oa-menu a",
            ) || [],
          );
          const index = choices.indexOf(document.activeElement as HTMLElement);
          choices[
            (index + (event.key === "ArrowDown" ? 1 : -1) + choices.length) %
              choices.length
          ]?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="oa-trigger"
        aria-label={"학원 전환 · " + academy.label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          setError("");
          setOpen(!open);
        }}
      >
        <Building2 size={16} />
        <span>
          {onNavigate && "학원 전환 · "}
          {academy.label}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <section
          id={id}
          className="oa-menu"
          aria-label="내 학원 전환"
          aria-busy={busy}
        >
          <b>내 학원 전환</b>
          {items.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={item.id === academy.id}
              onClick={() => choose(item.id)}
              aria-disabled={busy}
            >
              <span>
                <strong>{item.label}</strong>
                <small>
                  {(item.id === academy.id
                    ? academy.region
                    : item.region
                  ).replace(/^경상북도\s*/, "") || "지역 미설정"}
                </small>
                {item.status !== "approved" && (
                  <em>{statusLabel[item.status]}</em>
                )}
              </span>
              {item.id === academy.id && <Check size={16} aria-hidden="true" />}
            </button>
          ))}
          {error && <p role="alert">{error}</p>}
          <Link
            href="/owner/academy?state=new"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
          >
            <Plus size={15} /> 학원 추가
          </Link>
        </section>
      )}
    </div>
  );
}
