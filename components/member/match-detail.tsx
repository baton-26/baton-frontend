import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Heading } from "./ui";
import {
  Difference,
  FitBadge,
  PrivacyNote,
  ResponseBadge,
} from "./recommendation-list";
import { ChangePanel } from "./condition-change";
import { MatchResponse } from "./match-response";
import { anonymousTitle, isPast, type RecommendationDetail } from "./recommendations";

/** 권한이 확인된 당사자에게만 익명 조건·차이와 자신의 응답 동작을 보여 준다. */
export function MatchDetail({ item }: { item: RecommendationDetail }) {
  const owner = item.role === "owner";
  const list = owner
    ? "/owner/jobs/" + item.ownerJobId + "/candidates"
    : "/proposals";
  const back = isPast(item) ? list + "?tab=past" : list;
  return (
    <div className="rec-page">
      <Link href={back} className="svc-back">
        <ArrowLeft size={16} />
        {owner ? "추천 강사 목록" : "추천 공고함"}
      </Link>
      <Heading
        eyebrow={
          owner
            ? [item.posting, item.publicTitle].filter(Boolean).join(" · ")
            : anonymousTitle(item) + " · " + item.posting
        }
        title={owner ? anonymousTitle(item) : (item.publicTitle ?? "익명 공고")}
        description={
          owner
            ? "익명 강사 프로필과 구인 조건을 비교해 보세요."
            : "익명 공고와 내 희망 조건을 비교해 보세요."
        }
        action={<ResponseBadge status={item.status} />}
      />
      {item.change && (
        <ChangePanel
          change={item.change}
          role={item.role}
          status={item.status}
          due={item.deadline}
        />
      )}
      {item.resultStatus ? (
        <section className="svc-panel rec-stack">
          <h2>면접과 결과</h2>
          <div>
            <Link
              href={"/matches/" + item.number + "/result"}
              className="svc-btn primary"
              prefetch={false}
            >
              {owner &&
              (item.resultStatus === "recordable" ||
                item.resultStatus === "undecided")
                ? "면접 결과 기록"
                : "면접 결과 확인"}
            </Link>
          </div>
        </section>
      ) : item.change?.ended ? (
        <Link href={back} className="svc-back">
          추천 목록으로
        </Link>
      ) : item.status === "unmatched" ? (
        <section className="svc-panel rec-empty">
          <h2>
            {item.cancellation
              ? item.cancellation === "self"
                ? "면접을 취소했어요"
                : "상대가 면접을 취소했어요"
              : item.interviewEnded
                ? "조건이 변경되어 종료되었습니다"
                : "매칭되지 않았습니다"}
          </h2>
          {item.interviewEnded ? (
            <Link
              href={"/matches/" + item.number + "/schedule"}
              className="svc-btn outline"
            >
              면접 진행 기록
            </Link>
          ) : (
            <p>조건에 맞는 다른 추천을 기다려 주세요.</p>
          )}
          <Link href={back} className="svc-btn outline">
            추천 목록으로
          </Link>
        </section>
      ) : (
        <div className="rec-columns">
          <div className="rec-stack">
            <section className="svc-panel">
              <div className="svc-panel-head">
                <div>
                  <h2>{owner ? "강사 조건" : "구인 조건"}</h2>
                  <p>{item.subject}</p>
                </div>
                <FitBadge fit={item.fit} />
              </div>
              <dl className="rec-conditions">
                {item.conditions.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="svc-panel">
              <h2>조건 비교</h2>
              <p>원장과 강사에게 같은 차이를 표시해요.</p>
              <table className="rec-comparison">
                <caption className="sr-only">
                  공고 조건과 강사 희망 조건 비교
                </caption>
                <colgroup>
                  <col className="rec-col-label" />
                  <col />
                  <col />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">항목</th>
                    <th scope="col">공고 조건</th>
                    <th scope="col">강사 희망</th>
                  </tr>
                </thead>
                <tbody>
                  {item.comparison.map((row) => (
                    <tr
                      key={row.label}
                      className={row.different ? "rec-diff-row" : undefined}
                    >
                      <th scope="row">
                        {row.label}
                        <small className="rec-verdict">
                          {row.near ? "근접" : row.different ? "차이" : "일치"}
                        </small>
                      </th>
                      <td>
                        {row.job}
                        <small>{row.jobRule}</small>
                      </td>
                      <td>
                        {row.teacher}
                        <small>{row.teacherRule}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {item.differences.map((row) => (
                <Difference key={row.label} row={row} />
              ))}
            </section>
            <section className="svc-panel rec-notes">
              {item.notes.map(([label, value]) => (
                <div key={label}>
                  <h2>{label}</h2>
                  <p>{value}</p>
                </div>
              ))}
            </section>
          </div>
          <aside className="rec-stack">
            <MatchResponse
              key={[item.role, item.number, item.round, item.status].join(":")}
              back={back}
              target={anonymousTitle(item)}
              posting={item.posting}
              item={{
                number: item.number,
                role: item.role,
                round: item.round,
                status: item.status,
                deadline: item.deadline,
              }}
            />
            <PrivacyNote />
          </aside>
        </div>
      )}
    </div>
  );
}
