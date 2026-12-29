import { uuid, type MailChallenge } from "./auth-input";
import { apiRequest } from "./client";
import { invalidResponse } from "./problem";

/** 이메일 가입과 소셜 가입에서 공통으로 확인하는 역할과 약관이다. */
export type Registration = {
  role: "owner" | "instructor";
  requiredConsent: boolean;
  updatesConsent: boolean;
};

/** 이메일 가입에만 필요한 자격 증명이다. */
export type SignUpInput = Registration & {
  email: string;
  password: string;
};

/** 가입 화면에서 보여 준 약관의 버전이다. 서버의 TermsType과 함께 관리한다. */
export const termsVersion = "0.1";

/** 필수 약관 동의가 있을 때만 가입하며 선택하지 않은 마케팅 동의를 전송하지 않는다. */
export function registration(input: Registration) {
  if (
    !input.requiredConsent ||
    (input.role !== "owner" && input.role !== "instructor")
  )
    throw new TypeError("가입 역할과 약관 동의를 확인해 주세요.");
  const terms = ["SERVICE_TERMS", "PRIVACY_POLICY"];
  if (input.updatesConsent) terms.push("MARKETING_EMAIL");
  return {
    role: input.role === "owner" ? "OWNER" : "INSTRUCTOR",
    agreedTerms: terms.map((type) => ({ type, version: termsVersion })),
  };
}

/** 이메일 회원은 별도 메일 인증을 마치기 전까지 로그인하지 않는다. */
export async function signUp(input: SignUpInput) {
  const result = await apiRequest("/accounts", {
    method: "POST",
    expectedStatus: 201,
    body: {
      email: input.email.trim(),
      password: input.password,
      ...registration(input),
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
export async function confirmEmail({
  action,
  challengeId,
  token,
}: MailChallenge) {
  if (action !== "verify-email")
    throw new TypeError("이메일 인증 링크를 확인해 주세요.");
  await apiRequest("/email-verifications/confirm", {
    method: "POST",
    expectedStatus: 204,
    body: { challengeId, token },
  });
}
