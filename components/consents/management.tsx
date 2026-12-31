"use client";

import { useRef, useState, useTransition } from "react";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { Action, Pill } from "../member/ui";
import { ReviewDocument } from "./document";
import {
  afterConfirmation,
  initialRecord,
  type Change,
  type Preference,
} from "./record";
import {
  changedExample,
  consentLabels,
  optional,
  setChoices,
  type ConsentKey,
  type DocumentKey,
} from "./selection";
import "./management.css";

/** 문서 열람은 선택 동의나 재동의 상태와 분리한다. */
type Reader = { name: DocumentKey; version?: "0.1" | "0.2" };
const revisions = {
  terms: "한 항목에 있던 추천 절차와 면접 정보 공개를 나누어 안내해요.",
  collection:
    "수집 항목과 목적을 함께 설명하던 내용을 항목별 목적과 보유 기간으로 구분해요.",
};

/** 개발용 회원 화면에서만 사용하는 문서·이력 예시다. 실제 회원의 동의 API에 제출하지 않는다. */
export function ConsentManagement({
  showRevision,
  retryExample,
  openAlerts,
}: {
  showRevision: boolean;
  retryExample: boolean;
  openAlerts: () => void;
}) {
  const [record, save] = useState(initialRecord);
  const [reading, read] = useState<Reader>();
  const [choice, select] = useState<Preference>();
  const [confirmed, check] = useState(new Set<ConsentKey>());
  const [notice, notify] = useState("");
  const [error, fail] = useState("");
  const [pending, start] = useTransition();
  const failNext = useRef(retryExample);
  const needsReview = showRevision && !record.renewedOn;
  const reviewingAll = changedExample.every((key) => confirmed.has(key));

  /** 1회 실패 예시에서도 확인 전 상태가 보이며 재시도에 성공할 때만 새 기록을 표시한다. */
  function submit(change: Change) {
    if (
      pending ||
      (change.item === "renewal" && (!needsReview || !reviewingAll))
    )
      return;
    notify("");
    fail("");
    start(async () => {
      // 검토용 진행 화면을 잠시 표시한다. 서버 요청이나 브라우저 저장은 하지 않는다.
      await new Promise((resolve) => setTimeout(resolve, 450));
      start(() => {
        if (failNext.current) {
          failNext.current = false;
          fail(
            "변경 내용을 저장하지 못했어요. 기존 동의 상태는 그대로 유지돼요.",
          );
          return;
        }
        const date = new Date().toLocaleDateString("ko-KR", {
          timeZone: "Asia/Seoul",
        });
        save((previous) => afterConfirmation(previous, change, date));
        select(undefined);
        notify(
          change.item === "renewal"
            ? "재동의가 완료됐어요."
            : consentLabels[change.item] +
                (change.agree
                  ? " 항목에 동의했어요."
                  : " 항목의 동의를 철회했어요."),
        );
      });
    });
  }

  /** 취소 또는 뒤로 가기만으로는 선택 이력이 달라지지 않는다. */
  function choose(item?: Preference) {
    if (pending) return;
    fail("");
    notify("");
    select(item);
  }

  return (
    <div className="consent-management">
      <section className="svc-panel">
        <h2>약관 및 동의 관리</h2>
        <p>가입할 때 동의한 문서를 보고 선택 동의를 변경할 수 있어요.</p>
        <p className="consent-example">
          검토용 예시 · 문서와 날짜는 예시이며 실제 계정에는 저장되지 않아요.
        </p>
        {notice && (
          <p role="status" className="consent-example">
            {notice}
          </p>
        )}
      </section>
      {needsReview && (
        <section className="svc-panel">
          <Pill tone="amber">재동의 필요</Pill>
          <h2>변경된 약관을 확인해 주세요</h2>
          <p>
            두 문서의 변경 내용을 확인하고 각각 동의해 주세요. 시행일은 아직
            정해지지 않았어요.
          </p>
          {changedExample.map((key) => (
            <div key={key} className="consent-record">
              <h3>{consentLabels[key]}</h3>
              <p>{revisions[key]}</p>
              <div className="consent-actions">
                <Action
                  variant="quiet"
                  aria-label={consentLabels[key] + " 이전 전문"}
                  onClick={() => read({ name: key, version: "0.1" })}
                >
                  이전 전문
                </Action>
                <Action
                  variant="outline"
                  aria-label={consentLabels[key] + " 개정 전문 보기"}
                  onClick={() => read({ name: key })}
                >
                  개정 전문 보기
                </Action>
              </div>
              <label>
                <input
                  type="checkbox"
                  disabled={pending}
                  checked={confirmed.has(key)}
                  onChange={(e) => {
                    fail("");
                    check(setChoices(confirmed, [key], e.target.checked));
                  }}
                />{" "}
                {consentLabels[key]} v0.2
              </label>
            </div>
          ))}
          {!choice && error && <p role="alert">{error}</p>}
          <Action
            disabled={!reviewingAll || pending}
            onClick={() => submit({ item: "renewal" })}
          >
            {pending && !choice
              ? "재동의 처리 중…"
              : error && !choice
                ? "재동의 다시 시도"
                : "변경된 약관에 동의하기"}
          </Action>
        </section>
      )}
      <section className="svc-panel">
        <h2>가입할 때 동의한 항목</h2>
        <p>필수 항목 · 가입일 2026. 10. 12.</p>
        <div className="consent-record">
          <h3>{consentLabels.age}</h3>
          <Pill>확인함</Pill>
          <p>확인일 2026. 10. 12.</p>
        </div>
        {changedExample.map((key) => (
          <div className="consent-record" key={key}>
            <h3>{consentLabels[key]}</h3>
            <Pill tone={needsReview ? "amber" : "blue"}>
              {needsReview ? "재동의 필요" : "동의함"}
            </Pill>
            <p>가입 시 동의일 2026. 10. 12. · v0.1</p>
            {record.renewedOn && <p>재동의일 {record.renewedOn} · v0.2</p>}
            <div className="consent-actions">
              <Action
                variant="quiet"
                aria-label={consentLabels[key] + " 동의한 v0.1"}
                onClick={() => read({ name: key, version: "0.1" })}
              >
                동의한 v0.1
              </Action>
              <Action
                variant="quiet"
                aria-label={consentLabels[key] + " 현재 v0.2"}
                onClick={() => read({ name: key })}
              >
                현재 v0.2
              </Action>
            </div>
          </div>
        ))}
      </section>
      <section className="svc-panel">
        <h2>선택 동의</h2>
        <p>동의하지 않거나 철회해도 일반적인 서비스 이용에 불이익이 없어요.</p>
        {optional.map((key) => {
          const { agreed, date } = record[key];
          const label = agreed ? "철회하기" : "동의하기";
          return (
            <div className="consent-record" key={key}>
              <h3>{consentLabels[key]}</h3>
              <Pill tone={agreed ? "blue" : "gray"}>
                {agreed ? "동의함" : date ? "철회함" : "미동의"}
              </Pill>
              <p>
                {date
                  ? (agreed ? "동의일 " : "철회일 ") + date + " · v0.2"
                  : "동의 이력이 없어요."}
              </p>
              <div className="consent-actions">
                <Action
                  variant="quiet"
                  aria-label={consentLabels[key] + " 문서 보기"}
                  onClick={() => read({ name: key })}
                >
                  문서 보기
                </Action>
                <Action
                  variant="outline"
                  aria-label={consentLabels[key] + " " + label}
                  disabled={pending}
                  onClick={() => choose(key)}
                >
                  {label}
                </Action>
              </div>
            </div>
          );
        })}
      </section>
      <section className="svc-panel">
        <h2>서비스 알림과 면접 정보 공개</h2>
        <p>
          추천과 면접 알림은 알림 설정에서 관리해요. 상대에게 정보를 공개할지는
          면접마다 따로 결정해요.
        </p>
        <div className="consent-actions">
          <Action variant="outline" onClick={openAlerts}>
            서비스 알림 설정
          </Action>
          <Action variant="quiet" onClick={() => read({ name: "privacy" })}>
            개인정보 처리방침 보기
          </Action>
        </div>
      </section>
      {choice && (
        <ConfirmationDialog
          title={
            record[choice].agreed
              ? "동의를 철회할까요?"
              : "이 항목에 동의할까요?"
          }
          confirmLabel={
            pending
              ? "처리 중…"
              : error
                ? "다시 시도"
                : record[choice].agreed
                  ? "철회하기"
                  : "동의하기"
          }
          disabled={pending}
          onClose={() => choose()}
          onConfirm={() =>
            submit({ item: choice, agree: !record[choice].agreed })
          }
        >
          <h3>{consentLabels[choice]}</h3>
          <p>
            {record[choice].agreed
              ? "철회해도 일반적인 서비스 이용에 불이익이 없어요."
              : "이 항목에만 동의해요. 다른 선택 항목은 그대로 유지돼요."}
          </p>
          <Action
            variant="quiet"
            disabled={pending}
            onClick={() => read({ name: choice })}
          >
            동의 문서 보기
          </Action>
          {error && <p role="alert">{error}</p>}
        </ConfirmationDialog>
      )}
      {reading && (
        <ReviewDocument {...reading} onClose={() => read(undefined)} />
      )}
    </div>
  );
}
