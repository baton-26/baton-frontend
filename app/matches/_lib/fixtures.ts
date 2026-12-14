import "server-only";
import type { StoredInterview } from "./interview-change";
import type {
  Comparison,
  InterviewIntent,
  MatchRole,
  Recommendation,
} from "@/components/member/recommendations";

/** 서버 예시 회차의 비공개 참여자와 익명 조건 스냅샷이다. 웹에는 허용된 필드만 투영한다. */
export type MatchFixture = {
  number: string;
  round: string;
  owner: string;
  instructor: string;
  jobId: string;
  posting: string;
  deadline: string;
  subject: string;
  publicTitle: string;
  area: string;
  hours: string;
  teacherHours: string;
  minimum: number;
  pay: string;
  duties: string;
  teacherDuties: string[];
  fit: Recommendation["fit"];
  comparison: Comparison[];
  grades: string;
  experience: string;
  teacherExperience: string;
  lessonNote: string;
  teacherNote: string;
  scheduleNote: string;
  extraNote: string;
  initial?: Partial<Record<MatchRole, InterviewIntent>>;
  initialInterview?: StoredInterview;
};
const mainHours = "월 16:00–20:00 · 수 14:00–18:00 · 금 16:00–20:00";
const dutyNames = ["교재 연구", "학생 상담"];
const mainDuties = dutyNames.join(" · ");
const mainPay = "월 220–250만 원";
const previousSlot = {
  id: "slot-1",
  date: "2026-12-05",
  time: "15:00",
  enabled: true,
};
/** 이 표는 추천 엔진의 예시 응답이다. 값·필수 여부와 함께 서버가 지정한 차이 표시를 유지한다. */
function comparison(
  minimum: number,
  friday = false,
  payDifference = false,
  duties = false,
): Comparison[] {
  return [
    {
      label: "요일·시간",
      job: friday ? "금 16:00–20:00" : mainHours,
      teacher: friday ? "금 17:00–20:00" : mainHours,
      jobRule: "필수",
      teacherRule: "협의 가능",
      different: friday,
    },
    {
      label: "급여",
      job: mainPay,
      teacher: "최소 " + minimum + "만 원",
      jobRule: "필수",
      teacherRule: "협의 가능",
      different: payDifference,
    },
    {
      label: "수업 외 업무",
      job: mainDuties,
      teacher: duties ? "교재 연구" : mainDuties,
      jobRule: "협의 가능",
      teacherRule: "협의 가능",
      different: duties,
    },
  ];
}
const base: MatchFixture = {
  number: "482131",
  round: "round-1048-a",
  owner: "owner-main",
  instructor: "instructor-main",
  jobId: "job-101",
  posting: "BT-1048",
  deadline: "2026-12-17T15:00:00+09:00",
  subject: "수학 정규 강의",
  publicTitle: "중등 수학 정규 강사",
  area: "구미시 인동동",
  hours: mainHours,
  teacherHours: mainHours,
  pay: mainPay,
  minimum: 240,
  duties: mainDuties,
  teacherDuties: dutyNames,
  fit: "조건 일치",
  comparison: comparison(240),
  grades: "중1 · 중2 · 중3",
  experience: "1년 이상",
  teacherExperience: "3년 6개월 · 본인 입력",
  lessonNote: "중등 수학 내신 수업 가능, 수업 준비 및 학생 피드백",
  teacherNote: "중등 내신, 개념·문제 풀이",
  scheduleNote: "월·수·금 15:30 이후 시작 협의 가능",
  extraNote: "급여는 경력에 따라 협의 가능합니다.",
};
// 서버의 추천 순서는 화면에서 재정렬하지 않는다. 자동 추천 기본 인원 외에 운영자가 직접 추천할 수 있다.
export const matchFixtures: MatchFixture[] = [
  { ...base, initial: { owner: "want", instructor: "want" } },
  {
    ...base,
    number: "482203",
    jobId: "job-104",
    posting: "BT-1042",
    round: "round-1042-a",
    area: "구미시 형곡동",
    owner: "owner-secondary",
    initial: { owner: "want", instructor: "want" },
  },
  {
    ...base,
    number: "482304",
    instructor: "instructor-b",
    round: "round-1048-b",
    deadline: "2026-12-17T15:10:00+09:00",
  },
  {
    ...base,
    number: "482286",
    instructor: "instructor-c",
    round: "round-1048-c",
    deadline: "2026-12-17T15:30:00+09:00",
    fit: "확인 필요 · 급여 근접",
    minimum: 275,
    comparison: comparison(275, false, true),
  },
  {
    ...base,
    number: "482167",
    instructor: "instructor-time",
    round: "round-1048-d",
    deadline: "2026-12-17T15:20:00+09:00",
    fit: "확인 필요 · 급여 근접",
    minimum: 265,
    teacherHours: "월 16:00–20:00 · 수 14:00–18:00 · 금 17:00–20:00",
    comparison: comparison(265, true, true),
  },
  {
    ...base,
    number: "482209",
    instructor: "instructor-duties",
    round: "round-1048-e",
    deadline: "2026-12-17T15:40:00+09:00",
    fit: "확인 필요",
    minimum: 230,
    teacherDuties: ["교재 연구"],
    comparison: comparison(230, false, false, true),
  },
  {
    ...base,
    number: "517204",
    owner: "owner-other",
    round: "round-1047-a",
    jobId: "job-103",
    posting: "BT-1047",
    subject: "영어 파트 강의",
    publicTitle: "초등 영어 파트 강사",
    area: "칠곡군 석적읍",
    hours: "화 15:00–18:00 · 목 16:00–19:00",
    teacherHours: "화 15:00–18:00 · 목 16:00–19:00",
    pay: "시급 2.5–3만 원",
    minimum: 2.5,
    grades: "초등 고학년(4~6)",
    experience: "경력 무관",
    lessonNote: "초등 영어 독해와 문법 수업",
    teacherNote: "초등 영어 독해와 문법",
    scheduleNote: "화·목 수업 가능",
    comparison: [
      {
        label: "요일·시간",
        job: "화 15:00–18:00 · 목 16:00–19:00",
        teacher: "화 15:00–18:00 · 목 16:00–19:00",
        jobRule: "필수",
        teacherRule: "협의 가능",
        different: false,
      },
      {
        label: "급여",
        job: "시급 2.5–3만 원",
        teacher: "시급 최소 2.5만 원",
        jobRule: "필수",
        teacherRule: "협의 가능",
        different: false,
      },
      {
        label: "수업 외 업무",
        job: mainDuties,
        teacher: mainDuties,
        jobRule: "협의 가능",
        teacherRule: "협의 가능",
        different: false,
      },
    ],
  },
  {
    ...base,
    number: "470185",
    round: "round-previous",
    deadline: "2026-11-25T15:00:00+09:00",
  },
  {
    ...base,
    number: "482510",
    round: "round-1048-result",
    instructor: "instructor-history",
    deadline: "2026-12-03T15:00:00+09:00",
    initial: { owner: "want", instructor: "want" },
    initialInterview: {
      revision: 0,
      stage: "confirmed",
      slots: [previousSlot],
      selection: previousSlot.id,
      consents: {},
      resultRequested: true,
      resultRequestedAt: "2026-12-08T10:00:00+09:00",
      results: [
        {
          scheduleVersion: 1,
          slot: previousSlot,
          decision: { held: true, hiring: "undecided" },
          reportedAt: "2026-12-05T16:00:00+09:00",
          reportedBy: "owner-main",
        },
      ],
    },
  },
];
