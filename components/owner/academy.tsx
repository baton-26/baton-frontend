import { useRef, useState } from "react";
import { usePreviewValue, writePreviewValue } from "../preview-storage";
import { ACADEMY_REGION_KEY, resolveWorkRegion } from "../work-regions";
import { WorkRegionPicker } from "../work-region-picker";
import { ArrowRight, FileText, Plus, ShieldCheck } from "lucide-react";
import { ServiceLink, ActionButton, Status, PageHeading } from "./layout";

/** 학원 정보를 편집하고 인증 서류 선택과 제출 상태를 미리 본다. */
export function AcademyScreen({ state }: { state?: string }) {
  const basicForm = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState("");
  const savedRegion = usePreviewValue(ACADEMY_REGION_KEY);
  const [editedRegion, setEditedRegion] = useState<string | null>(null);
  const region = editedRegion ?? resolveWorkRegion(savedRegion ?? "").full;
  const [filename, setFilename] = useState("");
  const [fileError, setFileError] = useState("");
  /** 학원 정보 입력을 확인하고 현재 화면에서 저장 결과를 보여 준다. */
  function saveBasic() {
    if (!basicForm.current?.reportValidity()) return;
    try {
      writePreviewValue(ACADEMY_REGION_KEY, region || null);
      setMessage("이 브라우저에 학원 기본 지역을 저장했어요.");
    } catch {
      setMessage("지역을 저장하지 못했어요. 다시 시도해 주세요.");
    }
  }
  const needsReview = state === "upload-error";
  const [uploadState, setUploadState] = useState(
    state === "upload-error" ? "error" : "ready",
  );
  return (
    <>
      <PageHeading
        eyebrow="학원 정보"
        title="학원 등록·인증"
        description="학원 정보를 확인하고 권한 증빙을 제출해 주세요."
        action={
          <Status tone={needsReview ? "amber" : "green"}>
            {needsReview ? "보완 요청" : "인증 완료"}
          </Status>
        }
      />
      <div className="svc-two-col">
        <form
          className="svc-panel svc-form"
          ref={basicForm}
          onSubmit={(event) => {
            event.preventDefault();
            saveBasic();
          }}
          onChange={() => setMessage("")}
        >
          <h2>학원 기본 정보</h2>
          <p className="svc-muted">
            입력한 정보는 학원 인증 및 제안 진행에 사용됩니다.
          </p>
          <div className="svc-field-grid">
            <Field label="학원명" value="한길학원" />
            <Field label="사업자등록번호" value="000-00-00000" />
            <Field label="학원 주소" value="경북 구미시 인동중앙로 32, 3층" />
            <Field label="담당자 연락처" value="010-0000-0001" />
          </div>
          <div className="svc-field">
            <b>학원 기본 지역</b>
            <WorkRegionPicker
              required={false}
              value={region}
              onChange={(value) => {
                setEditedRegion(value);
                setMessage("");
              }}
            />
            <small>새 공고의 근무 지역에 자동으로 입력돼요.</small>
          </div>
          <label className="svc-check">
            <input type="checkbox" required defaultChecked /> 입력한 정보가
            사실임을 확인합니다.
          </label>
          <div className="svc-actions">
            <ActionButton kind="quiet" onClick={saveBasic}>
              저장
            </ActionButton>
            <ActionButton onClick={saveBasic}>변경 내용 저장</ActionButton>
          </div>
          {message && (
            <p role="status" className="svc-save-feedback">
              {message}
            </p>
          )}
        </form>
        <div className="svc-stack">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <h2>인증 서류</h2>
              <Status tone={needsReview ? "amber" : "green"}>
                {needsReview ? "보완 요청" : "인증 완료"}
              </Status>
            </div>
            <div className="svc-review">
              <div className="svc-review-icon">
                <FileText size={19} />
              </div>
              <div>
                <b>사업자등록증.pdf</b>
                <small>2026.11.28 제출 · 검토 완료</small>
              </div>
              <Status tone={needsReview ? "amber" : "green"}>
                {needsReview ? "재제출 필요" : "확인 완료"}
              </Status>
            </div>
            <div className="svc-callout">
              <b>
                {needsReview ? "보완 요청 항목" : "학원 운영 권한 확인 완료"}
              </b>
              <p>
                {needsReview
                  ? "사업자등록증의 대표자명과 계정 담당자 정보가 일치하지 않습니다. 위임장 또는 최신 서류를 첨부해 주세요."
                  : "2026년 11월 30일 인증이 완료됐어요. 학원 정보가 변경되면 최신 서류로 교체해 주세요."}
              </p>
            </div>
            <label className="svc-upload">
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (
                    !/\.(pdf|png|jpe?g)$/i.test(file.name) ||
                    file.size > 10 * 1024 * 1024
                  ) {
                    setFilename("");
                    setFileError(
                      "PDF, JPG, PNG 형식의 10MB 이하 파일을 선택해 주세요.",
                    );
                    setUploadState("error");
                    return;
                  }
                  setFilename(file.name);
                  setFileError("");
                  setUploadState("ready");
                }}
              />
              <Plus size={17} /> 파일 교체하기{" "}
              <small>PDF, JPG, PNG · 최대 10MB</small>
            </label>
            {uploadState === "error" && (
              <div className="svc-upload-error" role="alert">
                <b>파일 업로드에 실패했어요</b>
                <p>
                  {fileError ||
                    "네트워크 문제로 파일을 받지 못했습니다. 파일을 다시 선택해 주세요."}
                </p>
                <button type="button" onClick={() => setUploadState("retry")}>
                  다시 시도
                </button>
              </div>
            )}
            {uploadState === "retry" && (
              <p className="svc-upload-hint" role="status">
                교체할 파일을 선택하면 업로드를 다시 시도합니다.
              </p>
            )}
            {uploadState === "ready" && (
              <p className="svc-upload-hint" role="status">
                {filename ||
                  "PDF, JPG 또는 PNG 파일을 선택해 교체할 수 있습니다."}
              </p>
            )}
            <ActionButton
              onClick={() => {
                if (filename) setUploadState("submitted");
                else {
                  setFileError("제출할 파일을 먼저 선택해 주세요.");
                  setUploadState("error");
                }
              }}
            >
              {needsReview ? "보완 서류 제출" : "변경 서류 제출"}
            </ActionButton>
            {uploadState === "submitted" && (
              <p className="svc-save-feedback" role="status">
                제출 상태를 업데이트했습니다. (화면 시안)
              </p>
            )}
          </section>
          <section className="svc-panel svc-info">
            <ShieldCheck size={19} />
            <div>
              <b>인증 후 가능한 기능</b>
              <p>
                학원 인증이 완료되면 익명 후보 확인과 비공개 제안을 보낼 수
                있어요.
              </p>
              <ServiceLink href="/owner/jobs/new">
                구인 초안 먼저 작성 <ArrowRight size={14} />
              </ServiceLink>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
/** Render a labeled input with an accessible inline error when validation needs attention. */
function Field({
  label,
  value,
  placeholder,
  error,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  error?: string;
}) {
  const required = label.includes("*");
  const fieldId = "field-" + label.replace(/[\s*]+/g, "-");
  return (
    <label className="svc-field" htmlFor={fieldId}>
      <span>{label}</span>
      <input
        id={fieldId}
        defaultValue={value}
        placeholder={placeholder}
        required={required}
        aria-required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? fieldId + "-error" : undefined}
      />
      {error && (
        <small className="svc-field-error" id={fieldId + "-error"}>
          {error}
        </small>
      )}
    </label>
  );
}
