"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { Heading, Chip, AdminButton } from "./ui";
import {
  useAdminPreview,
  HistoryEntries,
  type ReportDecision,
} from "./preview";
import { ConfirmationDialog } from "../member/confirmation-dialog";

const initialDecision: ReportDecision = {
  action: "주의 안내",
  duration: "",
  basis:
    "제안 메시지의 구인 조건 안내가 오해를 줄 수 있어 사실관계를 확인합니다.",
  result:
    "접수해 주신 내용을 확인했습니다. 처리 결과와 추가 안내를 계정 알림으로 전달하겠습니다.",
  internal:
    "현재 제출된 증빙을 검토 중입니다. 상대에게 신고자의 연락처는 전달하지 않습니다.",
};
/** 신고 증빙을 확인하고 조치 결과와 근거를 기록한다. */
export function ReportManagement() {
  const { state, record, error } = useAdminPreview();
  const [draft, setDraft] = useState<Partial<ReportDecision>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const saved = state.report;
  const form = { ...initialDecision, ...saved, ...draft };
  const { action, duration, basis, result: userResult, internal } = form;
  const needsDuration = action === "기능 제한" || action === "이용 정지";
  const valid =
    !!basis.trim() && !!userResult.trim() && (!needsDuration || !!duration);
  const hasChanges = !saved || Object.keys(draft).length > 0;
  const blocked = !!state.blocked;
  /** 최종 확인한 조치와 기간·공개 안내·내부 기록을 한 결정으로 저장한다. */
  function confirmDecision() {
    if (!valid || !hasChanges) return;
    const report = {
      action,
      duration: needsDuration ? duration : "",
      basis: basis.trim(),
      result: userResult.trim(),
      internal: internal.trim(),
    };
    if (
      record(
        "report",
        "처리 결과 · " + action,
        [report.duration, report.basis].filter(Boolean).join(" · "),
        { report },
      )
    ) {
      setDraft({});
      setConfirmOpen(false);
    }
  }
  return (
    <>
      <Link href="/admin" className="svc-back">
        <ArrowLeft size={16} /> 업무 현황으로
      </Link>
      <Heading
        eyebrow="신고·제재 · RPT-2026-0101"
        title="신고 내용을 검토해요"
        description="필요한 조치를 선택하고 근거를 남깁니다. 신고자와 상대방의 민감정보를 공유하지 마세요."
        action={
          <Chip tone={saved ? "green" : "red"}>
            {saved ? "처리 완료" : "신규 접수"}
          </Chip>
        }
      />
      <div className="admin-report-layout">
        <div className="admin-stack">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>신고 접수 요약</h2>
                <p>접수 번호 RPT-2026-0101 · 2026년 12월 1일 10:17</p>
              </div>
              <Chip tone={saved ? "green" : "amber"}>
                {saved ? "검토 완료" : "검토 중"}
              </Chip>
            </div>
            <div className="admin-info-grid">
              <div>
                <small>신고 유형</small>
                <b>부정확한 구인 조건 안내</b>
              </div>
              <div>
                <small>대상</small>
                <b>BT-2026-0101 · 강사 1042</b>
              </div>
              <div>
                <small>신고자</small>
                <b>학원 계정 · 정보 보호</b>
              </div>
              <div>
                <small>현재 상태</small>
                <b>
                  {saved
                    ? ["처리 완료", saved.action, saved.duration]
                        .filter(Boolean)
                        .join(" · ")
                    : "신규 접수 · 미조치"}
                </b>
              </div>
            </div>
            <div className="admin-report-copy">
              <b>신고 내용</b>
              <p>
                “급여 범위와 실제 협의 내용이 다르게 전달될 수 있어 확인을
                요청합니다.”
              </p>
              <small>
                제안 단계에서 접수 · 신고자와 상대 연락처는 화면에 표시하지 않음
              </small>
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>관련 매칭 진행 이력</h2>
                <p>BT-2026-0101 · 중등 수학 정규 강사</p>
              </div>
              <Link href="/admin/matches/match-101" className="admin-row-link">
                매칭 열기 <ChevronRight size={16} />
              </Link>
            </div>
            <div className="admin-history admin-report-history">
              <div>
                <i />
                <b>비공개 제안 전달</b>
                <small>12월 1일 10:15 · 급여 220–250만 원, 세전</small>
              </div>
              <div>
                <i />
                <b>강사 면접 의사 확인</b>
                <small>12월 1일 10:42 · 개인정보 비공개 유지</small>
              </div>
              <div>
                <i />
                <b>신고 접수</b>
                <small>12월 1일 10:17 · 검토와 일정 조율 병행</small>
              </div>
              <HistoryEntries state={state} section="report" />
            </div>
            <div className="admin-evidence">
              <FileText size={19} />
              <span>
                <b>제안 메시지 사본</b>
                <small>운영 검토용 텍스트 증빙 · 첨부 1건</small>
              </span>
              <button
                type="button"
                aria-controls="admin-evidence-copy"
                aria-expanded={evidenceOpen}
                onClick={() => setEvidenceOpen(!evidenceOpen)}
              >
                {evidenceOpen ? "닫기" : "미리보기"}
              </button>
            </div>
            {evidenceOpen && (
              <blockquote
                id="admin-evidence-copy"
                className="admin-report-copy"
              >
                <b>제안 메시지 사본 · 검토용 예시</b>
                <p>
                  월 급여는 세전 220–250만 원 범위에서 협의합니다. 구체적인 제안
                  금액은 면접 전 확인해 주세요.
                </p>
              </blockquote>
            )}
          </section>
          <section className="svc-panel admin-block-panel">
            <div>
              <div className="svc-panel-head">
                <div>
                  <h2>차단과 운영 제재는 달라요</h2>
                  <p>
                    개인 차단은 본인의 화면·접촉 설정이며, 운영 제재는 서비스
                    규정에 따른 별도 조치입니다.
                  </p>
                </div>
                <LockKeyhole size={18} />
              </div>
              <div className="admin-block-actions">
                <span>
                  {blocked
                    ? "이 계정이 내 차단 목록에 추가되었습니다."
                    : "개인 차단 목록과 운영 조치는 별도로 기록됩니다."}
                </span>
                <button
                  type="button"
                  aria-pressed={blocked}
                  onClick={() =>
                    record(
                      "personal",
                      blocked ? "개인 차단 해제" : "개인 차단",
                      "강사 1042",
                      { blocked: !blocked },
                    )
                  }
                >
                  {blocked ? "차단 해제" : "내 차단 목록에 추가"}
                </button>
              </div>
            </div>
          </section>
        </div>
        <aside className="admin-stack">
          <section className="svc-panel admin-action-panel">
            <div className="svc-label">처리 결정</div>
            <label className="admin-field">
              <span>조치 수준</span>
              <select
                value={action}
                onChange={(event) =>
                  setDraft({ ...draft, action: event.target.value })
                }
              >
                <option>주의 안내</option>
                <option>기능 제한</option>
                <option>이용 정지</option>
                <option>기각</option>
              </select>
            </label>
            {needsDuration ? (
              <label className="admin-field">
                <span>적용 기간</span>
                <select
                  value={duration}
                  onChange={(event) =>
                    setDraft({ ...draft, duration: event.target.value })
                  }
                >
                  <option value="">기간 선택</option>
                  <option>24시간</option>
                  <option>7일</option>
                  <option>30일</option>
                  <option>영구</option>
                </select>
              </label>
            ) : null}
            <label className="admin-field">
              <span>처리 근거</span>
              <textarea
                rows={4}
                value={basis}
                onChange={(event) =>
                  setDraft({ ...draft, basis: event.target.value })
                }
              />
            </label>
            <label className="admin-field">
              <span>신고자에게 전달할 결과</span>
              <textarea
                rows={4}
                value={userResult}
                onChange={(event) =>
                  setDraft({ ...draft, result: event.target.value })
                }
              />
            </label>
            <label className="admin-field">
              <span>내부 기록</span>
              <textarea
                rows={3}
                value={internal}
                onChange={(event) =>
                  setDraft({ ...draft, internal: event.target.value })
                }
              />
            </label>
            <AdminButton
              disabled={!valid || !hasChanges}
              onClick={() => setConfirmOpen(true)}
            >
              처리 결과 저장
            </AdminButton>
            {saved && (
              <div className="admin-saved" role="status">
                <CheckCircle2 size={16} /> 처리 결과가 기록되었습니다.
              </div>
            )}
          </section>
        </aside>
      </div>
      {error && <p role="alert">{error}</p>}
      {confirmOpen && (
        <ConfirmationDialog
          title="처리 결과를 저장할까요?"
          confirmLabel="확인하고 저장"
          onClose={() => setConfirmOpen(false)}
          onConfirm={confirmDecision}
          disabled={!valid}
        >
          <p>
            {action}
            {needsDuration ? " · " + duration : ""}
          </p>
          <p>{basis}</p>
        </ConfirmationDialog>
      )}
    </>
  );
}
