"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, ChevronRight } from "lucide-react";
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
    "공고 내용의 근무 조건 안내가 오해를 줄 수 있어 사실관계를 확인합니다.",
  result:
    "접수해 주신 내용을 확인했습니다. 처리 결과와 추가 안내를 계정 알림으로 전달하겠습니다.",
  internal:
    "접수된 신고 내용을 검토 중입니다. 상대에게 신고자의 연락처는 전달하지 않습니다.",
};
/** 신고 증빙을 확인하고 조치 결과와 근거를 기록한다. */
export function ReportManagement({ profile = false }: { profile?: boolean }) {
  const section = profile ? "profileReport" : "report";
  const reportId = profile ? "RPT-2026-0102" : "RPT-2026-0101";
  const match = profile ? "482167" : "482131";
  const { state, record, error } = useAdminPreview();
  const [draft, setDraft] = useState<Partial<ReportDecision>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const saved = state[section];
  const status = saved ? "처리 완료" : profile ? "검토 중" : "신규 접수";
  const form = {
    ...initialDecision,
    ...(profile
      ? { basis: "프로필의 수업 경력이 신고 내용과 일치하는지 확인합니다." }
      : {}),
    ...saved,
    ...draft,
  };
  const { action, duration, basis, result: userResult, internal } = form;
  const needsDuration = action === "기능 제한" || action === "이용 정지";
  const valid =
    !!basis.trim() && !!userResult.trim() && (!needsDuration || !!duration);
  const hasChanges = !saved || Object.keys(draft).length > 0;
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
        section,
        "처리 결과 · " + action,
        [report.duration, report.basis].filter(Boolean).join(" · "),
        { [section]: report },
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
        eyebrow={"신고·제재 · " + reportId}
        title="신고 내용을 검토해요"
        description="필요한 조치를 선택하고 근거를 남깁니다. 신고자와 상대방의 민감정보를 공유하지 마세요."
        action={
          <Chip tone={saved ? "green" : profile ? "amber" : "red"}>
            {status}
          </Chip>
        }
      />
      <div className="admin-report-layout">
        <div className="admin-stack">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>신고 접수 요약</h2>
                <p>접수 번호 {reportId} · 2026년 12월 1일 10:17</p>
              </div>
            </div>
            <div className="admin-info-grid">
              <div>
                <small>신고 유형</small>
                <b>
                  {profile ? "프로필 수업 경력" : "부정확한 구인 조건 안내"}
                </b>
              </div>
              <div>
                <small>대상</small>
                <b>
                  {profile
                    ? "매칭 482167 · 프로필 내용"
                    : "BT-1048 · 매칭 482131"}
                </b>
              </div>
              <div>
                <small>신고자</small>
                <b>{profile ? "학원" : "강사"} 계정 · 정보 보호</b>
              </div>
              <div>
                <small>현재 상태</small>
                <b>
                  {saved
                    ? [status, saved.action, saved.duration]
                        .filter(Boolean)
                        .join(" · ")
                    : status + " · 미조치"}
                </b>
              </div>
            </div>
            <div className="admin-report-copy">
              <b>신고 내용</b>
              <p>
                {profile
                  ? "등록된 수업 경력과 교육 대상의 사실 확인을 요청합니다."
                  : "급여 범위와 근무 조건의 표기가 일치하는지 확인을 요청합니다."}
              </p>
              <small>
                추천 단계에서 접수 · 신고자와 상대 연락처는 화면에 표시하지 않음
              </small>
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>관련 매칭 진행 이력</h2>
                <p>
                  매칭 {match} · {profile ? "프로필 내용" : "BT-1048"}
                </p>
              </div>
              <Link
                href={"/admin/matches/match-101?match=" + match}
                className="admin-row-link"
              >
                매칭 열기 <ChevronRight size={16} />
              </Link>
            </div>
            <div className="admin-history admin-report-history">
              <div>
                <i />
                <b>익명 추천 도착</b>
                <small>12월 1일 10:15 · 급여 220–250만 원, 세전</small>
              </div>
              <div>
                <i />
                <b>신고 접수</b>
                <small>12월 1일 10:17 · 검토와 일정 조율 병행</small>
              </div>
              <div>
                <i />
                <b>추천 조건 확인</b>
                <small>12월 1일 10:42 · 개인정보 비공개 유지</small>
              </div>
              <HistoryEntries state={state} section={section} />
            </div>
            <section
              className="admin-report-copy"
              aria-label="신고 당시 표시된 내용"
            >
              <h2>신고 당시 표시된 내용</h2>
              <b>
                {profile
                  ? "TC-482167 · 중등 수학 정규 강의"
                  : "BT-1048 · 중등 수학 정규 강사"}
              </b>
              <p>
                {profile
                  ? "중1 · 중2 · 중3 | 경력 3년 6개월 · 본인 입력 / 중등 내신, 개념·문제 풀이"
                  : "구미시 인동동 | 월 220–250만 원 · 세전 / 월 16:00–20:00 · 수 14:00–18:00 · 금 16:00–20:00"}
              </p>
            </section>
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
          <p>신고자에게 전달할 결과 · {userResult}</p>
          <p>운영팀 전용 · 처리 근거 및 내부 기록</p>
          <p>{basis}</p>
          <p>{internal.trim() || "입력한 내부 기록 없음"}</p>
          {error && <p role="alert">{error}</p>}
        </ConfirmationDialog>
      )}
    </>
  );
}
