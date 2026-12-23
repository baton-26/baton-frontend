"use client";

import { useState } from "react";
import {
  getAcademy,
  listAcademies,
  saveAcademy,
  deleteDraft,
  submitVerification,
  normalized,
  checkDetails,
  requiresReview,
  detailKeys,
  type Academy,
  type AcademySummary,
} from "@/app/_lib/api/academies";
import {
  detailLabels,
  statusLabels,
  type AcademyDetails,
} from "@/app/_lib/api/academy-data";
import {
  appendPage,
  todayInKorea,
  type Page,
} from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import { ConditionField, ConditionSection } from "../condition-controls";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { MemberRegionPicker } from "../member/region-picker";
import { resolveRegions } from "../member/region-names";
import type { SelectedRegion } from "../member/region-selection";
import {
  MemberWorkspace,
  ActionMessage,
  useMemberAction,
} from "../member/workspace";
import { VerificationHistory } from "./verification-history";

const blank: AcademyDetails = {
  alias: null,
  name: null,
  regionId: null,
  address: null,
  contact: null,
  businessId: null,
  representativeName: null,
  openedOn: null,
};
const limits = {
  alias: 60,
  name: 120,
  address: 300,
  contact: 30,
  businessId: 12,
  representativeName: 80,
};
const prompts = {
  delete: [
    "학원 초안을 삭제할까요?",
    "삭제한 초안은 복구할 수 없어요. 연결된 구인 공고가 있으면 삭제할 수 없어요.",
    "초안 삭제",
  ],
  submit: [
    "학원 인증을 신청할까요?",
    "저장된 정보로 신청해요. 검수 중에는 구분 이름과 담당자 연락처만 바꿀 수 있어요.",
    "신청하기",
  ],
  review: [
    "변경 후 재검수를 신청할까요?",
    "승인된 학원의 주요 정보가 바뀌었어요. 저장하면 다시 검수를 받고 승인 전까지 모집을 시작할 수 없어요.",
    "저장하고 재검수 신청",
  ],
  switch: [
    "저장하지 않은 내용을 닫을까요?",
    "입력 중인 변경 사항이 사라져요.",
    "변경 사항 버리기",
  ],
};

/** 실제 원장의 학원 목록을 먼저 조회한다. 검수 신청은 폼에서 별도로 확인한다. */
export function AcademyRegistration() {
  return (
    <MemberWorkspace
      title="학원 정보와 인증"
      description="학원별로 정보를 저장하고 인증을 신청하세요. 승인된 학원에서 모집을 시작할 수 있어요."
      load={listAcademies}
    >
      {(user, initial) => <AcademyEditor user={user} initial={initial} />}
    </MemberWorkspace>
  );
}

/** 저장한 응답과 편집 중인 값을 분리해 다른 학원의 버전과 섞이지 않게 한다. */
function AcademyEditor({
  user,
  initial,
}: {
  user: WebMember;
  initial: Page<AcademySummary>;
}) {
  const [page, setPage] = useState(initial);
  const [saved, setSaved] = useState<Academy | null>(null);
  const [input, setInput] = useState(blank);
  const [regions, setRegions] = useState<SelectedRegion[]>([]);
  const [errors, setErrors] = useState<ReturnType<typeof checkDetails>>({});
  const [prompt, setPrompt] = useState<keyof typeof prompts>();
  const [target, setTarget] = useState<string | null>(null);
  const action = useMemberAction();
  const details = normalized(input);
  const dirty = detailKeys.some(
    (key) => details[key] !== (saved?.details ?? blank)[key],
  );
  const pending = saved?.status === "PENDING";
  const approved = saved?.status === "APPROVED";
  const recheck = requiresReview(saved, details);
  /** 저장된 응답을 새 기준으로 삼고 목록의 상태도 같은 시점으로 갱신한다. */
  function display(item: Academy | null, places: SelectedRegion[]) {
    setSaved(item);
    setInput(item?.details ?? blank);
    setRegions(places);
    setErrors({});
    if (!item) return;
    const {
      id,
      status,
      rowVersion,
      details: { name, alias },
    } = item;
    const row = { id, name, alias, status, rowVersion };
    setPage((previous) => ({
      ...previous,
      items: previous.items.some((entry) => entry.id === id)
        ? previous.items.map((entry) => (entry.id === id ? row : entry))
        : [row, ...previous.items],
    }));
  }
  /** 학원과 소재지를 모두 가져온 뒤 전환한다. 실패하면 기존 입력을 유지한다. */
  function open(id: string | null) {
    action.clear();
    if (!id) {
      display(null, []);
      return;
    }
    action.run(
      async (signal) => {
        const item = await getAcademy(user, id, signal);
        const code = item.details.regionId;
        const places = await resolveRegions(user, code ? [code] : [], signal);
        return { item, places };
      },
      ({ item, places }) => display(item, places),
    );
  }
  /** 다른 학원을 선택하거나 최신 정보를 다시 읽으면 미저장 변경 소실 여부를 확인한다. */
  function select(id: string | null) {
    if (!dirty) return open(id);
    setTarget(id);
    setPrompt("switch");
  }
  /** 한 필드만 갱신하고 그 필드의 이전 검증 결과를 지운다. */
  function edit(key: keyof AcademyDetails, value: string | null) {
    setInput({ ...input, [key]: value });
    setErrors({ ...errors, [key]: undefined });
    action.clear();
  }
  /** 검수 대기 상태에서는 연락처와 별칭만 변경할 수 있다. */
  function field(key: Exclude<keyof AcademyDetails, "regionId">) {
    const date = key === "openedOn";
    const label = detailLabels[key];
    return (
      <ConditionField
        key={key}
        label={label}
        required={key !== "alias"}
        error={errors[key] || action.field(key)}
      >
        <input
          aria-label={label}
          value={input[key] ?? ""}
          disabled={pending && key !== "alias" && key !== "contact"}
          type={date ? "date" : key === "contact" ? "tel" : "text"}
          max={date ? todayInKorea() : undefined}
          maxLength={date ? undefined : limits[key]}
          placeholder={
            key === "alias"
              ? "예) 본원"
              : key === "businessId"
                ? "숫자 10자리"
                : undefined
          }
          onChange={(event) => edit(key, event.target.value)}
        />
      </ConditionField>
    );
  }
  /** 초안과 최종 신청에 필요한 입력을 구분한다. */
  function validate(submit: boolean) {
    const next = checkDetails(
      details,
      submit || recheck || approved || pending,
    );
    setErrors(next);
    return Object.keys(next).length === 0;
  }
  /** 수정과 생성의 성공 응답을 즉시 사용해 같은 학원이 두 번 생성되지 않도록 한다. */
  function save(confirm = false) {
    if (!validate(false)) return;
    if (recheck && !confirm) {
      setPrompt("review");
      return;
    }
    action.run(
      (signal) => saveAcademy(user, saved, details, signal, confirm),
      (item) => display(item, regions),
      confirm
        ? "변경 사항을 저장하고 재검수를 신청했어요."
        : "학원 정보를 저장했어요.",
    );
  }
  /** 사용자가 확인한 작업 하나만 전송한다. */
  function confirm() {
    setPrompt(undefined);
    if (prompt === "switch") return open(target);
    if (!saved) return;
    if (prompt === "review") return save(true);
    if (prompt === "delete") {
      action.run(
        (signal) => deleteDraft(user, saved, signal),
        () => {
          setPage({
            ...page,
            items: page.items.filter((item) => item.id !== saved.id),
          });
          display(null, []);
        },
        "학원 초안을 삭제했어요.",
      );
    } else if (prompt === "submit" && !dirty) {
      action.run(
        (signal) => submitVerification(user, saved, signal),
        (result) => {
          display(
            { ...saved, status: "PENDING", rowVersion: result.academyVersion },
            regions,
          );
        },
        "인증 신청을 접수했어요.",
      );
    }
  }
  return (
    <>
      <section className="cf-card member-stack">
        <div className="member-row">
          <h2>내 학원</h2>
          <button
            className="svc-btn outline"
            disabled={action.busy}
            onClick={() => select(null)}
          >
            새 학원 등록
          </button>
        </div>
        {page.items.length === 0 ? (
          <p className="cf-hint">
            아직 등록한 학원이 없어요. 아래에서 첫 학원을 등록해 주세요.
          </p>
        ) : (
          <div className="member-actions">
            {page.items.map((item, index) => (
              <button
                className="member-chip"
                key={item.id}
                disabled={action.busy}
                aria-pressed={item.id === saved?.id}
                onClick={() => select(item.id)}
              >
                {item.alias || item.name || "학원 초안 " + (index + 1)} ·{" "}
                {statusLabels[item.status]}
              </button>
            ))}
          </div>
        )}
        {page.nextCursor && (
          <button
            className="svc-btn outline"
            disabled={action.busy}
            onClick={() =>
              action.run(
                (signal) => listAcademies(user, signal, page.nextCursor!),
                (next) => setPage(appendPage(page, next)),
              )
            }
          >
            학원 더 보기
          </button>
        )}
      </section>
      <fieldset className="member-stack" disabled={action.busy}>
        <div className="member-row">
          <h2>
            {saved ? saved.details.name || "저장한 학원" : "새 학원 등록"}
          </h2>
          {saved && (
            <div className="member-actions">
              <span className="member-badge">{statusLabels[saved.status]}</span>
              <button
                className="svc-btn outline"
                onClick={() => select(saved.id)}
              >
                최신 정보 불러오기
              </button>
            </div>
          )}
        </div>
        <ConditionSection
          number={1}
          title="학원 기본 정보"
          description={
            pending
              ? "검수 중에는 구분 이름과 담당자 연락처만 수정할 수 있어요."
              : "별표 항목은 인증 신청 시 필수예요. 작성 중에도 저장할 수 있어요."
          }
        >
          {field("name")}
          {field("alias")}
          <ConditionField
            label={detailLabels.regionId}
            wide
            required
            error={errors.regionId || action.field("regionId")}
          >
            {pending ? (
              <p>{regions[0]?.label}</p>
            ) : (
              <MemberRegionPicker
                key={saved?.id ?? "new"}
                user={user}
                multiple={false}
                value={regions}
                onChange={(places) => {
                  setRegions(places);
                  edit("regionId", places[0]?.id ?? null);
                }}
              />
            )}
          </ConditionField>
          {field("address")}
          {field("contact")}
        </ConditionSection>
        <ConditionSection
          number={2}
          title="사업자 정보"
          description="사업자등록증에 기재된 내용과 동일하게 입력해 주세요."
        >
          {field("businessId")}
          {field("representativeName")}
          {field("openedOn")}
        </ConditionSection>
        <div className="member-stack cf-card">
          {saved && !approved && !pending && (
            <p className="cf-hint">
              {dirty
                ? "먼저 변경 사항을 저장한 뒤 신청해 주세요."
                : "저장된 내용으로 인증을 신청할 수 있어요."}
            </p>
          )}
          {Object.values(errors).some(Boolean) && (
            <p className="cf-error" role="alert">
              표시된 항목을 확인해 주세요.
            </p>
          )}
          <ActionMessage action={action} />
          <div className="member-actions">
            <button
              className="svc-btn primary"
              disabled={!!saved && !dirty}
              onClick={() => save()}
            >
              {saved ? "변경 사항 저장" : "학원 임시 저장"}
            </button>
            {saved && !approved && !pending && (
              <button
                className="svc-btn primary"
                disabled={dirty}
                onClick={() => {
                  if (validate(true)) setPrompt("submit");
                }}
              >
                {saved.status === "NOT_SUBMITTED" ? "인증 신청" : "인증 재신청"}
              </button>
            )}
            {saved?.status === "NOT_SUBMITTED" && (
              <button
                className="svc-btn danger"
                onClick={() => setPrompt("delete")}
              >
                초안 삭제
              </button>
            )}
          </div>
        </div>
      </fieldset>
      {saved && saved.status !== "NOT_SUBMITTED" && (
        <VerificationHistory
          key={saved.id + saved.rowVersion}
          user={user}
          id={saved.id}
        />
      )}
      {prompt && (
        <ConfirmationDialog
          title={prompts[prompt][0]}
          confirmLabel={prompts[prompt][2]}
          onClose={() => setPrompt(undefined)}
          onConfirm={confirm}
        >
          <p>{prompts[prompt][1]}</p>
        </ConfirmationDialog>
      )}
    </>
  );
}
