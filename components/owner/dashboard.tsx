import { weeklySummary } from "../weekly-hours";
import {
  ArrowRight,
  Clock3,
  LockKeyhole,
  Plus,
  ShieldCheck,
} from "lucide-react";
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
  const ids = useOwnerJobIds();
  const { result } = useOwnerPublicationPreview();
  const visible = new Set(result?.jobs.map((job) => job.id));
  const openJobCount = ids.filter((id) => visible.has(publicNumber(id))).length;
  return (
    <>
      <PageHeading
        eyebrow="2026년 12월 1일 화요일"
        title="안녕하세요, 한길학원 원장님"
        description="오늘도 필요한 선생님을 찾는 일을 바톤이 함께할게요."
        action={
          <ActionButton href="/owner/jobs/new">
            <Plus size={17} /> 구인 등록하기
          </ActionButton>
        }
      />
      <div className="svc-notice">
        <ShieldCheck size={20} />
        <div>
          <b>학원 인증 완료</b>
          <p>
            인증이 완료되어 모집 중인 구인과 비공개 제안을 진행할 수 있어요.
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
          <small>1건의 제안 검토가 필요해요</small>
        </article>
        <article>
          <span>응답 대기 제안</span>
          <b>2</b>
          <small>강사님의 답변을 기다리고 있어요</small>
        </article>
        <article>
          <span>다가오는 면접</span>
          <b>1</b>
          <small>2026년 12월 12일 예정</small>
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
              새 구인 등록 <ArrowRight size={15} />
            </ServiceLink>
          </div>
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
                  <LockKeyhole size={12} /> 장소·연락처는 확정 및 동의 전 비공개
                </small>
              </div>
            </div>
          </section>
        </div>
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
