"use client";
import Link from "next/link";
import { useState } from "react";
import { Activity, ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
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
    description:
      "사업자등록번호·대표자 이름·개업일자가 국세청 정보와 일치하는지 확인",
  },
  {
    key: "authority",
    label: "담당자 운영 권한",
    description:
      "신청자가 이 학원의 운영자인지 확인 (필요하면 학원 대표 번호로 확인)",
  },
] as const;
/** 사업자 등록 정보를 확인하고 인증 결정을 기록한다. */
export function VerificationDetail() {
  const { state, record, error } = useAdminPreview();
  const decision = state.verification?.decision ?? "검수 대기";
  const [draftChecks, setChecks] = useState<VerificationChecks | null>(null);
  const checks = state.verification?.checks ??
    draftChecks ?? { academy: true, business: false, authority: false };
  const [draftReason, setReason] = useState<string | null>(null);
  const reason = state.verification?.reason ?? draftReason ?? "";
  const [pendingDecision, setPendingDecision] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  /** 운영자가 선택한 항목 한 개만 복사한다. */
  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyMessage(label + " 복사 완료");
    } catch {
      setCopyMessage("복사하지 못했어요. 값을 선택해 직접 복사해 주세요.");
    }
  }
  /** 각 항목의 확인 여부만 변경한다. 승인에는 별도 결정이 필요하다. */
  function selectAll(checked: boolean) {
    setChecks({ academy: checked, business: checked, authority: checked });
  }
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
          note: note.trim(),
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
          <section className="svc-panel business-review">
            <div className="svc-panel-head">
              <h2>신청 요약</h2>
              <Chip tone="amber">보완 접수</Chip>
            </div>
            <p>11월 28일(토) 신청 · 11월 30일(월) 12:08 재신청</p>
            <dl>
              {[
                ["학원명", "한길학원"],
                ["구분 이름", "본원"],
                ["주소", "경북 구미시 인동중앙로 32, 3층"],
                ["담당자 연락처", "010-0000-0001"],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <h3>국세청 조회 정보</h3>
            <dl>
              {[
                ["사업자등록번호", "000-00-00000"],
                ["대표자 이름", "김하늘"],
                ["개업일자", "2021. 03. 02."],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                  <button
                    type="button"
                    aria-label={name + " 복사"}
                    onClick={() => copy(name, value)}
                  >
                    복사
                  </button>
                </div>
              ))}
            </dl>
            <p role="status">
              {copyMessage ||
                "국세청 조회 결과와 세 항목을 모두 대조해 주세요."}
            </p>
          </section>
          <section className="svc-panel business-review">
            <h2>제출 회차별 입력 정보</h2>
            <h3>대표자 이름</h3>
            <div className="admin-compare">
              <div>
                1차 · 최초 신청<b>김하린</b>
              </div>
              <div>
                2차 · 재신청<b>김하늘</b>
              </div>
            </div>
            <p>그 외 입력 정보는 이전 신청과 동일합니다.</p>
          </section>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>검수 체크리스트</h2>
                <p>
                  체크 결과는 내부 검수이며 이용자에게 보이는 배지와 구분됩니다.
                </p>
              </div>
              <div className="review-bulk">
                <button
                  type="button"
                  disabled={complete}
                  onClick={() => selectAll(true)}
                >
                  모두 선택
                </button>
                <button
                  type="button"
                  disabled={complete}
                  onClick={() => selectAll(false)}
                >
                  모두 해제
                </button>
              </div>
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
              <p>대표자 이름을 확인한 후 다시 신청해 주세요.</p>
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
                placeholder="조회 결과와 일치하지 않는 항목을 알려 주세요."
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
                <p>신청자에게는 결정과 사유만 전달돼요.</p>
                <p>신청자에게 전달할 사유 · {reason}</p>
                <p>내부 메모 · 신청자에게 전달되지 않아요</p>
                <p>{note.trim() || "입력한 메모 없음"}</p>
                {error && <p role="alert">{error}</p>}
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
                <b>보완 신청 접수</b>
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
              <span>내부 메모 · 신청자에게 전달되지 않아요</span>
              <textarea
                rows={3}
                disabled={complete}
                maxLength={1000}
                value={state.verification?.note ?? note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="다음 검수 담당자에게 남길 기록"
              />
            </label>
            <p>내부 메모는 검수 결정과 함께 저장돼요.</p>
          </section>
        </aside>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
