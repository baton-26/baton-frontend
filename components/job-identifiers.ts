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
    (id === "job-101" || id === "job-102" || /^BT-[0-9A-F]{16}$/.test(id))
  );
}

/** 새 공고에 비식별 난수를 부여한다. 같은 Wi-Fi의 HTTP 개발 환경도 지원한다. */
export function newPostingId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return (
    "BT-" +
    Array.from(bytes, (value) => value.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/** 예전 수정 URL과 공고별 수정 주소를 모두 지원한다. */
export function editJobUrl(id: string) {
  return "/owner/jobs/new?state=edit&jobId=" + encodeURIComponent(id);
}
