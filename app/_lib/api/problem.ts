/** 한 입력란에 표시할 서버의 검증 결과다. 같은 항목의 여러 오류도 보존한다. */
export type FieldError = {
  field: string;
  code: string;
  message: string;
};

/** 화면은 HTTP 상태와 업무 코드로 다음 동작을 정하고 message로 사유를 안내한다. */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string;
  readonly errors: readonly FieldError[];

  /** 응답을 받지 못하면 상태를 null로 두고 요청 내용이나 원본 오류는 담지 않는다. */
  constructor(
    status: number | null,
    code: string,
    detail: string,
    errors: FieldError[] = [],
  ) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

/** 프록시의 HTML 오류 페이지나 손상된 응답을 화면 문구로 노출하지 않는다. */
export function invalidResponse(status: number): ApiError {
  return new ApiError(
    status,
    "INVALID_RESPONSE",
    "서버 응답을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.",
  );
}

/** 입력란 오류로 사용할 수 있는 세 필드를 검사한다. */
function isFieldError(value: unknown): value is FieldError {
  return (
    typeof value === "object" &&
    value !== null &&
    "field" in value &&
    typeof value.field === "string" &&
    "code" in value &&
    typeof value.code === "string" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

/** Spring ProblemDetail에서 화면에 필요한 값만 읽고 HTTP 상태와 일치하는지 확인한다. */
export function readProblem(status: number, value: unknown): ApiError {
  if (
    typeof value !== "object" ||
    value === null ||
    !("status" in value) ||
    value.status !== status ||
    !("code" in value) ||
    typeof value.code !== "string" ||
    !("detail" in value) ||
    typeof value.detail !== "string"
  ) {
    return invalidResponse(status);
  }

  const errors = "errors" in value ? value.errors : [];
  if (!Array.isArray(errors) || !errors.every(isFieldError)) {
    return invalidResponse(status);
  }
  return new ApiError(
    status,
    value.code,
    value.detail,
    errors.map(({ field, code, message }) => ({ field, code, message })),
  );
}
