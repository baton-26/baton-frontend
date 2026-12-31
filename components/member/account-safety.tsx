"use client";
import { useState, useTransition } from "react";
import { unblock, fileReport } from "@/app/account/actions";
import type { SafetyReport } from "@/app/account/safety";
import { ConfirmationDialog } from "./confirmation-dialog";
import { Action, Pill } from "./ui";

/** 로그인된 계정에 허용된 익명 차단·신고 내역과 신고할 수 있는 대상이다. */
export type SafetyProps = {
  blocked: string | null;
  reports: SafetyReport[];
  targets: { number: string; label: string }[];
};

/** 차단 해제·신고 입력·검토·접수 이력을 나누고 실패한 제출의 내용은 그대로 유지한다. */
export function AccountSafety({
  data,
  owner,
}: {
  data: SafetyProps;
  owner: boolean;
}) {
  const [dialog, setDialog] = useState<
    "unblock" | "edit" | "review" | SafetyReport | null
  >(null);
  const [target, setTarget] = useState(data.targets[0]?.number ?? "");
  const [filter, setFilter] = useState("전체");
  const reports = data.reports.filter(
    (row) => filter === "전체" || filter === row.status,
  );
  const [reason, setReason] = useState("");
  const [request, setRequest] = useState("");
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const category = owner ? "프로필 내용" : "공고 내용";
  const selected = data.targets.find((item) => item.number === target);
  /** 취소 때만 새 신고 초안을 폐기한다. 확인 화면에서 한 단계 돌아가면 내용을 유지한다. */
  function close() {
    if (pending) return;
    setError("");
    if (dialog === "review") {
      setDialog("edit");
      return;
    }
    setReason("");
    setRequest("");
    setDialog(null);
  }
  /** 확인 단계에서만 실제 미리보기 저장을 요청한다. */
  function submit() {
    if (pending) return;
    if (typeof dialog === "object") {
      close();
      return;
    }
    setError("");
    setFeedback("");
    if (dialog === "edit") {
      if (!selected || !reason.trim() || reason.length > 500) {
        setError("신고할 내용과 대상을 확인해 주세요.");
        return;
      }
      setDialog("review");
      return;
    }
    start(async () => {
      try {
        if (dialog === "unblock") {
          if (!(await unblock())) throw new Error();
          setFeedback("차단을 해제했어요.");
        } else {
          const id = await fileReport(target, reason, request);
          if (!id) throw new Error();
          setFilter("전체");
          setFeedback("신고를 접수했어요. 접수 번호 " + id);
        }
        setReason("");
        setDialog(null);
        setRequest("");
      } catch {
        setError(
          dialog === "unblock"
            ? "차단을 해제하지 못했어요. 다시 시도해 주세요."
            : "신고를 저장하지 못했어요. 입력하신 내용은 그대로예요. 다시 시도해 주세요.",
        );
      }
    });
  }
  return (
    <>
      {feedback && (
        <p className="svc-save-feedback" role="status">
          {feedback}
        </p>
      )}
      <section className="svc-panel member-safety">
        <h2>차단한 계정</h2>
        <p>차단한 상대와는 새 추천을 받지 않아요.</p>
        {data.blocked ? (
          <div className="svc2-setting-row">
            <span>
              <b>{data.blocked}</b>
              <small>2026. 11. 28. 차단</small>
            </span>
            <Action variant="outline" onClick={() => setDialog("unblock")}>
              차단 해제
            </Action>
          </div>
        ) : (
          <p>차단한 계정이 없어요.</p>
        )}
      </section>
      <section className="svc-panel member-safety">
        <h2>신고 처리 내역</h2>
        <p>신고를 선택하면 현재 처리 상태를 볼 수 있어요.</p>
        <label className="svc-field">
          처리 상태
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            {["전체", "접수", "검토 중", "처리 완료"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <p role="status">
          {reports.length
            ? "신고 " + reports.length + "건"
            : "해당하는 신고 내역이 없어요."}
        </p>
        {reports.map((row) => (
          <button
            className="member-report-row"
            key={row.id}
            type="button"
            onClick={() => setDialog(row)}
          >
            <span>
              <b>{row.category} 신고</b>
              <small>{row.id}</small>
            </span>
            <Pill tone={row.status === "처리 완료" ? "gray" : "amber"}>
              {row.status}
            </Pill>
          </button>
        ))}
        <p>신고 종결 30일 후에는 신고 사유와 답변 등 원문이 삭제돼요.</p>
        {data.targets.length > 0 && (
          <Action
            variant="outline"
            onClick={() => {
              setFeedback("");
              setRequest(crypto.randomUUID());
              setDialog("edit");
            }}
          >
            새 신고 접수
          </Action>
        )}
      </section>
      {dialog && (
        <ConfirmationDialog
          key={typeof dialog === "object" ? dialog.id : dialog}
          title={
            dialog === "unblock"
              ? "차단을 해제할까요?"
              : dialog === "edit"
                ? "신고 사유를 적어 주세요"
                : dialog === "review"
                  ? "이 내용으로 신고할까요?"
                  : "신고 처리 상태"
          }
          onConfirm={submit}
          onClose={close}
          disabled={pending}
          confirmLabel={
            pending
              ? "저장 중"
              : error && dialog !== "edit"
                ? "다시 시도"
                : dialog === "unblock"
                  ? "차단 해제"
                  : dialog === "edit"
                    ? "신고 내용 확인"
                    : dialog === "review"
                      ? "신고 접수"
                      : "확인"
          }
          closeLabel={
            dialog === "review"
              ? "수정하기"
              : typeof dialog === "object"
                ? "목록으로"
                : "취소"
          }
        >
          <div className="member-report-body">
            {dialog === "unblock" ? (
              <>
                <p>{data.blocked}</p>
                <p>해제하면 조건에 따라 다시 추천될 수 있어요.</p>
              </>
            ) : typeof dialog === "object" ? (
              <>
                <b>
                  {dialog.id} · {dialog.status}
                </b>
                <p>
                  {dialog.target} · {dialog.category} 신고
                </p>
                <p>
                  {dialog.status === "처리 완료"
                    ? "처리 완료 후 보관 기간이 지나 답변 원문을 볼 수 없어요."
                    : dialog.status === "검토 중"
                      ? "운영자가 신고 내용을 확인하고 있어요."
                      : "신고를 접수했어요. 운영자가 내용을 확인할 예정이에요."}
                </p>
              </>
            ) : (
              <>
                {dialog === "edit" ? (
                  <label className="svc-field">
                    신고 대상
                    <select
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                    >
                      {data.targets.map((item) => (
                        <option value={item.number} key={item.number}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p>신고 대상 · {selected?.label}</p>
                )}
                <p>구분 · {category}</p>
                {dialog === "edit" ? (
                  <label className="svc-field">
                    신고 사유 *
                    <textarea
                      placeholder="신고할 내용을 구체적으로 입력해 주세요."
                      required
                      maxLength={500}
                      rows={5}
                      value={reason}
                      onChange={(e) => {
                        setError("");
                        setReason(
                          e.target.value
                            .slice(0, 500)
                            .replace(/[\uD800-\uDBFF]$/, ""),
                        );
                      }}
                    />
                    <small>
                      이름과 연락처 등 개인정보는 적지 마세요. {reason.length} /
                      500
                    </small>
                  </label>
                ) : (
                  <>
                    <p className="member-report-reason">{reason.trim()}</p>
                    <p>신고 당시 표시된 내용과 함께 운영자가 검토해요.</p>
                  </>
                )}
                <p>상대에게 신고자의 연락처는 전달하지 않습니다.</p>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </ConfirmationDialog>
      )}
    </>
  );
}
