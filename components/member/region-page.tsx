"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin } from "lucide-react";
import { pageLabel, roleHome } from "@/app/_lib/access";
import type { WebMember } from "@/app/_lib/api/session";
import { BatonBrand } from "../site-footer";
import { ConditionField } from "../condition-controls";
import type { SelectedRegion } from "./region-selection";
import { MemberRegionPicker } from "./region-picker";
import "./region-page.css";

const labels = {
  "/owner/academy": "학원 소재지",
  "/owner/jobs/new": "근무 지역",
  "/instructor/profile": "희망 근무 지역",
};

/** 저장 API가 연결되기 전까지 조회한 지역과 선택 결과만 현재 화면에서 관리한다. */
export function MemberRegionPage({
  user,
  path,
}: {
  user: WebMember;
  path: keyof typeof labels;
}) {
  const [selection, setSelection] = useState<SelectedRegion[]>([]);
  const home = roleHome[user.role];
  const multiple = path === "/instructor/profile";
  return (
    <>
      <header className="notice-bar">
        <BatonBrand href="/" service />
        <span>{user.role === "OWNER" ? "원장 서비스" : "강사 서비스"}</span>
        <Link className="svc-btn outline" href="/account" prefetch={false}>
          내 계정
        </Link>
      </header>
      <main className="member-region-stage">
        <div className="member-region-content">
          <Link className="cf-back" href={home} prefetch={false}>
            <ArrowLeft size={16} aria-hidden="true" />
            {pageLabel(user.role, home)}
          </Link>
          <h1>{pageLabel(user.role, path)}</h1>
          <section className="member-region-panel">
            <h2>
              <MapPin size={20} aria-hidden="true" />
              {labels[path]}
            </h2>
            <p>
              {multiple
                ? "근무할 수 있는 읍·면·동을 모두 선택해 주세요."
                : "읍·면·동을 한 곳 선택해 주세요."}
            </p>
            <ConditionField label="지역 선택">
              <MemberRegionPicker
                user={user}
                multiple={multiple}
                value={selection}
                onChange={setSelection}
              />
            </ConditionField>
            <p className="member-region-note">
              지금은 서비스 지역을 확인할 수 있어요. 선택한 지역은 저장되지
              않아요.
            </p>
          </section>
        </div>
      </main>
    </>
  );
}
