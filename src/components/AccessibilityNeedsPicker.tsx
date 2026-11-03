"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { fetchAccessibilityNeedOptions } from "@/lib/supabase/codes";

type AccessibilityNeedsPickerProps = {
  value: string[];
  onChange: (needs: string[]) => void;
  disabled?: boolean;
  variant?: "pill" | "chip";
  label?: string;
  hint?: string;
  /** 옵션 목록에 없는 기존 저장값도 선택 상태로 표시 */
  showLegacyValues?: boolean;
  lockUnselected?: boolean;
};

export default function AccessibilityNeedsPicker({
  value,
  onChange,
  disabled = false,
  variant = "chip",
  label = "여행 접근성",
  hint = "선택 사항 · 여러 개 고를 수 있어요",
  showLegacyValues = false,
  lockUnselected = false
}: AccessibilityNeedsPickerProps) {
  const [options, setOptions] = useState<{ code_id: string; code_nm: string }[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setLoading(true);
    });
    fetchAccessibilityNeedOptions()
      .then((items) => {
        if (!cancelled) {
          setOptions(items);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("접근성 목록을 불러오지 못했습니다.");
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
        <div className="flex flex-wrap gap-2" role="status" aria-label="접근성 목록 불러오는 중...">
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
