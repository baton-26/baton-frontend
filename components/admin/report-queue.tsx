"use client";
import { useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import {
  reports,
  reportDetail,
  measures,
  reviewReport,
  revoke,
  type Review,
} from "@/app/_lib/api/report-review";
import { statuses } from "@/app/_lib/api/safety";
import { appendPage } from "@/app/_lib/api/member-data";
import { moment } from "@/app/_lib/api/interviews";
import { label } from "@/app/_lib/api/jobs";
import {
  MemberWorkspace,
  useMemberAction,
  ActionMessage,
} from "../member/workspace";
import { Entry, Facts, CodeField } from "../member/work-controls";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { resolveRegions } from "../member/region-names";
const history: Record<string, string> = {
  RECOMMENDED: "추천",
  RESPONDED: "응답",
  INTERVIEWING: "매칭 성사",
  SCHEDULING: "일정 조율",
  CONFIRMED: "일정 확정",
  CLOSED: "매칭 종료",
  HIRED: "채용",
  NOT_HIRED: "미채용",
  CANCELLED: "면접 취소",
};
/** 조회할 때마다 감사 기록이 생기므로 클릭한 신고만 열람한다. */
export async function readReport(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const item = await reportDetail(user, id, signal);
  if (!item.conditions) return item;
  const [region] = await resolveRegions(user, [item.conditions.region], signal);
  return { ...item, conditions: { ...item.conditions, region: region.label } };
}
/** 처리 근거와 전달용 답변, 운영 메모를 별도 필드에 저장한다. */
export function CaseEditor({
  returnLabel = "신고 목록으로",
  user,
  initial,
  close,
}: {
  user: WebMember;
  initial: Review;
  close: (message?: string) => void;
  returnLabel?: string;
}) {
  const [item, setItem] = useState(initial),
    [decision, setDecision] = useState({
      action: "",
      resolution: "",
      reporterReply: "",
      internalNote: "",
    }),
    [reason, setReason] = useState("");
  const [prompt, setPrompt] = useState<"resolve" | "revoke">();
  const action = useMemberAction(),
    measure = item.measure;
  /** 처리 성공 뒤 원문을 지우고 목록만 갱신한다. */
  function submit() {
    setPrompt(undefined);
    if (prompt === "resolve")
      action.run(
        (s) => reviewReport(user, item, s, decision),
        () => close("신고 처리를 완료했어요."),
      );
    if (prompt === "revoke")
      action.run(
        (s) => revoke(user, item.id, reason, s),
        () => close("이번 신고에 따른 정지를 해제했어요."),
      );
  }
  return (
    <fieldset className="member-stack" disabled={action.busy}>
      <button className="svc-btn outline" onClick={() => close()}>
        {returnLabel}
      </button>
      <section className="cf-card member-stack">
        <h2>
          {item.number} · {statuses[item.status]}
        </h2>
        <p>
          {item.category} · {item.type}
        </p>
        {item.reason === null ? (
          <p>보관 기간이 지나 신고 사유와 처리 근거, 답변 원문이 삭제됐어요.</p>
        ) : (
          <>
            <h3>신고 사유</h3>
            <p>{item.reason}</p>
          </>
        )}
        {item.conditions ? (
          <details>
            <summary>신고 당시 익명 조건</summary>
            <h3>공고 조건</h3>
            <Facts rows={{ "근무 지역": item.conditions.region, ...item.conditions.job }} />
            <h3>강사 조건</h3>
            <Facts rows={item.conditions.teacher} />
          </details>
        ) : (
          <p>이 회차의 익명 조건은 더 이상 보관하지 않아요.</p>
        )}
        <details>
          <summary>매칭 진행 이력</summary>
          {item.history.map((event, i) => (
            <p key={i}>
              {moment(event.at)} · {history[event.type] ?? event.type}
            </p>
          ))}
        </details>
      </section>
      {item.status === "NEW" ? (
        <button
          className="svc-btn primary"
          onClick={() =>
            action.run((s) => reviewReport(user, item, s), setItem)
          }
        >
          검토 맡기
        </button>
      ) : item.status === "REVIEWING" ? (
        item.mine ? (
          <section className="cf-card member-stack">
            <h2>조치 결정</h2>
            <CodeField
              name="조치"
              value={decision.action}
              options={measures}
              change={(v) => setDecision({ ...decision, action: v })}
              required
            />
            {(
              [
                ["resolution", "처리 근거"],
                ["reporterReply", "신고자에게 전달할 결과"],
                ["internalNote", "내부 기록"],
              ] as const
            ).map(([key, title]) => (
              <Entry
                key={key}
                name={title}
                max={2000}
                required={key !== "internalNote"}
                type="textarea"
                error={action.field(key)}
                value={decision[key]}
                change={(v) => setDecision({ ...decision, [key]: v })}
                hint={
                  key === "reporterReply"
                    ? "신고자가 읽을 수 있어요. 개인 정보와 내부 판단 근거는 적지 마세요."
                    : "운영자에게만 표시돼요."
                }
              />
            ))}
            <button
              className="svc-btn primary"
              disabled={
                !decision.action ||
                !decision.resolution.trim() ||
                !decision.reporterReply.trim()
              }
              onClick={() => setPrompt("resolve")}
            >
              처리 내용 확인
            </button>
          </section>
        ) : (
          <p>다른 운영자가 검토하고 있어요.</p>
        )
      ) : (
        <section className="cf-card member-stack">
          <h2>처리 결과</h2>
          {item.decision && (
            <Facts
              rows={item.reason === null ? { 조치: item.decision.조치 } : item.decision}
            />
          )}
          {measure && (
            <>
              <p>
                {measure.kind === "WARNING" ? "경고" : "이용 정지"} ·{" "}
                {moment(measure.start)}{" "}
                {measure.end && "~ " + moment(measure.end)}
              </p>
              {measure.revokedAt ? (
                <p>
                  {moment(measure.revokedAt)} 해제 ·{" "}
                  {measure.reason === "파기됨" ? "해제 사유 보관 기간 종료" : measure.reason}
                </p>
              ) : (
                measure.kind === "SUSPENSION" && (
                  <>
                    <Entry
                      name="조기 해제 근거"
                      required
                      max={2000}
                      value={reason}
                      change={setReason}
                      type="textarea"
                      error={action.field("reason")}
                    />
                    <button
                      className="svc-btn outline"
                      disabled={!reason.trim()}
                      onClick={() => setPrompt("revoke")}
                    >
                      정지 해제
                    </button>
                  </>
                )
              )}
            </>
          )}
        </section>
      )}
      <ActionMessage action={action} />
      {prompt && (
        <ConfirmationDialog
          title={
            prompt === "resolve"
              ? "처리 내용을 확정할까요?"
              : "이번 이용 정지를 해제할까요?"
          }
          confirmLabel={prompt === "resolve" ? "처리 확정" : "정지 해제"}
          onClose={() => setPrompt(undefined)}
          onConfirm={submit}
        >
          {prompt === "resolve" ? (
            <>
              <p>
                {item.number} · {label(measures, decision.action)}
              </p>
              {decision.action.startsWith("SUSPEND_") && (
                <p>
                  모집이나 구직이 중지되고 진행 중인 추천과 시작 전 면접이
                  종료돼요. 공개 동의도 해제돼요.
                </p>
              )}
              <p>신고자에게 전달할 결과</p>
              <p>{decision.reporterReply}</p>
            </>
          ) : (
            <p>
              다른 조치는 유지되며 중지된 공고, 매칭, 동의는 복원되지 않아요.
            </p>
          )}
        </ConfirmationDialog>
      )}
    </fieldset>
  );
}
/** 목록 탭과 다음 페이지 전환은 상세 감사 조회와 분리한다. */
function Queue({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof reports>>;
}) {
  const [page, setPage] = useState(initial),
    [status, setStatus] = useState("NEW"),
    [selected, setSelected] = useState<Review>();
  const action = useMemberAction();
  /** 목록을 갱신하는 동안 이전 원문은 남겨두지 않는다. */
  function load(next: string, cursor?: string, message?: string) {
    setSelected(undefined);
    action.run(
      (s) => reports(user, s, next, cursor),
      (result) => {
        setPage(cursor ? appendPage(page, result) : result);
        setStatus(next);
      },
      message,
    );
  }
  if (selected)
    return (
      <CaseEditor
        key={selected.id}
        user={user}
        initial={selected}
        close={(message) => load(status, undefined, message)}
      />
    );
  return (
    <fieldset className="member-stack" disabled={action.busy}>
      <div className="member-actions">
        {Object.entries(statuses).map(([k, v]) => (
          <button
            className={"svc-btn " + (k === status ? "primary" : "outline")}
            aria-pressed={k === status}
            key={k}
            onClick={() => load(k)}
          >
            {v}
          </button>
        ))}
      </div>
      <ActionMessage action={action} />
      {!page.items.length && (
        <p className="cf-card">해당 상태의 신고가 없어요.</p>
      )}
      {page.items.map((item) => (
        <article key={item.id} className="cf-card member-stack">
          <h2>
            {item.number} · {item.category}
          </h2>
          <p>
            {item.type} · {moment(item.createdAt)}
          </p>
          <button
            className="svc-btn outline"
            onClick={() =>
              action.run((s) => readReport(user, item.id, s), setSelected)
            }
          >
            신고 상세 열람
          </button>
        </article>
      ))}
      {page.nextCursor && (
        <button
          className="svc-btn outline"
          onClick={() => load(status, page.nextCursor!)}
        >
          신고 더 보기
        </button>
      )}
    </fieldset>
  );
}
/** 운영자 전용 신고 업무 목록이다. */
export function ReportQueue() {
  return (
    <MemberWorkspace
      title="신고 관리"
      description="상세 열람은 기록돼요. 처리에 필요한 신고만 확인하세요."
      load={reports}
    >
      {(user, data) => <Queue user={user} initial={data} />}
    </MemberWorkspace>
  );
}
