"use client";
import { sampleMatches } from "./sample-matches";
import { useMatchPreviews } from "./match-preview";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, FileText, LockKeyhole } from "lucide-react";
import { Heading, Pill } from "./ui";

/** 역할과 상태, 구인 조건에 따라 제안 목록을 표시한다. */
export function Proposals({ role, state }: { role: string; state?: string }) {
  const [tab, setTab] = useState("응답 필요");
  const [job, setJob] = useState("전체 구인");
  const owner = role === "owner";
  const title = owner ? "보낸 제안" : "받은 제안";
  const progress = useMatchPreviews();
  const items = sampleMatches.map((match) => ({
    ...match,
    anon: owner ? match.teacher : match.academy,
    detail: match.hours,
    salary:
      owner && match.id === "match-101"
        ? "강사 희망 최소 월 240만 원"
        : match.pay,
    status: progress[match.id]?.closed
      ? "종료"
      : progress[match.id]?.stage
        ? "면접 진행"
        : match.status,
    date: match.deadline + (match.status === "면접 진행" ? "" : "까지"),
    role,
  }));
  const shown = items.filter(
    (item) =>
      (tab === "전체" || item.status === tab) &&
      (job === "전체 구인" || item.subject === job),
  );
  if (state === "empty" && !owner)
    return (
      <>
        <Heading
          eyebrow="강사 서비스 · 받은 제안"
          title="아직 받은 제안이 없어요"
          description="프로필과 희망 조건을 관리하면 조건에 맞는 제안을 받을 수 있습니다."
        />
        <section className="svc-panel svc2-empty svc-empty-state">
          <span className="svc-empty-icon">
            <FileText size={24} />
          </span>
          <h2>희망 조건은 계속 관리할 수 있어요</h2>
          <p>
            새 제안이 도착하면 알림함에서 알려드릴게요. 제안이 없어도 프로필과
            구직 상태는 언제든 수정할 수 있습니다.
          </p>
          <Link href="/instructor/profile">
            내 프로필·희망 조건 확인 <ArrowRight size={16} />
          </Link>
        </section>
      </>
    );
  return (
    <>
      <Heading
        eyebrow={owner ? "원장 서비스 · 제안 관리" : "강사 서비스 · 제안 관리"}
        title={title}
        description="제안 확인과 면접 의사 결정은 정보 공개 동의와 별개입니다."
      />
      <div className="svc2-toolbar">
        <label className="svc-field">
          <span>구인별 보기</span>
          <select value={job} onChange={(e) => setJob(e.target.value)}>
            <option>전체 구인</option>
            <option>중등 수학 정규 강사</option>
            <option>중등 수학 파트 강사</option>
            <option>초등 수학 강사</option>
          </select>
        </label>
        <div className="svc2-tabs" role="tablist">
          {["응답 필요", "상대 응답 대기", "면접 진행", "종료", "전체"].map(
            (item) => (
              <button
                role="tab"
                aria-selected={tab === item}
                onClick={() => setTab(item)}
                className={tab === item ? "active" : ""}
                key={item}
              >
                {item}
              </button>
            ),
          )}
        </div>
      </div>
      <section className="svc2-proposal-list">
        {shown.length ? (
          shown.map((item) => (
            <article className="svc-panel svc2-proposal-card" key={item.id}>
              <Link
                href={`/matches/${item.id}?role=${item.role}`}
                className="svc2-card-hit"
              >
                <div className="svc2-proposal-top">
                  <span className="svc-avatar">{owner ? "강" : "학"}</span>
                  <div>
                    <div className="svc2-card-title">
                      <b>{item.anon}</b>
                      <Pill
                        tone={item.status === "응답 필요" ? "amber" : "blue"}
                      >
                        {item.status}
                      </Pill>
                    </div>
                    <small>
                      {item.subject} · {item.detail}
                    </small>
                  </div>
                  <ChevronRight size={18} />
                </div>
                <div className="svc2-proposal-meta">
                  <span>
                    <small>급여 조건</small>
                    <b>{item.salary}</b>
                  </span>
                  <span>
                    <small>확인 사항</small>
                    <b className={item.flag ? "svc2-warning-text" : ""}>
                      {item.flag || "조건 검토 중"}
                    </b>
                  </span>
                  <span>
                    <small>
                      {item.status === "면접 진행" ? "다음 행동" : "응답 기한"}
                    </small>
                    <b>{item.date}</b>
                  </span>
                </div>
              </Link>
              <div className="svc2-card-bottom">
                <span>
                  <LockKeyhole size={14} /> 서로의 이름·연락처 비공개
                </span>
                <Link href={`/matches/${item.id}?role=${item.role}`}>
                  제안 상세 <ArrowRight size={15} />
                </Link>
              </div>
            </article>
          ))
        ) : (
          <div className="svc-panel svc2-empty">
            <FileText size={24} />
            <h2>이 탭에 표시할 제안이 없어요</h2>
            <p>다른 상태를 선택하거나 조건을 관리해 보세요.</p>
            <Link href={owner ? "/owner/jobs/job-101" : "/instructor/profile"}>
              조건 확인하기 <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
