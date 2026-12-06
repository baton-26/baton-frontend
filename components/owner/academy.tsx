import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, Plus, ShieldCheck, X } from "lucide-react";
import {
  applyForAcademy,
  saveAcademyDetails,
  submitAcademyDocuments,
} from "@/app/owner/_lib/academy-actions";
import { newPostingRequestKey } from "../job-identifiers";
import { WorkRegionPicker } from "../work-region-picker";
import { ServiceLink, Status, PageHeading } from "./layout";
import { announceAcademyChange, useOwnerAcademy } from "./academy-context";
import {
  emptyAcademy,
  mainAcademyId,
  statusLabel,
  verificationFileError,
  type Academy,
  type AcademyDetails,
  type AcademyErrors,
  type Submission,
  type VerificationFile,
} from "./academy-types";

const labels = {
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

/** 제출 회차별로 접수일과 당시 파일명을 보여준다. */
function FileRound({
  submission,
  round,
  status,
}: {
  submission: Submission;
  round: number;
  status: string;
}) {
  return (
    <div className="oa-round">
      {submission.files.map((file) => (
        <div className="svc-review" key={file.name}>
          <div className="svc-review-icon">
            <FileText size={19} />
          </div>
          <div>
            <b>{file.name}</b>
            <small>
              {round}차 제출 ·{" "}
              {seoulDate.format(new Date(submission.submittedAt))}
            </small>
          </div>
          <Status tone={status === "확인 완료" ? "green" : "amber"}>
            {status}
          </Status>
        </div>
      ))}
    </div>
  );
}

/** 선택한 학원이 달라지거나 새 양식을 열면 입력·오류·첨부 상태도 새로 시작한다. */
export function AcademyScreen({ state }: { state?: string }) {
  const { academy } = useOwnerAcademy();
  const fresh = state === "new";
  return (
    <AcademyForm
      key={fresh ? "new-" + academy.id : academy.id + "-" + (state || "")}
      academy={academy}
      fresh={fresh}
      showUploadFailure={
        state === "upload-error" &&
        academy.id === mainAcademyId &&
        academy.submissions.length === 1 &&
        academy.status !== "pending"
      }
    />
  );
}

/** 빈 등록 신청, 기존 기본 정보 수정, 인증 보완·재제출을 학원별로 처리한다. */
function AcademyForm({
  academy,
  fresh,
  showUploadFailure,
}: {
  academy: Academy;
  fresh: boolean;
  showUploadFailure: boolean;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef("");
  const [editingVersion, setEditingVersion] = useState<number | null>(null);
  const saving = useRef(false);
  const prefix = useId();
  const [edited, setEdited] = useState<AcademyDetails | null>(null);
  const details = edited ?? (fresh ? emptyAcademy : academy);
  const [consent, setConsent] = useState(!fresh);
  const [files, setFiles] = useState<VerificationFile[]>([]);
  const [errors, setErrors] = useState<AcademyErrors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showFailure, setShowFailure] = useState(showUploadFailure);
  const status = showUploadFailure ? "changes" : academy.status;
  const pending = !fresh && status === "pending";
  const needsReview = !fresh && status === "changes";
  const editing = !fresh && !pending;

  /** 입력한 필드의 오류를 지우고 작성 중인 다른 값은 유지한다. */
  function change(key: keyof AcademyDetails, value: string) {
    setEditingVersion((version) => version ?? academy.version);
    setEdited({ ...details, [key]: value });
    setErrors((prior) => ({ ...prior, [key]: undefined, form: undefined }));
    setMessage("");
  }

  /** 서버에서 돌려준 필드 오류로 이동한다. 첨부 실패 후 동일한 파일도 다시 고를 수 있다. */
  function showErrors(next: AcademyErrors) {
    setErrors(next);
    requestAnimationFrame(() =>
      form.current
        ?.querySelector<HTMLElement>(
          '[aria-invalid="true"],[data-invalid="true"]',
        )
        ?.focus(),
    );
  }

  /** 파일 본문은 전송하지 않고 유효한 파일의 이름·크기만 현재 신청에 모은다. */
  function chooseFiles(input: HTMLInputElement) {
    const picked = Array.from(input.files || []).map(({ name, size }) => ({
      name,
      size,
    }));
    input.value = "";
    if (!picked.length) return;
    const error = picked.map(verificationFileError).find(Boolean);
    if (error) {
      setShowFailure(true);
      setErrors({ ...errors, documents: error });
      return;
    }
    setEditingVersion((version) => version ?? academy.version);
    const unique = new Map(files.map((file) => [file.name, file]));
    for (const file of picked) unique.set(file.name, file);
    setFiles([...unique.values()]);
    setShowFailure(false);
    setErrors({ ...errors, documents: undefined });
    setMessage("");
  }

  /** 한 번의 사용자 동작마다 선택한 학원만 저장하고 재시도 때 같은 신청 키를 사용한다. */
  async function save(kind: "basic" | "documents" | "new") {
    if (saving.current || pending) return;
    saving.current = true;
    setBusy(true);
    setMessage("");
    try {
      request.current ||= newPostingRequestKey();
      const application = {
        details,
        consent,
        files,
        requestId: request.current,
      };
      const result =
        kind === "new"
          ? await applyForAcademy(application)
          : kind === "basic"
            ? await saveAcademyDetails(
                academy.id,
                editingVersion ?? academy.version,
                details,
                consent,
              )
            : await submitAcademyDocuments(
                academy.id,
                editingVersion ?? academy.version,
                application,
              );
      if (!result.ok) {
        showErrors(result.errors);
        if (result.errors.form && !fresh) router.refresh();
        return;
      }
      setErrors(
        kind === "basic" && errors.documents
          ? { documents: errors.documents }
          : {},
      );
      setEdited(null);
      if (kind !== "basic") {
        setFiles([]);
        setShowFailure(false);
      }
      request.current = "";
      setEditingVersion(null);
      announceAcademyChange();
      if (kind === "new") router.replace("/owner?state=branch");
      else
        setMessage(
          kind === "basic"
            ? "학원 기본 정보를 저장했어요."
            : "인증 서류를 제출했어요. 심사 결과를 기다려 주세요.",
        );
    } catch {
      setErrors({
        form: "저장하지 못했어요. 입력한 내용으로 다시 시도해 주세요.",
      });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  /** Enter 제출도 포커스된 버튼과 같은 저장 또는 신청을 실행한다. */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter;
    void save(
      fresh
        ? "new"
        : button?.getAttribute("value") === "documents"
          ? "documents"
          : "basic",
    );
  }

  /** 각 필드의 레이블·오류를 연결하고 심사 중인 제출본은 읽기 전용으로 표시한다. */
  function field(key: keyof typeof labels) {
    return (
      <label className="svc-field">
        <span>{labels[key]}</span>
        <input
          type={key === "phone" ? "tel" : "text"}
          aria-label={labels[key]}
          readOnly={pending}
          value={details[key]}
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
        title="학원 등록·인증"
        description={
          fresh
            ? "이 학원의 기본 정보를 입력하고 인증 서류를 제출해 주세요."
            : pending
              ? "이 학원의 기본 정보와 제출한 인증 서류를 확인할 수 있어요."
              : "학원 정보를 확인하고 권한 증빙을 제출해 주세요."
        }
        action={
          <Status
            tone={fresh ? "gray" : status === "approved" ? "green" : "amber"}
          >
            {fresh ? "새 학원" : statusLabel[status]}
          </Status>
        }
      />
      <form
        ref={form}
        className="svc-two-col oa-form"
        noValidate
        onSubmit={onSubmit}
        aria-busy={busy}
      >
        <section className="svc-panel svc-form">
          <h2>학원 기본 정보</h2>
          {editing && (
            <p className="svc-muted">
              입력한 정보는 학원 인증 및 추천 진행에 사용됩니다.
            </p>
          )}
          <div className="svc-field-grid">
            {field("name")}
            {field("registration")}
            <div className="oa-region">
              <b>학원 소재 지역</b>
              {pending ? (
                <p>{details.region || "지역 미설정"}</p>
              ) : (
                <WorkRegionPicker
                  value={details.region}
                  onChange={(region) => change("region", region)}
                  required={fresh}
                  error={errors.region}
                />
              )}
            </div>
            {field("address")}
            {field("phone")}
          </div>
          {!pending && (
            <>
              <label className="svc-check">
                <input
                  type="checkbox"
                  checked={consent}
                  aria-invalid={Boolean(errors.consent)}
                  aria-describedby={
                    errors.consent ? prefix + "consent" : undefined
                  }
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    setErrors({ ...errors, consent: undefined });
                  }}
                />
                입력한 정보가 사실임을 확인합니다.
              </label>
              {errors.consent && (
                <small id={prefix + "consent"} className="svc-field-error">
                  {errors.consent}
                </small>
              )}
            </>
          )}
          {editing && (
            <div className="oa-save">
              <button
                type="submit"
                value="basic"
                className="svc-btn primary"
                disabled={busy}
              >
                변경 내용 저장
              </button>
            </div>
          )}
          {errors.form && (
            <p role="alert" className="svc-field-error">
              {errors.form}
              {editingVersion !== null &&
                editingVersion !== academy.version && (
                  <button
                    type="button"
                    className="svc-btn quiet"
                    onClick={() => {
                      setEdited(null);
                      setFiles([]);
                      setErrors({});
                      setEditingVersion(null);
                      request.current = "";
                      router.refresh();
                    }}
                  >
                    최신 정보 불러오기
                  </button>
                )}
            </p>
          )}
          {message && (
            <p role="status" className="svc-save-feedback">
              {message}
            </p>
          )}
        </section>
        <div className="svc-stack">
          <section className="svc-panel oa-documents">
            <div className="svc-panel-head">
              <h2>인증 서류</h2>
              {!fresh && (
                <Status tone={status === "approved" ? "green" : "amber"}>
                  {statusLabel[status]}
                </Status>
              )}
            </div>
            {fresh && (
              <p className="svc-muted">
                사업자등록증과 운영 권한을 확인할 수 있는 서류를 이 학원에
                제출해 주세요.
              </p>
            )}
            {!fresh && (
              <>
                <FileRound
                  submission={
                    academy.submissions[academy.submissions.length - 1]
                  }
                  round={academy.submissions.length}
                  status={
                    pending
                      ? "검토 대기"
                      : needsReview
                        ? "재제출 필요"
                        : "확인 완료"
                  }
                />
                {academy.submissions.length > 1 && (
                  <details>
                    <summary>이전 제출 내역</summary>
                    {academy.submissions.slice(0, -1).map((s, i) => (
                      <FileRound
                        key={s.requestId}
                        submission={s}
                        round={i + 1}
                        status="이전 제출"
                      />
                    ))}
                  </details>
                )}
              </>
            )}
            {editing && (
              <div className="svc-callout">
                <b>
                  {needsReview ? "보완 요청 항목" : "학원 운영 권한 확인 완료"}
                </b>
                <p>
                  {needsReview
                    ? "사업자등록증의 대표자명과 계정 담당자 정보가 일치하지 않습니다. 위임장 또는 최신 서류를 첨부해 주세요."
                    : "학원 인증이 완료됐어요. 학원 정보가 변경되면 최신 서류로 교체해 주세요."}
                </p>
              </div>
            )}
            {!pending && (
              <>
                {files.length > 0 && (
                  <ul className="oa-files">
                    {files.map((f) => (
                      <li key={f.name}>
                        <FileText size={16} />
                        <strong>{f.name}</strong>
                        <button
                          type="button"
                          aria-label={f.name + " 삭제"}
                          onClick={() =>
                            setFiles(
                              files.filter((item) => item.name !== f.name),
                            )
                          }
                        >
                          <X size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <label className="svc-upload oa-upload">
                  <Plus size={16} />
                  <span>{fresh ? "인증 서류 선택" : "파일 교체하기"}</span>
                  <small>PDF, JPG, PNG · 파일당 최대 10MB</small>
                  <input
                    ref={fileInput}
                    aria-label={fresh ? "인증 서류 선택" : "파일 교체하기"}
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    aria-invalid={Boolean(errors.documents)}
                    aria-describedby={
                      errors.documents || showFailure
                        ? prefix + "upload"
                        : undefined
                    }
                    onChange={(e) => chooseFiles(e.target)}
                  />
                </label>
                {(errors.documents || showFailure) && (
                  <div
                    className="svc-upload-error"
                    role="alert"
                    id={prefix + "upload"}
                  >
                    <b>
                      {showFailure
                        ? "파일 업로드에 실패했어요"
                        : "인증 서류를 확인해 주세요."}
                    </b>
                    <p>
                      {errors.documents ||
                        "네트워크 문제로 파일을 받지 못했습니다. 파일을 다시 선택해 주세요."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowFailure(false);
                        setErrors({ ...errors, documents: undefined });
                        fileInput.current?.click();
                      }}
                    >
                      다시 시도
                    </button>
                  </div>
                )}
                <button
                  type="submit"
                  value="documents"
                  className="svc-btn primary"
                  disabled={busy}
                >
                  {fresh
                    ? "인증 신청"
                    : needsReview
                      ? "보완 서류 제출"
                      : "변경 서류 제출"}
                </button>
              </>
            )}
          </section>
          {!fresh && (
            <section className="svc-panel svc-info">
              <ShieldCheck size={19} />
              <div>
                <b>{pending ? "인증 대기" : "인증 후 가능한 기능"}</b>
                <p>
                  {pending
                    ? "인증이 완료되면 이 학원으로 모집을 시작할 수 있어요."
                    : "학원 인증이 완료되면 공고를 등록하고 익명 강사를 추천받을 수 있어요."}
                </p>
                <ServiceLink href="/owner/jobs/new">
                  구인 초안 먼저 작성 <ArrowRight size={14} />
                </ServiceLink>
              </div>
            </section>
          )}
        </div>
      </form>
    </>
  );
}
