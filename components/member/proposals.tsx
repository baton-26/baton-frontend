import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { publicNumber } from "../job-identifiers";
import { Heading, Pill } from "./ui";
import {
  EmptyRecommendations,
  PrivacyNote,
  RecommendationRows,
} from "./recommendation-list";
import {
  recommendationGuide,
  isPast,
  type MatchRole,
  type Recommendation,
} from "./recommendations";

/** URL의 탭으로 진행 중인 추천과 지난 추천을 구분한다. 공개 정보와 순서는 서버가 정한다. */
export function Proposals({
  role,
  items,
  jobId,
  past = false,
  signedIn = true,
}: {
  role: MatchRole;
  items: Recommendation[];
  jobId?: string;
  past?: boolean;
  signedIn?: boolean;
}) {
  const owner = role === "owner";
  const path = jobId
    ? "/owner/jobs/" + jobId + "/candidates"
    : "/proposals?role=" + role;
  const pastUrl = path + (jobId ? "?tab=past" : "&tab=past");
  const tabItems = items.filter((row) => isPast(row) === past);
  const shown = tabItems.filter((row) => !row.resultStatus);
  const results = tabItems.filter((row) => row.resultStatus);
  const historyUrl = !past && items.some(isPast) ? pastUrl : undefined;
  return (
    <div className="rec-page">
      {jobId && (
        <Link
          href={"/owner/jobs/" + jobId}
          className="svc-back"
          prefetch={false}
        >
          <ArrowLeft size={16} aria-hidden />
          {publicNumber(jobId)} 구인 상세
        </Link>
      )}
      <Heading
        eyebrow={owner ? "원장 서비스" : "강사 서비스"}
        title={
          past
            ? "지난 추천"
            : owner
              ? jobId
                ? "추천된 익명 강사"
                : "추천함"
              : "추천 공고함"
        }
        description={
          past
            ? "응답이 끝난 추천을 확인할 수 있어요."
            : owner
              ? "공고 조건에 맞는 강사를 바톤이 추천해요. 양쪽이 면접을 희망하면 일정을 조율해요."
              : "바톤이 희망 조건에 맞는 공고를 추천해요. 조건을 살펴보고 면접 의사를 선택해 주세요."
        }
      />
      <nav className="rec-tabs" aria-label="추천 구분">
        <Link href={path} aria-current={past ? undefined : "page"}>
          진행 중
        </Link>
        <Link href={pastUrl} aria-current={past ? "page" : undefined}>
          지난 추천
        </Link>
      </nav>
      {!signedIn ? (
        <section className="svc-panel rec-empty">
          <h2>로그인하면 내 추천을 확인할 수 있어요</h2>
          <Link
            className="svc-btn primary"
            href={
              "/auth?role=" +
              role +
              "&returnTo=" +
              encodeURIComponent("/proposals?role=" + role)
            }
          >
            로그인
          </Link>
        </section>
      ) : shown.length ? (
        <section className="svc-panel">
          <div className="svc-panel-head">
            <div>
              <h2>
                {past
                  ? owner
                    ? "추천 강사"
                    : "추천 공고"
                  : owner
                    ? jobId
                      ? "이 공고에 추천된 강사"
                      : "내 공고에 추천된 강사"
                    : "나에게 추천된 공고"}
              </h2>
              {!past && (
                <p>
                  {owner
                    ? recommendationGuide
                    : "원장과 강사에게 동시에 추천되며 응답 기한이 같아요"}
                </p>
              )}
            </div>
            <Pill>
              {shown.length}
              {owner ? "명" : "건"}
            </Pill>
          </div>
          <RecommendationRows items={shown} />
        </section>
      ) : !results.length || historyUrl ? (
        <EmptyRecommendations role={role} past={past} historyUrl={historyUrl} />
      ) : null}
      {signedIn && results.length > 0 && (
        <section className="svc-panel rec-stack">
          <h2>면접 결과</h2>
          <RecommendationRows items={results} />
        </section>
      )}
      <PrivacyNote />
    </div>
  );
}
