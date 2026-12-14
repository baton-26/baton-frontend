"use client";
import { usePreviewValue, writePreviewValue } from "../preview-storage";

import {
  homeSummary,
  LEGACY_PROFILE_KEY,
  readLegacyProfile,
} from "../instructor/profile";
import Link from "next/link";
import {
  type Recommendation,
  isOngoingRecommendation,
} from "./recommendations";
import { RecommendationRows, PrivacyNote } from "./recommendation-list";
import { ArrowRight, Check, Clock3, UserRound } from "lucide-react";
import { Action, Heading } from "./ui";

/** 강사의 구직 상태, 서버 추천과 희망 조건을 표시한다. */
export function ProfileHome({
  summary,
  readLegacy,
  recommendations,
}: {
  summary: ReturnType<typeof homeSummary>;
  readLegacy: boolean;
  recommendations: Recommendation[];
}) {
  const legacy = usePreviewValue(LEGACY_PROFILE_KEY);
  const saved =
    readLegacy && legacy ? homeSummary(readLegacyProfile(legacy), "") : summary;
  const seeking = usePreviewValue("baton:preview:seeking") !== "paused";
  const active = recommendations.filter(isOngoingRecommendation);
  return (
    <>
      <Heading
        eyebrow="강사 서비스"
        title="내 추천 현황"
        description="바톤이 희망 조건에 맞는 공고를 추천해요. 조건을 살펴보고 면접 의사를 선택해 주세요."
        action={
          <Action variant="outline" href="/instructor/profile">
            희망 조건 수정
          </Action>
        }
      />
      <section className="svc-stats">
        <article>
          <span>받은 추천</span>
          <b>
            {active.length}
            <small>건</small>
          </b>
        </article>
        <article>
          <span>응답 필요</span>
          <b>
            {active.filter((row) => row.status === "required").length}
            <small>건</small>
          </b>
        </article>
        <article>
          <span>매칭 성사</span>
          <b>
            {active.filter((row) => row.status === "matched").length}
            <small>건</small>
          </b>
        </article>
      </section>
      <div className="rec-stack">
        <section className="svc-panel svc2-seeking">
          <div>
            <div className="svc-label">내 구직 상태</div>
            <h2>{seeking ? "구직 중" : "추천 중지"}</h2>
            <p>
              {seeking
                ? "조건에 맞는 새 추천을 받아요."
                : "새 추천을 잠시 받지 않아요. 기존 추천과 면접은 계속 확인할 수 있어요."}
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
              <h2>나에게 추천된 공고</h2>
              <p>원장과 강사에게 동시에 추천되며 응답 기한이 같아요</p>
            </div>
            <Link href="/proposals?role=instructor">
              전체 보기 <ArrowRight size={15} />
            </Link>
          </div>
          {active.length ? (
            <RecommendationRows items={active.slice(0, 2)} />
          ) : (
            <p>아직 추천된 공고가 없어요. 희망 조건을 확인해 주세요.</p>
          )}
        </section>
        <PrivacyNote />
        <aside className="svc2-home-grid">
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
              희망 조건과 프로필을 최신 상태로 유지하면 적합한 추천을 받을 수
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
        </aside>
      </div>
    </>
  );
}
