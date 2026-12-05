"use client";

import { useId, useRef, useState, type RefObject } from "react";
import { graphemeSegments } from "unicode-segmenter/grapheme";

const NAME_LIMIT = 20;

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

/** 기타 과목명을 입력받고 조합 중인 글자를 보존하면서 완성된 20자까지 폼에 반영한다. */
export function OtherSubjectField({
  inputRef,
  value,
  error,
  onChange,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  error?: string;
  onChange: (text: string) => void;
}) {
  const id = useId();
  const composing = useRef(false);
  const [composition, setComposition] = useState<string | null>(null);

  /** 붙여넣기나 조합 입력이 한도를 넘으면 커서 뒤의 기존 글자는 살리고 삽입분만 줄인다. */
  function updateText(input: HTMLInputElement) {
    const raw = input.value;
    let next = readSubjectName(raw).text;
    if (composing.current) setComposition(raw);
    if (next !== raw) {
      const caret = input.selectionEnd ?? raw.length;
      const suffix = raw.slice(caret);
      const budget = NAME_LIMIT - readSubjectName(suffix).count;
      const prefix = readSubjectName(raw.slice(0, caret), budget).text;
      next = readSubjectName(prefix + suffix).text;
      // 조합이 끝나기 전에 DOM 값을 덮어쓰면 마지막 한글 음절이 분리될 수 있다.
      if (!composing.current) {
        input.value = next;
        input.setSelectionRange(prefix.length, prefix.length);
      }
    }
    onChange(next);
  }

  return (
    <div className={`cf-other-subject${error ? " cf-invalid" : ""}`}>
      <div className="cf-other-heading">
        <label className="cf-label" htmlFor={id}>
          기타 과목명 <span aria-hidden="true">*</span>
        </label>
        <small id={`${id}-count`}>
          {readSubjectName(value).count}/{NAME_LIMIT}자
        </small>
      </div>
      <input
        id={id}
        ref={inputRef}
        type="text"
        required
        autoComplete="off"
        placeholder="예) 로봇 코딩"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-count ${id}-error` : `${id}-count`}
        value={composition ?? value}
        onCompositionStart={(event) => {
          composing.current = true;
          setComposition(event.currentTarget.value);
        }}
        onCompositionEnd={(event) => {
          composing.current = false;
          setComposition(null);
          updateText(event.currentTarget);
        }}
        onChange={(event) => updateText(event.currentTarget)}
      />
      {error && (
        <small id={`${id}-error`} className="cf-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
