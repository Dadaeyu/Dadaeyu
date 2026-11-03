"use client";

import { useEffect, useState } from "react";
import {
  PreferenceOptionButtons,
  type PreferenceVariant
} from "@/components/PreferenceOptionButtons";
import { fetchThemePreferenceOptions } from "@/lib/supabase/codes";

type ThemePreferencePickerProps = {
  value: string[];
  onChange: (themes: string[]) => void;
  disabled?: boolean;
  /** 마이페이지 pill 스타일 vs 온보딩/가입 기본 */
  variant?: PreferenceVariant;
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
          aria-label="테마 목록 불러오는 중..."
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
          kind="theme"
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
