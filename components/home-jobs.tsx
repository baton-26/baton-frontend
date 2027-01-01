import Link from "next/link";
import { ArrowRight, ChevronRight, ClipboardList, MapPin } from "lucide-react";
import {
  positionName,
  remainingLabel,
  type BoardSummary,
} from "@/app/jobs/_lib/board-types";

/** 빈 공고 목록과 통신 실패를 구분하고 다시 조회할 수 있도록 한다. */
export function HomeJobs({
  jobs,
  retry,
}: {
  jobs?: BoardSummary[];
  retry?: () => void;
}) {
  return (
    <section className="bh-board" aria-labelledby="home-jobs-title">
      <div className="bh-wrap">
        <div className="bh-board-heading">
          <h2 id="home-jobs-title">
            <span className="bh-wide">지금 </span>모집 중인 공고
          </h2>
          <Link href="/jobs" prefetch={false} className="bh-more">
            <span>
              <span className="bh-wide">공고 </span>전체 보기
            </span>
            <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
        {jobs?.length ? (
          <ul className="bh-cards">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link
                  prefetch={false}
                  href={"/jobs/" + job.id}
                  className="bh-card"
                >
                  <div className="bh-meta">
                    <MapPin size={16} aria-hidden />
                    {job.city}
                    <span>· {job.id}</span>
                    <strong>{remainingLabel(job.daysLeft)}</strong>
                  </div>
                  <div className="bh-offer">
                    <div>
                      <h3>{positionName(job)}</h3>
                      <p>{job.pay}</p>
                    </div>
                    <ChevronRight size={20} aria-hidden />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="bh-state" role={retry ? "alert" : "status"}>
            <span className="bh-symbol">
              <ClipboardList size={22} aria-hidden />
            </span>
            {retry ? (
              <>
                <strong>공고를 불러오지 못했어요.</strong>
                <button className="svc-btn outline" onClick={retry}>
                  다시 시도
                </button>
              </>
            ) : jobs ? (
              <div>
                <strong>아직 공개된 공고가 없어요.</strong>
                <p>학원이 게시판에 공개한 공고만 여기에 표시돼요.</p>
              </div>
            ) : (
              "공고를 불러오고 있어요."
            )}
          </div>
        )}
      </div>
    </section>
  );
}
