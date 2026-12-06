import { graphemeSegments } from "unicode-segmenter/grapheme";

export const NAME_LIMIT = 20;

/** 한 줄의 과목명을 화면에 보이는 글자 단위로 자르고 실제 글자 수도 함께 돌려준다. */
export function readSubjectName(value: string, limit = NAME_LIMIT) {
  const line = value.replace(/[\r\n]+/g, " ");
  let count = 0;
  for (const { index } of graphemeSegments(line)) {
    if (count === limit) return { text: line.slice(0, index), count };
    count += 1;
  }
  return { text: line, count };
}
