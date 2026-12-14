"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, LockKeyhole, Plus, Search, X } from "lucide-react";
import { BulkActions, ConditionSelect } from "./condition-controls";
import {
  resolveWorkRegion,
  SERVICE_REGIONS,
  type RegionCatalog,
} from "./work-regions";

/** 상위 행정구역의 선택지가 하나면 고정 값을, 여러 개면 선택 상자를 표시한다. */
function ParentRegion({
  label,
  names,
  value,
  onChange,
}: {
  label: string;
  names: string[];
  value: string;
  onChange: (name: string) => void;
}) {
  return (
    <div className="wr-step">
      <span className="wr-step-label">{label}</span>
      {names.length === 1 && names[0] === value ? (
        <div className="wr-fixed">
          <span>{value}</span>
          <LockKeyhole size={14} aria-hidden="true" />
        </div>
      ) : (
        <ConditionSelect
          label={label}
          value={value}
          options={names}
          placeholder="선택"
          onChange={onChange}
        />
      )}
    </div>
  );
}

/** 구인 폼은 한 지역을, 강사 폼은 완전한 행정구역 경로의 배열을 주고받는다. */
type RegionPickerProps = {
  catalog?: RegionCatalog;
  error?: string;
  required?: boolean;
} & (
  | { multiple?: false; value: string; onChange: (path: string) => void }
  | {
      multiple: true;
      values: string[];
      onChange: (paths: string[], clearedArea?: string) => void;
    }
);

/** 상위 지역 안에서 읍·면·동을 검색해 선택하고, 선택 결과를 즉시 폼에 반영한다. */
export function WorkRegionPicker(props: RegionPickerProps) {
  const { catalog = SERVICE_REGIONS, error } = props;
  const [parentPath, setParentPath] = useState("");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  const value = props.multiple ? props.values[0] : props.value;
  const parsed = resolveWorkRegion(
    (props.multiple ? parentPath || value : value || parentPath) || "",
    catalog,
  );
  const region = parsed.legacy ? resolveWorkRegion("", catalog) : parsed;
  const { province, city, district, parents, locality, options } = region;
  const selected = new Set(
    props.multiple ? props.values : [parsed.full].filter(Boolean),
  );
  const availablePaths = options.map((name) => `${parents} ${name}`);
  const included = options.filter((name) => selected.has(`${parents} ${name}`));
  const excluded = options.filter(
    (name) => !selected.has(`${parents} ${name}`),
  );
  const showExclusions = excluded.length < included.length;
  const tags = showExclusions ? excluded : included;
  const scopeLabel = district?.name ?? city?.name;
  const otherCities = Array.from(
    new Set(
      [...selected]
        .filter((path) => !availablePaths.includes(path))
        .map((path) => resolveWorkRegion(path, catalog).city?.name)
        .filter(Boolean),
    ),
  );
  const triggerText =
    props.multiple && included.length
      ? `${included.length}곳 선택`
      : locality || "선택";
  const filtered = options.filter((name) =>
    name.includes(query.trim().normalize("NFC")),
  );

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector("input")?.focus({ preventScroll: true });
    menu.current?.scrollIntoView({ block: "nearest", behavior: "instant" });

    /** 목록 내부에서 글자나 체크 표시를 눌러도 선택 동작이 끝까지 전달되게 한다. */
    function dismissOutside(event: PointerEvent | FocusEvent) {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [open]);

  /** 목록을 닫고 선택 결과를 읽을 수 있도록 열기 버튼에 포커스를 돌린다. */
  function finish() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  /** 단일 선택은 근무지를 다시 고르고 복수 선택은 보고 있는 시·군만 바꾼다. */
  function changeParent(...names: (string | undefined)[]) {
    setParentPath(names.filter(Boolean).join(" "));
    setOpen(false);
    if (!props.multiple) props.onChange("");
  }

  /** 검색어로 가려진 곳까지 포함해 해당 시·군·구 전체를 선택하거나 해제한다. */
  function selectArea(all: boolean) {
    if (!props.multiple) return;
    setParentPath(parents);
    const otherAreas = props.values.filter(
      (path) => !availablePaths.includes(path),
    );
    props.onChange(
      all ? [...otherAreas, ...availablePaths] : otherAreas,
      all ? undefined : parents,
    );
  }

  /** 단일 선택은 즉시 닫고, 복수 선택은 같은 검색 결과에서 계속 고를 수 있게 한다. */
  function choose(name: string) {
    setParentPath(parents);
    const path = name ? `${parents} ${name}` : "";
    if (!props.multiple) {
      props.onChange(path);
      finish();
    } else {
      const next = new Set(selected);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      props.onChange([...next]);
    }
  }

  /** 한글 조합 중에는 입력을 유지하고, 방향키로 결과 이동, Enter로 선택, Escape로 닫기를 지원한다. */
  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!open || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      finish();
      return;
    }
    if (!menu.current?.contains(event.target as Node)) return;
    if (
      event.key === "Enter" &&
      event.target instanceof HTMLInputElement &&
      query.trim() &&
      filtered.length
    ) {
      event.preventDefault();
      choose(filtered[0]);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const rows = Array.from(
      menu.current.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );
    const index = rows.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === "ArrowDown"
        ? index + 1
        : index <= 0
          ? rows.length - 1
          : index - 1;
    rows[next % rows.length]?.focus();
  }

  /** 이름과 체크 표시를 포함한 행 전체가 한 번의 클릭 또는 키 입력에 반응한다. */
  function renderOption(name: string) {
    const active = name
      ? selected.has(`${parents} ${name}`)
      : selected.size === 0;
    return (
      <button
        key={name}
        type="button"
        role="option"
        tabIndex={-1}
        aria-label={name || "선택"}
        aria-selected={active}
        className="wr-option"
        onClick={() => choose(name)}
      >
        {props.multiple && name && (
          <span className="wr-check" aria-hidden="true">
            {active && <Check size={13} />}
          </span>
        )}
        <span>{name || "선택"}</span>
        {active && !props.multiple && <Check size={16} aria-hidden="true" />}
      </button>
    );
  }

  return (
    <div
      className="wr-picker"
      data-multiple={props.multiple || undefined}
      ref={root}
      onKeyDown={onMenuKey}
    >
      {parsed.legacy && (
        <small className="cf-hint">
          기존 저장 지역 · {parsed.legacy}
          <br />
          현재 서비스 지역에서 다시 선택해 주세요.
        </small>
      )}
      <div className="wr-levels">
        <ParentRegion
          label="시·도"
          names={catalog.map((item) => item.name)}
          value={province?.name ?? ""}
          onChange={(name) => changeParent(name)}
        />
        <ParentRegion
          label="시·군"
          names={province?.municipalities.map((item) => item.name) ?? []}
          value={city?.name ?? ""}
          onChange={(name) => changeParent(province?.name, name)}
        />
        {city?.districts && (
          <ParentRegion
            label="일반구"
            names={city.districts.map((item) => item.name)}
            value={district?.name ?? ""}
            onChange={(name) => changeParent(province?.name, city.name, name)}
          />
        )}
        <div className="wr-step">
          <div className="wr-step-heading">
            <span className="wr-step-label" id={`${id}-label`}>
              읍·면·동
            </span>
            {props.multiple && (
              <span className="wr-multi-label">복수 선택</span>
            )}
          </div>
          <button
            ref={trigger}
            type="button"
            className="cf-popover-trigger wr-trigger"
            aria-labelledby={`${id}-label`}
            aria-describedby={error ? `${id}-value ${id}-error` : `${id}-value`}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? `${id}-list` : undefined}
            data-invalid={error ? true : undefined}
            disabled={!options.length}
            onClick={() => {
              setQuery("");
              setOpen(!open);
            }}
          >
            <span id={`${id}-value`}>{triggerText}</span>
            <ChevronDown size={17} aria-hidden="true" />
          </button>
          {error && (
            <small className="cf-error" id={`${id}-error`} role="alert">
              {error}
            </small>
          )}
          {open && (
            <div ref={menu} className="wr-menu cf-popover-panel">
              {props.multiple && scopeLabel && (
                <>
                  <strong>희망 근무 지역 · {scopeLabel}</strong>
                  <div className="wr-bulk-row">
                    <span>{scopeLabel} 전체</span>
                    <BulkActions
                      label={scopeLabel + " 목록"}
                      onSelect={() => selectArea(true)}
                      onClear={() => selectArea(false)}
                    />
                  </div>
                </>
              )}
              <label className="cf-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="읍·면·동 검색"
                  placeholder="지역명 검색"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div
                className="wr-options"
                role="listbox"
                id={`${id}-list`}
                aria-label="읍·면·동 목록"
                aria-multiselectable={props.multiple || undefined}
                aria-required={props.required ?? true}
                aria-invalid={Boolean(error)}
              >
                {!props.multiple && renderOption("")}
                {["읍", "면", "동"].map((group) => {
                  const names = filtered.filter((name) => name.endsWith(group));
                  return (
                    names.length > 0 && (
                      <div key={group} role="group" aria-label={group}>
                        <div className="wr-group" aria-hidden="true">
                          {group}
                        </div>
                        {names.map(renderOption)}
                      </div>
                    )
                  );
                })}
              </div>
              {!filtered.length && (
                <p className="cf-empty" role="status">
                  검색 결과가 없어요.
                </p>
              )}
              {props.multiple && (
                <div className="wr-menu-foot">
                  <span aria-live="polite">{selected.size}곳 선택</span>
                  <button type="button" onClick={finish}>
                    선택 완료
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {props.multiple && scopeLabel && (
        <div className="wr-bulk-row">
          <span>
            <b>{scopeLabel} 전체</b> · {included.length}/{options.length}곳
          </span>
          <BulkActions
            label={scopeLabel + " 지역"}
            onSelect={() => selectArea(true)}
            onClear={() => selectArea(false)}
          />
        </div>
      )}
      {props.multiple && otherCities.length > 0 && (
        <small className="cf-hint">
          함께 선택한 지역 · {otherCities.join(" · ")}
        </small>
      )}
      {props.multiple && tags.length > 0 && (
        <div className="wr-tag-group">
          {showExclusions && <span className="wr-step-label">제외한 지역</span>}
          <ul
            className="wr-tags"
            aria-label={
              showExclusions ? "제외한 희망 근무 지역" : "선택한 희망 근무 지역"
            }
          >
            {tags.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  aria-label={
                    name + (showExclusions ? " 다시 포함" : " 선택 해제")
                  }
                  onClick={() => {
                    choose(name);
                    trigger.current?.focus({ preventScroll: true });
                  }}
                >
                  <span>{name}</span>
                  {showExclusions ? (
                    <Plus size={13} aria-hidden="true" />
                  ) : (
                    <X size={13} aria-hidden="true" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
