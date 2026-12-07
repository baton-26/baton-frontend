import "server-only";

export const contactError =
  "연락처와 학원명은 양측 동의 후 자동으로 공개됩니다.";

/** 공개 자유 입력에서 식별 정보를 검사한다. 비공개 제외 학원에는 적용하지 않는다. */
export function containsIdentifyingText(
  value: string,
  schoolNames: string[] = [],
) {
  const text = value.normalize("NFKC");
  const compact = text.replace(/\s/g, "").toLowerCase();
  return (
    /(?:\+?82[\s().-]*)?0?\d{1,3}[\s().-]*\d{3,4}[\s().-]*\d{4}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?:\/\/|(?:open\.kakao\.com|카카오톡\s*(?:아이디|ID)|카톡\s*(?:아이디|ID))|[가-힣a-z0-9]{2,}학원/i.test(
      text,
    ) ||
    schoolNames.some((name) => {
      const normalized = name
        .normalize("NFKC")
        .replace(/\s/g, "")
        .toLowerCase();
      return Boolean(normalized) && compact.includes(normalized);
    })
  );
}
