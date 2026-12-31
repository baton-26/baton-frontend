"use client";
import { previewProfile } from "@/app/_lib/api/condition-impact";
import { ImpactList } from "../member/condition-review";
import { useState } from "react";
import {
  getProfile,
  canAdoptVersion,
  saveProfile,
  changeSearch,
  type ProfileInput,
  type Profile,
} from "@/app/_lib/api/instructor-profile";
import { profileErrors } from "@/app/_lib/api/profile-input";
import type { WebMember } from "@/app/_lib/api/session";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { resolveRegions } from "../member/region-names";
import type { SelectedRegion } from "../member/region-selection";
import {
  MemberWorkspace,
  ActionMessage,
  useConditionErrorFocus,
  useMemberAction,
} from "../member/workspace";
import { ProfileFields } from "./profile-fields";
import { MemberExclusions } from "./member-exclusions";

/** 프로필에 저장된 지역만 이름과 연결한다. 제외 목록은 별도 동작으로 요청한다. */
async function loadProfile(user: WebMember, signal: AbortSignal) {
  const profile = await getProfile(user, signal);
  const places = await resolveRegions(
    user,
    profile.preferences.regions,
    signal,
  );
  return { profile, places };
}

/** 서버에서 관리하는 구직 상태와 버전을 제외한 편집 값만 만든다. */
function editable({ preferences, intro, scheduleNote }: Profile): ProfileInput {
  return { preferences, intro, scheduleNote };
}

/** 세션이 확인된 강사 계정에만 실제 저장 폼을 표시한다. */
export function MemberProfile() {
  return (
    <MemberWorkspace
      title="내 프로필"
      description="작성 중에도 저장할 수 있어요. 별표 항목을 채우고 구직을 시작하면 조건에 맞는 공고를 추천받을 수 있어요."
      load={loadProfile}
    >
      {(user, initial) => <ProfileEditor user={user} initial={initial} />}
    </MemberWorkspace>
  );
}

const prompts = {
  PAUSED: [
    "구직을 중지할까요?",
    "새로운 추천을 받지 않게 돼요. 진행 중인 추천은 유지돼요.",
    "구직 중지하기",
  ],
  SEARCHING: [
    "구직을 시작할까요?",
    "저장한 희망 조건에 맞는 공고를 비공개로 추천받아요.",
    "구직 시작하기",
  ],
  save: [
    "희망 조건을 변경할까요?",
    "저장한 조건에 따라 진행 중인 추천이나 면접에 영향을 줄 수 있어요.",
    "변경 사항 저장",
  ],
  reload: [
    "최신 프로필을 불러올까요?",
    "저장하지 않은 프로필 변경 사항이 사라져요.",
    "다시 불러오기",
  ],
};

/** 저장 화면과 구직 전환이 동일한 최신 프로필 버전을 공유하도록 한다. */
function ProfileEditor({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof loadProfile>>;
}) {
  const [saved, setSaved] = useState(initial.profile);
  const [input, setInput] = useState(editable(saved));
  const [places, setPlaces] = useState(initial.places);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [review, setReview] =
    useState<Awaited<ReturnType<typeof previewProfile>>>();
  const [prompt, setPrompt] = useState<keyof typeof prompts>();
  const [refreshNeeded, setRefreshNeeded] = useState(false);
  const action = useMemberAction();
  const form = useConditionErrorFocus(action.busy, errors, action.error);
  const searching = saved.searchStatus === "SEARCHING";
  const dirty = JSON.stringify(editable(saved)) !== JSON.stringify(input);
  /** 구직 중지 시에도 저장 전의 편집 내용을 잃지 않는다. */
  function change(next: ProfileInput, regions?: SelectedRegion[]) {
    setInput(next);
    if (regions) setPlaces(regions);
    setErrors({});
    action.clear();
  }
  /** 최초 프로필보다 먼저 제외 항목이 생기면 서버가 만든 빈 프로필의 시각만 새로 읽는다. */
  function syncFirstExclusion() {
    if (saved.updatedAt !== null) return;
    setRefreshNeeded(true);
    action.run(
      (signal) => getProfile(user, signal),
      (fresh) => {
        if (canAdoptVersion(saved, fresh)) {
          setSaved(fresh);
          setRefreshNeeded(false);
        }
      },
    );
  }
  /** 전체를 새로 읽는 동작은 사용자가 미저장 내용 삭제를 확인한 뒤에만 실행한다. */
  function reload() {
    action.run(
      (signal) => loadProfile(user, signal),
      (next) => {
        setSaved(next.profile);
        setInput(editable(next.profile));
        setPlaces(next.places);
        setRefreshNeeded(false);
        setErrors({});
      },
      "최신 프로필을 불러왔어요.",
    );
  }
  /** 임시 저장은 불완전한 조건을 허용하지만 구직 중에는 필수 조건을 지킬 수 있도록 안내한다. */
  function validate(complete: boolean) {
    const next = profileErrors(input, complete);
    setErrors(next);
    action.clear();
    return !Object.keys(next).length;
  }
  /** 프로필 저장 요청으로 구직 시작을 대신하지 않는다. */
  function save(preview?: typeof review) {
    setReview(undefined);
    action.run(
      (signal) =>
        saveProfile(
          user,
          saved,
          preview?.input ?? input,
          signal,
          preview?.impact.confirmation,
        ),
      (next) => {
        setSaved(next);
        setInput(editable(next));
      },
      "프로필을 저장했어요.",
    );
  }
  /** 현재 구직 상태와 조건 차이에 따라 필요한 확인만 연다. */
  function prepareSave() {
    if (!validate(searching)) return;
    if (
      saved.conditionVersion > 0 &&
      JSON.stringify(saved.preferences) !== JSON.stringify(input.preferences)
    )
      action.run(
        (s) => previewProfile(user, saved, input, s),
        (result) => {
          setReview(result);
          setPrompt("save");
        },
      );
    else save();
  }
  /** 사용자가 확인한 상태만 전송한다. */
  function confirm() {
    setPrompt(undefined);
    if (prompt === "reload") return reload();
    if (prompt === "save" && review) return save(review);
    if (prompt === "save") return;
    if (!prompt) return;
    action.run(
      (signal) => changeSearch(user, saved, prompt, signal),
      (next) => {
        setSaved(next);
        setErrors({});
        if (!dirty) setInput(editable(next));
      },
      searching ? "구직을 중지했어요." : "구직을 시작했어요.",
    );
  }
  return (
    <>
      <fieldset ref={form} className="member-stack" disabled={action.busy}>
        <section className="cf-card member-stack">
          <div className="member-row">
            <h2>구직 상태</h2>
            <span className="member-badge">
              {searching ? "구직 중" : "구직 중지"}
            </span>
          </div>
          <p className="cf-hint">
            {searching
              ? "구직 중에는 필수 조건을 비울 수 없어요."
              : dirty || !saved.conditionVersion
                ? "희망 조건을 먼저 저장한 뒤 구직을 시작해 주세요."
                : "구직을 시작하면 저장한 조건을 사용해요."}
          </p>
          <div className="member-actions">
            <button
              className="svc-btn primary"
              disabled={
                !searching &&
                (dirty || !saved.conditionVersion || refreshNeeded)
              }
              onClick={() => {
                if (searching || validate(true))
                  setPrompt(searching ? "PAUSED" : "SEARCHING");
              }}
            >
              {searching ? "구직 중지" : "구직 시작"}
            </button>
            <button
              className="svc-btn outline"
              onClick={() => (dirty ? setPrompt("reload") : reload())}
            >
              최신 프로필 불러오기
            </button>
          </div>
          {!dirty && Object.keys(errors).length > 0 && (
            <p role="alert" className="cf-error">
              표시된 항목을 확인해 주세요.
            </p>
          )}
          {refreshNeeded && (
            <p role="alert" className="cf-error">
              먼저 최신 프로필을 확인해 주세요.
            </p>
          )}
          {refreshNeeded && (
            <button className="svc-btn outline" onClick={syncFirstExclusion}>
              저장 버전 다시 확인
            </button>
          )}
          {!dirty && <ActionMessage action={action} />}
        </section>
        <ProfileFields
          user={user}
          input={input}
          places={places}
          change={change}
          error={(name) => errors[name] || action.field(name)}
        />
        <section className="cf-card member-stack">
          {dirty && <ActionMessage action={action} />}
          {dirty && Object.keys(errors).length > 0 && (
            <p role="alert" className="cf-error">
              표시된 항목을 확인해 주세요.
            </p>
          )}
          <div className="member-row">
            <p className="cf-hint">
              {dirty
                ? "저장하지 않은 변경이 있어요."
                : saved.conditionVersion
                  ? "저장된 프로필이에요."
                  : "저장 후에도 수정할 수 있어요."}
            </p>
            <button
              className="svc-btn primary"
              disabled={refreshNeeded || (!dirty && !!saved.conditionVersion)}
              onClick={prepareSave}
            >
              프로필 저장
            </button>
          </div>
        </section>
        <MemberExclusions user={user} onAdded={syncFirstExclusion} />
      </fieldset>
      {prompt && (
        <ConfirmationDialog
          title={prompts[prompt][0]}
          confirmLabel={prompts[prompt][2]}
          onClose={() => {
            setReview(undefined);
            setPrompt(undefined);
          }}
          onConfirm={confirm}
        >
          <p>{prompts[prompt][1]}</p>
          {prompt === "save" && review && <ImpactList impact={review.impact} />}
        </ConfirmationDialog>
      )}
    </>
  );
}
