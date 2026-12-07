import { useOwnerAcademy } from "./academy-context";
import { statusLabel } from "./academy-types";
import { RecommendationRows, PrivacyNote } from "../member/recommendation-list";
import { isPast, type Recommendation } from "../member/recommendations";
import { weeklySummary } from "../weekly-hours";
import { ArrowRight, ShieldCheck } from "lucide-react";
import {
  effectiveState,
  recruitmentLabels,
  type OwnerRecruitment,
} from "../recruitment";
import { useManagedJobs } from "../public-job-data";
import { jobPay } from "../job-conditions";
import { ServiceLink, ActionButton, Status, PageHeading } from "./layout";

/** 구인 목록과 추천·면접 요약을 표시한다. */
export function HomeScreen({
  recommendations,
}: {
  recommendations: Recommendation[];
}) {
  const { academy } = useOwnerAcademy();
  const { records, now } = useManagedJobs();
  const active = recommendations.filter((row) => !isPast(row));
  const result = records.find((row) => row.result);
  const approved = academy.status === "approved";
  const openJobCount = records.filter(
    (record) => effectiveState(record, now) === "open",
  ).length;
  return (
    <>
      <PageHeading
        eyebrow={"원장 서비스 / " + academy.label}
        title="내 구인 현황"
        description="공고 조건에 맞는 강사를 바톤이 추천해요. 양쪽이 면접을 희망하면 일정을 조율해요."
        action={
          <ActionButton href="/owner/jobs/new">
            {approved ? "새 구인 작성" : "구인 초안 작성"}{" "}
            <ArrowRight size={17} />
          </ActionButton>
        }
      />
      <div className="svc-notice">
        <ShieldCheck size={20} />
        <div>
          <b>
            {academy.label} · {statusLabel[academy.status]}
          </b>
          <p>
            {approved
              ? "이 학원의 구인을 등록하고 모집을 시작할 수 있어요."
              : "초안을 저장할 수 있어요. 인증이 완료되면 이 학원으로 모집을 시작할 수 있어요."}
          </p>
        </div>
        <ServiceLink href="/owner/academy">
          인증 정보 보기 <ArrowRight size={15} />
        </ServiceLink>
      </div>
      {result?.result && (
        <section className="svc-panel rec-result">
          <div>
            <h2>결과 기록 필요</h2>
            <strong>{result.result.teacher}</strong>
            <p>{result.job.subjects.join(" · ")} · 아직 결정 전</p>
          </div>
          <ServiceLink href={"/owner/jobs/" + result.id}>
            구인 상세 <ArrowRight size={15} />
          </ServiceLink>
        </section>
      )}
      <section className="svc-stats">
        <article>
          <span>모집 중인 구인</span>
          <b>
            {openJobCount}
            <small>건</small>
          </b>
        </article>
        <article>
          <span>응답 필요</span>
          <b>
            {active.filter((row) => row.status === "required").length}
            <small>건</small>
          </b>
        </article>
        <article>
          <span>매칭 성사</span>
          <b>
            {active.filter((row) => row.status === "matched").length}
            <small>건</small>
          </b>
        </article>
      </section>
      <div className="rec-stack">
        <section className="svc-panel">
          <div className="svc-panel-head">
            <div>
              <h2>내 구인</h2>
              <p>등록한 구인 조건과 진행 현황</p>
            </div>
            <ServiceLink href="/owner/jobs/new">
              {approved ? "새 구인 등록" : "초안 작성"} <ArrowRight size={15} />
            </ServiceLink>
          </div>
          {!records.length && (
            <p className="oa-empty">이 학원에 등록한 구인이 아직 없어요.</p>
          )}
          {records.map((record) => (
            <JobCard
              key={record.id}
              record={record}
              now={now}
              ongoing={
                active.filter((row) => row.ownerJobId === record.id).length
              }
            />
          ))}
        </section>
        <section className="svc-panel">
          <div className="svc-panel-head">
            <div>
              <h2>내 공고에 추천된 강사</h2>
              <p>
                한 공고에서 최대 5명이 동시에 진행돼요. 자리가 비면 다음 강사를
                추천해요.
              </p>
            </div>
            <ServiceLink href="/proposals?role=owner">
              전체 보기 <ArrowRight size={15} />
            </ServiceLink>
          </div>
          {active.length ? (
            <RecommendationRows items={active.slice(0, 2)} />
          ) : (
            <p>현재 확인할 추천이 없어요.</p>
          )}
        </section>
        <PrivacyNote />
      </div>
    </>
  );
}
/** 구인 하나의 근무 조건과 진행 상황을 요약한다. */
function JobCard({
  record,
  now,
  ongoing,
}: {
  record: OwnerRecruitment;
  now: number;
  ongoing: number;
}) {
  const { job, id: jobId } = record;
  const state = effectiveState(record, now);
  return (
    <ServiceLink href={`/owner/jobs/${jobId}`} className="svc-job-card">
      <div className="svc-job-title">
        <h3>{job.title || "제목 없는 구인 초안"}</h3>
        <Status
          tone={
            state === "open" ? "green" : state === "paused" ? "amber" : "gray"
          }
        >
          {recruitmentLabels[state]}
        </Status>
        <ArrowRight size={17} />
      </div>
      <div className="svc-job-meta">
        <span>{weeklySummary(job.days, job.dayTimes, " / ")}</span>
        <i />
        <span>
          {jobId === "job-102"
            ? jobPay(job).replace(" · 세전", "")
            : jobPay(job)}
        </span>
      </div>
      <div className="svc-job-bottom">
        <small>{job.region}</small>
        <b>
          {state === "draft" ? "작성 중" : "진행 중인 추천 " + ongoing + "건"}
        </b>
      </div>
    </ServiceLink>
  );
}
