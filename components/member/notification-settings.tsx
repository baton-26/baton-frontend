"use client";
import { useState } from "react";
import { saveNoticePreferences } from "@/app/notifications/_lib/actions";
import { BulkActions } from "../condition-controls";
import type { NoticePreferences } from "./notification-types";
import { Action } from "./ui";

/** 수신할 주제와 전달 방법을 각각 선택하고 로그인한 회원의 설정으로 저장한다. */
export function NotificationSettings({
  initial,
}: {
  initial: NoticePreferences;
}) {
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  /** 한 주제 또는 일괄 선택을 적용해도 이메일 수신 여부는 별도로 유지한다. */
  function change(patch: Partial<NoticePreferences>) {
    setValues((before) => ({ ...before, ...patch }));
    setMessage("");
  }
  /** 실패하면 선택값을 유지하고 사용자가 다시 저장할 수 있도록 한다. */
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    try {
      if (!(await saveNoticePreferences(values))) throw new Error();
      setMessage("알림 설정을 저장했어요.");
    } catch {
      setMessage("설정을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className="svc-panel notice-settings" onSubmit={save}>
      <h2>알림 수신 설정</h2>
      <p className="svc-muted">
        중요한 추천과 면접 일정은 서비스 안에서 확인할 수 있습니다.
      </p>
      <fieldset disabled={saving}>
        <legend>받을 알림</legend>
        <BulkActions
          label="받을 알림"
          onSelect={() => change({ recommendations: true, interviews: true })}
          onClear={() => change({ recommendations: false, interviews: false })}
        />
        <label className="svc2-setting-row">
          <span>
            <b>새 추천 도착</b>
            <small>추천 응답 기한을 놓치지 않도록 알려드려요.</small>
          </span>
          <input
            type="checkbox"
            checked={values.recommendations}
            onChange={(e) => change({ recommendations: e.target.checked })}
          />
        </label>
        <label className="svc2-setting-row">
          <span>
            <b>면접 일정 변경</b>
            <small>
              후보 선택과 확정, 면접 취소, 조건 변경 안내, 면접 장소 변경을
              알려드려요.
            </small>
          </span>
          <input
            type="checkbox"
            checked={values.interviews}
            onChange={(e) => change({ interviews: e.target.checked })}
          />
        </label>
        <div className="svc2-setting-row">
          <span>
            <b>계정·인증 안내</b>
            <small>인증과 계정의 중요한 변경을 안내해요.</small>
          </span>
          <strong>항상 받음</strong>
        </div>
      </fieldset>
      <fieldset disabled={saving} className="notice-channel">
        <legend>받는 방법</legend>
        <label className="svc2-setting-row">
          <span>
            <b>이메일 알림</b>
            <small>중요한 업데이트를 이메일로 받아요.</small>
          </span>
          <input
            type="checkbox"
            checked={values.email}
            onChange={(e) => change({ email: e.target.checked })}
          />
        </label>
      </fieldset>
      <Action type="submit" disabled={saving}>
        {saving ? "저장 중" : "설정 저장"}
      </Action>
      {message && (
        <p className="svc-save-feedback" role="status">
          {message}
        </p>
      )}
    </form>
  );
}
