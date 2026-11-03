"use client";

import { useEffect, useState } from "react";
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
      ? "border border-accent bg-accent text-accent-foreground"
      : "border border-accent bg-accent-soft text-accent-soft-foreground";
  const inactiveClass =
    "border-hairline bg-background text-steel hover:border-steel/40 hover:text-ink border";

  return (
    <div>
      {label && <p className="text-ink mb-1 text-sm font-semibold">{label}</p>}
      {hint && <p className="text-stone mb-2.5 text-xs">{hint}</p>}

      {loading && (
        <div
          className="flex animate-pulse flex-wrap gap-2"
          role="status"
          aria-label="접근성 목록 불러오는 중..."
        >
          {[56, 72, 64, 80, 60].map((w, i) => (
            <span key={i} className="bg-surface h-10 rounded-full" style={{ width: w }} />
          ))}
        </div>
      )}
      {loadError && (
        <p className="text-xs text-red-700" role="alert">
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
                className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${
                  on ? activeClass : inactiveClass
                }`}
              >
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
              className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${
                value.includes(name) ? activeClass : inactiveClass
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
