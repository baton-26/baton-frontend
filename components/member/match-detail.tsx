"use client";
import { useState } from "react";
import { ConfirmationDialog } from "./confirmation-dialog";
import { useMatchPreviews, updateMatchPreview } from "./match-preview";

import type { MatchScreenProps } from "./sample-matches";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleHelp,
  Clock3,
  LockKeyhole,
} from "lucide-react";
import { roleUrl, Action, Heading, Pill } from "./ui";

/** 제안 조건과 진행 상태에 따라 다음 동작을 제공한다. */
export function MatchDetail({ role, state, match }: MatchScreenProps) {
  const owner = role === "owner";
  const [dialog, setDialog] = useState("");
  const [result, setResult] = useState("채용 확정");
  const progress = useMatchPreviews()[match.id] ?? {};
  const scheduleHref = roleUrl(match.path + "/schedule", role);
  const disclosureHref = roleUrl(match.path + "/disclosure", role);
  const inInterview = Boolean(progress.stage) || match.status === "면접 진행";
  const closed = progress.closed;
  /** 확인한 응답만 예시 제안함에 반영한다. */
  function confirmDecision() {
    updateMatchPreview(match.id, {
      closed:
        dialog === "면접 결과 기록"
          ? result
          : dialog === "제안 취소"
            ? "제안 취소"
            : "제안 거절",
    });
    setDialog("");
  }
  const stages = [
    "제안 확인",
    "면접 의사",
    "일정 조율",
    "양측 확정·공개 동의",
    "면접",
    "결과",
  ];
  const current =
    state === "completed" || closed
      ? 5
      : state === "expired"
        ? -1
        : progress.stage === "confirmed"
          ? 3
          : inInterview
            ? 2
            : 1;
  return (
    <>
      <Link href={roleUrl("/proposals", role)} className="svc-back">
        ← {owner ? "보낸 제안" : "받은 제안"}으로
      </Link>
      <Heading
        eyebrow={`제안 상세 · 매칭 BT-2026-${match.id.slice(-3).padStart(4, "0")}`}
        title={
          state === "expired" ? "제안 응답 기한이 지났어요" : match.subject
        }
        description={
          state === "expired"
            ? "응답 기한은 2026년 11월 28일이었습니다. 새 제안이 필요하면 희망 조건을 다시 확인해 주세요."
            : match.academy + " · 2026년 11월 30일 제안"
        }
        action={
          <Pill
            tone={
              state === "completed"
                ? "green"
                : state === "expired"
                  ? "red"
                  : "amber"
            }
          >
            {closed ||
              (state === "completed"
                ? "면접 결과 기록"
                : state === "expired"
                  ? "응답 기한 만료"
                  : owner
                    ? "상대 응답 대기"
                    : inInterview
                      ? "면접 진행"
                      : "면접 의사 확인")}
          </Pill>
        }
      />
      {state === "expired" && (
        <div className="svc2-expired-banner" role="status">
          <b>이 제안에는 더 이상 응답할 수 없습니다.</b>
          <span>
            희망 조건을 검토하고, 새 제안이 도착하면 다시 확인해 주세요.
          </span>
          <Link href={owner ? "/owner" : "/instructor/profile"}>
            희망 조건 확인 <ArrowRight size={15} />
          </Link>
        </div>
      )}
      <div
        className={`svc2-match-layout ${state === "expired" ? "is-expired" : ""}`}
      >
        <div className="svc-stack">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>진행 단계</h2>
                <p>
                  {state === "expired"
                    ? "응답 기한이 종료되어 이후 단계가 진행되지 않았어요."
                    : "제안 수락은 연락처 공개나 채용 확정이 아닙니다."}
                </p>
              </div>
            </div>
            <div className="svc2-stage-list">
              {stages.map((stage, i) => (
                <div key={stage} className={i <= current ? "done" : ""}>
                  <span>{i < current ? <Check size={14} /> : i + 1}</span>
                  <small>{stage}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc2-anon-heading">
              <span className="svc-avatar">{owner ? "강" : "학"}</span>
              <div>
                <small>현재 비공개 상대</small>
                <h2>{owner ? match.teacher : match.academy}</h2>
              </div>
              <Pill>익명 유지</Pill>
            </div>
            <div className="svc2-compare">
              <div>
                <small>구인 제안 당시</small>
                <b>{match.pay}</b>
                <span>{match.hours}</span>
              </div>
              <div>
                <small>{owner ? "강사 희망 조건" : "나의 희망 조건"}</small>
                <b>{match.minimum}</b>
                <span>
                  {match.subject.split(" ").slice(0, 2).join(" ")} · 구미시
                </span>
              </div>
            </div>
            <div className="svc2-alert">
              <CircleHelp size={17} />
              <span>
                <b>{match.flag || "조건 확인"}</b> · {match.conditionNote}
              </span>
            </div>
            <div className="svc2-message">
              <small>제안 메시지</small>
              <p>{match.message}</p>
            </div>
          </section>
          <section className="svc-panel">
            <h2>진행 이력</h2>
            <div className="svc2-timeline">
              <div>
                <i />
                <b>제안이 전달됐어요</b>
                <small>
                  {state === "expired" ? "2026.11.24" : "2026.11.30"} ·{" "}
                  {match.academy}
                </small>
              </div>
              <div>
                <i />
                <b>응답 기한</b>
                <small>
                  {state === "expired"
                    ? "2026.11.28 · 응답 기한이 종료됐어요."
                    : match.status === "면접 진행"
                      ? match.deadline
                      : match.deadline + "까지 면접 의사를 알려주세요."}
                </small>
              </div>
            </div>
          </section>
        </div>
        <aside className="svc-stack">
          <section className="svc-panel svc2-action-panel">
            <div className="svc-label">다음 행동</div>
            {state === "expired" ? (
              <>
                <h2>새로운 제안을 확인해 보세요</h2>
                <p>
                  이 제안에는 더 이상 응답할 수 없어요. 다른 제안을 확인하거나
                  희망 조건을 업데이트해 주세요.
                </p>
                <Action href={roleUrl("/proposals", role)}>
                  제안함으로 돌아가기 <ArrowRight size={15} />
                </Action>
                <Action
                  variant="outline"
                  href={owner ? "/owner/jobs/new" : "/instructor/profile"}
                >
                  내 조건 확인
                </Action>
              </>
            ) : closed ? (
              <>
                <h2>{closed}</h2>
                <p role="status">이 제안의 결과를 기록했어요.</p>
                <Action href={roleUrl("/proposals", role)}>
                  제안함으로 돌아가기
                </Action>
              </>
            ) : state === "completed" ? (
              <>
                <h2>결과를 기록할 수 있어요</h2>
                <p>면접을 진행했다면 결과를 선택해 기록합니다.</p>
                <Action onClick={() => setDialog("면접 결과 기록")}>
                  면접 결과 기록
                </Action>
              </>
            ) : inInterview ? (
              <>
                <h2>
                  {progress.stage === "confirmed"
                    ? "면접 일정이 확정됐어요"
                    : "면접 일정을 확인해 주세요"}
                </h2>
                <Action
                  href={
                    progress.stage === "confirmed"
                      ? disclosureHref
                      : scheduleHref
                  }
                >
                  {progress.stage === "confirmed"
                    ? "매칭 공개 설정 보기"
                    : "면접 일정 조율"}{" "}
                  <ArrowRight size={15} />
                </Action>
              </>
            ) : owner ? (
              <>
                <h2>강사님의 답변을 기다리고 있어요</h2>
                <p>
                  면접 의사 확인 후 후보 시간을 제시할 수 있습니다. 지금
                  취소해도 상대 개인정보는 공개되지 않습니다.
                </p>
                <Action
                  variant="outline"
                  onClick={() => setDialog("제안 취소")}
                >
                  제안 취소
                </Action>
              </>
            ) : (
              <>
                <h2>면접 의사를 알려주세요</h2>
                <p>
                  희망을 선택하면 다음 단계에서 면접 일정을 조율합니다. 이
                  선택만으로 개인정보가 공개되지 않습니다.
                </p>
                <Link
                  className="svc-btn primary"
                  href={scheduleHref}
                  onClick={() =>
                    updateMatchPreview(match.id, { stage: "accepted" })
                  }
                >
                  면접을 희망해요 <ArrowRight size={15} />
                </Link>
                <Action
                  variant="outline"
                  onClick={() => setDialog("제안 거절")}
                >
                  거절하기
                </Action>
              </>
            )}
            <div className="svc2-lock-note">
              <LockKeyhole size={16} />
              <span>
                면접 일정 양측 확정 후, 양측 공개 동의가 완료되어야
                이름·연락처·정확한 장소를 확인할 수 있습니다.
              </span>
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <h2>응답 기한</h2>
              <Clock3 size={17} />
            </div>
            <b>
              {state === "expired" ? "2026년 11월 28일 (토)" : match.deadline}
            </b>
            <p className="svc-muted">
              {state === "expired"
                ? "응답 기한이 종료된 제안입니다."
                : "기한 전까지 응답하거나 거절할 수 있습니다."}
            </p>
          </section>
        </aside>
      </div>
      {dialog && (
        <ConfirmationDialog
          title={dialog}
          onClose={() => setDialog("")}
          onConfirm={confirmDecision}
        >
          {dialog === "면접 결과 기록" ? (
            <label className="svc-field">
              면접 결과
              <select
                value={result}
                onChange={(event) => setResult(event.target.value)}
              >
                <option>채용 확정</option>
                <option>채용하지 않음</option>
              </select>
            </label>
          ) : (
            <p>
              {match.subject} 제안을 {dialog === "제안 취소" ? "취소" : "거절"}
              할까요?
            </p>
          )}
        </ConfirmationDialog>
      )}
    </>
  );
}
