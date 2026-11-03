"use client";

import { useEffect, useId } from "react";
import {
  useNicknameAvailability,
  type NicknameAvailabilityStatus
} from "@/hooks/useNicknameAvailability";

const STATUS_MESSAGES: Partial<Record<NicknameAvailabilityStatus, string>> = {
  checking: "확인 중...",
  available: "사용 가능한 닉네임입니다.",
  taken: "이미 사용 중인 닉네임입니다.",
  invalid: "닉네임을 2자 이상 입력해 주세요."
};

interface NicknameFieldProps {
  value: string;
  onChange: (value: string) => void;
  userId?: string;
  initialNickname?: string;
  onCanSubmitChange?: (canSubmit: boolean) => void;
  required?: boolean;
  inputClassName?: string;
  /** <label htmlFor> 연결용 */
  id?: string;
}

export default function NicknameField({
  value,
  onChange,
  userId,
  initialNickname,
  onCanSubmitChange,
  required = true,
  id,
  inputClassName = "border-hairline bg-background text-ink placeholder:text-stone h-11 w-full rounded-xl border px-4 text-[15px] transition-colors focus:border-accent focus:ring-4 focus:ring-accent/15 focus:outline-none aria-[invalid=true]:border-red-600"
}: NicknameFieldProps) {
  const statusId = useId();
  const { status, canSubmit } = useNicknameAvailability(value, userId, initialNickname);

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
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        id={id}
        aria-invalid={status === "taken" || status === "invalid"}
        aria-describedby={statusId}
        className={inputClassName}
      />
      <p
        id={statusId}
        aria-live="polite"
        className={`mt-1.5 min-h-[1rem] text-xs ${message ? messageColor : "invisible"}`}
      >
        {message ?? "\u00a0"}
      </p>
    </div>
  );
}
