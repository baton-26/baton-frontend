import { useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import {
  consent,
  review,
  personal,
  cleanContact,
  contactChanged,
  updateContact,
  relocate,
  type Review,
} from "@/app/_lib/api/disclosure";
import { ActionMessage, useMemberAction } from "./workspace";
import { Entry, Facts } from "./work-controls";
import { ConfirmationDialog } from "./confirmation-dialog";
import { CounterpartPanel } from "./counterpart-panel";

/** 현재 면접에서 동의할 내 정보와 상대 열람을 명확히 구분한다. */
export function DisclosurePanel({
  user,
  id,
  refresh,
}: {
  user: WebMember;
  id: string;
  refresh: () => void;
}) {
  const [seen, setSeen] = useState<Review>(),
    [agree, setAgree] = useState(false);
  const [place, setPlace] = useState<string>(),
    [person, setPerson] = useState<Awaited<ReturnType<typeof personal>>>();
  const [original, setOriginal] = useState<typeof person>();
  const [prompt, setPrompt] = useState(false),
    action = useMemberAction();
  const editing = person !== undefined || place !== undefined;
  // 오래 열린 화면에서 동의가 거절되면 최신 안내를 보기 전에는 다시 제출할 수 없다.
  const staleReview =
    seen && !editing && action.error?.status === 409 &&
    action.error.code === "STATE_CONFLICT";
  const accessLost = seen && !editing && action.error?.status === 404;
  /** 동의나 연락처가 바뀔 수 있는 동작 전에 상대 정보를 비운다. */
  function reset() {
    setAgree(false);
    setPlace(undefined);
    setPerson(undefined);
    setOriginal(undefined);
    setPrompt(false);
    action.clear();
  }
  /** 미리보기만 새로 읽고 상대 정보는 다시 불러오지 않는다. */
  function open() {
    reset();
    setSeen(undefined);
    action.run((s) => review(user, id, s), setSeen);
  }
  /** 연락처 변경 후 이전 미리보기는 버린다. 장소 변경은 일정 상세를 갱신한다. */
  function update() {
    setPrompt(false);
    if (person && original && contactChanged(original, person)) {
      action.run(
        (s) => updateContact(user, cleanContact(person), s),
        () => {
          reset();
          setSeen(undefined);
        },
        "성명과 연락처를 저장했어요. ‘내 공개 정보 확인’을 누르고 변경된 정보로 다시 동의해 주세요. 다른 면접도 각각 동의가 필요해요.",
      );
    } else if (seen && place !== undefined)
      action.run((s) => relocate(user, id, seen, place, s), refresh);
  }
  return (
    <fieldset className="cf-card member-stack" disabled={action.busy}>
      <h2>정보 공개 동의</h2>
      {accessLost || staleReview ? (
        <>
          <p role="alert">
            {staleReview
              ? "공개 정보나 동의 조건이 바뀌었어요. 최신 안내를 확인하고 다시 동의해 주세요."
              : "상대 정보를 닫았어요. 공개 상태를 다시 확인해 주세요."}
          </p>
          <button className="svc-btn outline" onClick={open}>
            공개 상태 다시 확인
          </button>
        </>
      ) : (
        <>
          <div className="member-actions">
            <button className="svc-btn outline" onClick={open}>
              {seen ? "공개 상태 다시 확인" : "내 공개 정보 확인"}
            </button>
          </div>
          {seen && (
            <>
              <p>{seen.notice}</p>
              <Facts rows={seen.own} />
              <p>상대가 공개할 항목 · {seen.other}</p>
              {editing ? (
                <>
                  <div className="cf-grid">
                    {person ? (
                      <>
                        <Entry
                          name="성명"
                          required
                          max={80}
                          value={person.name}
                          error={action.field("name")}
                          change={(name) => setPerson({ ...person, name })}
                        />
                        <Entry
                          name="연락처"
                          required
                          type="tel"
                          value={person.phone}
                          error={action.field("phone")}
                          change={(phone) => setPerson({ ...person, phone })}
                        />
                      </>
                    ) : (
                      <Entry
                        name="새 면접 장소"
                        max={300}
                        value={place ?? ""}
                        error={action.field("venue")}
                        change={setPlace}
                        hint="비워서 저장하면 학원 주소를 사용해요."
                      />
                    )}
                  </div>
                  <div className="member-actions">
                    <button
                      className="svc-btn primary"
                      disabled={
                        !!person &&
                        (!person.name.trim() || !person.phone.trim() ||
                          !original || !contactChanged(original, person))
                      }
                      onClick={() => setPrompt(true)}
                    >
                      저장
                    </button>
                    <button className="svc-btn outline" onClick={reset}>
                      취소
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="member-actions">
                    {user.role === "OWNER" ? (
                      <button
                        className="svc-btn outline"
                        onClick={() => {
                          reset();
                          setPlace("");
                        }}
                      >
                        면접 장소 변경
                      </button>
                    ) : (
                      <button
                        className="svc-btn outline"
                        onClick={() => {
                          reset();
                          action.run((s) => personal(user, s), (contact) => {
                            setOriginal(contact);
                            setPerson(contact);
                          });
                        }}
                      >
                        성명·연락처 수정
                      </button>
                    )}
                  </div>
                  {!seen.complete ? (
                    <p>내 정보를 먼저 채워 주세요.</p>
                  ) : !seen.status.myConsent ? (
                    <>
                      <p>공개 안내가 바뀌면 이전에 동의했어도 다시 동의해야 해요.</p>
                      <label className="member-check">
                        <input
                          type="checkbox"
                          checked={agree}
                          onChange={(e) => setAgree(e.target.checked)}
                        />
                        위 정보를 면접 상대에게 공개하는 데 동의합니다.
                      </label>
                      <button
                        className="svc-btn primary"
                        disabled={!agree}
                        onClick={() =>
                          action.run(
                            (s) => consent(user, id, seen, s),
                            (status) => {
                              setAgree(false);
                              setSeen({ ...seen, status });
                            },
                            "동의했어요.",
                          )
                        }
                      >
                        공개 동의
                      </button>
                    </>
                  ) : !seen.status.bothConsented ? (
                    <p>
                      내 동의가 등록됐어요. 양쪽이 모두 동의한 뒤 상대 정보를
                      확인할 수 있어요.
                    </p>
                  ) : (
                    !action.busy && <CounterpartPanel user={user} id={id} />
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {!staleReview && !accessLost && <ActionMessage action={action} />}
      {prompt && (
        <ConfirmationDialog
          title={
            person ? "성명과 연락처를 저장할까요?" : "면접 장소를 변경할까요?"
          }
          onConfirm={update}
          onClose={() => setPrompt(false)}
          confirmLabel="저장"
        >
          <p>
            {person
              ? "정보를 변경하면 내가 한 기존 동의가 종료돼요. 각 면접에서 다시 동의해 주세요."
              : "일정과 동의는 유지돼요. 장소 변경 사실을 강사에게 알려요."}
          </p>
        </ConfirmationDialog>
      )}
    </fieldset>
  );
}
