"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import Loading from "@/app/loading";
import { currentSession, logout, type WebMember } from "@/app/_lib/api/session";
import { ApiError } from "@/app/_lib/api/problem";
import {
  announceBoardSessionChange,
  changeKey,
} from "@/app/jobs/_lib/session-refresh";
import { sessionMessage } from "./session-message";
import { pageLabel, returnPath, roleHome } from "@/app/_lib/access";
import { BatonBrand } from "./site-footer";

const labels = { OWNER: "학원 원장", INSTRUCTOR: "강사", OPERATOR: "운영자" };
const SessionContext = createContext<WebMember | null>(null);
// 세션을 확인하는 동안 공개 본문은 유지하고 계정별 조작과 조회만 보류한다.
const PublicCheckContext = createContext<{
  message?: string;
  retry: () => void;
} | null>(null);
const SessionErrorContext = createContext<((error: unknown) => boolean) | null>(
  null,
);

/** 로그인한 역할에 맞게 메뉴를 연결한다. 서버가 검증한 세션이 없는 동안은 비회원으로 본다. */
export function useWebMember() {
  return useContext(SessionContext);
}

/** 업무 조회 중 확인된 인증 만료나 정지를 회원 화면 전체에 반영한다. */
export function useSessionError() {
  const handleError = useContext(SessionErrorContext);
  if (!handleError) throw new Error("회원 화면에서만 사용할 수 있어요.");
  return handleError;
}

/** 회원이 확인되기 전에는 계정용 콘텐츠를 렌더링하지 않는다. */
type SessionState =
  | { status: "checking" | "guest" }
  | { status: "failed"; message: string; suspended: boolean }
  | { status: "signed-in"; user: WebMember };

/** 로그인과 로그아웃 탭의 변경을 반영하고, 새로고침 때만 받은 쿠키 힌트로 조회를 시작한다. */
export function WebSession({
  restore = true,
  publicContent,
  returnTo,
  guest,
  children,
}: {
  restore?: boolean;
  publicContent?: ReactNode;
  returnTo?: string;
  guest?: ReactNode;
  children?: ReactNode;
}) {
  const [state, setState] = useState<SessionState>({
    status: restore ? "checking" : "guest",
  });
  const [attempt, setAttempt] = useState(0);
  const version = useRef(0);
  /** 인증 상태가 바뀌면 그보다 앞서 시작한 세션 확인 결과도 무효화한다. */
  const handleError = useCallback((error: unknown) => {
    if (!(error instanceof ApiError)) return false;
    if (error.code === "ACCOUNT_SUSPENDED") {
      version.current++;
      setState({
        status: "failed",
        message: sessionMessage(error),
        suspended: true,
      });
      return true;
    }
    if (
      error.code === "AUTH_LOGIN_REQUIRED" ||
      error.code === "AUTH_ACCESS_EXPIRED"
    ) {
      version.current++;
      setState({ status: "guest" });
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    let disposed = false;
    /** 늦게 온 이전 조회 결과가 현재 계정 상태를 덮어쓰지 않게 한다. */
    async function verify() {
      const request = ++version.current;
      try {
        const user = await currentSession();
        if (!disposed && request === version.current)
          setState({ status: "signed-in", user });
      } catch (error) {
        if (disposed || request !== version.current || handleError(error))
          return;
        setState({
          status: "failed",
          message: sessionMessage(error),
          suspended: false,
        });
      }
    }
    /** 다른 탭의 인증 변경이나 뒤로 가기 복원 시 이전 문서와 라우터 캐시를 함께 비운다. */
    function replaceDocument(event: StorageEvent | PageTransitionEvent) {
      if ("key" in event ? event.key !== changeKey : !event.persisted) return;
      version.current++;
      setState({ status: "checking" });
      window.location.reload();
    }
    /** 비활성 탭이 돌아오면 서버에서 해제된 세션과 정지 상태도 반영한다. */
    function resume() {
      if (!document.hidden && restore) void verify();
    }
    if (restore) void verify();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("storage", replaceDocument);
    window.addEventListener("pageshow", replaceDocument);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("storage", replaceDocument);
      window.removeEventListener("pageshow", replaceDocument);
    };
  }, [attempt, restore, handleError]);

  /** 인증 실패 후 사용자가 요청한 경우에만 세션을 다시 확인한다. */
  function retry() {
    setState({ status: "checking" });
    setAttempt(attempt + 1);
  }

  // 세션 검증 전에는 공개 슬롯만 허용하고, 보호된 children과 정지 계정 처리는 그대로 둔다.
  if (
    publicContent &&
    (state.status === "checking" ||
      (state.status === "failed" && !state.suspended))
  ) {
    const message = state.status === "failed" ? state.message : undefined;
    return (
      <PublicCheckContext.Provider value={{ message, retry }}>
        {publicContent}
      </PublicCheckContext.Provider>
    );
  }
  if (state.status === "checking") return <Loading />;
  if (state.status === "guest" && (publicContent || guest))
    return publicContent ?? guest;
  if (state.status === "signed-in" && (publicContent || children))
    return (
      <SessionContext.Provider key={state.user.id} value={state.user}>
        <SessionErrorContext.Provider value={handleError}>
          {publicContent ?? children}
        </SessionErrorContext.Provider>
      </SessionContext.Provider>
    );

  // 다른 탭에서 로그인을 마쳤더라도 현재 회원에게 허용된 복귀 주소만 쓴다.
  const destination =
    state.status === "signed-in" && returnPath(returnTo, state.user.role);
  return (
    <div className="auth-prototype">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
      </header>
      <main className="mail-stage">
        <section className="mail-card">
          {state.status === "signed-in" ? (
            <>
              <h1>내 계정</h1>
              <p>{labels[state.user.role]} 계정으로 로그인했어요.</p>
              <Link
                href={destination || roleHome[state.user.role]}
                prefetch={false}
              >
                {destination && destination !== roleHome[state.user.role]
                  ? "이전 화면으로 계속하기"
                  : pageLabel(state.user.role, roleHome[state.user.role]) +
                    "으로 이동"}
              </Link>
              <LogoutButton />
            </>
          ) : state.status === "failed" && state.suspended ? (
            <>
              <h1>계정 이용이 제한됐어요</h1>
              <p role="alert">{state.message}</p>
              <LogoutButton />
            </>
          ) : state.status === "failed" ? (
            <>
              <h1>로그인 정보를 불러오지 못했어요</h1>
              <p role="alert">{state.message}</p>
              <button type="button" className="auth-submit" onClick={retry}>
                다시 시도
              </button>
            </>
          ) : (
            <>
              <h1>로그인이 만료됐어요</h1>
              <p role="alert">계속하려면 다시 로그인해 주세요.</p>
              {/* 인증 복귀 직후에도 같은 /auth 경로의 임시 화면이 남지 않도록 새 문서를 연다. */}
              <a
                href={
                  returnTo
                    ? "/auth?mode=login&returnTo=" + encodeURIComponent(returnTo)
                    : "/auth?mode=login"
                }
                className="auth-submit"
              >
                로그인
              </a>
            </>
          )}
          <Link href="/">홈으로 이동</Link>
        </section>
      </main>
    </div>
  );
}

/** 일시적인 연결 실패를 로그인 만료와 구분하고 같은 공개 화면에서 다시 시도한다. */
export function PublicSessionNotice({ children }: { children?: ReactNode }) {
  const check = useContext(PublicCheckContext);
  if (!check?.message) return children ?? null;
  return (
    <div className="bh-wrap bh-error" role="alert">
      {check.message}
      <button type="button" className="svc-btn outline" onClick={check.retry}>
        다시 시도
      </button>
    </div>
  );
}

/** 공개 페이지는 동일하게 유지하고 확인된 회원의 로그인 링크만 계정 메뉴로 바꾼다. */
export function SessionView({
  children,
  guest,
  checking = null,
}: {
  children?: ReactNode;
  guest: ReactNode;
  checking?: ReactNode;
}) {
  const member = useWebMember();
  if (useContext(PublicCheckContext)) return checking;
  return member ? (children ?? null) : guest;
}

/** 서버에서 확인한 역할과 내 계정 전용 설정을 표시한다. */
export function WebMemberCard({
  accountSettings,
}: {
  accountSettings?: ReactNode;
}) {
  const user = useWebMember();
  if (!user) return null;
  return (
    <section className="mail-card" aria-label="현재 계정">
      <span className="mail-label">바톤 계정</span>
      <h2>{labels[user.role]} 계정으로 로그인했어요.</h2>
      <Link href={roleHome[user.role]} prefetch={false}>
        {pageLabel(user.role, roleHome[user.role])}으로 이동
      </Link>
      {accountSettings}
      {accountSettings && user.role !== "OPERATOR" && (
        <>
          <Link href="/account?state=alerts" prefetch={false}>
            알림 설정
          </Link>
          <Link href="/account/protection" prefetch={false}>
            차단·신고 관리 및 회원 탈퇴
          </Link>
        </>
      )}
      <LogoutButton />
    </section>
  );
}

/** 서버의 기기 세션 종료가 확인될 때까지 같은 요청을 막고, 일시 장애 시 재시도를 제공한다. */
function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  /** 현재 탭의 개인 화면과 다른 탭의 세션 상태를 함께 무효화한다. */
  async function signOut() {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      await logout();
      announceBoardSessionChange();
      window.location.replace("/");
    } catch (error) {
      setError(sessionMessage(error));
      submitting.current = false;
      setPending(false);
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <button
        type="button"
        className="auth-submit"
        onClick={signOut}
        disabled={pending}
      >
        {pending ? "로그아웃 중…" : error ? "로그아웃 다시 시도" : "로그아웃"}
      </button>
    </>
  );
}
