"use client";
import { usePreviewValue, writePreviewValue } from "../preview-storage";

import {
  homeSummary,
  LEGACY_PROFILE_KEY,
  readLegacyProfile,
} from "../instructor/profile";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Action, Heading, Pill } from "./ui";

/** 강사의 구직 상태, 받은 제안과 예정된 면접을 표시한다. */
export function ProfileHome({
  summary,
  readLegacy,
}: {
  summary: ReturnType<typeof homeSummary>;
  readLegacy: boolean;
}) {
  const legacy = usePreviewValue(LEGACY_PROFILE_KEY);
  const saved =
    readLegacy && legacy ? homeSummary(readLegacyProfile(legacy), "") : summary;
  const seeking = usePreviewValue("baton:preview:seeking") !== "paused";
  return (
    <>
      <Heading
        eyebrow="2026년 12월 1일 화요일"
        title="안녕하세요, 이서연님"
        description="새로운 제안과 면접 일정을 확인해 보세요."
        action={
          <Action href="/proposals?role=instructor">
            <FileText size={16} /> 받은 제안 확인
          </Action>
        }
      />
      <div className="svc2-home-grid">
        <div className="svc-stack">
          <section className="svc-panel svc2-seeking">
            <div>
              <div className="svc-label">현재 구직 상태</div>
              <h2>{seeking ? "구직 중" : "잠시 쉬는 중"}</h2>
              <p>
                {seeking
                  ? "조건에 맞는 새 제안을 받을 수 있어요."
                  : "새 제안 수신이 중지됩니다. 기존 제안과 면접은 계속 확인할 수 있어요."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={seeking}
              aria-label="구직 상태 전환"
              onClick={() =>
                writePreviewValue(
                  "baton:preview:seeking",
                  seeking ? "paused" : "seeking",
                )
              }
              className={`svc2-switch ${seeking ? "on" : ""}`}
            >
              <span />
            </button>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>지금 응답할 제안</h2>
                <p>응답 기한이 지나기 전에 확인해 주세요.</p>
              </div>
              <Link href="/proposals?role=instructor">
                모두 보기 <ArrowRight size={15} />
              </Link>
            </div>
            <Link
              href="/matches/match-101?role=instructor"
              className="svc2-offer"
            >
              <div className="svc2-offer-head">
                <span className="svc-avatar">학</span>
                <div>
                  <b>구미 인동동 학원</b>
                  <small>중등 수학 · 월·수·금 16:00–20:00</small>
                </div>
                <Pill tone="amber">제안 금액 확인</Pill>
              </div>
              <div className="svc2-offer-info">
                <span>월 220–250만 원 · 세전</span>
                <span>내 희망 최소 월 240만 원</span>
              </div>
              <div className="svc2-offer-foot">
                <span>응답 기한 12월 4일 (금)</span>
                <b>
                  제안 확인 <ChevronRight size={16} />
                </b>
              </div>
            </Link>
            <Link
              href="/matches/match-102?role=instructor"
              className="svc2-offer"
            >
              <div className="svc2-offer-head">
                <span className="svc-avatar gray">학</span>
                <div>
                  <b>구미 형곡동 학원</b>
                  <small>중등 수학 · 화·목 15:00–19:00</small>
                </div>
                <Pill>새 제안</Pill>
              </div>
              <div className="svc2-offer-info">
                <span>월 230–260만 원</span>
                <span>경력 확인 항목 1건</span>
              </div>
              <div className="svc2-offer-foot">
                <span>응답 기한 12월 6일 (일)</span>
                <b>
                  제안 확인 <ChevronRight size={16} />
                </b>
              </div>
            </Link>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>일정 선택이 필요해요</h2>
                <p>학원이 제안한 후보 중 가능한 시간을 골라 주세요.</p>
              </div>
              <CalendarDays size={19} />
            </div>
            <Link
              className="svc2-schedule-row"
              href="/matches/match-101/schedule?role=instructor"
            >
              <span className="svc2-date-icon">
                <b>12</b>
                <small>월</small>
              </span>
              <span>
                <b>중등 수학 정규 강사 면접</b>
                <small>후보 시간 3개 · 일정 선택 필요</small>
              </span>
              <span className="svc2-inline-action">
                시간 확인 <ArrowRight size={15} />
              </span>
            </Link>
          </section>
        </div>
        <aside className="svc-stack">
          <section className="svc-panel svc2-profile-card">
            <div className="svc2-card-heading">
              <div>
                <div className="svc-label">내 프로필</div>
                <h2>프로필 완성도</h2>
              </div>
              <UserRound size={20} />
            </div>
            <div className="svc2-progress">
              <span />
              <b>80%</b>
            </div>
            <p className="svc-muted">
              희망 조건과 프로필을 최신 상태로 유지하면 적합한 제안을 받을 수
              있어요.
            </p>
            <div className="svc2-mini-list">
              <span>
                <Check size={15} /> 수업 과목·학년
              </span>
              <span>
                <Check size={15} /> 희망 지역·일정
              </span>
              <span>
                <Clock3 size={15} /> 시작 가능일 확인 필요
              </span>
            </div>
            <Action href="/instructor/profile" variant="outline">
              프로필 수정 <ArrowRight size={15} />
            </Action>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <h2>내 희망 조건 요약</h2>
              <Link href="/instructor/profile">수정</Link>
            </div>
            <dl className="svc2-definition">
              <div>
                <dt>담당 수업</dt>
                <dd>{saved.teaching || "선택 전"}</dd>
              </div>
              <div>
                <dt>희망 지역</dt>
                <dd>{saved.regions}</dd>
              </div>
              <div>
                <dt>가능 시간</dt>
                <dd>{saved.time}</dd>
              </div>
              <div>
                <dt>희망 급여</dt>
                <dd>{saved.pay}</dd>
              </div>
              <div>
                <dt>희망 기간</dt>
                <dd>{saved.duration}</dd>
              </div>
            </dl>
          </section>
          <section className="svc2-privacy-note">
            <ShieldCheck size={18} />
            <p>
              <b>익명으로 제안을 받아요</b>
              <br />
              이름과 연락처는 면접 일정 확정 후 양측 동의 전까지 공개되지
              않습니다.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
