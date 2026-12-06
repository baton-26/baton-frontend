import { useOwnerAcademy } from "./academy-context";
import { mainAcademyId, statusLabel } from "./academy-types";
import { weeklySummary } from "../weekly-hours";
import { ArrowRight, Clock3, LockKeyhole, ShieldCheck } from "lucide-react";
import { publicNumber } from "../job-identifiers";
import {
  useOwnerJobIds,
  useOwnerPublicationPreview,
  todayInKorea,
} from "../public-job-data";
import { usePreviewValue } from "../preview-storage";
import { useJobSnapshot, jobPay } from "../job-conditions";
import { ServiceLink, ActionButton, Status, PageHeading } from "./layout";

/** 구인 목록과 제안·면접 요약을 표시한다. */
export function HomeScreen() {
  const { academy } = useOwnerAcademy();
  const ids = useOwnerJobIds(academy.id);
  const primary = academy.id === mainAcademyId;
  const approved = academy.status === "approved";
  const { result } = useOwnerPublicationPreview();
  const visible = new Set(result?.jobs.map((job) => job.id));
  const openJobCount = ids.filter((id) => visible.has(publicNumber(id))).length;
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
      <section className="svc-stats">
        <article>
          <span>모집 중인 구인</span>
          <b>{openJobCount}</b>
          <small>{academy.label}의 모집 현황</small>
        </article>
        <article>
          <span>응답 대기 제안</span>
          <b>{primary ? 2 : 0}</b>
          <small>
            {primary
              ? "강사님의 답변을 기다리고 있어요"
              : "대기 중인 응답이 없어요"}
          </small>
        </article>
        <article>
          <span>다가오는 면접</span>
          <b>{primary ? 1 : 0}</b>
          <small>
            {primary ? "2026년 12월 12일 예정" : "예정된 면접이 없어요"}
          </small>
        </article>
      </section>
      <h2 className="svc-home-priority-heading">지금 확인할 일</h2>
      <div className="svc-home-grid">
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
          {!ids.length && (
            <p className="oa-empty">이 학원에 등록한 구인이 아직 없어요.</p>
          )}
          {ids.map((id) => (
            <JobCard
              key={id}
              jobId={id}
              count={
                id === "job-101"
                  ? "제안 2 · 면접 1"
                  : id === "job-102"
                    ? "제안 1 · 면접 0"
                    : "제안 0 · 면접 0"
              }
            />
          ))}
        </section>
        {primary && (
          <div className="svc-stack">
            <section className="svc-panel">
              <div className="svc-panel-head">
                <div>
                  <h2>응답이 온 제안</h2>
                  <p>확인 후 다음 단계를 진행해 주세요</p>
                </div>
                <ServiceLink href="/proposals?role=owner">
                  모두 보기 <ArrowRight size={15} />
                </ServiceLink>
              </div>
              <div className="svc-list-row">
                <span className="svc-avatar">강</span>
                <div>
                  <b>강사 1042</b>
                  <small>중등 수학 · 3년 6개월</small>
                </div>
                <Status tone="amber">일정 선택 대기</Status>
              </div>
              <div className="svc-list-row">
                <span className="svc-avatar gray">강</span>
                <div>
                  <b>강사 1088</b>
                  <small>중등 수학 · 5년</small>
                </div>
                <Status>면접 의사 확인</Status>
              </div>
            </section>
            <section className="svc-panel">
              <div className="svc-panel-head">
                <div>
                  <h2>다가오는 면접</h2>
                  <p>상대에게만 공개된 일정</p>
                </div>
                <Clock3 size={19} />
              </div>
              <div className="svc-interview">
                <span className="svc-date">
                  <b>12</b>
                  <small>12월</small>
                </span>
                <div>
                  <b>중등 수학 정규 강사</b>
                  <small>강사 1042 · 2026년 12월 12일 15:00</small>
                  <small className="private-note">
                    <LockKeyhole size={12} /> 장소·연락처는 확정 및 동의 전
                    비공개
                  </small>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
/** 구인 하나의 근무 조건과 진행 상황을 요약한다. */
function JobCard({ jobId, count }: { jobId: string; count: string }) {
  const job = useJobSnapshot(jobId);
  const paused = usePreviewValue("baton:job-paused:" + jobId) === "true";
  return (
    <ServiceLink href={`/owner/jobs/${jobId}`} className="svc-job-card">
      <div className="svc-job-title">
        <h3>{job.title}</h3>
        <Status tone={paused ? "amber" : "blue"}>
          {job.deadline < todayInKorea()
            ? "마감"
            : paused
              ? "모집 중지"
              : "모집 중"}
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
        <b>{count}</b>
      </div>
    </ServiceLink>
  );
}
