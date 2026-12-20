import { hiringLabels } from "@/components/member/interview-result-types";

/** 운영자 미리보기에서 결과를 기록할 수 있는 과거 면접 한 건이다. */
const pastInterview = {
  number: "482131",
  slot: { id: "slot-1", date: "2026-12-05", time: "15:00", enabled: true },
  detailHref: "/admin/matches/match-101?match=482131&state=operator-past",
  resultHref: "/admin/matches/482131/result?state=operator-past",
};

/** 운영자 전용 미리보기에서만 시연 단계를 선택한다. 다른 건에 대리 기록을 섞지 않는다. */
export function adminMatchPreview(
  number: string | null,
  scenario: string | null,
  savedResult?: string,
) {
  const match = number ?? pastInterview.number;
  if (match !== pastInterview.number && match !== "482167") return null;

  const interview =
    match === pastInterview.number && scenario === "operator-past"
      ? pastInterview
      : null;
  const result = interview ? savedResult : undefined;
  const undecided = result === hiringLabels.undecided;
  return {
    number: match,
    // 지난 면접은 같은 번호로 제공하는 별도 시연이므로 응답 대기 기록과 섞지 않는다.
    historySection: `match:${match}${interview ? ":past" : ""}` as const,
    posting: "BT-1048",
    status: interview
      ? "매칭 성사"
      : scenario === "scheduling"
        ? "일정 조율 중"
        : "응답 필요",
    interview,
    result,
    undecided,
    canRecord: !!interview && (!result || undecided),
  };
}
