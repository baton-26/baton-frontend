import Link from "next/link";
import { Building2, ChevronRight, LockKeyhole, Users } from "lucide-react";
import { support } from "@/app/_lib/business";
import {
  anonymousTitle,
  formatMatchDeadline,
  isPast,
  matchStatusLabels,
  recommendationUrl,
  type Comparison,
  type MatchRole,
  type Recommendation,
} from "./recommendations";
import { Pill } from "./ui";

/** 양쪽의 공개 조건과 각각의 필수·협의 설정을 한 문장으로 읽는다. */
export function Difference({ row }: { row: Comparison }) {
  return (
    <p className="rec-difference">
      {row.label} {row.near ? "근접" : "차이"} · 공고 {row.job}({row.jobRule}) /
      강사 {row.teacher}({row.teacherRule})
    </p>
  );
}
/** 색과 문구로 현재 응답 단계를 함께 표시한다. */
export function ResponseBadge({ status }: Pick<Recommendation, "status">) {
  return (
    <Pill
      tone={
        status === "matched"
          ? "green"
          : status === "unmatched"
            ? "gray"
            : "blue"
      }
    >
      {status === "unmatched" ? "매칭되지 않았습니다" : matchStatusLabels[status]}
    </Pill>
  );
}
/** 조건 일치 판정을 서버가 부여한 문구 그대로 표시한다. */
export function FitBadge({ fit }: Pick<Recommendation, "fit">) {
  return <Pill tone={fit === "조건 일치" ? "green" : "amber"}>{fit}</Pill>;
}
/** 사용자가 익명 정보를 확인할 수 있는 시점을 안내한다. */
export function PrivacyNote() {
  return (
    <p className="rec-privacy">
      <LockKeyhole size={17} aria-hidden="true" />
      학원과 강사의 신원 및 연락처는 면접 일정 확정 후, 양측이 공개에 동의하면
      확인할 수 있어요.
    </p>
  );
}
/** 정렬하지 않고 전달받은 순서대로 홈과 목록에 같은 추천 행을 출력한다. */
export function RecommendationRows({ items }: { items: Recommendation[] }) {
  return (
    <ul className="rec-list">
      {items.map((item) => (
        <li key={item.number}>
          <Link
            href={recommendationUrl(item)}
            prefetch={false}
            className="rec-row"
          >
            <span className="rec-icon">
              {item.role === "owner" ? (
                <Users size={21} />
              ) : (
                <Building2 size={21} />
              )}
            </span>
            <div className="rec-row-body">
              {item.role === "instructor" && item.publicTitle ? (
                <>
                  <strong>{item.publicTitle}</strong>
                  <span>{anonymousTitle(item)}</span>
                  <small>
                    {[item.posting, item.pay].filter(Boolean).join(" · ")}
                  </small>
                </>
              ) : (
                <>
                  <strong>{anonymousTitle(item)}</strong>
                  <small>
                    {item.posting} · {item.subject}
                  </small>
                </>
              )}
              <div className="rec-badges">
                {!isPast(item) && !item.resultStatus && (
                  <FitBadge fit={item.fit} />
                )}
                <ResponseBadge status={item.status} />
              </div>
              {item.differences.map((row) => (
                <Difference key={row.label} row={row} />
              ))}
            </div>
            <div className="rec-row-end">
              {item.resultStatus ? (
                <b>면접 결과 확인</b>
              ) : item.status === "matched" ? (
                <b>
                  {item.selectSchedule ? "면접 일정 선택" : "면접 일정 확인"}
                </b>
              ) : (
                !isPast(item) && (
                  <>
                    <span>응답 기한</span>{" "}
                    <b>{formatMatchDeadline(item.deadline)}</b>
                  </>
                )
              )}
              <ChevronRight size={16} aria-hidden="true" />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
/** 추천이 비었을 때 역할과 목록 구분에 맞는 다음 이동을 제공한다. */
export function EmptyRecommendations({
  role,
  past = false,
  historyUrl,
}: {
  historyUrl?: string;
  role: MatchRole;
  past?: boolean;
}) {
  const owner = role === "owner";
  if (historyUrl)
    return (
      <section className="svc-panel rec-empty">
        <span className="rec-icon" aria-hidden="true">
          {owner ? <Users size={24} /> : <Building2 size={24} />}
        </span>
        <h2>진행 중인 추천이 없어요</h2>
        <p>
          조건에 맞는 {owner ? "강사를" : "공고를"} 찾고 있어요. 새로운 추천이
          도착하면 알림으로 알려드려요.
        </p>
        <Link className="svc-btn outline" href={historyUrl} prefetch={false}>
          지난 추천 보기
        </Link>
      </section>
    );
  return (
    <section className="svc-panel rec-empty">
      <span className="rec-icon">
        {owner ? <Users size={24} /> : <Building2 size={24} />}
      </span>
      <h2>
        {past
          ? "아직 지난 추천이 없어요."
          : owner
            ? "조건에 맞는 강사를 찾고 있어요"
            : "아직 추천된 공고가 없어요"}
      </h2>
      <p>
        {past
          ? "종료된 추천이 여기에 표시돼요."
          : owner
            ? "추천할 강사를 찾으면 이곳과 알림함에 알려드려요."
            : "희망 조건을 등록해 두면 조건이 맞는 공고가 도착해요."}
      </p>
      {!past &&
        (owner ? (
          <a className="svc-btn outline" href={support.emailHref}>
            운영자 상담 요청
          </a>
        ) : (
          <Link className="svc-btn outline" href="/instructor/profile">
            희망 조건 확인
          </Link>
        ))}
    </section>
  );
}
