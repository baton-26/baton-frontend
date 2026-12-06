export const SUBJECTS = [
  "국어",
  "영어",
  "수학",
  "과학",
  "사회",
  "논술",
  "음악",
  "미술",
  "체육",
  "기타",
];
export const AUDIENCES = [
  "초등 저학년(1~3)",
  "초등 고학년(4~6)",
  "중1",
  "중2",
  "중3",
  "고1",
  "고2",
  "고3",
  "성인",
];
export const EXPERIENCE = [
  "경력 무관",
  "신입 가능",
  "1년 이상",
  "3년 이상",
  "5년 이상",
  "10년 이상",
];
export const LESSONS = ["정규 강의", "파트 강의", "특강", "대체 강의"];
export const DUTIES = [
  "교재 연구",
  "학생 상담",
  "학부모 상담",
  "학습 관리",
  "수업 외 업무 없음",
];

/** 출시 전 초등 개별 학년을 통합 수강 대상으로 읽고 중복을 제거한다. */
export function normalizeAudiences(values: string[]) {
  const names = values.map((value) =>
    /^초[123]$/.test(value) || value.startsWith("초등 저학년")
      ? AUDIENCES[0]
      : /^초[456]$/.test(value) || value.startsWith("초등 고학년")
        ? AUDIENCES[1]
        : value,
  );
  return AUDIENCES.filter((name) => names.includes(name));
}
