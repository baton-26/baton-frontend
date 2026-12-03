"use client";
import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  FileText,
  LockKeyhole,
  MessageSquareText,
} from "lucide-react";
import { Heading, Chip, AdminButton } from "./ui";
import { useAdminPreview, HistoryEntries } from "./preview";

import { ConfirmationDialog } from "../member/confirmation-dialog";
import { useDisclosurePreview } from "../member/match-preview";
/** 매칭 당사자의 조건과 동의 내역을 확인하고 업무를 기록한다. */
export function MatchManagement() {
  const { state, record, error } = useAdminPreview();
  const assignee = state.assignee ?? "김수민";
  const [userMessage, setUserMessage] = useState(
    "희망 최소 240만 원은 구인 범위 220–250만 원 안에 포함됩니다. 실제 제안 금액을 확인해 회신해 주세요.",
  );
  const [memo, setMemo] = useState<string | null>(null);
  const internalNote =
    memo ??
    state.matchNote ??
    "양측이 전달한 일정 후보를 다시 확인한 뒤 최종 확정 상태를 기록합니다.";
  const [feedback, setFeedback] = useState("");
  const [reason, setReason] = useState("");
  const [action, setAction] = useState("");
  const [result, setResult] = useState("");
  const recordedConsents = useDisclosurePreview("match-101")?.disclosure;
  // 초기 시안에 표시한 강사 동의 일시는 새로 저장한 동의 기록과 구분한다.
  const instructorApproved =
    !!recordedConsents && recordedConsents.instructor !== "withdrawn";
  const ownerApproved = recordedConsents?.owner === "consented";
  const instructorNote = !recordedConsents
    ? "동의 기록을 확인하는 중"
    : recordedConsents.instructor === "withdrawn"
      ? "당사자가 공개 동의를 철회함"
      : recordedConsents.instructor === "consented"
        ? "당사자가 직접 동의함"
        : "당사자 직접 동의 · 12월 2일 14:35";
  const outcomes =
    action === "참석 확인 기록"
      ? ["참석", "불참"]
      : action === "면접·결과 기록"
        ? ["채용", "미채용", "결정 보류"]
        : [];
  /** 기록 내용을 확인한 뒤 처리 패널과 목록에 같은 진행 상태를 반영한다. */
  function logAction() {
    if (!reason.trim() || (outcomes.length && !outcomes.includes(result)))
      return;
    if (
      record(
        "match",
        action,
        [result, reason.trim()].filter(Boolean).join(" · "),
        { matchAction: action },
      )
    ) {
      setFeedback(action + " 기록을 저장했어요.");
      setReason("");
      setAction("");
      setResult("");
    }
  }
  return (
    <>
      <Link href="/admin" className="svc-back">
        <ArrowLeft size={16} /> 업무 현황으로
      </Link>
      <Heading
        eyebrow="매칭 관리 · BT-2026-0101"
        title="중등 수학 정규 강사 조율"
        description="제안·면접·일정 상태를 확인하고, 당사자에게 필요한 안내를 전달합니다."
        action={
          <Chip tone="amber">{state.matchAction ?? "제안 금액 확인"}</Chip>
        }
      />
      <div className="admin-match-layout">
        <div className="admin-stack">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>구인·희망 조건 비교</h2>
                <p>
                  상대에게 공개되지 않은 연락처·상세 장소는 표시하지 않습니다.
                </p>
              </div>
              <LockKeyhole size={18} />
            </div>
            <div className="admin-match-meta">
              <span>
                <small>구인</small>
                <b>중등 수학 정규 강사</b>
              </span>
              <span>
                <small>학원 표시명</small>
                <b>구미 인동동 학원</b>
              </span>
              <span>
                <small>강사 표시명</small>
                <b>강사 1042 · 경력 3년 6개월</b>
              </span>
            </div>
            <div className="admin-compare">
              <div className="admin-compare-head">
                <b>조건</b>
                <b>구인 조건</b>
                <b>강사 희망</b>
                <b>운영 확인</b>
              </div>
              <div>
                <span>과목·학년</span>
                <span>수학 · 중1–중3</span>
                <span>중등 수학 · 내신</span>
                <span>일치</span>
              </div>
              <div>
                <span>지역</span>
                <span>구미시 인동동</span>
                <span>구미시 인근 가능</span>
                <span>확인 완료</span>
              </div>
              <div>
                <span>요일·시간</span>
                <span>월·수·금 16:00–20:00</span>
                <span>월·수·금 16:00–20:00</span>
                <span>일정 확인 완료</span>
              </div>
              <div className="salary-row">
                <span>월 급여 · 세전</span>
                <span>220–250만 원</span>
                <span>최소 240만 원</span>
                <b>제안 금액 확인</b>
              </div>
            </div>
            <div className="admin-salary-alert">
              <AlertCircle size={17} />
              <span>
                강사 희망 최소 240만 원은 구인 범위 220–250만 원 안에
                포함됩니다. 실제 제안 금액을 확인해 안내해 주세요. 제안 확인과
                면접 의사는 급여 합의나 채용 확정이 아닙니다.
              </span>
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>면접 진행·양측 동의 기록</h2>
                <p>운영자는 동의를 대리할 수 없습니다.</p>
              </div>
              <CalendarClock size={18} />
            </div>
            <div className="admin-stage-line">
              <span className="complete">
                <Check size={14} /> 면접 의사 확인
              </span>
              <ArrowRight size={15} />
              <span className="complete">
                <Check size={14} /> 후보 시간 전달
              </span>
              <ArrowRight size={15} />
              <span className="complete">
                <Check size={14} /> 일정 확정
              </span>
              <ArrowRight size={15} />
              <span className="pending">공개 동의</span>
            </div>
            <div className="admin-confirmed-time">
              <CalendarClock size={19} />
              <div>
                <b>2026년 12월 12일 (토) · 15:00–15:45</b>
                <small>양측 일정 최종 확인 · 2026년 12월 2일 14:32</small>
              </div>
            </div>
            <div className="admin-consent-list">
              <div>
                <span>
                  <b>강사 공개 동의</b>
                  <small>{instructorNote}</small>
                </span>
                <Chip tone={instructorApproved ? "green" : "gray"}>
                  {!recordedConsents
                    ? "확인 중"
                    : instructorApproved
                      ? "동의 완료"
                      : "대기"}
                </Chip>
              </div>
              <div>
                <span>
                  <b>학원 공개 동의</b>
                  <small>
                    {recordedConsents?.owner === "withdrawn"
                      ? "당사자가 공개 동의를 철회함"
                      : "당사자 직접 동의 기록만 반영"}
                  </small>
                </span>
                <Chip tone={ownerApproved ? "green" : "amber"}>
                  {!recordedConsents
                    ? "확인 중"
                    : ownerApproved
                      ? "동의 완료"
                      : "대기"}
                </Chip>
              </div>
              <p>
                양측이 각각 직접 동의해야 정보 공개가 열립니다. 운영자 대리 동의
                기능은 제공하지 않습니다.
              </p>
            </div>
          </section>
          <div className="admin-two-notes">
            <section className="svc-panel">
              <div className="svc-panel-head">
                <h2>사용자에게 전달할 안내</h2>
                <MessageSquareText size={17} />
              </div>
              <label className="admin-field">
                <span>안내 메시지</span>
                <textarea
                  rows={4}
                  value={userMessage}
                  onChange={(event) => setUserMessage(event.target.value)}
                />
              </label>
              <AdminButton
                variant="outline"
                disabled={!userMessage.trim()}
                onClick={() => {
                  if (
                    record("match", "사용자 안내 발송 대기", userMessage.trim())
                  ) {
                    setFeedback("예시 안내를 발송 대기에 추가했어요.");
                    setUserMessage("");
                  }
                }}
              >
                안내 발송
              </AdminButton>
            </section>
            <section className="svc-panel">
              <div className="svc-panel-head">
                <h2>내부 메모</h2>
                <FileText size={17} />
              </div>
              <label className="admin-field">
                <span>운영자 전용 메모</span>
                <textarea
                  rows={4}
                  value={internalNote}
                  onChange={(event) => setMemo(event.target.value)}
                />
              </label>
              <AdminButton
                variant="outline"
                disabled={!internalNote.trim()}
                onClick={() => {
                  if (
                    record("match", "내부 메모", internalNote.trim(), {
                      matchNote: internalNote.trim(),
                    })
                  )
                    setFeedback("내부 메모를 저장했어요.");
                }}
              >
                내부 메모 저장
              </AdminButton>
            </section>
          </div>
        </div>
        <aside className="admin-stack">
          <section className="svc-panel admin-action-panel">
            <div className="svc-label">처리 패널</div>
            <label className="admin-field">
              <span>담당자 배정</span>
              <select
                value={assignee}
                onChange={(event) =>
                  record("match", "담당자 배정", event.target.value, {
                    assignee: event.target.value,
                  })
                }
              >
                <option>김수민</option>
                <option>박지훈</option>
                <option>미배정</option>
              </select>
            </label>
            <div className="admin-action-list">
              {[
                "조건 재확인 요청",
                "일정 재조율 안내",
                "참석 확인 기록",
                "면접·결과 기록",
              ].map((item) => (
                <AdminButton
                  variant="outline"
                  key={item}
                  onClick={() => {
                    setAction(item);
                    setResult("");
                  }}
                >
                  {item}
                </AdminButton>
              ))}
            </div>
            <label className="admin-field">
              <span>상태 변경 이유</span>
              <textarea
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="변경 사유를 기록해 주세요"
              />
            </label>
            {feedback && (
              <div className="admin-saved" role="status">
                <CheckCircle2 size={16} />
                {feedback}
              </div>
            )}
          </section>
          <section className="svc-panel">
            <h2>연락 기록</h2>
            <div className="admin-history">
              <div>
                <i />
                <b>강사 면접 의사 확인</b>
                <small>12월 1일 10:42 · 자동 기록</small>
              </div>
              <div>
                <i />
                <b>후보 일정 전달</b>
                <small>12월 1일 11:18 · 강사에게 발송</small>
              </div>
              <div>
                <i />
                <b>양측 최종 확인</b>
                <small>12월 2일 14:32 · 면접 시각 확정</small>
              </div>
              <HistoryEntries state={state} section="match" />
            </div>
          </section>
        </aside>
      </div>
      {error && <p role="alert">{error}</p>}
      {action && (
        <ConfirmationDialog
          title={action}
          confirmLabel="확인하고 기록"
          onClose={() => setAction("")}
          onConfirm={logAction}
          disabled={!reason.trim() || Boolean(outcomes.length && !result)}
        >
          {outcomes.length > 0 && (
            <label className="admin-field">
              <span>결과</span>
              <select
                value={result}
                onChange={(event) => setResult(event.target.value)}
              >
                <option value="">결과 선택</option>
                {outcomes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          )}
          <label className="admin-field">
            <span>기록 사유</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </label>
        </ConfirmationDialog>
      )}
    </>
  );
}
