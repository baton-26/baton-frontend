/** 같은 원장이 관리하는 학원의 기본 입력값이다. */
export type AcademyDetails = {
  label: string;
  representative: string;
  openedOn: string;
  name: string;
  registration: string;
  region: string;
  address: string;
  phone: string;
};

/** 한 학원의 인증 신청 또는 재제출 한 회차다. */
export type Submission = {
  requestId: string;
  submittedAt: string;
  details: AcademyDetails;
};

/** 학원 인증과 구인 소속을 이름 변경과 무관하게 같은 ID로 연결한다. */
export type Academy = AcademyDetails & {
  id: string;
  status: "approved" | "pending" | "changes" | "rejected";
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
  Record<keyof AcademyDetails | "consent" | "form", string>
>;

/** 서버가 검증할 신청 정보다. 인증 상태와 회차는 서버에서 정한다. */
export type AcademyApplication = {
  details: AcademyDetails;
  consent: boolean;

  requestId: string;
};

/** 등록·저장·제출 결과를 오류가 발생한 입력 또는 최신 학원 목록과 함께 전달한다. */
export type AcademyResult =
  | { ok: true; workspace: AcademyWorkspace }
  | { ok: false; errors: AcademyErrors };

export const mainAcademyId = "main";
export const pendingExampleId = "annex";
export const emptyAcademy: AcademyDetails = {
  label: "",
  representative: "",
  openedOn: "",
  name: "",
  registration: "",
  region: "",
  address: "",
  phone: "",
};
export const statusLabel = {
  approved: "인증 완료",
  pending: "검수 대기",
  rejected: "반려",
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

/** 구분 이름과 담당 연락처만 바꿀 때는 검수 상태를 유지한다. */
export function needsVerification(
  before: AcademyDetails,
  after: AcademyDetails,
) {
  const keys: (keyof AcademyDetails)[] = [
    "name",
    "registration",
    "representative",
    "openedOn",
    "region",
    "address",
  ];
  return keys.some((key) => before[key] !== after[key].trim());
}
