"use client";

import { useEffect, useId } from "react";
import { useEmailAvailability, type EmailAvailabilityStatus } from "@/hooks/useEmailAvailability";

const STATUS_MESSAGES: Partial<Record<EmailAvailabilityStatus, string>> = {
  checking: "확인 중...",
  available: "사용 가능한 이메일입니다.",
  taken: "이미 가입된 이메일입니다.",
  invalid: "올바른 이메일 주소를 입력해 주세요."
};

interface EmailFieldProps {
  value: string;
  onChange: (value: string) => void;
  onCanSubmitChange?: (canSubmit: boolean) => void;
  required?: boolean;
  name?: string;
  autoComplete?: string;
  placeholder?: string;
  inputClassName?: string;
  /** <label htmlFor> 연결용 */
  id?: string;
}

export default function EmailField({
  value,
  onChange,
  onCanSubmitChange,
  required = true,
  name = "email",
  autoComplete = "email",
  placeholder = "example@email.com",
  id,
  inputClassName = "bg-surface text-ink placeholder:text-stone h-14 w-full rounded-2xl border-2 border-transparent px-4 text-base font-medium transition-[background-color,border-color] focus:border-accent focus:bg-elevated focus:outline-none aria-[invalid=true]:border-red-600"
}: EmailFieldProps) {
  const statusId = useId();
  const { status, canSubmit } = useEmailAvailability(value);

  useEffect(() => {
    onCanSubmitChange?.(canSubmit);
  }, [canSubmit, onCanSubmitChange]);

  const message = STATUS_MESSAGES[status];
  const messageColor =
    status === "available"
      ? "text-accent-soft-foreground"
      : status === "taken" || status === "invalid"
        ? "text-red-700"
        : "text-stone";

  return (
    <div>
      <input
        type="email"
        name={name}
        required={required}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onInput={(e) => onChange(e.currentTarget.value)}
        placeholder={placeholder}
        id={id}
        aria-invalid={status === "taken" || status === "invalid"}
        aria-describedby={statusId}
        className={inputClassName}
      />
      <p
        id={statusId}
        aria-live="polite"
        className={`text-caption mt-1.5 min-h-[1rem] ${message ? messageColor : "invisible"}`}
      >
        {message ?? "\u00a0"}
      </p>
    </div>
  );
}
