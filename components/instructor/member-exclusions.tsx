import { useState } from "react";
import {
  addExclusion,
  getExcluded,
  removeExclusion,
  type Exclusion,
} from "@/app/_lib/api/instructor-profile";
import { appendPage, type Page } from "@/app/_lib/api/member-data";
import { listRegions } from "@/app/_lib/api/regions";
import type { WebMember } from "@/app/_lib/api/session";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { ActionMessage, useMemberAction } from "../member/workspace";
import { ConditionField, ConditionSelect } from "../condition-controls";

/** 희망 지역과 무관하게 제외할 학원의 시·군·구 목록만 조회한다. */
async function districts(user: WebMember, signal: AbortSignal) {
  const provinces = await listRegions(user, null, signal);
  const entries = await Promise.all(
    provinces.map(async (province) => {
      const cities = await listRegions(user, province, signal);
      return cities.map(
        (city) => [city.id, province.name + " " + city.name] as const,
      );
    }),
  );
  return new Map(entries.flat());
}

/** 학원 가입 여부 조회 없이 본인이 입력한 기준만 등록하고 보여 준다. */
export function MemberExclusions({
  user,
  onAdded,
}: {
  user: WebMember;
  onAdded: () => void;
}) {
  const action = useMemberAction();
  const [page, setPage] = useState<Page<Exclusion>>();
  const [cities, setCities] = useState(new Map<string, string>());
  const [academyName, setName] = useState("");
  const [regionId, setRegionId] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"add" | Exclusion>();
  /** 제외 내역은 사용자가 관리를 열 때만 가져온다. */
  function show() {
    action.run(
      (signal) =>
        Promise.all([getExcluded(user, signal), districts(user, signal)]),
      ([list, options]) => {
        setPage(list);
        setCities(options);
      },
    );
  }
  /** 입력 오류가 있으면 해당 기준을 등록하지 않는다. */
  function prepare() {
    if (!academyName.trim()) return setError("학원명을 입력해 주세요.");
    if (!regionId) return setError("학원이 있는 시·군·구를 선택해 주세요.");
    if (
      phone.trim() &&
      (!/^[0-9 ()-]+$/.test(phone) ||
        !/^\d{8,11}$/.test(phone.replace(/\D/g, "")))
    )
      return setError("전화번호의 숫자 8~11자리를 확인해 주세요.");
    setError("");
    setPending("add");
  }
  /** 등록과 해제의 성공 응답만 현재 페이지에 반영한다. */
  function confirm() {
    setPending(undefined);
    if (!page || !pending) return;
    if (pending === "add") {
      action.run(
        (signal) =>
          addExclusion(user, { academyName, regionId, phone }, signal),
        (entry) => {
          setPage({ ...page, items: [entry, ...page.items] });
          setName("");
          setPhone("");
          setRegionId("");
          onAdded();
        },
        "제외 기준을 등록했어요.",
      );
    } else {
      action.run(
        (signal) => removeExclusion(user, pending.id, signal),
        () => {
          setPage({
            ...page,
            items: page.items.filter((item) => item.id !== pending.id),
          });
        },
        "제외 기준을 해제했어요.",
      );
    }
  }
  return (
    <section className="cf-card member-stack">
      <div className="member-row">
        <h2>제외할 학원</h2>
        {!page && (
          <button
            className="svc-btn outline"
            onClick={show}
            disabled={action.busy}
          >
            제외 목록 관리
          </button>
        )}
      </div>
      <p className="cf-hint">
        희망 조건과 별도로 저장해요. 입력한 학원은 추천에서 제외하고 일반 공고
        목록에는 표시해요.
      </p>
      {page && (
        <fieldset className="member-stack" disabled={action.busy}>
          <div className="cf-grid">
            <ConditionField
              label="학원명"
              required
              error={action.field("academyName")}
            >
              <input
                maxLength={120}
                aria-label="제외할 학원명"
                value={academyName}
                onChange={(event) => setName(event.target.value)}
              />
            </ConditionField>
            <ConditionField
              label="시·군·구"
              required
              error={action.field("regionId")}
            >
              <ConditionSelect
                label="제외 학원 시·군·구"
                options={[...cities.keys()]}
                optionLabels={cities}
                placeholder="시·군·구 선택"
                value={regionId}
                onChange={setRegionId}
              />
            </ConditionField>
            <ConditionField
              label="전화번호 (선택)"
              error={action.field("phone")}
            >
              <input
                aria-label="제외 학원 전화번호"
                maxLength={30}
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </ConditionField>
          </div>
          {error && (
            <p className="cf-error" role="alert">
              {error}
            </p>
          )}
          <div>
            <button className="svc-btn outline" onClick={prepare}>
              제외 학원 등록
            </button>
          </div>
          {!page.items.length && !page.nextCursor && (
            <p className="cf-hint">등록된 제외 기준이 없어요.</p>
          )}
          {page.items.map((item) => (
            <div className="member-row member-list-item" key={item.id}>
              <div>
                <strong>{item.academyName}</strong>
                <p className="cf-hint">
                  {cities.get(item.regionId) ?? "기존 지역"}
                  {item.phone && " · " + item.phone}
                </p>
              </div>
              <button
                className="svc-btn outline"
                onClick={() => setPending(item)}
              >
                제외 해제
              </button>
            </div>
          ))}
          {page.nextCursor && (
            <button
              className="svc-btn outline"
              onClick={() =>
                action.run(
                  (signal) => getExcluded(user, signal, page.nextCursor!),
                  (next) => setPage(appendPage(page, next)),
                )
              }
            >
              제외 목록 더 보기
            </button>
          )}
        </fieldset>
      )}
      <ActionMessage action={action} />
      {pending && (
        <ConfirmationDialog
          title={
            pending === "add" ? "이 학원을 제외할까요?" : "제외를 해제할까요?"
          }
          confirmLabel={pending === "add" ? "제외 등록" : "해제하기"}
          onClose={() => setPending(undefined)}
          onConfirm={confirm}
        >
          <p>
            {pending === "add"
              ? "입력한 기준에 해당하는 학원과 진행 중인 추천이나 예정된 면접이 종료될 수 있어요."
              : "새로운 추천을 받을 수 있어요. 이미 종료한 추천과 면접은 복구되지 않아요."}
          </p>
        </ConfirmationDialog>
      )}
    </section>
  );
}
