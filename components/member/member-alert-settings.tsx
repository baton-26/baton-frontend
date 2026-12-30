"use client";

import { useState } from "react";
import { AccountMethod } from "./account-method";
import { NotificationAddress } from "./notification-address";
import { BulkActions } from "../condition-controls";
import {
  getSettings,
  saveSettings,
  type Settings,
} from "@/app/_lib/api/notification-settings";
import type { WebMember } from "@/app/_lib/api/session";
import { ActionMessage, MemberWorkspace, useMemberAction } from "./workspace";

const topics = [
  [
    "recommendations",
    "새 추천 도착",
    "새 추천과 조건 재확인, 응답 기한을 알려드려요.",
  ],
  [
    "interviews",
    "면접 일정 변경",
    "면접 일정과 장소, 조건 변경, 취소, 채용 기록 확인을 안내해요.",
  ],
] as const;

/** 실제 회원에게만 현재 수신 설정을 불러오고 조회 실패 시 기본값으로 저장하지 않는다. */
export function MemberAlertSettings() {
  return (
    <MemberWorkspace
      title="알림 설정"
      description="이메일로 받을 소식을 선택하세요. 서비스 내 알림은 항상 받을 수 있어요."
      load={getSettings}
    >
      {(user, initial) => <SettingsEditor user={user} initial={initial} />}
    </MemberWorkspace>
  );
}

/** 저장된 버전과 사용자가 변경 중인 선택을 구분한다. */
function SettingsEditor({
  user,
  initial,
}: {
  user: WebMember;
  initial: Settings;
}) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [compare, setCompare] = useState(false);
  const action = useMemberAction();
  const reload = useMemberAction();
  const conflict = action.error?.status === 409;
  const changed =
    draft.email !== saved.email ||
    topics.some(([key]) => draft[key] !== saved[key]);

  /** 주제별 일괄 선택은 전체 수신과 필수 안내를 변경하지 않는다. */
  function chooseTopics(selected: boolean) {
    action.clear();
    setDraft({ ...draft, recommendations: selected, interviews: selected });
  }

  /** 선택을 유지한 채 최신 상태를 읽고 차이가 있는 항목을 다시 검토하게 한다. */
  function compareLatest() {
    reload.run(
      (signal) => getSettings(user, signal),
      (latest) => {
        action.clear();
        setSaved(latest);
        setCompare(true);
      },
    );
  }

  /** 버전 충돌 후에는 새 버전을 확인할 때까지 재저장하지 않는다. */
  function save() {
    if (!changed || conflict) return;
    action.run(
      (signal) =>
        saveSettings(user, { ...draft, rowVersion: saved.rowVersion }, signal),
      (value) => {
        setSaved(value);
        setDraft(value);
        setCompare(false);
      },
      "알림 설정을 저장했어요.",
    );
  }

  /** 항목 설명을 포함한 전체 행으로 선택할 수 있다. */
  function option(
    key: Exclude<keyof Settings, "rowVersion">,
    title: string,
    hint: string,
  ) {
    return (
      <label key={key} className="member-check">
        <input
          type="checkbox"
          checked={draft[key]}
          disabled={action.busy || conflict}
          onChange={(e) => {
            action.clear();
            setDraft({ ...draft, [key]: e.target.checked });
          }}
        />
        <span>
          <strong>{title}</strong>
          <br />
          <span className="cf-hint">{hint}</span>
          {compare && draft[key] !== saved[key] && (
            <>
              <br />
              <strong>
                최근 저장된 설정 · {saved[key] ? "받음" : "받지 않음"}
              </strong>
            </>
          )}
        </span>
      </label>
    );
  }
  return (
    <>
      {compare && (
        <p role="status" className="member-response">
          {changed
            ? "최근 저장된 설정과 다른 항목을 확인한 뒤 저장해 주세요."
            : "최근 저장된 설정과 현재 선택이 같아요."}
        </p>
      )}
      <section className="cf-card member-stack">
        <div className="member-row">
          <h2>받을 알림</h2>
          <fieldset disabled={action.busy || conflict}>
            <BulkActions
              label="받을 알림"
              onSelect={() => chooseTopics(true)}
              onClear={() => chooseTopics(false)}
            />
          </fieldset>
        </div>
        {topics.map(([key, title, hint]) => option(key, title, hint))}
        <div className="member-row member-list-item">
          <strong>계정·인증 안내</strong>
          <span className="member-badge">항상 받음</span>
        </div>
      </section>
      <section className="cf-card member-stack">
        <h2>받는 방법</h2>
        {option(
          "email",
          "이메일 알림",
          "인증한 이메일 주소로 선택한 소식을 받아요.",
        )}
        <AccountMethod user={user}>
          {(account) => account && (
            <NotificationAddress user={user} account={account} />
          )}
        </AccountMethod>
        {!draft.email && (
          <p className="member-response">
            이메일 알림을 꺼도 위의 선택은 유지돼요. 필수 계정·인증 안내는 계속
            받아요.
          </p>
        )}
      </section>
      {conflict ? (
        <div className="member-stack">
          <p role="alert">
            다른 곳에서 먼저 저장했어요. 최신 설정을 불러와도 지금 선택한 값은
            유지돼요.
          </p>
          <ActionMessage action={reload} />
          <button
            className="svc-btn outline"
            onClick={compareLatest}
            disabled={reload.busy}
          >
            최신 설정과 비교
          </button>
        </div>
      ) : (
        <ActionMessage action={action} />
      )}
      <div className="member-actions">
        <button
          className="svc-btn primary"
          onClick={save}
          disabled={action.busy || !changed || conflict}
        >
          설정 저장
        </button>
        {compare && changed && (
          <button
            className="svc-btn outline"
            disabled={action.busy}
            onClick={() => {
              setDraft(saved);
              setCompare(false);
              action.clear();
            }}
          >
            최근 저장된 설정 사용
          </button>
        )}
      </div>
    </>
  );
}
