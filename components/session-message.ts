import { ApiError } from "@/app/_lib/api/problem";

/** 인증 실패에 필요한 다음 동작만 안내하고 원본 응답이나 요청값은 출력하지 않는다. */
export function sessionMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 503 || error.code === "NETWORK_ERROR")
      return "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.";
    switch (error.code) {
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
