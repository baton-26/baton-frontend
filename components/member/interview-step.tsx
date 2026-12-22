"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { slotLabels } from "./match-preview";
import type { Slot } from "./interview-types";

/** 좁은 화면에서는 날짜와 시간 사이에서 먼저 줄을 바꾼다. */
export function InterviewTime({ slot }: { slot: Slot }) {
  const { date, time } = slotLabels(slot);
  return (
    <span className="iv-time">
      <span>{date}</span> <span>{time}</span>
    </span>
  );
}

/** 일정과 공개 상태가 바뀌면 좁은 화면에서도 안내의 처음부터 읽도록 제목에 초점을 둔다. */
export function InterviewStep({
  icon,
  label,
  title,
  description,
  slot,
  venue,
  children,
}: {
  icon: "calendar" | "shield" | "contact";
  label: string;
  title: string;
  description: string;
  slot?: Slot;
  venue?: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [title]);
  return (
    <section className="svc-panel iv-step">
      <span className={"iv-label iv-" + icon}>{label}</span>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      <p>{description}</p>
      {slot && (
        <dl className="iv-summary">
          <div>
            <dt>면접 시간</dt>
            <dd>
              <InterviewTime slot={slot} />
            </dd>
          </div>
          {venue && (
            <div>
              <dt>면접 장소</dt>
              <dd>{venue}</dd>
            </div>
          )}
        </dl>
      )}
      {children}
    </section>
  );
}
