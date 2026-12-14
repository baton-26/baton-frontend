import { Suspense } from "react";
import { MatchManagement, type DirectOpening } from "@/components/admin/match";
import Loading from "@/app/loading";
export const metadata = { title: "구인·매칭 조율 | 바톤 운영" };

/** 두 급여 규칙과 차이 제시는 운영용 서버 응답 예시로 고정한다. 화면에서 금액으로 판정하지 않는다. */
const openings: DirectOpening[] = [
  {
    id: "BT-1047",
    subject: "영어",
    area: "칠곡군 석적읍",
    pay: "시급 2.5–3만 원",
    hours: "화 15:00–18:00 · 목 16:00–19:00",
    active: 1,
    deadline: "2026-12-17T15:00:00+09:00",
    teachers: [
      {
        id: "A",
        label: "익명 프로필 A · 시급 최소 3.2만 원",
        eligible: true,
        fit: "확인 필요 · 급여 근접",
        differences: [
          "요일·시간 · 공고 목 16:00–19:00(필수) / 강사 목 17:00–19:00(협의 가능)",
          "급여 · 공고 시급 2.5–3만 원(필수) / 강사 최소 3.2만 원(협의 가능)",
        ],
      },
      {
        id: "B",
        label: "익명 프로필 B · 시급 최소 2.8만 원",
        eligible: true,
        fit: "조건 일치",
        differences: [],
      },
      {
        id: "C",
        label: "익명 프로필 C · 시급 최소 3.2만 원",
        eligible: false,
        fit: "추천 대상 아님",
        differences: [
          "급여 · 공고 시급 2.5–3만 원(필수) / 강사 최소 3.2만 원(필수)",
        ],
      },
    ],
  },
  {
    id: "BT-1048",
    subject: "수학",
    area: "구미시 인동동",
    pay: "월 220–250만 원",
    hours: "월 16:00–20:00 · 수 14:00–18:00 · 금 16:00–20:00",
    active: 5,
    deadline: "2026-12-17T15:20:00+09:00",
    teachers: [
      {
        id: "A",
        label: "익명 프로필 D · 월 최소 240만 원",
        eligible: true,
        fit: "조건 일치",
        differences: [],
      },
      {
        id: "B",
        label: "익명 프로필 E · 월 최소 265만 원",
        eligible: true,
        fit: "확인 필요 · 급여 근접",
        differences: [
          "급여 · 공고 월 220–250만 원(필수) / 강사 최소 265만 원(협의 가능)",
        ],
      },
    ],
  },
];
/** 공개 범위와 추천 가능 여부를 확정한 예시 데이터만 운영 화면에 제공한다. */
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <MatchManagement openings={openings} />
    </Suspense>
  );
}
