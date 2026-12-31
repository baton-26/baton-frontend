"use client";

import { useEffect, useState } from "react";
import { LockKeyhole, X } from "lucide-react";
import { listRegions, type Region } from "@/app/_lib/api/regions";
import type { WebMember } from "@/app/_lib/api/session";
import {
  BulkActions,
  ChoicePopover,
  ConditionSelect,
} from "../condition-controls";
import { useSessionError } from "../web-session";
import type { RegionLists } from "./region-names";
import { selectLocalities, type SelectedRegion } from "./region-selection";

/** 부모 선택 전, 조회 중, 정상 응답과 실패를 구분한다. 빈 배열도 정상 응답이다. */
type RegionList =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "ready"; items: Region[] };

/** null은 최상위 시·도 조회, undefined는 아직 부모를 고르지 않은 상태다. */
function useRegionList(
  { id, role }: WebMember,
  parent: Region | null | undefined,
  initialLists?: RegionLists,
): RegionList {
  const handleError = useSessionError();
  const parentId = parent === null ? null : parent?.id;
  const level = parent?.level;
  const initial = parentId === undefined ? undefined : initialLists?.get(parentId);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    parentId: string | null;
    items: Region[] | null;
  }>();

  useEffect(() => {
    if (parentId === undefined || initial) return;
    const controller = new AbortController();
    const { signal } = controller;
    const target = parentId && level ? { id: parentId, level } : null;
    listRegions({ id, role }, target, signal).then(
      (items) => {
        if (!signal.aborted) setResult({ parentId, items });
      },
      (error) => {
        if (!signal.aborted && !handleError(error))
          setResult({ parentId, items: null });
      },
    );
    return () => controller.abort();
  }, [id, role, parentId, level, initial, attempt, handleError]);

  /** 실패한 단계만 다시 시도하고 상위 단계와 다른 시·군·구의 선택은 유지한다. */
  function retry() {
    setResult(undefined);
    setAttempt((count) => count + 1);
  }

  if (parentId === undefined) return { status: "idle" };
  if (initial) return { status: "ready", items: initial };
  // 부모가 바뀐 렌더에서 이전 요청의 목록이 잠시라도 선택되지 않게 한다.
  if (result?.parentId !== parentId) return { status: "loading" };
  if (!result.items) return { status: "failed", retry };
  return { status: "ready", items: result.items };
}

/** 상위 지역의 선택지가 하나뿐일 때만 자동으로 다음 단계를 연다. */
function selectedParent(list: RegionList, id: string) {
  if (list.status !== "ready") return;
  return list.items.length === 1
    ? list.items[0]
    : list.items.find((region) => region.id === id);
}

/** 상위 단계는 단일 선택, 마지막 단계는 검색 가능한 단일·복수 선택을 제공한다. */
function RegionStep({
  label,
  list,
  value,
  onChange,
  multiple = false,
}: {
  label: string;
  list: RegionList;
  value: string[];
  onChange: (ids: string[]) => void;
  multiple?: boolean;
}) {
  /** 목록을 가져오지 못했을 때 미리보기의 지역명으로 대체하지 않는다. */
  function control() {
    if (list.status === "idle")
      return <span className="wr-fixed">상위 지역을 선택해 주세요</span>;
    if (list.status === "loading")
      return (
        <span className="wr-fixed" role="status">
          {label} 조회 중…
        </span>
      );
    if (list.status === "failed")
      return (
        <div className="wr-step">
          <span className="cf-error" role="alert">
            {label} 목록을 불러오지 못했어요.
          </span>
          <button
            className="svc-btn outline"
            type="button"
            onClick={list.retry}
          >
            다시 시도
          </button>
        </div>
      );
    const { items } = list;
    if (!items.length)
      return (
        <span className="wr-fixed" role="status">
          지원하는 {label} 지역이 없어요.
        </span>
      );

    const options = items.map((item) => item.id);
    const names = new Map(items.map((item) => [item.id, item.name]));
    if (items[0].level === "EUPMYEONDONG")
      return (
        <ChoicePopover
          label={label}
          options={options}
          optionLabels={names}
          values={value}
          summary={
            multiple && value.length ? `${value.length}곳 선택` : undefined
          }
          onChange={onChange}
          single={!multiple}
          search
        />
      );
    if (items.length === 1)
      return (
        <div className="wr-fixed">
          <span>{items[0].name}</span>
          <LockKeyhole size={14} aria-hidden="true" />
        </div>
      );
    return (
      <ConditionSelect
        label={label}
        value={value[0] ?? ""}
        options={options}
        optionLabels={names}
        onChange={(id) => onChange([id])}
        placeholder="선택"
      />
    );
  }

  return (
    <div className="wr-step">
      <span className="wr-step-label">
        {label}
        {multiple && " · 복수 선택"}
      </span>
      {control()}
    </div>
  );
}

/** 학원과 구인은 한 곳, 강사 희망 지역은 여러 곳을 회원 폼에 전달한다. */
export function MemberRegionPicker({
  user,
  initialLists,
  multiple,
  value,
  onChange,
}: {
  user: WebMember;
  initialLists?: RegionLists;
  multiple: boolean;
  value: SelectedRegion[];
  onChange: (regions: SelectedRegion[]) => void;
}) {
  const [provinceId, setProvinceId] = useState(
    value[0]?.parentId.slice(0, 2).padEnd(10, "0") ?? "",
  );
  const [cityId, setCityId] = useState(value[0]?.parentId ?? "");
  const [error, setError] = useState("");
  const provinces = useRegionList(user, null, initialLists);
  const province = selectedParent(provinces, provinceId);
  const cities = useRegionList(user, province, initialLists);
  const city = selectedParent(cities, cityId);
  const towns = useRegionList(user, city, initialLists);
  // 시·군·구 전체를 저장한 경우 개별 동을 편집할 때만 읍·면·동 목록으로 풀어 쓴다.
  const active =
    towns.status === "ready" && value.some((item) => item.id === city?.id)
      ? towns.items.map((item) => item.id)
      : value
          .filter((item) => item.parentId === city?.id)
          .map((item) => item.id);

  /** 단일 선택에서는 부모를 바꾸는 즉시 이전 근무지가 무효가 된다. */
  function changeCity(id: string) {
    setCityId(id);
    setError("");
    if (!multiple) onChange([]);
  }

  /** 강사 프로필의 최대 100곳 제한은 모든 시·군·구에 걸쳐 적용된다. */
  function choose(ids: string[]) {
    if (!province || !city || towns.status !== "ready") return;
    const next = selectLocalities(
      multiple ? value : [],
      province,
      city,
      towns.items,
      ids,
    );
    if (next.length > 100) {
      setError("희망 근무 지역은 최대 100곳까지 선택할 수 있어요.");
      return;
    }
    setError("");
    onChange(next);
  }

  const tags = (
    <ul className="wr-tags" aria-label="선택한 지역">
      {value.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            aria-label={item.label + " 선택 해제"}
            onClick={() => {
              setError("");
              onChange(value.filter((entry) => entry.id !== item.id));
            }}
          >
            <span>{item.label}</span>
            <X size={14} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="wr-picker" data-multiple={multiple || undefined}>
      <div className="wr-levels">
        <RegionStep
          label="시·도"
          list={provinces}
          value={province ? [province.id] : []}
          onChange={([id]) => {
            setProvinceId(id);
            changeCity("");
          }}
        />
        <RegionStep
          label="시·군·구"
          list={cities}
          value={city ? [city.id] : []}
          onChange={([id]) => changeCity(id)}
        />
        <RegionStep
          key={city?.id}
          label="읍·면·동"
          list={towns}
          value={active}
          onChange={choose}
          multiple={multiple}
        />
      </div>
      {multiple &&
        city &&
        towns.status === "ready" &&
        towns.items.length > 0 && (
          <div className="wr-bulk-row">
            <span>
              {city.name} · {active.length}/{towns.items.length}곳
            </span>
            <BulkActions
              label={city.name}
              onSelect={() => choose(towns.items.map((town) => town.id))}
              onClear={() => choose([])}
            />
          </div>
        )}
      {error && (
        <span className="cf-error" role="alert">
          {error}
        </span>
      )}
      {multiple && (
        <span className="cf-hint" role="status">
          총 {value.length}곳 선택
        </span>
      )}
      {value.length > 3 ? (
        <details>
          <summary>선택한 지역 목록</summary>
          {tags}
        </details>
      ) : value.length > 0 ? (
        tags
      ) : null}
    </div>
  );
}
