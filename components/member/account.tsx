"use client";
import { ConsentManagement } from "../consents/management";
import { AccountSafety, type SafetyProps } from "./account-safety";
import { saveDetails } from "@/app/account/actions";
import { ConfirmationDialog } from "./confirmation-dialog";
import { signOutBoardExample } from "@/app/jobs/_lib/actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { useRouter } from "next/navigation";
import { NotificationSettings } from "./notification-settings";
import type { AccountSummary, NoticePreferences } from "./notification-types";
import type { MatchRole } from "./recommendations";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { Action, Heading, Pill } from "./ui";

/** 회원 정보와 보안 및 알림 설정을 관리하는 시안을 표시한다. */
export function Account({
  role,
  profile,
  safety,
  preferences,
  showRevision,
  retryExample,
  tab,
}: {
  role: MatchRole;
  profile: AccountSummary;
  safety: SafetyProps | null;
  preferences: NoticePreferences;
  showRevision: boolean;
  retryExample: boolean;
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  /** 새 탭을 열면 이전 탭의 저장 메시지를 닫는다. */
  function changeTab(next: string) {
    const state =
      next === "알림 설정"
        ? "&state=alerts"
        : next === "로그인·보안"
          ? "&state=security"
          : next === "차단·신고"
            ? "&state=safety"
            : next === "약관 및 동의 관리"
              ? "&state=consents"
              : "";
    router.replace("/account?role=" + role + state, { scroll: false });
    setSaved(false);
    setError("");
  }
  /** 로그인 종료와 탈퇴 안내를 구분한다. 실제 회원 탈퇴를 요청하지 않는다. */
  async function confirmAction() {
    if (modal === "회원 탈퇴") {
      setModal("");
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signOutBoardExample();
      announceBoardSessionChange();
      window.location.replace("/auth?mode=login");
    } catch {
      setError("로그아웃하지 못했어요. 다시 시도해 주세요.");
      setBusy(false);
    }
  }
  /** 이메일은 그대로 두고 서버가 반환한 마스킹된 연락처만 다시 표시한다. */
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const details = await saveDetails(
        account.name,
        editingPhone ? account.phone : null,
      );
      if (!details) throw new Error();
      setAccount({ ...account, ...details });
      setEditingPhone(false);
      setSaved(true);
    } catch {
      setError(
        "변경 내용을 저장하지 못했어요. 이름과 연락처를 확인한 뒤 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }
  const tabs = ["기본 정보", "로그인·보안", "알림 설정", "차단·신고", "약관 및 동의 관리"];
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
          {!modal && error && <p role="alert">{error}</p>}
          {tab === "기본 정보" && (
            <>
              <form
                className="svc-panel"
                onChange={() => setSaved(false)}
                onSubmit={save}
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
                      disabled={busy}
                      maxLength={50}
                      value={account.name}
                      onChange={(event) =>
                        setAccount({ ...account, name: event.target.value })
                      }
                      autoComplete="off"
                    />
                  </label>
                  <label className="svc-field">
                    이메일
                    <input type="email" readOnly value={account.email} />
                  </label>
                  <div className="svc-field">
                    <label htmlFor="account-phone">연락처</label>
                    <div className="account-phone-row">
                      <input
                        id="account-phone"
                        type="tel"
                        required
                        disabled={busy}
                        readOnly={!editingPhone}
                        value={account.phone}
                        autoComplete="off"
                        pattern={
                          editingPhone
                            ? "[0-9]{2,3}-?[0-9]{3,4}-?[0-9]{4}"
                            : undefined
                        }
                        onChange={(event) =>
                          setAccount({ ...account, phone: event.target.value })
                        }
                      />
                      {!editingPhone && (
                        <button
                          className="svc-btn outline"
                          type="button"
                          onClick={() => {
                            setAccount({ ...account, phone: "" });
                            setEditingPhone(true);
                            setSaved(false);
                            document.getElementById("account-phone")?.focus();
                          }}
                        >
                          변경
                        </button>
                      )}
                    </div>
                    {editingPhone && (
                      <small>
                        새 연락처를 입력하고 변경 내용을 저장해 주세요.
                        <button
                          type="button"
                          disabled={busy}
                          className="svc2-text-link"
                          onClick={() => {
                            setEditingPhone(false);
                            setAccount({ ...account, phone: profile.phone });
                            setError("");
                          }}
                        >
                          변경 취소
                        </button>
                      </small>
                    )}
                  </div>
                </div>
                <div className="svc2-account-actions">
                  <Action type="submit" disabled={busy}>
                    {saved ? "저장 완료" : "변경 내용 저장"}
                  </Action>
                  {saved && (
                    <span className="svc-save-feedback" role="status">
                      계정 정보를 저장했어요.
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
                <p className="svc-muted">가입할 때 사용한 로그인 수단이에요.</p>
                <div className="svc2-setting-row">
                  <b>로그인 수단</b>
                  <strong>{profile.provider}</strong>
                </div>
                {profile.provider === "이메일" ? (
                  <Link
                    className="svc-btn primary"
                    href={"/auth?mode=reset&role=" + role}
                  >
                    이메일 계정 비밀번호 재설정
                  </Link>
                ) : (
                  <p className="svc-muted">
                    비밀번호는 {profile.provider} 계정에서 관리해 주세요.
                  </p>
                )}
              </div>
            </>
          )}
          {tab === "알림 설정" && (
            <NotificationSettings initial={preferences} />
          )}
          {tab === "약관 및 동의 관리" && (
            <ConsentManagement
              showRevision={showRevision}
              retryExample={retryExample}
              openAlerts={() => changeTab("알림 설정")}
            />
          )}
          {tab === "차단·신고" && safety && (
            <AccountSafety owner={role === "owner"} data={safety} />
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
          title={
            modal === "회원 탈퇴"
              ? "회원 탈퇴 절차를 확인해 주세요"
              : "로그아웃할까요?"
          }
          onClose={() => {
            if (!busy) {
              setModal("");
              setError("");
            }
          }}
          onConfirm={confirmAction}
          disabled={busy}
          confirmLabel={modal === "회원 탈퇴" ? "확인" : "로그아웃"}
          closeLabel={modal === "회원 탈퇴" ? "내 계정으로" : "취소"}
        >
          <p>
            {modal === "회원 탈퇴"
              ? "탈퇴 전 진행 중인 면접과 추천을 확인해야 해요. 여기서는 탈퇴 절차만 확인할 수 있어요. 계정은 그대로 유지돼요."
              : "로그아웃하면 다시 로그인해야 합니다."}
          </p>
          {error && <p role="alert">{error}</p>}
        </ConfirmationDialog>
      )}
    </>
  );
}
