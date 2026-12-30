/** 게시판에서 요약과 강사 전용 조건을 구분하는 화면 역할이다. */
export type BoardRole = "guest" | "owner" | "instructor";

/** 비회원·원장·운영자에게 보내는 공고 한 건의 공개 항목이다. */
export type BoardSummary = {
  id: string;
  city: string;
  subjects: string[];
  lesson: string;
  pay: string;
  daysLeft: number;
};

/** 강사 세션에서만 요약에 더하는 조건이다. */
export type TeachingConditions = {
  locality: string;
  grades: string[];
  schedule: { day: string; start: string; end: string }[];
  experience: string;
  starts: string;
};

/** 서버가 선택한 항목만 포함하는 목록과 상세의 공통 행이다. */
export type BoardJob = BoardSummary & { teaching?: TeachingConditions };

/** 관리용 UUID나 임의 문자열을 제외하고 서버가 발급하는 양의 정수 공개 번호만 읽는다. */
export function jobPublicNo(id: string) {
  if (!/^BT-[1-9]\d{0,9}$/.test(id)) return undefined;
  const number = Number(id.slice(3));
  return number <= 2147483647 ? number : undefined;
}

/** 반환 주소를 게시판 목록과 유효한 공고 상세 경로로 제한한다. */
export function boardReturnPath(value: unknown) {
  if (typeof value !== "string" || value.length > 2000) return undefined;
  const match = /^\/jobs(?:\/([^/?]+))?(?:\?[^#\\\r\n]*)?$/.exec(value);
  if (!match || (match[1] && !jobPublicNo(match[1]))) return undefined;
  return value;
}

/** 공개 가능한 구조화된 조건으로 목록과 상세의 제목을 만든다. */
export function positionName(job: BoardJob) {
  return publicPosition(job.subjects, job.lesson, job.teaching?.grades);
}
/** 로그인에 따라 허용된 학년만 사용한다. 작성자가 입력한 제목은 익명 화면으로 전달하지 않는다. */
export function publicPosition(
  subjects: string[],
  lessonType: string,
  grades?: string[],
) {
  const levels = grades?.map((grade) => {
    if (grade.startsWith("초")) return "초등";
    if (grade.startsWith("중")) return "중등";
    if (grade.startsWith("고")) return "고등";
    return grade;
  });
  const lesson =
    lessonType === "정규 강의"
      ? "정규"
      : lessonType === "파트 강의"
        ? "파트"
        : lessonType;
  return [[...new Set(levels)].join("·"), subjects.join("·"), lesson, "강사"]
    .filter(Boolean)
    .join(" ");
}

/** 서버가 보낸 남은 날짜를 디자인의 마감 배지로 표시한다. */
export function remainingLabel(daysLeft: number) {
  return daysLeft === 0 ? "오늘 마감" : "D-" + daysLeft;
}
