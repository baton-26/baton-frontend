import { editJobUrl } from "../job-identifiers";
import { weeklySummary } from "../weekly-hours";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  LockKeyhole,
  Search,
} from "lucide-react";
import { ConditionDialog } from "../condition-controls";
import { useJobSnapshot, jobPay } from "../job-conditions";
import Link from "next/link";
import {
  ServiceLink,
  ActionButton,
  Label,
  Status,
  PageHeading,
} from "./layout";

/** 시안에 등장하는 익명 강사 후보의 공개 조건이다. */
export const candidates = [
  {
    id: "1042",
    subject: "중등 수학",
    availability: "구미시 · 월수금 오후",
    salary: "월 최소 240만 원",
    experience: "경력 3년 6개월",
    status: "제안 금액 확인",
    reason:
      "희망 최소 240만 원이 구인 범위 220–250만 원 안에 있어 구체적인 금액을 확인해 주세요.",
  },
  {
    id: "1088",
    subject: "중등 수학",
    availability: "구미시 · 평일 오후",
    salary: "월 230–260만 원",
    experience: "경력 5년",
    status: "조건 확인 필요",
    reason: "지역·시간은 맞으나 시작일 확인 필요",
  },
  {
    id: "1136",
    subject: "중등 수학",
    availability: "구미시 · 월수금 오후",
    salary: "월 최소 250만 원",
    experience: "경력 4년",
    status: "제안 금액 확인",
    reason: "희망 최소 250만 원이 구인 상한과 같아 제안 금액을 확인해 주세요.",
  },
  {
    id: "1191",
    subject: "수학 · 중등/고등",
    availability: "구미시 · 월수금 오후",
    salary: "월 220–250만 원",
    experience: "경력 2년",
    status: "조건 일치",
    reason: "수업 범위와 일정이 구인 조건에 부합",
  },
];
/** 익명 후보 목록을 조건과 경력 순서에 따라 표시한다. */
export function Candidates({
  state,
  jobId,
}: {
  state?: string;
  jobId: string;
}) {
  const job = useJobSnapshot(jobId);
  const summary = `${job.region} · ${weeklySummary(job.days, job.dayTimes, " / ")} · ${jobPay(job).replace(" · 세전", "")}`;
  const editHref = editJobUrl(jobId);
  const [filter, setFilter] = useState("전체");
  const [sort, setSort] = useState("조건 등록 순");
  if (state === "empty" || jobId !== "job-101")
    return (
      <>
        <ServiceLink href={`/owner/jobs/${jobId}`} className="svc-back">
          <ArrowLeft size={16} /> 구인 상세로
        </ServiceLink>
        <PageHeading
          eyebrow={job.title}
          title="검색 결과가 없어요"
          description="선택한 조건에 맞는 익명 강사가 없습니다. 지역이나 일정 범위를 조정해 다시 살펴보세요."
        />
        <section className="svc-panel svc-empty-state">
          <span className="svc-empty-icon">
            <Search size={24} />
          </span>
          <h2>조건을 조금 넓혀 볼까요?</h2>
          <p>{summary} 기준으로 검색했습니다.</p>
          <div className="svc-actions">
            <ActionButton kind="outline" href={editHref}>
              구인 조건 조정
            </ActionButton>
            <ActionButton
              kind="quiet"
              href={
                jobId !== "job-101"
                  ? `/owner/jobs/${jobId}`
                  : "/owner/jobs/job-101/candidates"
              }
            >
              {jobId !== "job-101" ? "구인 상세로" : "필터 초기화"}
            </ActionButton>
          </div>
        </section>
      </>
    );
  return (
    <>
      <ServiceLink href={`/owner/jobs/${jobId}`} className="svc-back">
        <ArrowLeft size={16} /> 구인 상세로
      </ServiceLink>
      <PageHeading
        eyebrow={job.title}
        title="조건에 맞는 익명 강사"
        description="강사 이름과 연락처는 양측 면접 확정 및 공개 동의 전까지 표시되지 않습니다."
      />
      <div className="svc-filter-bar">
        <div>
          <b>기준 조건</b>
          <span>{summary}</span>
        </div>
        <div className="svc-filter-controls">
          <label>
            <Search size={16} />
            <select
              aria-label="정렬"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option>조건 등록 순</option>
              <option>경력 많은 순</option>
            </select>
          </label>
          {["전체", "조건 일치", "확인 필요"].map((t) => (
            <button
              key={t}
              className={filter === t ? "selected" : ""}
              onClick={() => setFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="svc-candidate-list">
        {candidates
          .filter(
            (candidate) =>
              filter === "전체" ||
              (filter === "조건 일치"
                ? candidate.status === "조건 일치"
                : candidate.status !== "조건 일치"),
          )
          .sort((a, b) =>
            sort === "경력 많은 순"
              ? Number.parseInt(b.experience.slice(3)) -
                Number.parseInt(a.experience.slice(3))
              : 0,
          )
          .map((candidate) => (
            <article className="svc-panel svc-candidate" key={candidate.id}>
              <div className="svc-candidate-top">
                <span className="svc-avatar">강</span>
                <div>
                  <h2>강사 {candidate.id}</h2>
                  <small>
                    {candidate.subject} · {candidate.experience}
                  </small>
                </div>
                <Status
                  tone={candidate.status === "조건 일치" ? "green" : "amber"}
                >
                  {candidate.status}
                </Status>
                <ActionButton
                  href={`/owner/jobs/job-101/candidates/teacher-${candidate.id}`}
                  kind="outline"
                >
                  조건 자세히 보기 <ArrowRight size={15} />
                </ActionButton>
              </div>
              <div className="svc-candidate-meta">
                <span>
                  <b>희망 지역</b>
                  {candidate.availability.split(" · ")[0]}
                </span>
                <span>
                  <b>가능 시간</b>
                  {candidate.availability.split(" · ")[1]}
                </span>
                <span>
                  <b>희망 급여</b>
                  {candidate.salary}
                </span>
              </div>
              <div className="svc-candidate-reason">
                <Check size={15} />
                <span>{candidate.reason}</span>
              </div>
            </article>
          ))}
      </div>
      {filter === "확인 필요" && (
        <p className="svc-muted">
          조건 확인이 필요한 후보도 포함해 표시합니다. 후보가 없다면 조건 일치
          필터에서 별도로 확인할 수 있어요.
        </p>
      )}
    </>
  );
}
/** 선택한 익명 후보와 구인의 조건을 비교하고 제안을 작성한다. */
export function CandidateDetail({
  candidate,
}: {
  candidate: (typeof candidates)[number];
}) {
  const {
    id: teacherId,
    subject,
    availability: schedule,
    salary,
    experience,
    status,
    reason,
  } = candidate;
  const [message, setMessage] = useState(
    teacherId === "1042"
      ? "안녕하세요. 중등 수학 정규 강사 구인 제안을 드립니다. 희망 최소 240만 원은 구인 범위 220–250만 원 안에 포함되어 있어, 실제 제안 금액과 시작 가능일을 면접 전에 확인하고 싶습니다."
      : `안녕하세요. ${subject} 강사 구인 제안을 드립니다. 근무 조건과 시작 가능일을 함께 확인하고 싶습니다.`,
  );
  const [deadline, setDeadline] = useState("2026년 12월 4일 (금)");
  const [review, setReview] = useState(false);
  return (
    <>
      <ServiceLink href="/owner/jobs/job-101/candidates" className="svc-back">
        <ArrowLeft size={16} /> 익명 후보 목록
      </ServiceLink>
      <PageHeading
        eyebrow="중등 수학 정규 강사 / 익명 후보"
        title={`강사 ${teacherId}`}
        description="개인정보는 면접 일정 확정과 양측 공개 동의 후에만 해당 상대에게 공개됩니다."
        action={
          <Status tone={status === "조건 일치" ? "green" : "amber"}>
            {status}
          </Status>
        }
      />
      <div className="svc-candidate-detail">
        <div className="svc-stack">
          <section className="svc-panel">
            <h2>강사 프로필 요약</h2>
            <div className="svc-detail-grid">
              <div>
                <small>경력</small>
                <b>{experience.replace("경력 ", "")}</b>
              </div>
              <div>
                <small>수업 가능</small>
                <b>{teacherId === "1042" ? "중등 수학 · 내신" : subject}</b>
              </div>
              <div>
                <small>희망 지역</small>
                <b>구미시 · 인근 지역</b>
              </div>
              <div>
                <small>가능 일정</small>
                <b>
                  {teacherId === "1042"
                    ? "월·수·금 16:00–20:00"
                    : schedule.split(" · ")[1]}
                </b>
              </div>
              <div>
                <small>희망 급여</small>
                <b>{salary}</b>
              </div>
            </div>
          </section>
          <section className="svc-panel">
            <h2>조건 비교</h2>
            <div className="svc-compare">
              <div className="svc-compare-head">
                <span>조건 항목</span>
                <b>학원 요구 조건</b>
                <b>강사 가능 조건</b>
                <span>확인 사항</span>
              </div>
              {[
                [
                  "과목·학년",
                  "수학 · 중1–중3",
                  "중등 수학 · 내신",
                  "조건 부합",
                ],
                [
                  "지역",
                  "구미시 인동동",
                  "구미시 · 인근",
                  "통근 가능 여부 확인",
                ],
                ["일정", "월·수·금 16:00–20:00", "월·수·금 가능", "조건 부합"],
                ["급여", "월 220–250만 원", salary, status],
              ].map((row) => (
                <div className="svc-compare-row" key={row[0]}>
                  {row.map((v, i) => (
                    <span
                      key={i}
                      className={i === 3 && v.includes("필요") ? "warn" : ""}
                    >
                      {v}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <div className="svc-alert">
              <CircleHelp size={17} />
              <span>
                {teacherId === "1042"
                  ? "강사 희망 최소 240만 원은 학원 구인 범위 220–250만 원 안에 포함됩니다. 실제 제안 금액을 확인한 뒤 메시지에 구체적으로 안내해 주세요."
                  : reason}
              </span>
            </div>
          </section>
          <section className="svc-panel">
            <h2>익명 보호 안내</h2>
            <p className="svc-muted">
              현재 화면에는 강사 이름, 전화번호, 현재 근무 학원 정보가 노출되지
              않습니다. 일정 확정 후 양측이 각각 공개에 동의해야 해당 상대에게만
              정보가 공개됩니다.
            </p>
          </section>
        </div>
        <form
          className="svc-panel svc-proposal"
          onSubmit={(event) => {
            event.preventDefault();
            if (event.currentTarget.reportValidity()) setReview(true);
          }}
        >
          <Label>비공개 제안 작성</Label>
          <h2>강사 {teacherId}님에게 제안</h2>
          <label className="svc-field">
            <span>조건 메시지</span>
            <textarea
              value={message}
              required
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <label className="svc-field">
            <span>응답 기한 · 작성값</span>
            <select
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            >
              <option>2026년 12월 4일 (금)</option>
              <option>2026년 12월 3일 (목)</option>
              <option>2026년 12월 5일 (토)</option>
            </select>
            <small>선택한 날짜는 발송 전 미리보기에서 확인할 수 있어요.</small>
          </label>
          <div className="svc-callout">
            <LockKeyhole size={16} />
            <span>
              제안 단계에서는 양측 이름·연락처·상세 주소가 공개되지 않습니다.
              일정 확정과 공개 동의 후에만 공개됩니다.
            </span>
          </div>
          <button
            className="svc-btn primary"
            type="submit"
            disabled={!message.trim()}
          >
            비공개 제안 보내기 <ArrowRight size={16} />
          </button>
          <small className="svc-muted">
            제안은 익명으로 전달되며, 강사는 면접 의사를 직접 결정합니다.
          </small>
        </form>
        <ConditionDialog
          title="제안 내용 미리보기"
          open={review}
          onClose={() => setReview(false)}
        >
          <p className="cf-review-description">
            강사 {teacherId}님에게 보낼 제안
          </p>
          <dl className="cf-review-rows">
            <div>
              <dt>응답 기한</dt>
              <dd>{deadline}</dd>
            </div>
          </dl>
          <div className="cf-review-notes">
            <b>조건 메시지</b>
            <p>{message}</p>
          </div>
          <p className="cf-review-privacy">
            화면 검토용 예시입니다. 작성한 내용은 상대에게 전송되지 않아요.
          </p>
          <div className="cf-dialog-actions">
            <button
              type="button"
              className="cf-button outline"
              onClick={() => setReview(false)}
            >
              돌아가서 수정
            </button>
            {teacherId === "1042" ? (
              <Link
                className="cf-button primary"
                href="/matches/match-101?role=owner"
              >
                예시 제안 상세 보기
              </Link>
            ) : (
              <Link
                className="cf-button primary"
                href="/owner/jobs/job-101/candidates"
              >
                후보 목록으로
              </Link>
            )}
          </div>
        </ConditionDialog>
      </div>
    </>
  );
}
