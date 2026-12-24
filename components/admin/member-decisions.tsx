"use client";
import { useState } from "react";
import { isMemberId } from "../job-identifiers";
import type { WebMember } from "@/app/_lib/api/session";
import {
  decisions,
  disputes,
  resolve,
  resultStates,
  type Result,
} from "@/app/_lib/api/hiring";
import { appendPage } from "@/app/_lib/api/member-data";
import { moment } from "@/app/_lib/api/interviews";
import { matchNumber } from "@/app/_lib/api/recommendations";
import { label } from "@/app/_lib/api/jobs";
import { CodeField, Entry } from "../member/work-controls";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import {
  ActionMessage,
  useMemberAction,
  MemberWorkspace,
} from "../member/workspace";
import { AttendanceForm, ReportHiring } from "../member/hiring-panel";
/** 별도 운영 조회 API가 없으므로 확인한 대상의 식별값을 명시적으로 받는다. */
function ProxyRecord({ user }: { user: WebMember }) {
  const [kind, setKind] = useState(""),
    [id, setId] = useState(""),
    [slotId, setSlot] = useState(""),
    [version, setVersion] = useState(""),
    [notice, setNotice] = useState("");
  const valid = isMemberId(id),
    scheduleVersion = Number(version);
  return (
    <details className="cf-card">
      <summary>운영자 대리 기록</summary>
      <div className="member-stack">
        <p>
          당사자에게 요청 내용을 확인한 경우에만 사용하세요. 운영 기록에서
          확인한 UUID가 필요해요.
        </p>
        <CodeField
          name="기록 업무"
          value={kind}
          change={(v) => {
            setKind(v);
            setNotice("");
          }}
          options={{
            attendance: "면접 진행 여부",
            report: "채용 결과",
            change: "결정 전 결과 변경",
          }}
        />
        <Entry
          name="매칭 UUID"
          value={id}
          change={setId}
          error={id && !valid ? "매칭 UUID를 확인해 주세요." : undefined}
        />
        {kind === "attendance" && (
          <>
            <Entry
              name="일정 회차"
              type="number"
              value={version}
              change={setVersion}
            />
            <Entry name="확정 후보 UUID" value={slotId} change={setSlot} />
            {valid &&
              isMemberId(slotId) &&
              Number.isSafeInteger(scheduleVersion) &&
              scheduleVersion > 0 && (
                <AttendanceForm
                  key={id + slotId + version}
                  user={user}
                  meeting={{ id, slotId, scheduleVersion }}
                  onSaved={(held) => {
                    setKind(held ? "report" : "");
                    setNotice("면접 기록을 저장했어요.");
                  }}
                />
              )}
          </>
        )}
        {valid && kind && kind !== "attendance" && (
          <ReportHiring
            key={id + kind}
            id={id}
            user={user}
            undecided={kind === "change"}
            onSaved={(row) => {
              setNotice(
                matchNumber(user, row.matchNo) +
                  " · " +
                  resultStates[row.status],
              );
              setKind("");
            }}
          />
        )}
        {notice && <p role="status">{notice}</p>}
      </div>
    </details>
  );
}
/** 사실 확인과 처리 근거를 남겨야 판정할 수 있다. */
function Decision({
  user,
  item,
}: {
  user: WebMember;
  item: Awaited<ReturnType<typeof disputes>>["items"][number];
}) {
  const [checked, setChecked] = useState(false),
    [outcome, setOutcome] = useState(""),
    [grounds, setGrounds] = useState(""),
    [done, setDone] = useState<Result>(),
    [prompt, setPrompt] = useState(false);
  const action = useMemberAction();
  return (
    <fieldset className="cf-card member-stack" disabled={action.busy}>
      <h2>{matchNumber(user, item.matchNo)}</h2>
      {done ? (
        <p role="status">{done.message}</p>
      ) : (
        <>
          <p>
            보고 · {moment(item.reportedAt)} /{" "}
            {item.disputedAt
              ? "이의 접수 · " + moment(item.disputedAt)
              : "운영자 확인 필요"}
          </p>
          <CodeField
            required
            name="최종 결과"
            value={outcome}
            change={setOutcome}
            options={decisions}
          />
          <Entry
            required
            name="확인 근거"
            type="textarea"
            value={grounds}
            max={1000}
            change={setGrounds}
            error={action.field("grounds")}
            hint="확인 방법과 결론을 기록하세요. 이름과 연락처는 적지 마세요."
          />
          <label className="member-check">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            양쪽에 사실을 확인했습니다.
          </label>
          <button
            className="svc-btn primary"
            disabled={!checked || !outcome || !grounds.trim()}
            onClick={() => setPrompt(true)}
          >
            결과 확정
          </button>
          {prompt && (
            <ConfirmationDialog
              title="최종 결과를 확정할까요?"
              confirmLabel="확정하기"
              onClose={() => setPrompt(false)}
              onConfirm={() => {
                setPrompt(false);
                action.run(
                  (s) => resolve(user, item.id, outcome, grounds, s),
                  setDone,
                );
              }}
            >
              <p>
                {matchNumber(user, item.matchNo)} · {label(decisions, outcome)}{" "}
                결과만 양쪽에 알려요. 기존 동의는 복원되지 않아요.
              </p>
            </ConfirmationDialog>
          )}
          <ActionMessage action={action} />
        </>
      )}
    </fieldset>
  );
}
/** 운영자 전용 미처리 목록의 커서를 유지한다. */
function ReviewList({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof disputes>>;
}) {
  const [page, setPage] = useState(initial),
    action = useMemberAction();
  return (
    <div className="member-stack">
      {!page.items.length && <p className="cf-card">처리할 이의가 없어요.</p>}
      {page.items.map((item) => (
        <Decision key={item.id} item={item} user={user} />
      ))}
      {page.nextCursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run(
              (s) => disputes(user, s, page.nextCursor!),
              (next) => setPage(appendPage(page, next)),
            )
          }
        >
          이의 더 보기
        </button>
      )}
      <ActionMessage action={action} />
      <ProxyRecord user={user} />
    </div>
  );
}
/** 운영자가 미처리 건을 조회하고 필요한 경우에만 대리 기록을 연다. */
export function MemberDecisions() {
  return (
    <MemberWorkspace
      title="채용 이의 확인"
      description="양쪽의 설명을 확인한 뒤 결론을 기록하세요."
      load={disputes}
    >
      {(user, data) => <ReviewList user={user} initial={data} />}
    </MemberWorkspace>
  );
}
