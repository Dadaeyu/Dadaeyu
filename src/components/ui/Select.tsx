"use client";

import dynamic from "next/dynamic";

import { cn } from "./utils";

// 선택 상자가 실제로 그려질 때 받는다. 감싸는 칸의 높이가 정해져 있어 화면이 밀리지 않는다.
const Selector = dynamic(() =>
  import("@astryxdesign/core/Selector").then((module) => module.Selector)
);

export interface SelectOption {
  value: string;
  label: string;
  /** 목록에서 읽을 텍스트가 label 과 다를 때만 지정한다. */
  ariaLabel?: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** 접근성 이름(예: "시작 시각"). 화면에는 보이지 않는다. */
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  hideChevron?: boolean;
}

// Astryx Selector 로 그린다 — 키보드(화살표·Home/End·글자 입력 이동)·스크린리더 안내·
// 모바일 바텀시트 표시를 라이브러리가 맡는다. 겉모습은 호출부 className(다대유 토큰)이 덮어쓴다.
// 열린 목록의 옵션은 role="option" 이라 다대유 자체 화면 읽기(HOVER_SPEAK_SELECTOR)도 닿는다.
export function Select({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder,
  disabled,
  className,
  hideChevron
}: SelectProps) {
  return (
    // Selector 는 className 을 받지 않아, 호출부 모양은 감싸는 칸에 주고 안쪽 버튼이 그 모양을 따른다(globals.css .dadaeyu-select).
    <div
      className={cn(
        "dadaeyu-select border-hairline bg-elevated text-label text-ink h-11 min-w-0 rounded-xl border px-3",
        hideChevron && "dadaeyu-select-no-chevron",
        className
      )}
    >
      <Selector
        label={ariaLabel ?? placeholder ?? "선택"}
        isLabelHidden
        value={value}
        onChange={onChange}
        options={options.map((o) => ({ value: o.value, label: o.label }))}
        placeholder={placeholder}
        isDisabled={disabled}
        size="md"
      />
    </div>
  );
}
