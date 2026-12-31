"use client";

import Link from "next/link";
import { Check, LockKeyhole, ShieldCheck } from "lucide-react";
import { useState, useRef, type FormEvent } from "react";
import { support } from "@/app/_lib/business";
import { passwordHint } from "@/app/_lib/api/auth-input";
import { BatonBrand } from "../site-footer";
import { ReviewDocument } from "./document";
import {
  changedExample,
  choices,
  consentLabels,
  optional,
  selectionState,
  setChoices,
  type ConsentKey,
  type DocumentKey,
} from "./selection";

/** 항목별 오류, 일부 선택 상태와 문서 확인을 같은 선택 집합에 연결한다. */
function SignupConsents({
  selected,
  update,
  attempted,
  changed,
}: {
  selected: ReadonlySet<ConsentKey>;
  update: (next: Set<ConsentKey>) => void;
  attempted: boolean;
  changed: boolean;
}) {
  const [reading, read] = useState<DocumentKey | null>(null);
  const { all, some, missing } = selectionState(selected);
  return (
    <fieldset className="signup-consents">
      <legend>약관 동의</legend>
      {changed && (
        <p role="alert" className="consent-note">
          가입 중에 이용약관과 개인정보 수집·이용 동의가 변경됐어요. 바뀐 두
          항목을 다시 확인해 주세요.
        </p>
      )}
      <label className="consent-note">
        <input
          type="checkbox"
          checked={all}
          ref={(box) => {
            if (box) box.indeterminate = some;
          }}
          onChange={(e) =>
            update(setChoices(selected, choices, e.target.checked))
          }
        />
        <span>
          <strong>전체 동의</strong>
          <small>선택 항목도 함께 동의해요.</small>
        </span>
      </label>
      {choices.map((key) => {
        const isRequired = !optional.some((k) => k === key);
        const error = attempted && missing.some((k) => k === key);
        return (
          <div
            key={key}
            className={key === "marketing" ? "consent-optional" : undefined}
          >
            <div className="consent-line">
              <label>
                <input
                  type="checkbox"
                  checked={selected.has(key)}
                  aria-required={isRequired}
                  aria-invalid={error}
                  aria-describedby={error ? "missing-" + key : undefined}
                  onChange={(e) =>
                    update(setChoices(selected, [key], e.target.checked))
                  }
                />
                <span>
                  {isRequired ? <b>[필수]</b> : "[선택]"} {consentLabels[key]}
                </span>
              </label>
              {key !== "age" && (
                <button
                  type="button"
                  aria-label={consentLabels[key] + " 보기"}
                  onClick={() => read(key)}
                >
                  보기
                </button>
              )}
            </div>
            {error && (
              <small id={"missing-" + key} className="auth-error">
                {key === "age"
                  ? "만 19세 이상인지 확인해 주세요."
                  : consentLabels[key] + "가 필요해요."}
              </small>
            )}
          </div>
        );
      })}
      <p>
        선택 항목에 동의하지 않아도 가입할 수 있어요. 면접 상대에게 정보를
        공개할 때는 따로 동의를 받아요.
      </p>
      <button
        type="button"
        className="auth-text-button"
        onClick={() => read("privacy")}
      >
        개인정보 처리방침 확인
      </button>
      {reading && (
        <ReviewDocument
          name={reading}
          checked={reading !== "privacy" && selected.has(reading)}
          onAccept={
            reading === "privacy"
              ? undefined
              : () => {
                  update(setChoices(selected, [reading], true));
                  read(null);
                }
          }
          onClose={() => read(null)}
        />
      )}
    </fieldset>
  );
}

/** 업무 링크는 좁은 화면에서 카드 하단으로 이동한다. */
function SupportLinks() {
  return (
    <div className="consent-links">
      <Link href="/jobs">공고 둘러보기</Link>
      <a href={support.emailHref}>고객센터 문의</a>
    </div>
  );
}

/** 개발 전용 가입 검토 화면. 인증 정보와 선택은 네트워크나 저장소로 전달하지 않는다. */
export function SignupPreview({
  initialRole,
  simulateRevision,
}: {
  initialRole: "owner" | "instructor";
  simulateRevision: boolean;
}) {
  const [role, setRole] = useState(initialRole);
  const [provider, setProvider] = useState<"Google" | "네이버" | null>(null);
  const [selected, update] = useState(new Set<ConsentKey>());
  const [attempted, attempt] = useState(false);
  const [changed, setChanged] = useState(false);
  const [done, finish] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLInputElement>(null);

  /** 선택을 명시적으로 확인하고 개정 시 해당 문서만 해제한다. 실제 가입 API는 사용하지 않는다. */
  function review(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    attempt(true);
    if (!provider && password.current && confirm.current) {
      const value = password.current.value;
      password.current.setCustomValidity(passwordHint(value) ?? "");
      confirm.current.setCustomValidity(
        value === confirm.current.value ? "" : "비밀번호가 일치하지 않아요.",
      );
      if (!e.currentTarget.reportValidity()) return;
    }
    if (selectionState(selected).missing.length) {
      form.current
        ?.querySelector<HTMLInputElement>(
          '.signup-consents input[aria-required="true"]:not(:checked)',
        )
        ?.focus();
      return;
    }
    if (simulateRevision && !changed) {
      update(setChoices(selected, changedExample, false));
      setChanged(true);
      requestAnimationFrame(() =>
        form.current
          ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
          ?.focus(),
      );
      return;
    }
    e.currentTarget.reset();
    finish(true);
  }
  return (
    <div className="auth-prototype consent-signup">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
        <b>회원가입</b>
        <Link className="svc-btn outline" href="/">
          메인으로
        </Link>
      </header>
      <main className="auth-layout">
        <aside className="auth-aside">
          <span className="auth-aside-mark">
            <LockKeyhole size={22} />
          </span>
          <span className="svc-label">비공개 조건 매칭</span>
          <h2>
            필요한 조건부터
            <br />
            차근차근 연결해요.
          </h2>
          <p>
            면접 일정이 확정되고 양쪽이 각각 동의하기 전까지 상대의 이름과
            연락처는 공개되지 않습니다.
          </p>
          <div className="auth-aside-points">
            <span>
              <ShieldCheck size={17} />
              신원은 동의 전까지 비공개
            </span>
            <span>
              <Check size={17} />
              면접 의사와 정보 공개는 별도 동의
            </span>
          </div>
          <SupportLinks />
        </aside>
        <section className="auth-card">
          <div className="auth-card-heading">
            <span className="svc-label">바톤 계정 · 개발용 미리보기</span>
            <h1>
              {done
                ? "선택 확인 완료"
                : provider
                  ? provider + "로 가입하기"
                  : "회원가입"}
            </h1>
            <p>
              실제 가입이나 정보 저장은 이루어지지 않아요. 예시 정보만 입력해
              주세요.
            </p>
          </div>
          {done ? (
            <div role="status">
              <p>
                필수 동의 3개와 선택 동의 {selected.size - 3}개를 확인했어요.
              </p>
              <button
                className="auth-submit"
                onClick={() => {
                  finish(false);
                  attempt(false);
                }}
              >
                다시 확인하기
              </button>
            </div>
          ) : (
            <form ref={form} onSubmit={review} noValidate autoComplete="off">
              <fieldset className="consent-pair">
                <legend className="sr-only">가입 역할</legend>
                {(["owner", "instructor"] as const).map((r) => (
                  <label key={r}>
                    <input
                      type="radio"
                      checked={role === r}
                      onChange={() => setRole(r)}
                      name="role"
                    />
                    {r === "owner" ? "학원 원장" : "강사"}
                  </label>
                ))}
              </fieldset>
              {provider ? (
                <>
                  <b>{provider} 계정 · 인증 예시</b>
                  <button
                    type="button"
                    className="auth-text-button"
                    onClick={() => setProvider(null)}
                  >
                    다른 방법으로 가입하기
                  </button>
                </>
              ) : (
                <>
                  <fieldset className="consent-pair">
                    <legend>간편 가입</legend>
                    {(["Google", "네이버"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        className="svc-btn outline"
                        onClick={() => setProvider(p)}
                      >
                        {p}
                      </button>
                    ))}
                  </fieldset>
                  <label className="auth-field">
                    이메일
                    <input
                      required
                      type="email"
                      placeholder="이메일 주소 입력"
                    />
                  </label>
                  <label className="auth-field">
                    비밀번호
                    <input
                      required
                      ref={password}
                      autoComplete="new-password"
                      type="password"
                      placeholder="비밀번호 입력"
                    />
                  </label>
                  <label className="auth-field">
                    비밀번호 확인
                    <input
                      required
                      ref={confirm}
                      autoComplete="new-password"
                      type="password"
                      placeholder="비밀번호 다시 입력"
                    />
                  </label>
                </>
              )}
              <SignupConsents
                selected={selected}
                update={update}
                attempted={attempted}
                changed={changed}
              />
              <button type="submit" className="auth-submit">
                {provider ? "가입하기" : "이메일로 가입하기"}
              </button>
            </form>
          )}
          <Link className="auth-text-button" href="/auth?mode=login">
            이미 계정이 있으세요? 로그인
          </Link>
          <SupportLinks />
        </section>
      </main>
    </div>
  );
}
