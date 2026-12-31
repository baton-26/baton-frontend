import { Suspense } from "react";
import { cookies } from "next/headers";
import { sessionCookie } from "@/app/jobs/_lib/preview-store";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { PasswordResetRequest } from "@/components/mail-flow";
import { VerificationEntry } from "@/components/email-verification";
import { WebSession } from "@/components/web-session";
import Loading from "@/app/loading";
import { AuthPrototype, SocialReturn } from "@/components/auth-prototype";
import type { SocialProvider } from "@/app/_lib/api/session";
import { returnPath } from "@/app/_lib/access";
import { previewOptions } from "@/app/_preview";

/** 로그인과 회원가입 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/auth">) {
  const { role, mode, state } = await previewOptions(searchParams, "owner");
  // 현행 약관과 호환되지 않는 시안은 실제 가입 및 소셜 인증 처리와 분리한다.
  if (
    process.env.NODE_ENV === "development" &&
    mode === "signup" &&
    (state === "consents" || state === "consents-changed") &&
    !(await hasWebSessionCookie())
  ) {
    const { SignupPreview } =
      await import("@/components/consents/signup-preview");
    return (
      <SignupPreview
        initialRole={role}
        simulateRevision={state === "consents-changed"}
      />
    );
  }
  const requested = (await searchParams).returnTo;
  const returnTo = returnPath(requested);
  const signupEnabled =
    process.env.NODE_ENV === "development" ||
    process.env.BATON_SIGNUP_ENABLED === "true";
  // 운영에서는 제공자 준비와 신규 회원 모집을 각각 열 수 있다.
  const providers: SocialProvider[] = [];
  if (process.env.BATON_GOOGLE_ENABLED === "true") providers.push("google");
  if (process.env.BATON_NAVER_ENABLED === "true") providers.push("naver");
  // 재설정 메일은 로그인 중인 사용자도 직접 요청할 수 있다.
  if (mode === "reset") {
    const loginHref =
      "/auth?mode=login&role=" +
      role +
      (returnTo ? "&returnTo=" + encodeURIComponent(returnTo) : "");
    return (
      <VerificationEntry>
        <PasswordResetRequest loginHref={loginHref} />
      </VerificationEntry>
    );
  }
  return (
    <VerificationEntry
      socialLogin={
        providers.length > 0 && (
          <SocialReturn action="login" providers={providers} signupEnabled={signupEnabled} />
        )
      }
      socialSignup={
        providers.length > 0 && (
          <SocialReturn action="signup" providers={providers} signupEnabled={signupEnabled} />
        )
      }
    >
      <WebSession
        restore={await hasWebSessionCookie()}
        returnTo={returnTo}
        guest={
          <AuthPrototype
            initialMode={mode}
            signupEnabled={signupEnabled}
            providers={providers}
            initialRole={role}
            previewActive={
              process.env.NODE_ENV === "development" &&
              (await cookies()).has(sessionCookie)
            }
            returnTo={returnTo}
          />
        }
      />
    </VerificationEntry>
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/auth">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
