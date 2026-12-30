"use client";
import { useRef, useState } from "react";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import type { WebMember } from "@/app/_lib/api/session";
import {
  blocks,
  unblock,
  reply,
  withdraw,
  statuses,
} from "@/app/_lib/api/safety";
import { appendPage } from "@/app/_lib/api/member-data";
import { InterviewReports } from "./interview-reports";
import { moment } from "@/app/_lib/api/interviews";
import { MemberWorkspace, useMemberAction, ActionMessage } from "./workspace";
import { AccountMethod } from "./account-method";
import { SocialWithdrawalStart, WithdrawalNotice } from "./social-withdrawal";
import { Entry } from "./work-controls";
import { ConfirmationDialog } from "./confirmation-dialog";
/** 결과 조회는 입력한 접수 번호로만 한다. */
function Reply({ user }: { user: WebMember }) {
  const [number, setNumber] = useState(""),
    [result, setResult] = useState<Awaited<ReturnType<typeof reply>>>();
  const action = useMemberAction();
  return (
    <fieldset className="cf-card member-stack" disabled={action.busy}>
      <h2 id="report-result" tabIndex={-1}>
        내 신고 처리 결과
      </h2>
      <Entry
        name="접수 번호"
        hint="RPT-로 시작하는 번호를 입력해 주세요."
        value={number}
        change={(v) => {
          setNumber(v);
          setResult(undefined);
          action.clear();
        }}
        max={64}
      />
      <button
        className="svc-btn outline"
        disabled={!number.trim()}
        onClick={() => {
          setResult(undefined);
          action.run((s) => reply(user, number, s), setResult);
        }}
      >
        처리 결과 조회
      </button>
      <ActionMessage action={action} />
      {result && (
        <div role="status">
          <strong>
            {result.reportNo} · {statuses[result.status]}
          </strong>
          <p>{result.reporterReply}</p>
        </div>
      )}
    </fieldset>
  );
}
/** 이메일 회원의 탈퇴는 직접 입력한 현재 비밀번호와 두 번의 확인을 거친다. */
function PasswordWithdrawal({ user }: { user: WebMember }) {
  const password = useRef<HTMLInputElement>(null),
    action = useMemberAction();
  const [checked, setChecked] = useState(false),
    [prompt, setPrompt] = useState(false);
  /** 브라우저에 비밀번호를 저장하지 않고 성공 시 모든 탭에 로그아웃을 알린다. */
  function submit() {
    setPrompt(false);
    const input = password.current;
    if (!input?.value || !checked) return;
    const current = input.value;
    input.value = "";
    setChecked(false);
    action.run(
      (s) => withdraw(user, current, s),
      () => {
        announceBoardSessionChange();
        window.location.replace("/");
      },
    );
  }
  return (
    <details className="cf-card">
      <summary>회원 탈퇴</summary>
      <fieldset className="member-stack" disabled={action.busy}>
        <WithdrawalNotice />
        <label className="cf-field">
          현재 비밀번호
          <input
            type="password"
            ref={password}
            autoComplete="current-password"
            required
          />
        </label>
        <label className="member-check">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
          탈퇴에 따른 변경 사항을 확인했습니다.
        </label>
        <button
          className="svc-btn danger"
          disabled={!checked}
          onClick={() => {
            if (password.current?.reportValidity()) setPrompt(true);
          }}
        >
          탈퇴 요청
        </button>
        <ActionMessage action={action} />
        {prompt && (
          <ConfirmationDialog
            title="바톤에서 탈퇴할까요?"
            confirmLabel="회원 탈퇴"
            onClose={() => setPrompt(false)}
            onConfirm={submit}
          >
            <p>현재 계정으로 다시 로그인할 수 없어요.</p>
          </ConfirmationDialog>
        )}
      </fieldset>
    </details>
  );
}
/** 상대의 실명 공개 없이 차단 등록 시각과 해제 동작만 제공한다. */
function BlockList({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof blocks>>;
}) {
  const [page, setPage] = useState(initial),
    [selected, setSelected] = useState<(typeof initial.items)[number]>();
  const action = useMemberAction();
  return (
    <section className="cf-card member-stack">
      <h2>차단 관리</h2>
      {!page.items.length && <p>차단한 계정이 없어요.</p>}
      {page.items.map((x) => (
        <div key={x.id} className="member-row">
          <p>
            {moment(x.startedAt)}에 차단 · {x.id.slice(-6)}
          </p>
          <button
            disabled={action.busy}
            className="svc-btn outline"
            onClick={() => setSelected(x)}
          >
            차단 해제
          </button>
        </div>
      ))}
      {page.nextCursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run(
              (s) => blocks(user, s, page.nextCursor!),
              (next) => setPage(appendPage(page, next)),
            )
          }
        >
          목록 더 보기
        </button>
      )}
      <ActionMessage action={action} />
      {selected && (
        <ConfirmationDialog
          title="차단을 해제할까요?"
          confirmLabel="차단 해제"
          onClose={() => setSelected(undefined)}
          onConfirm={() => {
            setSelected(undefined);
            action.run(
              (s) => unblock(user, selected.id, s),
              () =>
                setPage({
                  ...page,
                  items: page.items.filter((x) => x.id !== selected.id),
                }),
              "차단을 해제했어요.",
            );
          }}
        >
          <p>
            {moment(selected.startedAt)}에 차단한 계정이에요. 새 추천은
            가능하지만 지난 매칭은 복원되지 않아요.
          </p>
        </ConfirmationDialog>
      )}
    </section>
  );
}
/** 실제 회원의 보호 설정에는 미리보기 상태를 사용하지 않는다. */
export function AccountProtection() {
  return (
    <MemberWorkspace
      title="회원 보호"
      description="면접 이력을 보고 신고하거나 차단 내역과 신고 결과를 확인할 수 있어요."
      load={blocks}
    >
      {(user, data) => (
        <div className="member-stack">
          <InterviewReports key={user.id} user={user} />
          <BlockList user={user} initial={data} />
          <Reply user={user} />
          <AccountMethod user={user}>
            {(account) =>
              account ? (
                <SocialWithdrawalStart user={user} account={account} />
              ) : (
                <PasswordWithdrawal user={user} />
              )
            }
          </AccountMethod>
        </div>
      )}
    </MemberWorkspace>
  );
}
