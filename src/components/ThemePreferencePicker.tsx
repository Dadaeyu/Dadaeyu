"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { fetchThemePreferenceOptions } from "@/lib/supabase/codes";

type ThemePreferencePickerProps = {
  value: string[];
  onChange: (themes: string[]) => void;
  disabled?: boolean;
  /** 마이페이지 pill 스타일 vs 온보딩/가입 기본 */
  variant?: "pill" | "chip";
  label?: string;
  hint?: string;
  /** 옵션 목록에 없는 기존 저장값도 선택 상태로 표시 */
  showLegacyValues?: boolean;
  /** 선택되지 않은 항목은 새로 선택 불가 (해제만 허용) */
  lockUnselected?: boolean;
};

export default function ThemePreferencePicker({
  value,
  onChange,
  disabled = false,
  variant = "chip",
  label = "선호 테마",
  hint = "선택 사항 · 여러 개 고를 수 있어요",
  showLegacyValues = false,
  lockUnselected = false
}: ThemePreferencePickerProps) {
  const [options, setOptions] = useState<{ code_id: string; code_nm: string }[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchThemePreferenceOptions()
      .then((themes) => {
        if (!cancelled) {
          setOptions(themes);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("테마 목록을 불러오지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const optionNames = new Set(options.map((o) => o.code_nm));
  const legacySelected = showLegacyValues ? value.filter((v) => !optionNames.has(v)) : [];

  const toggle = (name: string) => {
    if (disabled) return;
    if (lockUnselected && !value.includes(name)) return;
    onChange(value.includes(name) ? value.filter((x) => x !== name) : [...value, name]);
  };

  const activeClass =
    variant === "pill"
      ? "bg-accent text-accent-foreground"
      : "bg-accent-soft text-accent-soft-foreground";
  const inactiveClass = "bg-surface text-slate hover:bg-elevated-pressed";
  const chipClass =
    "pressable text-label focus-visible:ring-ring inline-flex min-h-11 items-center gap-1 rounded-full px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50";

  return (
    <div>
      {label && <p className="text-subheading text-ink">{label}</p>}
      {hint && <p className="text-label text-stone mt-0.5 mb-3">{hint}</p>}

      {loading && (
        <div className="flex flex-wrap gap-2" role="status" aria-label="테마 목록 불러오는 중...">
          {[56, 72, 64, 80, 60].map((w, i) => (
            <span key={i} className="skeleton h-11 rounded-full" style={{ width: w }} />
          ))}
        </div>
      )}
      {loadError && (
        <p className="text-label text-red-700" role="alert">
          {loadError}
        </p>
      )}

      {!loading && !loadError && (
        <div className="flex flex-wrap gap-2">
          {options.map(({ code_id, code_nm }) => {
            const on = value.includes(code_nm);
            const isLocked = lockUnselected && !on;
            return (
              <button
                key={code_id}
                type="button"
                disabled={disabled || isLocked}
                aria-pressed={on}
                onClick={() => toggle(code_nm)}
                className={`${chipClass} ${on ? activeClass : inactiveClass}`}
              >
                {on && <Check className="-ml-1 h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
                {code_nm}
              </button>
            );
          })}
          {legacySelected.map((name) => (
            // legacySelected는 항상 이미 선택된 값만 포함
            <button
              key={`legacy-${name}`}
              type="button"
              disabled={disabled}
              aria-pressed={value.includes(name)}
              onClick={() => toggle(name)}
              className={`${chipClass} ${value.includes(name) ? activeClass : inactiveClass}`}
            >
              {value.includes(name) && (
                <Check className="-ml-1 h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              )}
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
