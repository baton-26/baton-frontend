/** 검토용 동의 문서 키. 현행 서버의 약관 코드와 혼용하지 않는다. */
export const consentLabels = {
  age: "만 19세 이상입니다.",
  terms: "서비스 이용약관 동의",
  collection: "개인정보 수집·이용 동의",
  marketing: "마케팅 목적 개인정보 이용 동의",
  email: "광고성 정보 이메일 수신 동의",
} as const;

/** 체크 가능한 항목만 허용한다. 처리방침은 안내 문서다. */
export type ConsentKey = keyof typeof consentLabels;
/** 연령 확인에는 별도로 읽을 문서가 없다. */
export type DocumentKey = Exclude<ConsentKey, "age"> | "privacy";

export const required = ["age", "terms", "collection"] as const;
export const optional = ["marketing", "email"] as const;
export const choices = [...required, ...optional];
export const changedExample = ["terms", "collection"] as const;

/** 명시적으로 변경한 항목만 반영한다. 재확인 때에도 나머지 선택을 보존한다. */
export function setChoices(
  selected: ReadonlySet<ConsentKey>,
  keys: readonly ConsentKey[],
  checked: boolean,
) {
  const next = new Set(selected);
  for (const key of keys) {
    if (checked) next.add(key);
    else next.delete(key);
  }
  return next;
}

/** 부분 선택 상태와 개별 필수 오류는 선택에서 매번 계산한다. */
export function selectionState(selected: ReadonlySet<ConsentKey>) {
  return {
    all: choices.every((key) => selected.has(key)),
    some: selected.size > 0 && selected.size < choices.length,
    missing: required.filter((key) => !selected.has(key)),
  };
}
