import type { BoardJob, TeachingConditions } from "@/app/jobs/_lib/board-types";
import { apiRequest } from "./client";
import { grades, subjects } from "./instructor-profile";
import { flag, jobWork, money, payUnits, slot } from "./jobs";
import {
  array,
  choice,
  integer,
  nullable,
  record,
  str,
  type Page,
} from "./member-data";
import { invalidResponse } from "./problem";
import { asTime, weekdays } from "./profile-input";
import { memberRequest, type WebMember } from "./session";

// 비회원은 회원 전용 지역 API를 호출하지 않는다. 현재 서비스 중인 시군구 코드만 제공한다.
export const boardDistrict = {
  id: "4719000000",
  name: "구미시",
  level: "SIGUNGU",
} as const;

/** 주소에서 복원할 수 있는 공개 검색 조건이다. 역할은 서버가 확인한 회원에서만 읽는다. */
export type BoardSearch = {
  districtId?: string;
  subject?: string;
  workRegionId?: string;
  grade?: string;
  weekday?: string;
  cursor?: string;
};

/** 공개 번호 내림차순 커서로 사용할 수 있는 양의 정수 문자열만 허용한다. */
function validCursor(value: string) {
  return /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2147483647;
}

/** 검색 링크에 역할이나 비공개 필터가 덧붙어 있어도 허용된 값만 서버로 보낸다. */
export function boardSearch(user: WebMember | null, values: BoardSearch) {
  const params = new URLSearchParams();
  const { districtId, subject, workRegionId, grade, weekday, cursor } = values;
  if (districtId === boardDistrict.id) params.set("districtId", districtId);
  if (subject && Object.hasOwn(subjects, subject))
    params.set("subject", subject);
  if (user?.role === "INSTRUCTOR") {
    if (
      districtId === boardDistrict.id &&
      workRegionId &&
      /^\d{10}$/.test(workRegionId)
    )
      params.set("workRegionId", workRegionId);
    if (grade && Object.hasOwn(grades, grade)) params.set("grade", grade);
    if (weekday && /^[1-7]$/.test(weekday)) params.set("weekday", weekday);
  }
  if (cursor && validCursor(cursor)) params.set("cursor", cursor);
  return params;
}

/** 지역 코드와 공개 행정구역 이름을 확인한다. 상세 주소나 자유 입력은 사용하지 않는다. */
function region(code: unknown, name: unknown) {
  if (!/^\d{10}$/.test(str(code)) || !str(name).trim())
    throw invalidResponse(200);
  return str(name);
}

/** 자유 입력 대신 해당 필드에 정의된 코드의 이름을 가져온다. */
function publicLabel(value: unknown, names: Record<string, string>) {
  return names[choice(value, Object.keys(names))];
}

/** 과목·학년은 열거된 코드만 표시하고 기타 과목의 직접 입력값은 읽지 않는다. */
function labels(values: unknown, names: Record<string, string>) {
  const result = array(values, (code) => publicLabel(code, names));
  if (!result.length) throw invalidResponse(200);
  return result;
}

/** 인증된 강사의 추가 조건을 시간표와 수강 대상 등 공개 항목으로만 변환한다. */
function teachingConditions(value: unknown): TeachingConditions {
  const data = record(value);
  const months = integer(data.minCareerMonths);
  const date = nullable(data.startOn);
  const negotiable = flag(data.startNegotiable);
  const slots = array(data.slots, slot);
  if (
    !slots.length ||
    (date === null ? !negotiable : !/^\d{4}-\d{2}-\d{2}$/.test(date))
  )
    throw invalidResponse(200);
  return {
    locality: region(data.workRegionId, data.locality),
    grades: labels(data.grades, grades),
    schedule: slots.map(({ weekday, startMin, endMin }) => ({
      day: weekdays[weekday - 1],
      start: asTime(startMin),
      end: asTime(endMin),
    })),
    experience: months ? "경력 " + months + "개월 이상" : "경력 무관",
    starts: [date?.replaceAll("-", "."), negotiable && "협의 가능"]
      .filter(Boolean)
      .join(" · "),
  };
}

/** 목록과 상세 모두 허용 목록으로 새 객체를 만든다. 관리 번호와 원본 응답은 남기지 않는다. */
function publicJob(value: unknown, user: WebMember | null): BoardJob {
  const data = record(value);
  const publicNo = integer(data.publicNo, 1, 2147483647);
  const min = integer(data.payMin, 1);
  const max = integer(data.payMax, min);
  const unit = publicLabel(data.payUnit, payUnits);
  const job: BoardJob = {
    id: "BT-" + publicNo,
    daysLeft: integer(data.daysLeft),
    city: region(data.districtId, data.districtName),
    subjects: labels(data.subjects, subjects),
    lesson: publicLabel(data.workType, jobWork),
    pay: unit + " " + money(min) + (max > min ? "–" + money(max) : ""),
  };
  if (user?.role === "INSTRUCTOR")
    job.teaching = teachingConditions(data.teaching);
  return job;
}

/** 회원 요청만 기존 세션 만료 확인과 재발급 절차를 사용한다. */
function request(user: WebMember | null, path: string, signal: AbortSignal) {
  const options = { signal, expectedStatus: 200 };
  return user ? memberRequest(user, path, options) : apiRequest(path, options);
}

/** 서버가 정한 순서와 다음 커서를 보존하며 같은 페이지를 반복하는 응답은 거부한다. */
export async function listPublicJobs(
  user: WebMember | null,
  values: BoardSearch,
  signal: AbortSignal,
): Promise<Page<BoardJob>> {
  const query = boardSearch(user, values);
  const path = "/public-jobs" + (query.size ? "?" + query : "");
  const data = record(await request(user, path, signal));
  const items = array(data.items, (item) => publicJob(item, user));
  const nextCursor = nullable(data.nextCursor);
  if (
    nextCursor !== null &&
    (!validCursor(nextCursor) ||
      !items.length ||
      (query.has("cursor") &&
        Number(nextCursor) >= Number(query.get("cursor"))))
  )
    throw invalidResponse(200);
  return { items, nextCursor };
}

/** 공개 번호 한 건만 조회하고 다른 공고의 응답이 섞이면 표시하지 않는다. */
export async function getPublicJob(
  user: WebMember | null,
  publicNo: number,
  signal: AbortSignal,
) {
  integer(publicNo, 1, 2147483647);
  const job = publicJob(
    await request(user, "/public-jobs/" + publicNo, signal),
    user,
  );
  if (job.id !== "BT-" + publicNo) throw invalidResponse(200);
  return job;
}
