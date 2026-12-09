"use client";
import { ConfirmationDialog } from "./confirmation-dialog";
import { signOutBoardExample } from "@/app/jobs/_lib/actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { storePreviewRole } from "../member-preview";
import { useRouter } from "next/navigation";
import { NotificationSettings } from "./notification-settings";
import type { AccountSummary, NoticePreferences } from "./notification-types";
import type { MatchRole } from "./recommendations";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, LogOut } from "lucide-react";
import { Action, Heading, Pill } from "./ui";

/** 회원 정보와 보안 및 알림 설정을 관리하는 시안을 표시한다. */
export function Account({
  role,
  profile,
  preferences,
  tab,
}: {
  role: MatchRole;
  profile: AccountSummary;
  preferences: NoticePreferences;
  tab: string;
}) {
  const router = useRouter();
  const [modal, setModal] = useState("");
  const [saved, setSaved] = useState(false);
  const [account, setAccount] = useState({
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
  });
  const [feedback, setFeedback] = useState("");
  const [blocked, setBlocked] = useState(true);
  const [report, setReport] = useState("");
  const [reports, setReports] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  /** 새 탭을 열면 이전 탭의 저장 메시지를 닫는다. */
  function changeTab(next: string) {
    const state =
      next === "알림 설정"
        ? "&state=alerts"
        : next === "로그인·보안"
          ? "&state=security"
          : next === "차단·신고"
            ? "&state=safety"
            : "";
    router.replace("/account?role=" + role + state, { scroll: false });
    setSaved(false);
    setFeedback("");
  }
  /** 취소 시 비밀번호와 신고 입력을 메모리에서 지운다. */
  function closeModal() {
    setModal("");
    setReport("");
    setPassword("");
    setRepeat("");
  }
  /** 계정 시안에서 확인한 동작에 맞춰 현재 화면 상태를 갱신한다. */
  async function confirmAction() {
    if (modal === "로그아웃") {
      await signOutBoardExample();
      announceBoardSessionChange();
      storePreviewRole(null);
      window.location.replace("/");
      return;
    }
    if (modal === "차단 해제") setBlocked(false);
    if (modal === "신고하기") setReports([...reports, report.trim()]);
    setFeedback(
      modal === "신고하기"
        ? "새 신고를 접수했어요."
        : modal === "차단 해제"
          ? "차단을 해제했어요."
          : modal + " 절차를 확인했어요. (화면 시안)",
    );
    closeModal();
  }
  const tabs = ["기본 정보", "로그인·보안", "알림 설정", "차단·신고"];
  return (
    <>
      <Heading
        eyebrow="내 계정"
        title="계정과 안전 설정"
        description="계정 정보와 알림, 신고 처리 상태를 관리합니다."
      />
      <div className="svc2-account-layout">
        <nav className="svc-panel svc2-account-nav" aria-label="계정 설정 메뉴">
          {tabs.map((t) => (
            <button
              type="button"
              key={t}
              className={tab === t ? "active" : ""}
              aria-current={tab === t ? "page" : undefined}
              onClick={() => changeTab(t)}
            >
              {t}
              <ChevronRight size={16} />
            </button>
          ))}
          <button
            type="button"
            className="svc2-logout"
            onClick={() => setModal("로그아웃")}
          >
            로그아웃 <LogOut size={16} />
          </button>
        </nav>
        <section className="svc2-account-content">
          {feedback && (
            <p className="svc-save-feedback" role="status">
              {feedback}
            </p>
          )}
          {tab === "기본 정보" && (
            <>
              <form
                className="svc-panel"
                onChange={() => setSaved(false)}
                onSubmit={(event) => {
                  event.preventDefault();
                  setSaved(true);
                }}
              >
                <div className="svc-panel-head">
                  <div>
                    <h2>기본 정보</h2>
                    <p>계정 소유자 본인에게만 표시됩니다.</p>
                  </div>
                  <Pill tone="green">이메일 인증 완료</Pill>
                </div>
                <div className="svc2-account-fields">
                  <label className="svc-field">
                    <span>이름</span>
                    <input
                      required
                      value={account.name}
                      onChange={(event) =>
                        setAccount({ ...account, name: event.target.value })
                      }
                      autoComplete="off"
                    />
                  </label>
                  <label className="svc-field">
                    <span>이메일</span>
                    <input
                      required
                      type="email"
                      value={account.email}
                      onChange={(event) =>
                        setAccount({ ...account, email: event.target.value })
                      }
                      autoComplete="off"
                    />
                  </label>
                  <label className="svc-field">
                    <span>연락처</span>
                    <input
                      required
                      type="tel"
                      value={account.phone}
                      onChange={(event) =>
                        setAccount({ ...account, phone: event.target.value })
                      }
                      autoComplete="off"
                    />
                  </label>
                  <label className="svc-field">
                    <span>연락처 인증</span>
                    <div className="svc2-verified">
                      <Check size={15} /> 인증 완료{" "}
                      <button
                        type="button"
                        onClick={() => setModal("연락처 재인증")}
                      >
                        변경·재인증
                      </button>
                    </div>
                  </label>
                </div>
                <div className="svc2-account-actions">
                  <Action type="submit">
                    {saved ? "저장 완료" : "변경 내용 저장"}
                  </Action>
                  {saved && (
                    <span className="svc-save-feedback" role="status">
                      계정 정보를 저장했어요. (화면 시안)
                    </span>
                  )}
                </div>
              </form>
              <div className="svc-panel">
                <div className="svc-panel-head">
                  <div>
                    <h2>연결된 로그인 수단</h2>
                    <p>가입할 때 사용한 로그인 수단이에요.</p>
                  </div>
                </div>
                <div className="svc2-login-methods">
                  <div>
                    <span className="svc2-method-icon">
                      {profile.provider === "이메일" ? (
                        "@"
                      ) : (
                        <Image
                          width={24}
                          height={24}
                          alt=""
                          src={
                            profile.provider === "Google"
                              ? "/brand/google.svg"
                              : profile.provider === "카카오"
                                ? "/brand/kakao.svg"
                                : "/brand/naver.svg"
                          }
                        />
                      )}
                    </span>
                    <b>{profile.provider}</b>
                    <small>가입 시 사용</small>
                  </div>
                </div>
              </div>
            </>
          )}
          {tab === "로그인·보안" && (
            <>
              <div className="svc-panel">
                <h2>로그인·보안</h2>
                <p className="svc-muted">계정 접근을 안전하게 관리합니다.</p>
                <div className="svc2-setting-row">
                  <span>
                    <b>비밀번호 변경</b>
                    <small>정기적으로 비밀번호를 변경해 주세요.</small>
                  </span>
                  <button
                    type="button"
                    onClick={() => setModal("비밀번호 변경")}
                  >
                    변경
                  </button>
                </div>
                <div className="svc2-setting-row">
                  <span>
                    <b>최근 로그인</b>
                    <small>2026.12.01 09:12 · Chrome · 대한민국</small>
                  </span>
                  <Pill tone="green">본인 접속</Pill>
                </div>
              </div>
              <div className="svc-panel">
                <h2>개인정보 보호</h2>
                <p>
                  매칭별 공개 동의 현황은 각 매칭 상세에서 관리합니다. 양쪽 모두
                  공개에 동의하면 신원 정보를 확인할 수 있습니다.
                </p>
                <Link
                  href={`/proposals?role=${role}`}
                  className="svc2-text-link"
                >
                  내 매칭 보기 <ArrowRight size={15} />
                </Link>
              </div>
            </>
          )}
          {tab === "알림 설정" && (
            <NotificationSettings initial={preferences} />
          )}
          {tab === "차단·신고" && (
            <>
              <div className="svc-panel">
                <div className="svc-panel-head">
                  <div>
                    <h2>차단한 계정</h2>
                    <p>차단한 상대와는 새 추천을 받지 않습니다.</p>
                  </div>
                </div>
                {blocked ? (
                  <div className="svc2-setting-row">
                    <span>
                      <b>구미 ○○학원</b>
                      <small>2026.11.28 차단 · 익명 관계에서만 표시</small>
                    </span>
                    <button type="button" onClick={() => setModal("차단 해제")}>
                      차단 해제
                    </button>
                  </div>
                ) : (
                  <p>차단한 계정이 없어요.</p>
                )}
                <p className="svc-muted">
                  차단한 상대의 실제 신원 정보는 공개 동의 전 확인할 수
                  없습니다.
                </p>
              </div>
              <div className="svc-panel">
                <h2>신고 처리 내역</h2>
                <div className="svc2-setting-row">
                  <span>
                    <b>부정확한 구인 조건 신고</b>
                    <small>접수 2026.11.25 · 담당자 확인 중</small>
                  </span>
                  <Pill tone="amber">검토 중</Pill>
                </div>
                {reports.map((reason, index) => (
                  <div className="svc2-setting-row" key={index}>
                    <span>
                      <b>{reason}</b>
                      <small>새 신고 · 담당자 확인 대기</small>
                    </span>
                    <Pill tone="amber">접수</Pill>
                  </div>
                ))}
                <button
                  className="svc2-text-link"
                  type="button"
                  onClick={() => setModal("신고하기")}
                >
                  새 신고 접수 <ArrowRight size={15} />
                </button>
              </div>
            </>
          )}
          {tab === "기본 정보" && (
            <div className="svc2-danger-zone">
              <div>
                <h2>회원 탈퇴</h2>
                <p>진행 중인 매칭과 관련 기록을 확인한 뒤 탈퇴를 요청합니다.</p>
              </div>
              <Action variant="outline" onClick={() => setModal("회원 탈퇴")}>
                탈퇴 절차 확인
              </Action>
            </div>
          )}
        </section>
      </div>
      {modal && (
        <ConfirmationDialog
          title={modal + " 확인"}
          onClose={closeModal}
          onConfirm={confirmAction}
          disabled={
            (modal === "신고하기" && !report.trim()) ||
            (modal === "비밀번호 변경" &&
              (password.length < 8 || password !== repeat))
          }
        >
          {modal === "신고하기" ? (
            <label className="svc-field">
              신고 사유
              <textarea
                value={report}
                onChange={(event) => setReport(event.target.value)}
                maxLength={500}
              />
            </label>
          ) : modal === "비밀번호 변경" ? (
            <>
              <p>미리보기용 값을 입력해 주세요. 입력값은 저장하지 않습니다.</p>
              <label className="svc-field">
                새 비밀번호 (8자 이상)
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              <label className="svc-field">
                새 비밀번호 확인
                <input
                  type="password"
                  autoComplete="new-password"
                  value={repeat}
                  onChange={(event) => setRepeat(event.target.value)}
                />
              </label>
            </>
          ) : (
            <p>
              {modal === "회원 탈퇴"
                ? "탈퇴 전 진행 중인 면접과 추천을 확인해야 해요. 현재 화면에서는 탈퇴 절차만 확인할 수 있습니다."
                : modal === "연락처 재인증"
                  ? "연락처 인증 화면 시안입니다. 실제 인증 문자는 발송되지 않습니다."
                  : modal + "을 진행할까요?"}
            </p>
          )}
        </ConfirmationDialog>
      )}
    </>
  );
}
