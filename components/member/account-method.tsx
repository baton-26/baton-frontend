"use client";

import { useEffect, useState, type ReactNode } from "react";
import { socialAccount, type SocialAccount } from "@/app/_lib/api/social-account";
import type { WebMember } from "@/app/_lib/api/session";
import { useSessionError } from "../web-session";

/** 본인의 로그인 방법을 확인한 뒤에만 계정별 동작을 노출한다. 결과는 세션 밖에 저장하지 않는다. */
export function AccountMethod({
  user,
  children,
}: {
  user: WebMember;
  children: (account: SocialAccount | null) => ReactNode;
}) {
  const handleError = useSessionError();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [account, setAccount] = useState<SocialAccount | null>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    socialAccount(user, signal).then(
      (result) => {
        if (!signal.aborted) {
          setFailed(false);
          setAccount(result);
        }
      },
      (error) => {
        if (!signal.aborted && !handleError(error)) setFailed(true);
      },
    );
    return () => controller.abort();
  }, [user, handleError, attempt]);

  if (failed)
    return (
      <div>
        <p role="alert">로그인 방법을 확인하지 못했어요.</p>
        <button
          type="button"
          className="auth-text-button"
          onClick={() => {
            setAccount(undefined);
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          다시 확인하기
        </button>
      </div>
    );
  if (account === undefined) return <p role="status">로그인 방법 확인 중…</p>;
  return children(account);
}
