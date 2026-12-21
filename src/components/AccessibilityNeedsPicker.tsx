"use client";

import { useEffect, useState } from "react";
import {
  PreferenceOptionButtons,
  type PreferenceVariant
} from "@/components/PreferenceOptionButtons";
import { fetchAccessibilityNeedOptions } from "@/lib/supabase/codes";

type AccessibilityNeedsPickerProps = {
  value: string[];
  onChange: (needs: string[]) => void;
  disabled?: boolean;
  variant?: PreferenceVariant;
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

  return (
    <div>
      {label && <p className="text-subheading text-ink">{label}</p>}
      {hint && <p className="text-label text-stone mt-0.5 mb-3">{hint}</p>}

      {loading && (
        <div
          className={
            variant === "tile" ? "grid grid-cols-2 gap-2.5 sm:grid-cols-3" : "flex flex-wrap gap-2"
          }
          role="status"
          aria-label="접근성 목록 불러오는 중..."
        >
          {[56, 72, 64, 80, 60, 68].map((w, i) =>
            variant === "tile" ? (
              <span key={i} className="skeleton h-[6.75rem] rounded-2xl" />
            ) : (
              <span key={i} className="skeleton h-11 rounded-full" style={{ width: w }} />
            )
          )}
        </div>
      )}
      {loadError && (
        <p className="text-label text-red-700" role="alert">
          {loadError}
        </p>
      )}

      {!loading && !loadError && (
        <PreferenceOptionButtons
          kind="access"
          variant={variant}
          disabled={disabled}
          items={[
            ...options.map((o) => ({ key: o.code_id, codeId: o.code_id, name: o.code_nm })),
            ...legacySelected.map((name) => ({ key: `legacy-${name}`, codeId: null, name }))
          ]}
          isOn={(name) => value.includes(name)}
          isLocked={(name) => lockUnselected && !value.includes(name)}
          onToggle={toggle}
        />
      )}
    </div>
  );
}
