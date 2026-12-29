import { ApiError } from "@/app/_lib/api/problem";

/** 인증 실패에 필요한 다음 동작만 안내하고 원본 응답이나 요청값은 출력하지 않는다. */
export function sessionMessage(error: unknown, provider = "간편") {
  if (error instanceof ApiError) {
    if (error.status === 503 || error.code === "NETWORK_ERROR")
      return "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.";
    switch (error.code) {
      case "AUTH_SOCIAL_UNAVAILABLE":
        return `현재 ${provider} 로그인을 이용할 수 없어요. 잠시 후 다시 시도해 주세요.`;
      case "AUTH_SOCIAL_CANCELLED":
        return `${provider} 로그인을 취소했어요.`;
      case "ACCOUNT_SIGNUP_DISABLED":
        return "현재 신규 회원가입은 준비 중이에요. 기존 계정으로 로그인해 주세요.";
      case "AUTH_INVALID_CREDENTIALS":
        return "이메일 또는 비밀번호를 확인해 주세요.";
      case "AUTH_EMAIL_UNVERIFIED":
        return "가입한 이메일로 받은 인증을 먼저 완료해 주세요.";
      case "AUTH_LOGIN_LIMITED":
        return "로그인 시도가 많아 잠시 제한됐어요. 잠시 후 다시 시도해 주세요.";
      case "ACCOUNT_SUSPENDED":
        return "이용이 정지된 계정이에요. 고객센터에 문의해 주세요.";
      case "AUTH_LOGIN_REQUIRED":
        return "로그인 상태를 확인할 수 없어요. 쿠키 설정을 확인하고 다시 로그인해 주세요.";
      case "AUTH_FORBIDDEN":
        return "요청을 확인할 수 없어요. 페이지를 새로고침하고 다시 시도해 주세요.";
    }
  }
  return "요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.";
}

/** 가입 임시 정보가 만료됐거나 저장 여부가 불분명할 때의 다음 행동을 안내한다. */
export function socialSignupMessage(error: unknown, provider: string) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "AUTH_SOCIAL_INVALID":
        return `가입 인증이 만료됐거나 유효하지 않아요. ${provider} 인증부터 다시 시작해 주세요.`;
      case "ACCOUNT_SOCIAL_ALREADY_REGISTERED":
        return `이미 가입된 ${provider} 계정이에요. 같은 계정으로 다시 로그인해 주세요.`;
      case "ACCOUNT_SIGNUP_DISABLED":
      case "AUTH_SOCIAL_UNAVAILABLE":
      case "ACCOUNT_SUSPENDED":
      case "AUTH_LOGIN_REQUIRED":
        return sessionMessage(error, provider);
    }
  }
  return `가입 결과를 확인할 수 없어요. 같은 ${provider} 계정으로 다시 로그인해 주세요.`;
}
