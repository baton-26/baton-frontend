import { MemberDecisions } from "@/components/admin/member-decisions";
import Link from "next/link";
import { PrivatePage } from "@/app/_lib/private-page";
import { operatorCases } from "./cases";
import { DisputeForm, ProxyForm } from "@/components/admin/case-forms";
import { Heading, Chip } from "@/components/admin/ui";
import "@/components/member/interview-result.css";
export const metadata = { title: "채용 이의 확인 | 바톤 운영" };
const route = "/admin/matches";

/** 미처리 건과 완료 이력을 분리해 조회한다. 열람 자체는 어떤 상태도 바꾸지 않는다. */
async function Cases({ searchParams }: PageProps<"/admin/matches">) {
  const query = await searchParams;
  const entries = await operatorCases();
  const selected = entries.find((row) => row.number === query.review);
  const pending = entries.filter((row) => row.status === "disputed");
  const completed = entries.filter((row) => row.decision);
  const available = entries.filter(
    (row) => row.status === "recordable" || row.status === "undecided",
  );
  const active = entries.filter((row) => row.status === "pending");
  return (
    <div className="admin-cases rec-page ir-page">
      <Link className="svc-back" href={query.review ? route : "/admin"}>
        ← {query.review ? "채용 이의 목록으로" : "업무 현황으로"}
      </Link>
      {query.review ? (
        !selected ? (
          <h1>현재 처리할 수 없는 매칭이에요</h1>
        ) : selected.decision ? (
          <section className="svc-panel ir-panel ir-review">
            <strong>채용 이의 / 처리 완료</strong>
            <h1>채용 결과를 확정했어요</h1>
            <p>
              양쪽에는 최종 결과만 전달했어요. 상대방의 정보는 다시 공개되지
              않아요.
            </p>
            <div className="ir-summary">
              <b>매칭 {selected.number} · 운영자 전용 이력</b>
              <dl className="ir-facts">
                <div>
                  <dt>처리 결과</dt>
                  <dd>
                    {selected.decision.outcome === "hired" ? "채용" : "미채용"}
                  </dd>
                </div>
                <div>
                  <dt>처리자</dt>
                  <dd>담당 운영자</dd>
                </div>
                <div>
                  <dt>처리 시각</dt>
                  <dd>
                    {new Date(selected.decision.reviewedAt).toLocaleString(
                      "ko-KR",
                      { timeZone: "Asia/Seoul" },
                    )}
                  </dd>
                </div>
                <div>
                  <dt>확인 근거</dt>
                  <dd>{selected.decision.evidence}</dd>
                </div>
              </dl>
            </div>
            <Link className="svc-btn primary" href={route}>
              확인 목록으로
            </Link>
          </section>
        ) : selected.status === "disputed" ? (
          <DisputeForm
            key={selected.number}
            number={selected.number}
            revision={selected.revision}
            posting={selected.posting}
          />
        ) : selected.status === "recordable" ||
          selected.status === "undecided" ? (
          <ProxyForm
            key={selected.number + selected.revision}
            number={selected.number}
            revision={selected.revision}
            slot={selected.slot}
            posting={selected.posting}
            undecided={selected.status === "undecided"}
          />
        ) : (
          <section className="svc-panel">
            <h1>
              {selected.status === "pending"
                ? "강사에게 확인을 요청했어요"
                : "면접 결과를 기록했어요"}
            </h1>
            <p>
              매칭 {selected.number} · {selected.posting}
            </p>
            {selected.status === "pending" && (
              <p>
                강사 확인 대기 · 강사가 확인하거나 이의 없이 기한이 지나면 최종
                확정돼요.
              </p>
            )}
          </section>
        )
      ) : (
        <>
          <Heading
            eyebrow="매칭 관리 / 채용 이의"
            title="확인이 필요한 채용 기록"
            description="이의가 접수된 미처리 건만 표시해요. 목록을 열어도 처리 상태는 바뀌지 않아요."
          />
          {!pending.length && (
            <section className="svc-panel">
              <p>확인이 필요한 채용 이의가 없어요.</p>
            </section>
          )}
          {pending.map((row) => (
            <section className="svc-panel ir-panel" key={row.number}>
              <h2>매칭 {row.number}</h2>
              <Chip tone="amber">운영자 확인 중</Chip>
              <p>공고 번호 {row.posting} · 양측 열람 종료</p>
              <Link
                prefetch={false}
                className="svc-btn primary"
                href={route + "?review=" + row.number}
              >
                이의 검토
              </Link>
            </section>
          ))}
          {(
            [
              [available, "면접 결과 대리 기록"],
              [active, "강사 확인 대기"],
              [completed, "처리 완료 이력"],
            ] as const
          ).map(
            ([rows, title]) =>
              rows.length > 0 && (
                <section className="svc-panel ir-panel" key={title}>
                  <h2>{title}</h2>
                  {rows.map((row) => (
                    <Link
                      key={row.number}
                      className="svc-btn outline"
                      href={route + "?review=" + row.number}
                    >
                      매칭 {row.number} · {row.posting}
                    </Link>
                  ))}
                </section>
              ),
          )}
        </>
      )}
    </div>
  );
}

/** 운영자만 해당 경로를 사용할 수 있다. */
export default function Page(props: PageProps<"/admin/matches">) {
  return (
    <PrivatePage path="/admin/matches" member={<MemberDecisions />}>
      <Cases {...props} />
    </PrivatePage>
  );
}
