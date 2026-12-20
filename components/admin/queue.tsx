"use client";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  Clock3,
  FileCheck2,
  Flag,
  RotateCw,
  Search,
} from "lucide-react";
import { Heading, Chip, PageTitleLink } from "./ui";
import { useAdminPreview } from "./preview";
import { pendingPosting, queueItems } from "./queue-items";
import { useSearchParams } from "next/navigation";

const screenLinks = [
  ["바톤 홈", "/"],
  ["이용 안내", "/guide"],
  ["로그인·가입", "/auth"],
  ["약관 안내", "/legal/privacy"],
  ["원장 홈", "/owner"],
  ["학원 인증", "/owner/academy"],
  ["구인 작성", "/owner/jobs/new"],
  ["구인 상세", "/owner/jobs/job-101"],
  ["추천된 익명 강사", "/owner/jobs/job-101/candidates"],
  ["강사 상세", "/owner/jobs/job-101/candidates/teacher-482131"],
  ["강사 홈", "/instructor"],
  ["희망 조건", "/instructor/profile"],
  ["추천 공고함", "/proposals"],
  ["매칭 상세", "/matches/482131"],
  ["면접 일정", "/matches/482131/schedule"],
  ["정보 공개", "/matches/482131/disclosure"],
  ["알림", "/notifications"],
  ["계정", "/account"],
  ["업무 현황", "/admin"],
  ["인증 검수", "/admin/verifications/verification-101"],
  ["매칭 조율", "/admin/matches/match-101"],
  ["공고 내용 신고", "/admin/reports/report-101"],
  ["프로필 내용 신고", "/admin/reports/report-102"],
  ["면접 결과 대리 기록", "/admin/matches/482131/result?state=operator-past"],
  ["공고 둘러보기", "/jobs"],
  ["익명 공고 상세", "/jobs/BT-1048"],
];
/** 업무 목록에서 검색·유형 필터·상세 이동과 알림 재시도를 제공한다. */
export function AdminHome() {
  const params = useSearchParams();
  const types = ["전체", "인증 검수", "매칭 조율", "신고", "알림 발송 실패"];
  const category = params.get("type") ?? "전체";
  const filter = types.includes(category) ? category : "전체";
  const query = params.get("q") ?? "";
  const { state, record, error } = useAdminPreview();
  const retried = !!state.retried;
  const recommendationSent = state.sentPairs?.some((pair) =>
    pair.startsWith(pendingPosting + "-"),
  );
  /** 입력한 검색 조건을 주소에 반영해 새로고침과 뒤로가기를 지원한다. */
  function changeFilter(key: string, value: string) {
    const url = new URL(window.location.href);
    if (value && value !== "전체") url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    if (key === "q") window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }
  const rows = queueItems.map((item) => {
    if (item.id === "v-101" && state.verification)
      return {
        ...item,
        status: state.verification.decision,
        urgency: "normal",
      };
    if (
      (item.id === "r-101" && state.report) ||
      (item.id === "r-102" && state.profileReport)
    )
      return { ...item, status: "처리 완료", urgency: "normal" };
    if (item.type === "알림 발송 실패" && retried)
      return { ...item, status: "재시도 요청" };
    if (item.id === "m-102" && recommendationSent)
      return { ...item, status: "추천 전달 완료", urgency: "normal" };
    return item;
  });
  const reports = rows.filter(
    (row) => row.type === "신고" && row.status !== "처리 완료",
  ).length;
  const filtered = rows.filter((item) => {
    const group = item.href.startsWith("/admin/matches/")
      ? "매칭 조율"
      : item.type;
    return (
      (filter === "전체" || filter === group) &&
      [item.target, item.type, item.status, item.detail]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });
  return (
    <>
      <Heading
        eyebrow="2026년 12월 1일 화요일 · 운영 현황"
        title="오늘 처리할 업무"
        description="우선순위와 대기 시간을 확인하고, 필요한 조치를 이어서 진행하세요."
        action={
          <Chip tone="amber">
            긴급 {rows.filter((item) => item.urgency === "urgent").length}건
          </Chip>
        }
      />
      <section className="admin-metrics" aria-label="업무 요약">
        <article>
          <span>
            <FileCheck2 size={16} /> 인증 검수 대기
          </span>
          <b>{state.verification ? 0 : 1}</b>
          <small>
            {state.verification ? "검수 결정 기록 완료" : "구미시 · 접수 3시간"}
          </small>
        </article>
        <article>
          <span>
            <BriefcaseBusiness size={16} /> 매칭 조율
          </span>
          <b>{recommendationSent ? 1 : 2}</b>
          <small>
            {recommendationSent ? "추천 전달 완료" : "추천 대기 1"} · 일정 지연
            1
          </small>
        </article>
        <article>
          <span>
            <Flag size={16} /> 미처리 신고
          </span>
          <b>{reports}</b>
          <small>
            {!reports
              ? "처리 결과 기록 완료"
              : state.report
                ? "검토 중 1건"
                : "접수 25분 전"}
          </small>
        </article>
        <article>
          <span>
            <Bell size={16} /> 알림 발송 실패
          </span>
          <b>{retried ? "0" : "1"}</b>
          <small>{retried ? "재시도 요청 완료" : "10분 전 실패"}</small>
        </article>
      </section>
      <section id="queue" className="svc-panel admin-queue-panel">
        <div className="svc-panel-head admin-queue-head">
          <div>
            <h2>처리 대기 목록</h2>
            <p>긴급 항목은 경과 시간을 기준으로 먼저 표시합니다.</p>
          </div>
          <span className="admin-open-count">{filtered.length}건 표시</span>
        </div>
        <div className="admin-toolbar">
          <div
            className="admin-filters"
            role="group"
            aria-label="업무 유형 필터"
          >
            {types.map((type) => (
              <button
                type="button"
                key={type}
                aria-pressed={filter === type}
                onClick={() => changeFilter("type", type)}
                className={filter === type ? "active" : ""}
              >
                {type}
              </button>
            ))}
          </div>
          <label className="admin-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => changeFilter("q", event.target.value)}
              placeholder="대상·유형 검색"
              aria-label="업무 검색"
            />
          </label>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table" aria-label="처리 대기 목록">
            <thead>
              <tr>
                <th>유형 / 대상</th>
                <th>상태</th>

                <th>접수·경과</th>
                <th>우선순위</th>
                <th>
                  <span className="sr-only">바로가기</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className={
                    item.urgency === "urgent" ? "admin-row-urgent" : ""
                  }
                >
                  <td>
                    <div className="admin-target-cell">
                      <b>{item.type}</b>
                      <span>{item.target}</span>
                      <small>{item.detail}</small>
                    </div>
                  </td>
                  <td data-label="상태">
                    <Chip
                      tone={
                        (item.id === "v-101" && state.verification) ||
                        item.status === "처리 완료"
                          ? "gray"
                          : item.type === "신고"
                            ? "red"
                            : item.urgency === "urgent"
                              ? "amber"
                              : "blue"
                      }
                    >
                      {item.id === "n-101" && retried
                        ? "재시도 요청"
                        : item.status}
                    </Chip>
                  </td>

                  <td data-label="접수·경과">
                    <span className="admin-elapsed">
                      <Clock3 size={14} />
                      {item.elapsed}
                    </span>
                  </td>
                  <td data-label="우선순위">
                    <span className={`admin-priority ${item.urgency}`}>
                      {item.urgency === "urgent" ? "높음" : "보통"}
                    </span>
                  </td>
                  <td className="admin-row-end">
                    {item.type === "알림 발송 실패" ? (
                      <button
                        type="button"
                        className="admin-retry"
                        disabled={retried}
                        onClick={() =>
                          record(
                            "delivery",
                            "알림 재시도 요청",
                            "예시 일정 알림",
                            { retried: true },
                          )
                        }
                      >
                        <RotateCw size={14} />
                        {retried ? "재시도 요청됨" : "재시도"}
                      </button>
                    ) : (
                      <PageTitleLink
                        href={item.href}
                        label={item.type + " " + item.target}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="admin-no-results">
              검색 조건에 맞는 업무가 없습니다.
            </div>
          )}
        </div>
        <div className="admin-queue-foot">
          <span>
            <AlertCircle size={15} /> 개인정보는 필요한 운영 화면에서만 확인할
            수 있습니다.
          </span>
          <details className="admin-directory">
            <summary>
              전체 화면 목록 <ArrowRight size={14} />
            </summary>
            <nav aria-label="화면 목록">
              {screenLinks.map(([label, href]) => (
                <Link href={href} key={href}>
                  {label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </section>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
