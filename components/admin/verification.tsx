"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { Heading, Chip, AdminButton } from "./ui";
import {
  useAdminPreview,
  HistoryEntries,
  type VerificationChecks,
} from "./preview";
import { ConfirmationDialog } from "../member/confirmation-dialog";

const checkItems = [
  {
    key: "academy",
    label: "학원 기본정보",
    description: "학원명과 소재 지역이 신청 내용과 일치하는지 확인",
  },
  {
    key: "business",
    label: "사업자 정보",
    description: "등록 정보의 유효성과 상호 일치 여부 확인",
  },
  {
    key: "authority",
    label: "담당자 운영 권한",
    description: "대표자 본인 또는 위임 관계 증빙 확인",
  },
] as const;
/** 제출 서류를 확인하고 인증 결정을 기록한다. */
export function VerificationDetail() {
  const { state, record, error } = useAdminPreview();
  const decision = state.verification?.decision ?? "검수 대기";
  const [draftChecks, setChecks] = useState<VerificationChecks | null>(null);
  const checks = state.verification?.checks ??
    draftChecks ?? { academy: true, business: false, authority: false };
  const [draftReason, setReason] = useState<string | null>(null);
  const reason =
    state.verification?.reason ??
    draftReason ??
    "담당자 권한을 확인할 수 있는 서류를 추가로 확인해 주세요.";
  const [pendingDecision, setPendingDecision] = useState("");
  const [document, setDocument] = useState<
    "summary" | "business" | "authority"
  >("summary");
  const [note, setNote] = useState("");
  const complete = !!state.verification;
  /** 확인 항목을 바꿔도 실제 승인 결정은 별도로 확정한다. */
  function toggle(key: keyof VerificationChecks) {
    setChecks({ ...checks, [key]: !checks[key] });
  }
  /** 최종 선택한 결과·사유와 당시 확인 항목을 함께 보관한다. */
  function confirmDecision() {
    if (!pendingDecision || complete || !reason.trim()) return;
    if (pendingDecision === "승인" && !Object.values(checks).every(Boolean))
      return;
    if (
      record("verification", pendingDecision, reason.trim(), {
        verification: {
          decision: pendingDecision,
          reason: reason.trim(),
          checks,
        },
      })
    )
      setPendingDecision("");
  }
  return (
    <>
      <Link href="/admin" className="svc-back">
        <ArrowLeft size={16} /> 업무 현황으로
      </Link>
      <Heading
        eyebrow="인증 검수 · 신청 VER-2026-0101"
        title="한길학원 인증 검수"
        description="신청 정보를 확인하고 공개되는 인증 상태를 결정합니다."
        action={
          <Chip
            tone={
              decision === "검수 대기"
                ? "amber"
                : decision === "승인"
                  ? "green"
                  : "red"
            }
          >
            {decision}
          </Chip>
        }
      />
      <div className="admin-verification-layout">
        <div className="admin-stack">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>신청 요약</h2>
                <p>
                  2026년 11월 30일 09:14 접수 · 최근 보완 자료 11월 30일 12:08
                </p>
              </div>
              <Chip tone="amber">보완 자료 제출됨</Chip>
            </div>
            <div className="admin-info-grid">
              <div>
                <small>학원명</small>
                <b>한길학원</b>
              </div>
              <div>
                <small>사업자등록번호</small>
                <b>000-00-00000</b>
              </div>
              <div>
                <small>주소</small>
                <b>경북 구미시 인동동</b>
              </div>
              <div>
                <small>담당자 연락처</small>
                <b>010-0000-0001</b>
              </div>
              <div>
                <small>신청자 역할</small>
                <b>대표자 · 운영 권한 확인 요청</b>
              </div>
              <div>
                <small>희망 배지</small>
                <b>인증된 학원</b>
              </div>
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>제출 파일</h2>
                <p>
                  문서 샘플은 검토용 가상 내용입니다. 실제 신분증 이미지는
                  포함하지 않습니다.
                </p>
              </div>
              <FileText size={19} />
            </div>
            <div className="admin-document-grid">
              <button
                type="button"
                className="admin-document"
                aria-pressed={document === "business"}
                onClick={() => setDocument("business")}
              >
                <span>
                  <FileText size={24} />
                </span>
                <b>사업자등록증.pdf</b>
                <small>최신 발급본 · 2페이지 · 제출 12:08</small>
                <em>문서 미리보기</em>
              </button>
              <button
                type="button"
                className="admin-document"
                aria-pressed={document === "authority"}
                onClick={() => setDocument("authority")}
              >
                <span>
                  <FileCheck2 size={24} />
                </span>
                <b>학원 운영 권한 확인서.pdf</b>
                <small>위임 확인용 · 1페이지 · 제출 12:08</small>
                <em>문서 미리보기</em>
              </button>
            </div>
            <div className="admin-doc-preview">
              <div className="admin-doc-toolbar">
                <b>문서 미리보기 · 가상 문서</b>
                <span>확대 100%</span>
              </div>
              <div className="admin-paper" aria-live="polite">
                <div className="admin-paper-logo">
                  {document === "business"
                    ? "사업자등록증"
                    : document === "authority"
                      ? "학원 운영 권한 확인서"
                      : "학원 운영 확인 자료"}{" "}
                  <small>검토용 예시</small>
                </div>
                <div className="admin-paper-lines">
                  <span>상호: 한길학원</span>
                  <span>사업자등록번호: 000-00-00000</span>
                  <span>사업장 소재지: 경북 구미시 인동동</span>
                  <span>
                    {document === "business"
                      ? "등록 상태: 계속 사업자"
                      : document === "authority"
                        ? "위임 범위: 학원 운영 및 구인 담당"
                        : "대표자 및 운영 권한: 확인 필요"}
                  </span>
                </div>
                <div className="admin-paper-stamp">샘플</div>
              </div>
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>검수 체크리스트</h2>
                <p>
                  체크 결과는 내부 검수이며 이용자에게 보이는 배지와 구분됩니다.
                </p>
              </div>
              <Chip tone="gray">확인 항목 3</Chip>
            </div>
            <div className="admin-check-list">
              {checkItems.map(({ key, label, description }) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={checks[key]}
                    disabled={complete}
                    onChange={() => toggle(key)}
                  />
                  <span>
                    <b>{label}</b>
                    <small>{description}</small>
                  </span>
                  <Chip tone={checks[key] ? "green" : "gray"}>
                    {checks[key] ? "확인 완료" : "미확인"}
                  </Chip>
                </label>
              ))}
            </div>
            <div className="admin-previous-request">
              <b>이전 보완 요청 · 2026년 11월 29일 16:40</b>
              <p>
                사업자등록증 대표자 정보와 신청 담당자 권한을 확인할 수 있는
                최신 서류를 제출해 주세요.
              </p>
            </div>
          </section>
        </div>
        <aside className="admin-stack">
          <section className="svc-panel admin-decision-panel">
            <div className="svc-label">검수 결정</div>
            <h2>다음 조치를 선택하세요</h2>
            <p>
              승인 시 이용자 화면에는 ‘인증된 학원’ 배지가 표시됩니다.
              체크리스트와 별도로 승인 결정을 기록합니다.
            </p>
            <label className="admin-field">
              <span>결정 사유</span>
              <textarea
                value={reason}
                readOnly={complete}
                onChange={(event) => setReason(event.target.value)}
                rows={4}
              />
            </label>
            <div className="admin-decision-actions">
              <AdminButton
                variant="success"
                disabled={
                  complete ||
                  !reason.trim() ||
                  !Object.values(checks).every(Boolean)
                }
                onClick={() => setPendingDecision("승인")}
              >
                승인
              </AdminButton>
              <AdminButton
                variant="outline"
                disabled={complete || !reason.trim()}
                onClick={() => setPendingDecision("보완 요청")}
              >
                보완 요청
              </AdminButton>
              <AdminButton
                variant="danger"
                disabled={complete || !reason.trim()}
                onClick={() => setPendingDecision("반려")}
              >
                반려
              </AdminButton>
            </div>
            {complete && (
              <div className="admin-saved" role="status">
                <CheckCircle2 size={16} /> 결정 기록을 저장했습니다: {decision}
              </div>
            )}
            {pendingDecision && (
              <ConfirmationDialog
                title={pendingDecision + " 결정을 확정할까요?"}
                confirmLabel="확인하고 기록"
                onConfirm={confirmDecision}
                onClose={() => setPendingDecision("")}
              >
                <p>{reason}</p>
                <p>결정 사유와 체크 항목을 담당자 이력에 기록합니다.</p>
              </ConfirmationDialog>
            )}
            <div className="admin-public-badge">
              <ShieldCheck size={18} />
              <span>
                <b>이용자 공개 배지</b>
                <small>
                  {decision === "승인"
                    ? "인증된 학원 · 공개 예정"
                    : "미승인 · 현재 배지 없음"}
                </small>
              </span>
            </div>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <h2>담당자 기록</h2>
              <Activity size={17} />
            </div>
            <div className="admin-history">
              <div>
                <i />
                <b>보완 요청 발송</b>
                <small>11월 29일 16:40 · 김수민</small>
              </div>
              <div>
                <i />
                <b>보완 서류 접수</b>
                <small>11월 30일 12:08 · 한길학원</small>
              </div>
              <div>
                <i />
                <b>검수 진행 중</b>
                <small>11월 30일 12:18 · 김수민</small>
              </div>
              <HistoryEntries state={state} section="verification" />
            </div>
            <label className="admin-field">
              <span>내부 기록</span>
              <textarea
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="다음 검수 담당자에게 남길 기록"
              />
            </label>
            <AdminButton
              variant="outline"
              disabled={!note.trim()}
              onClick={() => {
                if (record("verification", "내부 기록", note.trim()))
                  setNote("");
              }}
            >
              기록 남기기
            </AdminButton>
          </section>
        </aside>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
