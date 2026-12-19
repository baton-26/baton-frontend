import { Suspense } from "react";
import { cookies } from "next/headers";
import { sessionCookie } from "@/app/jobs/_lib/preview-store";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { VerificationEntry } from "@/components/email-verification";
import { WebSession } from "@/components/web-session";
import Loading from "@/app/loading";
import { AuthPrototype } from "@/components/auth-prototype";
import { returnPath } from "@/app/_lib/access";
import { previewOptions } from "@/app/_preview";

/** 로그인과 회원가입 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/auth">) {
  const { role, mode } = await previewOptions(searchParams, "owner");
  const requested = (await searchParams).returnTo;
  const returnTo = returnPath(requested);
  return (
    <VerificationEntry>
      <WebSession
        restore={await hasWebSessionCookie()}
        guest={
          <AuthPrototype
            initialMode={mode}
            signupEnabled={
              process.env.NODE_ENV === "development" ||
              process.env.BATON_SIGNUP_ENABLED === "true"
            }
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
