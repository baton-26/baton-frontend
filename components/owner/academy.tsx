import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, ShieldCheck } from "lucide-react";
import {
  applyForAcademy,
  saveAcademyDetails,
  selectAcademy,
} from "@/app/owner/_lib/academy-actions";
import { newPostingRequestKey } from "../job-identifiers";
import { WorkRegionPicker } from "../work-region-picker";
import { ServiceLink, Status, PageHeading } from "./layout";
import { announceAcademyChange, useOwnerAcademy } from "./academy-context";
import {
  emptyAcademy,
  statusLabel,
  needsVerification,
  type Academy,
  type AcademyDetails,
  type AcademyErrors,
} from "./academy-types";

import { ConfirmationDialog } from "../member/confirmation-dialog";
const placeholders = {
  label: "예) 본원, 2호점",
  name: "등록된 상호 입력",
  registration: "000-00-00000",
  representative: "사업자등록증에 적힌 이름",
  openedOn: "날짜 선택",
  address: "도로명과 상세 주소 입력",
  phone: "연락처 입력",
};
const labels = {
  label: "구분 이름",
  representative: "대표자 이름",
  openedOn: "개업일자",
  name: "학원명",
  registration: "사업자등록번호",
  address: "상세 주소",
  phone: "담당자 연락처",
} as const;
const seoulDate = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  timeZone: "Asia/Seoul",
});

/** 학원 전환 시 이전 신청의 편집값과 오류를 초기화한다. */
export function AcademyScreen({ state }: { state?: string }) {
  const { academy, academies } = useOwnerAcademy();
  const selected =
    state === "pending"
      ? (academies.find((a) => a.status === "pending") ?? academy)
      : academy;
  return (
    <AcademyForm key={selected.id + state} academy={selected} state={state} />
  );
}

/** 인증에 쓰는 사업자 정보는 해당 학원의 신청과 검수 화면에서만 다룬다. */
function AcademyForm({ academy, state }: { academy: Academy; state?: string }) {
  const { academies } = useOwnerAcademy();
  const router = useRouter(),
    prefix = useId();
  const form = useRef<HTMLFormElement>(null),
    request = useRef(""),
    saving = useRef(false);
  const fresh = state === "new";
  const [edited, setEdited] = useState<AcademyDetails | null>(null);
  const [version, setVersion] = useState<number | null>(null);
  const [consent, setConsent] = useState(!fresh);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<AcademyErrors>({});
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<"delete" | "review" | "sent" | null>(
    null,
  );
  const details =
    edited ?? (fresh ? emptyAcademy : { ...emptyAcademy, ...academy });
  const status =
    state === "rejected"
      ? "rejected"
      : state === "changes" || state === "upload-error"
        ? "changes"
        : academy.status;
  const pending = !fresh && (status === "pending" || status === "rejected");
  const last = academy.submissions.at(-1);
  /** 입력 중인 버전은 다른 탭의 변경과 충돌하는지 확인하는 데 사용한다. */
  function change(key: keyof AcademyDetails, value: string) {
    setVersion((v) => v ?? academy.version);
    setEdited({ ...details, [key]: value });
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    setMessage("");
  }
  /** 신청 실패 시 입력을 유지하고 첫 오류로 이동한다. */
  async function save(confirmed = false) {
    if (saving.current || pending) return;
    saving.current = true;
    setBusy(true);
    setMessage("");
    setDialog(null);
    try {
      request.current ||= newPostingRequestKey();
      const application = { details, consent, requestId: request.current };
      const result = fresh
        ? await applyForAcademy(application)
        : await saveAcademyDetails(
            academy.id,
            version ?? academy.version,
            application,
            confirmed,
          );
      if (!result.ok) {
        setErrors(result.errors);
        requestAnimationFrame(() =>
          form.current
            ?.querySelector<HTMLElement>(
              "[aria-invalid=true],[data-invalid=true]",
            )
            ?.focus(),
        );
        return;
      }
      setErrors({});
      request.current = "";
      setEdited(null);
      setVersion(null);
      announceAcademyChange();
      const next = result.workspace.academies.find(
        (a) => a.id === result.workspace.selectedId,
      );
      if (fresh) router.replace("/owner/academy");
      else if (status === "changes") setDialog("sent");
      else
        setMessage(
          next?.status === "pending"
            ? "재검수를 신청했어요."
            : "학원 기본 정보를 저장했어요.",
        );
    } catch {
      setErrors({
        form: "저장하지 못했어요. 입력을 확인하고 다시 시도해 주세요.",
      });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  /** 재검수 시에만 추가 확인을 받는다. */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fresh && status === "approved" && needsVerification(academy, details))
      setDialog("review");
    else void save();
  }
  /** 현재 원장의 다른 학원을 선택한다. */
  async function switchTo(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await selectAcademy(id);
      if (result.ok) {
        announceAcademyChange();
        router.replace("/owner/academy");
      } else setErrors(result.errors);
    } catch {
      setErrors({ form: "학원을 전환하지 못했어요." });
    } finally {
      setBusy(false);
    }
  }
  /** 검수 중이거나 반려된 학원의 입력을 보호한다. */
  function field(key: keyof typeof labels) {
    return (
      <label className="svc-field">
        <span>
          {labels[key]} <b aria-hidden="true">*</b>
        </span>
        <input
          type={key === "openedOn" ? "date" : key === "phone" ? "tel" : "text"}
          required
          placeholder={placeholders[key]}
          aria-label={labels[key]}
          readOnly={pending}
          value={details[key] ?? ""}
          aria-invalid={Boolean(errors[key])}
          aria-describedby={errors[key] ? prefix + key : undefined}
          onChange={(event) => change(key, event.target.value)}
        />
        {errors[key] && (
          <small className="svc-field-error" id={prefix + key}>
            {errors[key]}
          </small>
        )}
      </label>
    );
  }

  return (
    <>
      <PageHeading
        eyebrow="학원 정보"
        title={fresh ? "새 학원 등록" : "학원 등록·인증"}
        description={
          fresh
            ? "학원 정보를 입력해 인증을 신청해 주세요."
            : "학원 정보를 관리하고 인증 상태를 확인하세요."
        }
      />
      <form
        ref={form}
        className="svc-two-col oa-form"
        onSubmit={submit}
        noValidate
        aria-busy={busy}
      >
        <section className="svc-panel svc-form">
          {status === "changes" && !fresh && (
            <p role="status" className="oa-warning">
              보완 요청 · 대표자 이름을 수정한 뒤 다시 신청해 주세요.
            </p>
          )}
          <h2>학원 기본 정보</h2>
          <p>사업자등록 정보와 동일하게 입력해 주세요.</p>
          <fieldset disabled={busy} className="svc-field-grid">
            {field("label")}
            {field("name")}
            {field("registration")}
            {field("representative")}
            {field("openedOn")}
            <div className="oa-region">
              <b>학원 소재 지역 *</b>
              {pending ? (
                <p>{details.region}</p>
              ) : (
                <WorkRegionPicker
                  required
                  value={details.region}
                  onChange={(value) => change("region", value)}
                  error={errors.region}
                />
              )}
            </div>
            {field("address")}
            {field("phone")}
          </fieldset>
          <p>
            면접이 확정되고 양쪽이 공개에 동의하면 강사에게 공개되는 연락처예요.
          </p>
          {!pending && (
            <>
              {!fresh && (
                <p className="oa-warning">
                  학원명, 소재 지역·주소, 사업자등록번호, 대표자 이름,
                  개업일자를 변경하면 다시 검수해요. 담당자 연락처만 바꾸면
                  인증은 유지돼요.
                </p>
              )}
              <label className="svc-check">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={busy}
                  aria-invalid={!!errors.consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    setErrors({ ...errors, consent: undefined });
                  }}
                />
                입력한 정보가 사실임을 확인합니다.
              </label>
              {errors.consent && (
                <small role="alert" className="svc-field-error">
                  {errors.consent}
                </small>
              )}
              <div className="oa-save">
                {fresh && (
                  <button
                    type="button"
                    className="svc-btn outline"
                    disabled={busy}
                    onClick={() => setDialog("delete")}
                  >
                    삭제
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="svc-btn primary"
                >
                  {busy
                    ? "신청 중…"
                    : fresh
                      ? "인증 신청"
                      : status === "changes"
                        ? "수정해서 다시 신청"
                        : "변경 내용 저장"}
                </button>
              </div>
            </>
          )}
          {errors.form && <p role="alert">{errors.form}</p>}
          {message && <p role="status">{message}</p>}
        </section>
        <aside className="academy-summary">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <h2>{fresh ? "학원별 인증 안내" : "인증 상태"}</h2>
              <Status
                tone={
                  fresh ? "gray" : status === "approved" ? "green" : "amber"
                }
              >
                {fresh ? "신청 전" : statusLabel[status]}
              </Status>
            </div>
            {!fresh && last && (
              <p>신청일 · {seoulDate.format(new Date(last.submittedAt))}</p>
            )}
            <h3>
              {fresh
                ? "학원 인증"
                : status === "changes"
                  ? "보완 요청 항목 · 대표자 이름"
                  : status === "rejected"
                    ? "반려 사유"
                    : "운영팀 안내"}
            </h3>
            <p>
              {fresh
                ? "학원마다 따로 신청해 주세요. 운영팀이 입력한 사업자 정보를 국세청 등록 정보와 대조합니다."
                : status === "pending"
                  ? "입력 정보를 확인하고 있어요. 인증이 완료되면 모집을 시작할 수 있어요."
                  : status === "changes"
                    ? "입력한 대표자 이름이 사업자등록 정보와 일치하지 않아요. 확인 후 다시 신청해 주세요."
                    : status === "rejected"
                      ? "신청한 학원의 운영 권한을 확인할 수 없어 인증이 반려됐어요."
                      : "사업자 정보와 운영 권한을 확인했어요."}
            </p>
            <p className="academy-private">
              <ShieldCheck size={18} />
              사업자등록번호, 대표자 이름, 개업일자는 원장님과 운영팀만 확인할
              수 있어요.
            </p>
          </section>
          {!fresh && (
            <section className="svc-panel">
              <h2>내 학원 목록</h2>
              {academies.map((item) => (
                <button
                  className="academy-row"
                  type="button"
                  key={item.id}
                  aria-pressed={item.id === academy.id}
                  disabled={busy}
                  onClick={() => switchTo(item.id)}
                >
                  <span>
                    <b>{item.label}</b>
                    <small>{item.region.replace(/^경상북도 /, "")}</small>
                  </span>
                  {statusLabel[item.id === academy.id ? status : item.status]}
                </button>
              ))}
              <ServiceLink href="/owner/academy?state=new">
                <Plus size={16} /> 학원 추가
              </ServiceLink>
            </section>
          )}
          <ServiceLink href="/owner/jobs/new">
            구인 초안 먼저 작성 <ArrowRight size={15} />
          </ServiceLink>
        </aside>
      </form>
      {dialog && (
        <ConfirmationDialog
          disabled={busy}
          title={
            dialog === "delete"
              ? "작성 중인 학원을 삭제할까요?"
              : dialog === "sent"
                ? "다시 신청했어요"
                : "학원 정보를 변경할까요?"
          }
          onClose={() => {
            if (dialog === "sent") router.replace("/owner/academy");
            setDialog(null);
          }}
          confirmLabel={
            dialog === "delete"
              ? "삭제"
              : dialog === "sent"
                ? "내 학원 전환"
                : "변경 후 재검수"
          }
          onConfirm={() => {
            if (dialog === "review") void save(true);
            else
              router.replace(
                dialog === "sent" ? "/owner?state=branch" : "/owner/academy",
              );
          }}
        >
          <p>
            {dialog === "delete"
              ? "신청 전에 입력한 내용이 삭제돼요. 다른 학원 정보는 그대로 유지됩니다."
              : dialog === "sent"
                ? "수정한 정보를 운영팀이 확인하고 있어요. 검수가 끝나면 알림으로 알려드려요."
                : "학원명·주소 또는 사업자 정보가 바뀌면 다시 검수해요. 기존 모집은 유지되고 새 추천은 인증이 끝날 때까지 중단돼요. 담당자 연락처만 바꾸면 다시 검수하지 않아요."}
          </p>
        </ConfirmationDialog>
      )}
    </>
  );
}
