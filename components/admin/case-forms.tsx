"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { proxyResult, resolveDispute } from "@/app/admin/matches/actions";
import { InterviewResultForm } from "../member/interview-result-form";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import {
  hiringLabels,
  absenceLabels,
  type ResultDecision,
} from "../member/interview-result-types";
import type { Slot } from "../member/interview-types";
import { AdminButton } from "./ui";

/** 담당자가 보고 있는 매칭 번호와 제출 직전 대조할 버전이다. */
type CaseProps = { number: string; revision: number; posting: string };

/** 미처리 이의를 확인하고 결정과 근거를 중복 없이 제출한다. */
export function DisputeForm({ number, revision, posting }: CaseProps) {
  const [checked, setChecked] = useState(false);
  const [evidence, setEvidence] = useState("");
  const [outcome, setOutcome] = useState<"hired" | "not-hired" | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  /** 오류나 네트워크 단절 시 작성한 근거와 선택을 유지한다. */
  function save() {
    if (!outcome || !checked || !evidence.trim() || pending) return;
    start(async () => {
      setError("");
      try {
        if (
          !(await resolveDispute(number, revision, outcome, evidence, checked))
        )
          setError(
            "이미 처리됐거나 권한이 변경됐어요. 목록을 다시 확인해 주세요.",
          );
      } catch {
        setError(
          "저장하지 못했어요. 입력한 내용을 확인하고 다시 시도해 주세요.",
        );
      }
    });
  }
  return (
    <section className="svc-panel ir-panel ir-review">
      <strong>
        매칭 {number} / {posting}
      </strong>
      <h1>채용 이의 검토</h1>
      <p>원장과 강사에게 각각 확인한 뒤 근거와 최종 결과를 기록해 주세요.</p>
      <div className="ir-summary">
        <dl className="ir-facts">
          <div>
            <dt>기존 기록</dt>
            <dd>진행함 · 채용</dd>
          </div>
          <div>
            <dt>현재 상태</dt>
            <dd>운영자 확인 중</dd>
          </div>
          <div>
            <dt>정보 공개</dt>
            <dd>양측 열람 종료</dd>
          </div>
        </dl>
      </div>
      <label className="admin-field">
        <span>확인 근거 * · 운영자만 볼 수 있어요</span>
        <textarea
          rows={4}
          required
          maxLength={1000}
          placeholder="양측에 확인한 근거를 입력해 주세요."
          value={evidence}
          disabled={pending}
          onChange={(e) => setEvidence(e.target.value)}
        />
      </label>
      <fieldset disabled={pending}>
        <legend>최종 결과 *</legend>
        <div className="ir-attendance">
          {(["hired", "not-hired"] as const).map((option) => (
            <label className="ir-choice" key={option}>
              <input
                type="radio"
                name="outcome"
                checked={outcome === option}
                onChange={() => setOutcome(option)}
              />
              <span>{hiringLabels[option]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="case-confirm">
        <input
          type="checkbox"
          disabled={pending}
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        원장과 강사에게 각각 확인했어요.
      </label>
      <p className="ir-info">
        양쪽에는 결과만 알려요. 개인정보는 다시 공개되지 않아요.
      </p>
      {error && <p role="alert">{error}</p>}
      <AdminButton
        onClick={save}
        disabled={!checked || !evidence.trim() || !outcome || pending}
      >
        {pending ? "저장 중" : "최종 결과 확정"}
      </AdminButton>
    </section>
  );
}

/** 별도 시연과 당사자 공유 면접에서 같은 최종 확인 문구를 사용한다. */
export function ProxyDialog({
  decision,
  number,
  posting,
  confirm,
  cancel,
  error,
  pending = false,
}: {
  decision: ResultDecision;
  number: string;
  posting: string;
  confirm: () => void;
  cancel: () => void;
  error?: string;
  pending?: boolean;
}) {
  return (
    <ConfirmationDialog
      title="면접 결과를 대신 기록할까요?"
      onClose={() => {
        if (!pending) cancel();
      }}
      onConfirm={confirm}
      confirmLabel={pending ? "저장 중" : "확인하고 기록"}
      disabled={pending}
    >
      <p>
        매칭 {number} · {posting}
      </p>
      <p>
        {decision.held
          ? "진행함 · " + hiringLabels[decision.hiring]
          : "진행하지 않음 · " +
            absenceLabels[decision.reason] +
            " · " +
            (decision.next === "close" ? "매칭 종료" : "일정 다시 잡기")}
      </p>
      <p>
        선택한 결과가 해당 매칭에 반영되고 운영 이력에 남아요. 미진행 사유는
        운영팀에만 남고 양측에 전달되지 않아요.
      </p>
      {decision.held && decision.hiring === "hired" && (
        <p>모집 상태는 유지되고 강사에게 확인을 요청해요.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </ConfirmationDialog>
  );
}

/** 확정된 실제 미리보기 면접을 다시 확인한 뒤 운영자 권한으로 대리 입력한다. */
export function ProxyForm({
  number,
  posting,
  revision,
  slot,
  undecided,
}: CaseProps & { slot: Slot; undecided: boolean }) {
  const [decision, setDecision] = useState<ResultDecision | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  /** 대리 입력에서는 모집을 종료하거나 강사 확인을 건너뛸 수 없다. */
  function save() {
    if (!decision || pending) return;
    start(async () => {
      setError("");
      try {
        if (!(await proxyResult(number, revision, decision))) {
          setError("기록이 변경됐어요. 목록을 다시 확인해 주세요.");
          return;
        }
        setDecision(null);
        if (!decision.held && decision.next === "reschedule")
          router.replace("/admin/matches");
      } catch {
        setError("대리 기록을 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <>
      <h1>면접 결과 대리 기록</h1>
      <InterviewResultForm
        number={number}
        posting={posting}
        slot={slot}
        revision={revision}
        undecided={undecided}
        requested={false}
        onOperatorSave={(value) => {
          setDecision(value);
          setError("");
          return true;
        }}
      />
      {decision && (
        <ProxyDialog
          number={number}
          posting={posting}
          decision={decision}
          confirm={save}
          cancel={() => setDecision(null)}
          error={error}
          pending={pending}
        />
      )}
    </>
  );
}
