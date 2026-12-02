"use client";

import { Fragment } from "react";
import { notFound } from "next/navigation";
import { InstructorConditionForm } from "../instructor-condition-form";
import { Account } from "./account";
import { Disclosure } from "./disclosure";
import { ProfileHome } from "./instructor-home";
import { MatchDetail } from "./match-detail";
import { Notifications } from "./notifications";
import { Proposals } from "./proposals";
import { sampleMatches } from "./sample-matches";
import { Schedule } from "./schedule";
import { InstructorFrame } from "./ui";

/** 회원 업무 화면의 역할과 라우트 및 표시할 시안 상태. */
type MemberPagesProps = {
  path: string;
  role: "owner" | "instructor";
  state?: string;
};

/** 라우트별 회원 화면과 현재 메뉴를 연결한다. */
export function MemberPages({ path, role, state }: MemberPagesProps) {
  let current = role === "owner" ? "제안함" : "받은 제안";
  let content;
  if (path === "/instructor") {
    current = "홈";
    content = <ProfileHome />;
  } else if (path === "/instructor/profile") {
    current = "내 프로필";
    content = <InstructorConditionForm />;
  } else if (path === "/proposals") {
    content = <Proposals role={role} state={state} />;
  } else if (path === "/account") {
    current = "내 계정";
    content = <Account role={role} />;
  } else if (path === "/notifications") {
    current = "알림";
    content = <Notifications role={role} />;
  } else {
    const [, section, id, step] = path.split("/");
    const match = sampleMatches.find((item) => item.id === id);
    if (section !== "matches" || !match) notFound();
    const props = { match, role, state };
    if (step === "schedule") content = <Schedule {...props} />;
    else if (step === "disclosure") content = <Disclosure {...props} />;
    else if (!step) content = <MatchDetail {...props} />;
    else notFound();
  }
  return (
    <InstructorFrame current={current} role={role}>
      <Fragment key={path + role + (state ?? "")}>{content}</Fragment>
    </InstructorFrame>
  );
}
