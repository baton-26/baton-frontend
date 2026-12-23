import type { Impact } from "@/app/_lib/api/condition-impact";
import type { conditionNotice } from "@/app/_lib/api/recommendations";
import type { WebMember } from "@/app/_lib/api/session";
import { resolveRegions } from "./region-names";
import { Facts } from "./work-controls";
/** 다른 쪽의 선택 내역 없이 대상별 영향만 표시한다. */
export function ImpactList({ impact }: { impact: Impact }) {
  return (
    <div className="member-stack">
      <p>{impact.counts}</p>
      {impact.targets.map((t) => (
        <p key={t.text}>{t.text}</p>
      ))}
      {impact.targets.some(
        (t) => t.action === "CANCEL" || t.action === "END",
      ) && <strong>종료된 추천과 취소된 면접은 복구할 수 없어요.</strong>}
    </div>
  );
}
/** 공개된 조건에서 실제로 달라진 값만 전후 비교한다. */
export function Differences({
  before,
  after,
}: {
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}) {
  const rows = Object.fromEntries(
    Object.keys(after)
      .filter((k) => before[k] !== after[k])
      .map((k) => [
        k,
        (before[k] || "미입력") + " → " + (after[k] || "미입력"),
      ]),
  );
  return Object.keys(rows).length ? <Facts rows={rows} /> : null;
}
/** 희망 지역 전체와 다른 급여 단위는 바뀐 사실만 안내한다. */
export function ChangeNotice({
  change,
}: {
  change: ReturnType<typeof conditionNotice>;
}) {
  return (
    <section className="cf-card member-stack">
      <h2>{change.owner ? "공고" : "강사"} 조건 변경</h2>
      <Differences before={change.before} after={change.after} />
      {change.regionsChanged && <p>희망 근무 지역을 변경했어요.</p>}
      {change.payPreferencesChanged && <p>희망 급여를 변경했어요.</p>}
    </section>
  );
}
/** 지역 변경이 있으면 코드 대신 두 근무지의 이름을 보여 준다. */
export async function localizeChange(
  user: WebMember,
  change: ReturnType<typeof conditionNotice>,
  signal: AbortSignal,
) {
  if (!("근무 지역" in change.before) || !("근무 지역" in change.after))
    return change;
  const a = change.before["근무 지역"],
    b = change.after["근무 지역"];
  if (!a || !b || a === b) return change;
  const [from, to] = await resolveRegions(user, [a, b], signal);
  return {
    ...change,
    before: { ...change.before, "근무 지역": from.label },
    after: { ...change.after, "근무 지역": to.label },
  };
}
