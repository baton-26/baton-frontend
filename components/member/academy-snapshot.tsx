import { detailLabels, type AcademyDetails } from "@/app/_lib/api/academy-data";

/** 제출 시각을 열람 기기의 위치와 무관하게 한국 시각으로 표시한다. */
export function submittedTime(value: string) {
  return new Date(value).toLocaleString("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
  });
}

/** 현재 학원 정보와 섞이지 않도록 신청 당시의 검수 대상 정보만 읽기 전용으로 보여 준다. */
export function AcademySnapshot({
  details,
  region,
}: {
  details: AcademyDetails;
  region?: string;
}) {
  return (
    <dl className="member-snapshot">
      {(Object.keys(detailLabels) as (keyof AcademyDetails)[])
        .filter((key) => key !== "alias")
        .map((key) => (
          <div key={key}>
            <dt>{detailLabels[key]}</dt>
            <dd>{(key === "regionId" ? region : details[key]) || "미입력"}</dd>
          </div>
        ))}
    </dl>
  );
}
