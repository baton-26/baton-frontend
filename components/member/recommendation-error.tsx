"use client";

import { LoadError } from "@/components/page-recovery";

/** 추천을 불러오지 못하면 같은 경로를 다시 조회하거나 홈으로 이동할 수 있게 한다. */
export default function RecommendationError({ retry }: { retry: () => void }) {
  return <LoadError title="추천을 불러오지 못했어요" retry={retry} />;
}
