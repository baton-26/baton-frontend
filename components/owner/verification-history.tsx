import { useState } from "react";
import { getSubmission, listResults } from "@/app/_lib/api/academies";
import {
  statusLabels,
  type AcademyDetails,
  type Outcome,
} from "@/app/_lib/api/academy-data";
import { appendPage, type Page } from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import { AcademySnapshot, submittedTime } from "../member/academy-snapshot";
import { resolveRegions } from "../member/region-names";
import { ActionMessage, useMemberAction } from "../member/workspace";

/** 현재 입력과 별도로 원장이 선택한 회차의 사본과 공개 사유를 확인한다. */
export function VerificationHistory({
  user,
  id,
}: {
  user: WebMember;
  id: string;
}) {
  const action = useMemberAction();
  const [page, setPage] = useState<Page<Outcome>>();
  const [copy, setCopy] = useState<{
    id: string;
    details: AcademyDetails;
    region?: string;
  }>();
  /** 다음 회차는 버튼을 눌렀을 때만 요청한다. */
  function load(cursor?: string) {
    action.run(
      (signal) => listResults(user, id, signal, cursor),
      (next) => {
        setPage(cursor && page ? appendPage(page, next) : next);
        setCopy(undefined);
      },
    );
  }
  /** 사본에 저장된 지역을 사용한다. */
  function view(review: string) {
    action.run(async (signal) => {
      const details = await getSubmission(user, id, review, signal);
      const [place] = await resolveRegions(
        user,
        details.regionId ? [details.regionId] : [],
        signal,
      );
      return { id: review, details, region: place?.label };
    }, setCopy);
  }
  return (
    <section className="cf-card member-stack">
      <div className="member-row">
        <h2>인증 신청 이력</h2>
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() => load()}
        >
          {page ? "이력 새로고침" : "결과와 사유 보기"}
        </button>
      </div>
      <ActionMessage action={action} />
      {page?.items.length === 0 && <p>신청 이력이 없어요.</p>}
      {page?.items.map((item) => (
        <div key={item.id} className="member-list-item member-stack">
          <div className="member-row">
            <strong>
              {item.roundNo}차 · {statusLabels[item.status]}
            </strong>
            <span className="cf-hint">{submittedTime(item.submittedAt)}</span>
            <button
              className="svc-btn outline"
              disabled={action.busy}
              onClick={() =>
                copy?.id === item.id ? setCopy(undefined) : view(item.id)
              }
            >
              {item.roundNo}차 제출 사본{" "}
              {copy?.id === item.id ? "닫기" : "보기"}
            </button>
          </div>
          {item.reason && <p>{item.reason}</p>}
          {copy?.id === item.id && <AcademySnapshot {...copy} />}
        </div>
      ))}
      {page?.nextCursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() => load(page.nextCursor!)}
        >
          이력 더 보기
        </button>
      )}
    </section>
  );
}
