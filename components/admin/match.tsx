"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Heading, Chip, AdminButton } from "./ui";
import { useAdminPreview, HistoryEntries } from "./preview";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { formatMatchDeadline } from "../member/recommendations";

/** 예시 서버에서 미리 판정한 조합별 차이와 발송 가능 여부다. */
export type DirectChoice = {
  id: string;
  label: string;
  eligible: boolean;
  fit: string;
  differences: string[];
};
/** 개인정보를 제외한 운영자 공고 비교 응답이다. */
export type DirectOpening = {
  id: string;
  subject: string;
  area: string;
  pay: string;
  hours: string;
  active: number;
  deadline: string;
  teachers: DirectChoice[];
};

/** 전달받은 순서·기한·급여 판정에 따라 운영자가 양쪽에 동시에 추천하는 시안이다. */
export function MatchManagement({ openings }: { openings: DirectOpening[] }) {
  const query = useSearchParams();
  const related = query.get("match") === "482167" ? "482167" : "482131";
  const { state, record, error } = useAdminPreview();
  const [posting, setPosting] = useState(openings[0].id);
  const [person, setPerson] = useState(
    query.get("state") === "both-required" ? "C" : "A",
  );
  const [message, setMessage] = useState("");
  const [memo, setMemo] = useState("");
  const [action, setAction] = useState<"send" | "notice" | null>(null);
  const [feedback, setFeedback] = useState("");
  const job = openings.find((row) => row.id === posting) ?? openings[0];
  const teacher =
    job.teachers.find((row) => row.id === person) ?? job.teachers[0];
  const key = job.id + "-" + teacher.id;
  const sent = state.sentPairs?.includes(key);
  const blocked = sent || !teacher.eligible;
  /** 저장할 내용에 사용자 안내와 내부 메모가 섞이지 않도록 각각의 동작을 구분한다. */
  function confirm() {
    if (action === "send" && !blocked) {
      if (
        !record("match", "양쪽에 추천 전달", job.id + " · " + teacher.label, {
          sentPairs: [key],
          matchAction: "추천 전달 완료",
        })
      )
        return;
      setFeedback("원장과 강사에게 동시에 추천을 보냈어요.");
    } else if (action === "notice" && message.trim()) {
      if (!record("match", "운영 안내 전송 · 매칭 " + related, message.trim()))
        return;
      setMessage("");
      setFeedback("운영 안내를 기록했어요.");
    }
    setAction(null);
  }
  /** 내부 메모는 사용자 안내와 독립된 기록이다. */
  function saveMemo() {
    if (
      memo.trim() &&
      record("match", "내부 메모 · 매칭 " + related, memo.trim())
    ) {
      setMemo("");
      setFeedback("내부 메모를 저장했어요.");
    }
  }
  return (
    <>
      <Link href="/admin" className="svc-back">
        <ArrowLeft size={16} />
        업무 현황으로
      </Link>
      <Heading
        eyebrow="운영 / 매칭 관리"
        title="구인·매칭 조율"
        description="공고와 익명 프로필의 조건을 비교하고 양쪽에 동시에 추천합니다."
      />
      <div className="admin-match-layout">
        <div className="admin-stack">
          <section className="svc-panel admin-direct">
            <h2>직접 추천</h2>
            <label className="admin-field">
              <span>공고 선택</span>
              <select
                value={job.id}
                onChange={(event) => {
                  setPosting(event.target.value);
                  setPerson("A");
                  setFeedback("");
                }}
              >
                {openings.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.id} · {row.subject} · {row.area}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>강사 선택</span>
              <select
                value={teacher.id}
                onChange={(event) => {
                  setPerson(event.target.value);
                  setFeedback("");
                }}
              >
                {job.teachers.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
              </select>
            </label>
            <dl className="admin-facts">
              <div>
                <dt>선택한 공고</dt>
                <dd>
                  {job.id} · {job.subject}
                </dd>
              </div>
              <div>
                <dt>공고 급여</dt>
                <dd>{job.pay}</dd>
              </div>
              <div>
                <dt>근무 일정</dt>
                <dd>{job.hours}</dd>
              </div>
              <div>
                <dt>진행 중</dt>
                <dd>{job.active}명 · 자동 추천 기본 5명</dd>
              </div>
              <div>
                <dt>양측 응답 기한</dt>
                <dd>{formatMatchDeadline(job.deadline)}</dd>
              </div>
            </dl>
            <div className="admin-pair" aria-live="polite">
              <Chip
                tone={
                  !teacher.eligible
                    ? "red"
                    : teacher.differences.length
                      ? "amber"
                      : "green"
                }
              >
                {teacher.fit}
              </Chip>
              {teacher.differences.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {!teacher.eligible && (
                <p>급여가 다르고 양쪽 모두 필수로 설정해 추천할 수 없어요.</p>
              )}
              {teacher.eligible && job.active >= 5 && (
                <p>
                  자동 추천 기본 인원에 도달했어요. 운영자가 직접 추천하면 5명을
                  넘을 수 있어요.
                </p>
              )}
            </div>
            <AdminButton disabled={blocked} onClick={() => setAction("send")}>
              {sent
                ? "추천 전달 완료"
                : teacher.eligible
                  ? "양쪽에 추천 보내기"
                  : "추천할 수 없음"}
            </AdminButton>
            {feedback && <p role="status">{feedback}</p>}
          </section>
          <section className="svc-panel">
            <h2>운영 처리 이력</h2>
            <div className="admin-history">
              <HistoryEntries state={state} section="match" />
            </div>
            {!state.entries?.some((e) => e.section === "match") && (
              <p>기록된 조치가 없어요.</p>
            )}
          </section>
        </div>
        <aside className="admin-stack">
          <section className="svc-panel admin-direct">
            <h2>관련 매칭</h2>
            <dl className="admin-facts">
              <div>
                <dt>운영 번호</dt>
                <dd>매칭 {related}</dd>
              </div>
              <div>
                <dt>공고</dt>
                <dd>BT-1048</dd>
              </div>
              <div>
                <dt>응답 상태</dt>
                <dd>응답 필요</dd>
              </div>
              <div>
                <dt>면접 결과</dt>
                <dd>
                  {(related === "482131" && state.operatorResult) || "미기록"}
                </dd>
              </div>
            </dl>
            {related === "482131" && (
              <Link
                className="svc-btn outline"
                href="/admin/matches/482131/result?state=operator-past"
              >
                면접 결과 대리 기록
              </Link>
            )}
          </section>
          <section className="svc-panel admin-direct">
            <label className="admin-field">
              <span>사용자에게 전달할 안내</span>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="운영팀 이름으로 안내돼요."
              />
            </label>
            <AdminButton
              disabled={!message.trim()}
              onClick={() => setAction("notice")}
            >
              운영 안내 전송
            </AdminButton>
            <label className="admin-field">
              <span>내부 메모</span>
              <textarea
                rows={3}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="운영팀만 볼 수 있어요."
              />
            </label>
            <AdminButton
              variant="outline"
              disabled={!memo.trim()}
              onClick={saveMemo}
            >
              내부 메모 저장
            </AdminButton>
            <p className="admin-demo">
              예시 화면입니다. 전송과 기록은 이 브라우저에만 반영돼요.
            </p>
          </section>
        </aside>
      </div>
      {error && <p role="alert">{error}</p>}
      {action && (
        <ConfirmationDialog
          title={
            action === "send"
              ? "양쪽에 추천을 보낼까요?"
              : "운영 안내를 전송할까요?"
          }
          onConfirm={confirm}
          onClose={() => setAction(null)}
          confirmLabel={action === "send" ? "추천 보내기" : "안내 전송"}
          disabled={action === "send" ? blocked : !message.trim()}
        >
          {action === "send" ? (
            <>
              <p>
                {job.id} · {job.subject}
              </p>
              <b>{teacher.label}</b>
              <p>양측 응답 기한 · {formatMatchDeadline(job.deadline)}</p>
            </>
          ) : (
            <p>{message}</p>
          )}
        </ConfirmationDialog>
      )}
    </>
  );
}
