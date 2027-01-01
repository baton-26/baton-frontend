"use client";

import { useId } from "react";
import { cycleDialogFocus, useModalDialog } from "../modal-focus";
import { support } from "@/app/_lib/business";
import { consentLabels, type DocumentKey } from "./selection";
import "./consents.css";

const service = [
  [
    "서비스 이용 안내",
    "바톤은 학원과 강사의 조건을 비교해 양쪽에 익명으로 추천하는 서비스예요. 학원 원장은 구인 조건을, 강사는 희망 조건을 등록해요.",
  ],
  [
    "회원가입과 계정",
    "회원가입 단계에서 사용할 역할과 가입 수단을 선택하고 각 동의 항목을 확인해요.",
  ],
  [
    "추천과 면접",
    "면접을 희망하는 것과 상대방에게 정보를 공개하는 것은 각각 별도로 결정해요. 가입 동의만으로 면접 상대에게 정보가 공개되지 않아요.",
  ],
  [
    "계정과 이용 기록",
    "탈퇴 후 같은 이메일이나 소셜 계정으로 가입해도 새 계정으로 시작해요. 이전 계정과 매칭 기록은 복구되지 않아요.",
  ],
];
const collection = [
  [
    "수집 항목",
    "계정을 만들 때 입력하는 정보와 역할에 따라 서비스를 이용하며 등록하는 정보를 구분해요.",
  ],
  [
    "이용 목적과 보유 기간",
    "이메일 주소는 이메일 인증과 계정 관리에, 사업자등록번호는 학원 인증에 사용해요. 항목별 보유 기간은 검토 중이에요.",
  ],
  [
    "면접과 정보 공개",
    "면접 상대에게 내 정보를 공개할지는 면접 단계에서 따로 결정해요. 상대와 서로 동의한 뒤에만 상대 정보를 볼 수 있어요.",
  ],
  [
    "동의 내역",
    "내 계정에서 가입할 때 동의한 문서와 동의 날짜를 확인할 수 있어요.",
  ],
];
const marketing = [
  [
    "마케팅 목적 이용",
    "바톤 소식과 혜택을 알리기 위한 개인정보 이용에 동의할지 선택해요.",
  ],
  [
    "광고성 이메일",
    "광고성 정보를 이메일로 받는 데 동의할지 선택해요. 마케팅 목적의 개인정보 이용과 구분해서 확인해 주세요.",
  ],
  [
    "선택과 철회",
    "두 항목은 내 계정에서 각각 변경할 수 있어요. 동의하지 않거나 철회해도 일반적인 서비스 이용에 불이익이 없어요.",
  ],
  [
    "서비스 알림",
    "추천과 면접 일정 같은 서비스 알림은 내 계정의 알림 설정에서 따로 관리해요.",
  ],
];
const documents = {
  terms: service,
  collection,
  marketing,
  email: marketing,
  privacy: [
    ...collection.slice(0, 2),
    [
      "채용과 정보 공개",
      "채용 확정 후에도 양쪽의 동의와 열람 권한이 유지되는 동안에만 상대 정보를 최대 7일간 볼 수 있어요. 권한을 잃으면 즉시 비공개로 바뀌어요.",
    ],
    [
      "기록의 보관",
      "매칭이 끝나고 30일이 지나면 익명 조건 원문이 삭제돼요. 신고가 종결되고 30일이 지나면 신고 사유와 답변 등 원문이 삭제돼요.",
    ],
  ],
};

/** 버전 비교를 위한 검토용 이전 문서다. 현재 문서에 이전 번호만 붙이지 않는다. */
const previous = {
  terms: [
    service[0],
    service[1],
    [
      "이용 흐름",
      "서로 조건을 확인하고 면접을 희망하면 일정을 정해요. 개인 정보는 양측이 별도로 동의한 뒤에 공개돼요.",
    ],
    service[3],
  ],
  collection: [
    [
      "수집 항목과 목적",
      "가입한 이메일은 계정 관리와 인증에, 사업자등록번호는 학원 인증에 사용해요. 보관 기간은 검토 중이에요.",
    ],
    collection[2],
    collection[3],
  ],
};

/** 문서 열람은 선택에 영향을 주지 않는다. 가입 중인 항목에만 명시적 동의 동작을 제공한다. */
export function ReviewDocument({
  name,
  checked,
  onAccept,
  onClose,
  version = "0.2",
}: {
  name: DocumentKey;
  checked?: boolean;
  onAccept?: () => void;
  onClose: () => void;
  version?: "0.1" | "0.2";
}) {
  const dialog = useModalDialog();
  const heading = useId();
  const title = name === "privacy" ? "개인정보 처리방침" : consentLabels[name];
  const canAccept = name !== "privacy" && version === "0.2" && onAccept;
  const sections =
    version === "0.1" && (name === "terms" || name === "collection")
      ? previous[name]
      : documents[name];
  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      className="consent-reader"
      onKeyDown={cycleDialogFocus}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <article>
        <div className="consent-line">
          <b>검토용 예시</b>
          <button type="button" onClick={onClose}>
            닫기
          </button>
        </div>
        <h2 id={heading}>{title}</h2>
        <p>v{version} · 시행일 미확정</p>
        <div className="consent-note">
          {canAccept ? (
            <>
              <b>현재 동의 여부 · {checked ? "동의" : "미동의"}</b>
              <p>
                닫으면 선택이 그대로 유지돼요. 아래 버튼을 누르면 이 항목에만
                동의해요.
              </p>
            </>
          ) : (
            <p>
              {name === "privacy" ? "개인정보 처리방침은 확인용이에요. " : ""}
              열람해도 동의 상태는 바뀌지 않아요.
            </p>
          )}
        </div>
        <details>
          <summary>목차</summary>
          {sections.map(([title], index) => (
            <button
              type="button"
              key={title}
              onClick={() => document.getElementById(heading + index)?.focus()}
            >
              {index + 1}. {title}
            </button>
          ))}
        </details>
        {sections.map(([title, body], index) => (
          <section key={title}>
            <h3 id={heading + index} tabIndex={-1}>
              0{index + 1}　{title}
            </h3>
            <p>{body}</p>
          </section>
        ))}
        <a href={support.emailHref}>고객센터 문의</a>
        {canAccept && (
          <button className="auth-submit" type="button" onClick={canAccept}>
            동의하고 돌아가기
          </button>
        )}
        <button className="svc-btn outline" type="button" onClick={onClose}>
          {canAccept ? "변경 없이 닫기" : "돌아가기"}
        </button>
      </article>
    </dialog>
  );
}
