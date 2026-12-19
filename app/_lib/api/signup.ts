import { apiRequest } from "./client";
import { invalidResponse } from "./problem";

/** 이메일 가입에서만 선택할 수 있는 두 역할과 화면의 약관 선택값이다. */
export type SignUpInput = {
  role: "owner" | "instructor";
  email: string;
  password: string;
  requiredConsent: boolean;
  updatesConsent: boolean;
};

/** 브라우저에서 사용자가 확인할 때까지만 보유하는 인증 요청 정보다. */
export type EmailChallenge = { challengeId: string; token: string };

/** 가입 화면에서 보여 준 약관의 버전이다. 서버의 TermsType과 함께 관리한다. */
export const termsVersion = "0.1";
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

/** 서버의 PasswordPolicy와 동일하게 문자열 길이와 UTF-8 바이트 수를 구분한다. */
export function passwordHint(value: string) {
  if (value.length < 8) return "비밀번호는 8자 이상 입력해 주세요.";
  if (new TextEncoder().encode(value).length > 72)
    return "비밀번호는 72바이트 이내로 입력해 주세요. 한글은 한 글자에 보통 3바이트예요.";
}

/** 필수 약관 동의가 있을 때만 가입하며 선택하지 않은 마케팅 동의를 전송하지 않는다. */
export async function signUp(input: SignUpInput) {
  if (
    !input.requiredConsent ||
    (input.role !== "owner" && input.role !== "instructor")
  )
    throw new TypeError("가입 역할과 약관 동의를 확인해 주세요.");
  const terms = ["SERVICE_TERMS", "PRIVACY_POLICY"];
  if (input.updatesConsent) terms.push("MARKETING_EMAIL");
  const result = await apiRequest("/accounts", {
    method: "POST",
    expectedStatus: 201,
    body: {
      email: input.email.trim(),
      password: input.password,
      role: input.role === "owner" ? "OWNER" : "INSTRUCTOR",
      agreedTerms: terms.map((type) => ({ type, version: termsVersion })),
    },
  });
  // 회원 생성만 확인한다. 인증 전에는 회원 번호를 저장하거나 로그인하지 않는다.
  if (
    !result ||
    typeof result !== "object" ||
    !("id" in result) ||
    typeof result.id !== "string" ||
    !uuid.test(result.id)
  )
    throw invalidResponse(201);
}

/** 인증 대상 여부와 무관하게 동일한 접수 응답만 확인한다. */
export async function resendVerification(email: string) {
  await apiRequest("/email-verifications/resend", {
    method: "POST",
    expectedStatus: 204,
    body: { email: email.trim() },
  });
}

/** 사용자가 확인을 누른 경우에만 일회성 링크를 소비한다. */
export async function confirmEmail({ challengeId, token }: EmailChallenge) {
  await apiRequest("/email-verifications/confirm", {
    method: "POST",
    expectedStatus: 204,
    body: { challengeId, token },
  });
}

/** VerificationMailAdapter가 생성한 이메일 인증용 조각만 해석한다. 중복 매개변수는 거절한다. */
export function parseVerificationHash(hash: string): EmailChallenge | null {
  if (!hash.startsWith("#")) return null;
  const values = new URLSearchParams(hash.slice(1));
  const challengeId = values.get("challengeId");
  const token = values.get("token");
  if (
    values.size !== 3 ||
    values.get("action") !== "verify-email" ||
    !challengeId ||
    !uuid.test(challengeId) ||
    !token ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
  )
    return null;
  return { challengeId, token };
}
