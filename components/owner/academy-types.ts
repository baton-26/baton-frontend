/** 같은 원장이 관리하는 학원의 기본 입력값이다. */
export type AcademyDetails = {
  name: string;
  registration: string;
  region: string;
  address: string;
  phone: string;
};

/** 화면 시연에서는 실제 파일 대신 선택한 서류의 메타데이터만 다룬다. */
export type VerificationFile = { name: string; size: number };

/** 한 학원의 인증 신청 또는 재제출 한 회차다. */
export type Submission = {
  requestId: string;
  submittedAt: string;
  files: VerificationFile[];
};

/** 학원 인증과 구인 소속을 이름 변경과 무관하게 같은 ID로 연결한다. */
export type Academy = AcademyDetails & {
  id: string;
  label: string;
  status: "approved" | "pending" | "changes";
  version: number;
  basicSaved: boolean;
  submissions: Submission[];
};

/** 현재 원장의 미리보기에서만 조회할 수 있는 학원과 선택 상태다. */
export type AcademyWorkspace = {
  academies: Academy[];
  selectedId: string;
  revision: number;
};

/** 학원 폼에서 오류를 연결할 수 있는 입력 항목이다. */
export type AcademyErrors = Partial<
  Record<keyof AcademyDetails | "consent" | "documents" | "form", string>
>;

/** 서버가 검증할 신청 정보다. 인증 상태와 회차는 서버에서 정한다. */
export type AcademyApplication = {
  details: AcademyDetails;
  consent: boolean;
  files: VerificationFile[];
  requestId: string;
};

/** 등록·저장·제출 결과를 오류가 발생한 입력 또는 최신 학원 목록과 함께 전달한다. */
export type AcademyResult =
  | { ok: true; workspace: AcademyWorkspace }
  | { ok: false; errors: AcademyErrors };

export const mainAcademyId = "main";
export const pendingExampleId = "annex";
export const emptyAcademy: AcademyDetails = {
  name: "",
  registration: "",
  region: "",
  address: "",
  phone: "",
};
export const statusLabel = {
  approved: "인증 완료",
  pending: "인증 대기",
  changes: "보완 요청",
} as const;

/** 기존 공고에는 소속 필드가 없으므로 예시 공고와 구버전 등록분을 원래 학원에 연결한다. */
export function postingAcademyId(jobId: string, raw?: string | null) {
  if (raw) {
    try {
      const saved = JSON.parse(raw);
      if (typeof saved?.academyId === "string" && saved.academyId)
        return saved.academyId;
    } catch {
      /* 손상된 미리보기는 공고 자체의 복원 절차에서 처리한다. */
    }
  }
  return jobId === "job-102" ? "third" : mainAcademyId;
}

/** 업로드 선택과 서버 신청에 동일한 파일 형식·파일별 용량 제한을 적용한다. */
export function verificationFileError(file: VerificationFile) {
  if (
    !file ||
    typeof file.name !== "string" ||
    !/\.(?:pdf|jpe?g|png)$/i.test(file.name) ||
    !Number.isSafeInteger(file.size) ||
    file.size < 0 ||
    file.size > 10 * 1024 * 1024
  ) {
    return "PDF, JPG, PNG 형식의 10MB 이하 파일을 선택해 주세요.";
  }
}
