/** 기존 예시 공고의 관리 주소와 디자인에 나타나는 익명 번호를 연결한다. */
export function publicNumber(jobId: string) {
  if (jobId === "job-101") return "BT-1048";
  if (jobId === "job-102") return "BT-1047";
  return jobId;
}

/** 원장 화면에서 열 수 있는 공고 번호 형식인지 확인한다. */
export function isOwnerJobId(id: unknown): id is string {
  return (
    typeof id === "string" &&
    (isMemberId(id) ||
      id === "job-101" ||
      id === "job-102" ||
      /^(?:local|draft)-[a-f0-9]{32}$/.test(id) ||
      /^BT-(?:[0-9]{4}|[0-9A-F]{16})$/.test(id))
  );
}

/** 한 번의 모집 시작 시도에 사용할 요청 키다. 공개 번호는 서버가 발급한다. */
export function newPostingRequestKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

/** 예전 수정 URL과 공고별 수정 주소를 모두 지원한다. */
export function editJobUrl(id: string) {
  return "/owner/jobs/new?state=edit&jobId=" + encodeURIComponent(id);
}

/** 서버 업무 ID와 미리보기 전용 번호를 분리한다. */
export function isMemberId(id: string) {
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
}
