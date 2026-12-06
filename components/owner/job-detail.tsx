import { mayResumeRecruitment } from "@/app/owner/_lib/academy-actions";
import { useOwnerAcademy } from "./academy-context";
import { changeBoardRecruitment } from "@/app/jobs/_lib/actions";
import { publicNumber, editJobUrl } from "../job-identifiers";
import { todayInKorea } from "../public-job-data";
import { weeklySummary } from "../weekly-hours";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Users } from "lucide-react";
import { usePreviewValue, writePreviewValue } from "../preview-storage";
import { useJobSnapshot, jobPay, jobTeachingRows } from "../job-conditions";
import { ServiceLink, ActionButton, Status, PageHeading } from "./layout";

/** 구인 조건 요약과 제안·면접 현황을 전환한다. */
export function JobDetail({
  jobId,
  boardPaused,
}: {
  jobId: string;
  boardPaused?: boolean;
}) {
  const { academy } = useOwnerAcademy();
  const [tab, setTab] = useState("조건 요약");
  const job = useJobSnapshot(jobId);
  const hasCandidateExamples = jobId === "job-101";
  const pausedKey = "baton:job-paused:" + jobId;
  const localPaused = usePreviewValue(pausedKey) === "true";
  const [sharedPaused, setSharedPaused] = useState(boardPaused);
  const paused = sharedPaused ?? localPaused;
  const expired = job.deadline < todayInKorea();
  const secondExample = jobId === "job-102";
  const [notice, setNotice] = useState("");

  /** 모집 표시 상태를 이 기기의 미리보기에 적용한다. */
  async function toggleRecruitment() {
    try {
      if (paused && !(await mayResumeRecruitment(academy.id))) {
        setNotice("학원 인증이 완료된 뒤 모집을 재개할 수 있어요.");
        return;
      }
      if (
        (hasCandidateExamples || secondExample) &&
        !(await changeBoardRecruitment(publicNumber(jobId), !paused))
      ) {
        setNotice(
          "공개 예시 공고의 모집 상태는 원장 예시 계정으로 로그인한 뒤 변경할 수 있어요.",
        );
        return;
      }
      if (sharedPaused !== undefined) setSharedPaused(!paused);
      writePreviewValue(pausedKey, String(!paused));
      setNotice("");
    } catch {
      setNotice("브라우저에서 상태를 저장할 수 없어요.");
    }
  }
  return (
    <>
      <ServiceLink href="/owner" className="svc-back">
        <ArrowLeft size={16} /> 내 구인으로
      </ServiceLink>
      <PageHeading
        eyebrow="내 구인 / 구인 상세"
        title={job.title}
        description={`${job.region} · ${job.lesson} · ${job.people}명 모집`}
        action={
          <Status tone={paused ? "amber" : "blue"}>
            {expired ? "마감" : paused ? "모집 중지" : "모집 중"}
          </Status>
        }
      />
      <div className="svc-actions right">
        <ActionButton kind="quiet" onClick={toggleRecruitment}>
          {paused ? "모집 재개" : "모집 중지"}
        </ActionButton>
        <ActionButton kind="outline" href={editJobUrl(jobId)}>
          조건 수정
        </ActionButton>
        {(hasCandidateExamples || secondExample) && !expired && !paused && (
          <ActionButton kind="outline" href={`/jobs/${publicNumber(jobId)}`}>
            익명 공고 보기
          </ActionButton>
        )}
        <ActionButton href={`/owner/jobs/${jobId}/candidates`}>
          <Users size={16} /> 조건에 맞는 강사 보기
        </ActionButton>
      </div>
      {notice && <p role="alert">{notice}</p>}
      <div className="svc-tabs">
        <button
          className={tab === "조건 요약" ? "active" : ""}
          onClick={() => setTab("조건 요약")}
        >
          구인 조건
        </button>
        <button
          className={tab === "제안·면접" ? "active" : ""}
          onClick={() => setTab("제안·면접")}
        >
          제안·면접{" "}
          <span>{hasCandidateExamples ? 3 : Number(secondExample)}</span>
        </button>
      </div>
      {tab === "조건 요약" ? (
        <>
          <section className="svc-panel">
            <div className="svc-panel-head">
              <h2>현재 구인 조건</h2>
              <small>현재 저장된 조건 기준</small>
            </div>
            <div className="svc-detail-grid">
              {[
                ...jobTeachingRows(job),
                ["근무 형태", `${job.lesson} · ${job.duration}`],
                ["근무지", job.region],
                ["일정", `${weeklySummary(job.days, job.dayTimes, " / ")}`],
                ["급여", jobPay(job)],
                ["경력", job.experience],
                [
                  "근무 시작 예정일",
                  job.startFlexible
                    ? "협의 가능"
                    : job.startDate.replaceAll("-", "."),
                ],
                ["수업 외 업무", job.duties.join(", ")],
              ].map(([a, b]) => (
                <div key={a}>
                  <small>{a}</small>
                  <b>{b}</b>
                </div>
              ))}
            </div>
          </section>
          <div className="svc-home-grid detail-bottom">
            <section className="svc-panel">
              <div className="svc-panel-head">
                <h2>진행 중인 제안</h2>
                <ServiceLink href={`/owner/jobs/${jobId}/candidates`}>
                  후보 확인 <ArrowRight size={14} />
                </ServiceLink>
              </div>
              {hasCandidateExamples ? (
                <>
                  <div className="svc-list-row">
                    <span className="svc-avatar">강</span>
                    <div>
                      <b>강사 1042</b>
                      <small>중등 수학 · 경력 3년 6개월</small>
                    </div>
                    <Status tone="amber">제안 금액 확인</Status>
                  </div>
                  <div className="svc-list-row">
                    <span className="svc-avatar gray">강</span>
                    <div>
                      <b>강사 1088</b>
                      <small>중등 수학 · 경력 5년</small>
                    </div>
                    <Status>면접 의사 확인</Status>
                  </div>
                </>
              ) : (
                <p className="svc-muted">
                  진행 중인 제안 {Number(secondExample)}건
                </p>
              )}
            </section>
            <section className="svc-panel">
              <h2>다음 면접</h2>
              {hasCandidateExamples ? (
                <div className="svc-interview">
                  <span className="svc-date">
                    <b>12</b>
                    <small>12월</small>
                  </span>
                  <div>
                    <b>강사 1042</b>
                    <small>2026년 12월 12일 · 15:00</small>
                    <small>구미 인동동 학원 · 상세 장소 비공개</small>
                  </div>
                </div>
              ) : (
                <p className="svc-muted">예정된 면접이 없어요.</p>
              )}
            </section>
          </div>
        </>
      ) : (
        <section className="svc-panel">
          <h2>제안 및 면접 진행</h2>
          <div className="svc-callout">
            제안 당시 조건과 현재 조건이 달라진 경우, 강사는 제안 당시 조건을
            기준으로 검토합니다. 조건 변경 시 새 제안이 필요할 수 있습니다.
          </div>
          {hasCandidateExamples ? (
            <div className="svc-list-row">
              <span className="svc-avatar">강</span>
              <div>
                <b>강사 1042</b>
                <small>비공개 제안 · 제안 금액 확인</small>
              </div>
              <Status tone="amber">일정 조율 중</Status>
              <ActionButton href="/matches/match-101?role=owner" kind="quiet">
                진행 보기
              </ActionButton>
            </div>
          ) : (
            <p className="svc-muted">
              진행 중인 제안 {Number(secondExample)}건 · 예정된 면접 0건
            </p>
          )}
        </section>
      )}
    </>
  );
}
