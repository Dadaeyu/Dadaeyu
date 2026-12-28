"use client";

import type { ComponentProps } from "react";
import dynamic from "next/dynamic";
import type { DateInput as AstryxDateInput } from "@astryxdesign/core/DateInput";

import { cn } from "./utils";

// 달력은 용량이 커서 날짜 칸이 실제로 그려질 때 받는다. 감싸는 칸의 높이가 정해져 있어 화면이 밀리지 않는다.
const DateInput = dynamic(() =>
  import("@astryxdesign/core/DateInput").then((module) => module.DateInput)
);

interface DateFieldProps {
  value: string; // yyyy-mm-dd, 없으면 ""
  onChange?: (value: string) => void;
  ariaLabel?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  /** 값만 보여 주고 바꿀 수 없게 한다. */
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
}

type ISODate = NonNullable<ComponentProps<typeof AstryxDateInput>["value"]>;
const isISODate = (v: string | undefined): v is ISODate => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

// Astryx DateInput — 직접 입력(연-월-일 칸)과 달력 선택을 함께 지원하고, 키보드 달력 이동·
// 스크린리더 안내·모바일 달력 시트를 라이브러리가 맡는다. 값 형식은 기존과 같은 yyyy-mm-dd 문자열.
export function DateField({
  value,
  onChange,
  ariaLabel,
  min,
  max,
  disabled,
  readOnly,
  placeholder = "연도-월-일",
  className
}: DateFieldProps) {
  return (
    <div
      className={cn(
        "dadaeyu-date border-hairline bg-elevated text-label text-ink h-11 w-full min-w-0 flex-1 rounded-xl border px-3",
        className
      )}
    >
      <DateInput
        label={ariaLabel ?? "날짜"}
        isLabelHidden
        value={isISODate(value) ? value : undefined}
        onChange={(next) => onChange?.(next ?? "")}
        min={isISODate(min) ? min : undefined}
        max={isISODate(max) ? max : undefined}
        isDisabled={disabled || readOnly}
        placeholder={placeholder}
        size="md"
        // 좁은 칸(시작~종료일 두 칸)에도 들어가게 짧은 꼴로 보여 준다: 2026.11.20
        format={(iso) => iso.replaceAll("-", ".")}
        // 휴대폰에서도 OS 달력 대신 Astryx 바텀시트 달력을 쓴다 — 다대유 화면 읽기가 날짜마다 닿게.
        presentation="adaptive-bottom-sheet"
      />
    </div>
  );
}
