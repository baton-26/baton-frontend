"use client";

import { useState } from "react";
import Link from "next/link";
import {
  cleanContact,
  contactChanged,
  contactErrors,
  personal,
  updateContact,
} from "@/app/_lib/api/disclosure";
import type { WebMember } from "@/app/_lib/api/session";
import { ActionMessage, useMemberAction } from "./workspace";
import { ConfirmationDialog } from "./confirmation-dialog";
import { Entry } from "./work-controls";
import "./account-contact.css";

/** 본인 확인을 요청한 강사에게만 현재 버전의 성명과 연락처를 불러온다. */
export function AccountContact({ user }: { user: WebMember }) {
  const action = useMemberAction();
  const [saved, setSaved] = useState<Awaited<ReturnType<typeof personal>>>();
  const [input, setInput] = useState(saved);
  const [attempted, setAttempted] = useState(false);
  const [prompt, setPrompt] = useState<"save" | "reload">();
  if (user.role !== "INSTRUCTOR") return null;
  const errors = attempted && input ? contactErrors(input) : undefined;
  const clean = input && cleanContact(input);
  const changed = saved && input && contactChanged(saved, input);
  /** 조회와 저장이 성공했을 때만 입력과 비교 기준을 함께 갱신한다. */
  function accept(value: Awaited<ReturnType<typeof personal>>) {
    setSaved(value);
    setInput(value);
    setAttempted(false);
  }
  /** 다른 탭과 충돌했을 때는 확인을 거쳐야 입력을 버린다. */
  function reload() {
    setPrompt(undefined);
    action.run((signal) => personal(user, signal), accept);
  }
  /** 사용자가 실제 변경을 확인한 경우에만 버전과 함께 저장한다. */
  function save() {
    setPrompt(undefined);
    if (!clean || !changed) return;
    action.run(
      (signal) => updateContact(user, clean, signal),
      accept,
      "성명과 연락처를 저장했어요. 각 면접 상세에서 ‘내 공개 정보 확인’을 누르고 다시 동의해 주세요.",
    );
  }
  return (
    <section
      className="mail-card account-contact cf-form-page"
      aria-label="강사 기본 정보"
    >
      <h2>성명과 연락처</h2>
      <p>면접 일정이 확정되고 양쪽이 정보 공개에 동의하면 상대에게 보여요.</p>
      {!input ? (
        <button className="auth-submit" disabled={action.busy} onClick={reload}>
          내 정보 확인·수정
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAttempted(true);
            const validation = contactErrors(input);
            if (
              changed &&
              !validation.name &&
              !validation.phone &&
              !action.busy
            )
              setPrompt("save");
          }}
        >
          <fieldset className="member-stack" disabled={action.busy}>
            <Entry
              name="성명"
              required
              max={80}
              value={input.name}
              error={errors?.name ?? action.field("name")}
              change={(name) => {
                setInput({ ...input, name });
                action.clear();
              }}
            />
            <Entry
              name="연락처"
              type="tel"
              required
              value={input.phone}
              error={errors?.phone ?? action.field("phone")}
              change={(phone) => {
                setInput({ ...input, phone });
                action.clear();
              }}
            />
            <p>
              성명이나 연락처를 바꾸면 기존에 내가 한 정보 공개 동의가 종료돼요.
            </p>
            <button className="auth-submit" type="submit" disabled={!changed}>
              변경 내용 저장
            </button>
            <button
              type="button"
              className="member-chip"
              onClick={() => {
                setInput(undefined);
                setSaved(undefined);
                setAttempted(false);
                action.clear();
              }}
            >
              닫기
            </button>
          </fieldset>
        </form>
      )}
      <ActionMessage action={action} />
      {action.notice && (
        <Link href="/interviews" className="member-chip" prefetch={false}>
          면접 목록으로
        </Link>
      )}
      {action.error?.status === 409 && (
        <button className="member-chip" onClick={() => setPrompt("reload")}>
          최신 정보 불러오기
        </button>
      )}
      {prompt && (
        <ConfirmationDialog
          title={
            prompt === "save"
              ? "성명과 연락처를 저장할까요?"
              : "최신 정보를 불러올까요?"
          }
          confirmLabel={prompt === "save" ? "저장" : "불러오기"}
          onConfirm={prompt === "save" ? save : reload}
          onClose={() => setPrompt(undefined)}
        >
          <p>
            {prompt === "save"
              ? "내가 한 기존 동의가 종료돼요. 정보를 공개하려면 각 면접에서 다시 동의해 주세요."
              : "작성 중인 내용을 지우고 마지막으로 저장된 정보를 불러와요."}
          </p>
        </ConfirmationDialog>
      )}
    </section>
  );
}
