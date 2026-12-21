import { RecommendationRows } from "../member/recommendation-list";
import {
  isOngoingRecommendation,
  type Recommendation,
} from "../member/recommendations";
import { InterviewResultRequests } from "./interview-result-requests";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { mayResumeRecruitment } from "@/app/owner/_lib/academy-actions";
import { changeLegacyRecruitment } from "../public-job-data";
import { changeRecruitment } from "@/app/owner/_lib/recruitment-actions";
import { useOwnerAcademy, announceAcademyChange } from "./academy-context";
import { editJobUrl, publicNumber } from "../job-identifiers";
import {
  effectiveState,
  recruitmentLabels,
  type OwnerRecruitment,
  type RecruitmentState,
} from "../recruitment";
import { jobRows } from "../job-conditions";
import { ConditionDialog } from "../condition-controls";
import { ActionButton, ServiceLink, Status } from "./layout";

/** 원장만 보는 구인 조건과 공개 상태, 해당 공고의 추천·결과 요약을 표시한다. */
export function JobDetail({
  record,
  preview,
  recommendations,
}: {
  record: OwnerRecruitment;
  preview?: string;
  recommendations: Recommendation[];
}) {
  const { academy, now, published, setPublished } = useOwnerAcademy();
  const router = useRouter();
  const { job, id } = record;
  const [tab, setTab] = useState("구인 조건");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [intent, setIntent] = useState<"paused" | "closed" | null>(
    preview === "pause-confirm"
      ? "paused"
      : preview === "close-confirm"
        ? "closed"
        : null,
  );
  const actual = effectiveState(record, now);
  // URL의 디자인 상태는 손대지 않은 본원 예시에만 적용하고 실제 저장값이 우선한다.
  const state =
    actual === "open" &&
    id === "job-101" &&
    record.version === 0 &&
    (preview === "paused" || preview === "closed" || preview === "draft")
      ? preview
      : actual;
  const draft = state === "draft";
  const active = draft ? [] : recommendations.filter(isOngoingRecommendation);
  const held = active.length;
  const edit =
    draft && record.state !== "draft" ? "/owner/jobs/new" : editJobUrl(id);
  const code = publicNumber(id);
  const publicId =
    !draft && /^BT-(?:\d{4}|[0-9A-F]{16})$/.test(code) ? code : undefined;
  const started =
    state === "open" &&
    published?.id === id &&
    published.version === record.version;
  const canViewBoard =
    record.version >= 0 && publicId && state === "open" && job.board;
  const rows = [
    ...jobRows(job),
    ["필요 경력", job.experience],
    ["수업 외 업무", job.duties.join(" · ") || "선택 없음"],
    [
      "협의 가능한 조건",
      Object.entries(job.flexibility)
        .filter(([, v]) => v === "협의 가능")
        .map(([k]) => k)
        .join(" · ") || "없음",
    ],
    ["담당 수업·필수 조건", job.description || "입력 전"],
    ["추가 안내", job.note || "없음"],
  ];
  /** 원장의 명시적 확인 뒤에만 상태를 바꾸고 오래된 탭에는 최신 상태를 다시 읽힌다. */
  async function change(next: Exclude<RecruitmentState, "draft">) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setNotice("");
    try {
      if (state !== actual && next === actual) {
        router.replace("/owner/jobs/" + id);
        return;
      }
      if (record.version === -1) {
        if (next === "open" && !(await mayResumeRecruitment(academy.id))) {
          setNotice("학원 인증이 완료된 뒤 모집을 재개할 수 있어요.");
        } else if (!changeLegacyRecruitment(record, next)) {
          setNotice("현재 모집 상태가 변경됐어요. 최신 상태를 확인해 주세요.");
        }
        return;
      }
      const result = await changeRecruitment(
        id,
        record.version,
        academy.id,
        next,
      );
      if (!result.ok) {
        setNotice(result.errors.form);
        router.refresh();
        return;
      }
      announceAcademyChange();
      if (preview) router.replace("/owner/jobs/" + id);
    } catch {
      setNotice("모집 상태를 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setIntent(null);
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="jr-detail">
      <ServiceLink href="/owner" className="svc-back">
        <ArrowLeft size={16} /> 내 구인
      </ServiceLink>
      <div className="svc-page-heading jr-heading">
        <div>
          <div className="svc-label">
            {publicId ?? (draft ? "구인 초안" : "내 구인")} · {academy.label}
          </div>
          <div className="jr-title">
            <h1>{job.title || "제목 없는 구인 초안"}</h1>
            <Status
              tone={
                state === "open"
                  ? "green"
                  : state === "paused"
                    ? "amber"
                    : "gray"
              }
            >
              {recruitmentLabels[state]}
            </Status>
          </div>
          <p>등록한 조건과 추천 진행 상황을 확인해 주세요.</p>
        </div>
        <ActionButton kind="outline" href={edit}>
          {draft ? "이어서 작성하기" : "구인 조건 수정"}
        </ActionButton>
      </div>
      {started && (
        <section className="svc-panel jr-receipt" role="status">
          <h2>모집을 시작했어요</h2>
          <p>조건에 맞는 강사에게 공고가 익명으로 추천돼요.</p>
          <dl className="cf-review-rows">
            <div>
              <dt>등록 학원</dt>
              <dd>{academy.label}</dd>
            </div>
            {jobRows(job)
              .filter(([label]) =>
                ["근무 지역", "게시판 공개", "모집 마감"].includes(label),
              )
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          <div className="jr-next-actions">
            <button
              type="button"
              className="cf-button outline"
              onClick={() => setPublished(null)}
            >
              상세 보기
            </button>
            <ActionButton href="/owner">내 구인으로</ActionButton>
          </div>
        </section>
      )}
      <div className="svc-tabs">
        {["구인 조건", "추천 현황"].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            className={tab === name ? "active" : ""}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {notice && (
        <p className="cf-error-summary" role="alert">
          {notice}
        </p>
      )}
      <div className="jr-columns">
        {tab === "구인 조건" ? (
          <section className="svc-panel">
            <h2>구인 조건</h2>
            <dl className="jr-rows">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : (
          <section className="svc-panel">
            <h2>추천 현황</h2>
            <p>진행 중인 추천 {held}건</p>
            {held > 0 && <RecommendationRows items={active} />}
            {!draft && (
              <ActionButton href={"/owner/jobs/" + id + "/candidates"}>
                추천 강사 보기
              </ActionButton>
            )}
          </section>
        )}
        <div className="jr-panels">
          {!draft && <InterviewResultRequests items={recommendations} />}
          <section className="svc-panel">
            <h2>익명 공고 게시판</h2>
            <Status tone={job.board ? "green" : "gray"}>
              {job.board ? "게시판 공개" : "게시판 비공개"}
            </Status>
            <p>
              {state === "open"
                ? "추천은 게시판 공개 여부와 별도로 진행돼요."
                : "모집 중인 공개 공고만 게시판에 표시돼요."}
            </p>
            {canViewBoard && (
              <ServiceLink className="jr-link" href={"/jobs/" + code}>
                익명 공고 보기 <ArrowRight size={14} />
              </ServiceLink>
            )}
          </section>
          <section className="svc-panel">
            <h2>진행 중인 추천</h2>
            <p>{held}명 · 자동 추천 기본 5명</p>
            <p>운영자 직접 추천으로 5명을 넘을 수 있어요.</p>
            {!draft && (
              <ActionButton href={"/owner/jobs/" + id + "/candidates"}>
                추천 강사 보기
              </ActionButton>
            )}
          </section>
          <section className="svc-panel">
            <h2>모집 관리</h2>
            {state === "paused" && <p>새 추천이 일시 중지됐어요.</p>}
            <div className="jr-actions">
              {state === "open" && (
                <button
                  type="button"
                  className="svc-btn outline"
                  disabled={busy}
                  onClick={() => setIntent("paused")}
                >
                  모집 중지
                </button>
              )}
              {state === "paused" && (
                <button
                  type="button"
                  className="svc-btn primary"
                  disabled={busy || academy.status !== "approved"}
                  onClick={() => change("open")}
                >
                  모집 다시 시작
                </button>
              )}
              {(state === "open" || state === "paused") && (
                <button
                  type="button"
                  className="svc-btn danger"
                  disabled={busy}
                  onClick={() => setIntent("closed")}
                >
                  모집 종료
                </button>
              )}
              {state === "closed" && (
                <p>종료한 공고는 다시 시작할 수 없어요.</p>
              )}
              {draft && (
                <ActionButton href={edit} kind="outline">
                  구인 작성 계속하기
                </ActionButton>
              )}
            </div>
          </section>
        </div>
      </div>
      <ConditionDialog
        open={!!intent && (state === "open" || state === "paused")}
        onClose={() => {
          if (!busy) setIntent(null);
        }}
        title={
          intent === "paused" ? "모집을 잠시 중지할까요?" : "모집을 종료할까요?"
        }
      >
        <p>
          <b>진행 중인 추천 {held}건은 그대로 진행되고, 새 추천은 멈춰요.</b>
        </p>
        <p>
          {intent === "paused"
            ? "중지한 공고는 다시 시작할 수 있어요."
            : "종료한 공고는 다시 시작할 수 없어요."}
        </p>
        <div className="cf-dialog-actions">
          <button
            type="button"
            disabled={busy}
            className="cf-button outline"
            onClick={() => setIntent(null)}
          >
            돌아가기
          </button>
          <button
            type="button"
            className={
              "cf-button primary" +
              (intent === "closed" ? " jr-destructive" : "")
            }
            disabled={busy}
            onClick={() => intent && change(intent)}
          >
            {intent === "paused" ? "모집 중지" : "모집 종료"}
          </button>
        </div>
      </ConditionDialog>
    </div>
  );
}
