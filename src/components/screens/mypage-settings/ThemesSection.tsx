"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { updateUserPreferences } from "@/lib/supabase/member";
import ThemePreferencePicker from "@/components/ThemePreferencePicker";
import { Button } from "@/components/ui/Button";
import { AuthMessage } from "@/components/AuthForms";
import { useSaveFeedback } from "@/components/screens/mypage-settings/useSaveFeedback";

type Props = {
  onDirtyChange: (dirty: boolean) => void;
};

export function ThemesSection({ onDirtyChange }: Props) {
  const { user, preferences, refreshMember } = useAuth();
  const [themes, setThemes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const clearSuccess = useCallback(() => setSuccess(null), []);
  const saveToast = useSaveFeedback({ success: success, error: error, clearSuccess });
  const baseline = useRef<string[]>([]);

  useEffect(() => {
    const next = preferences?.theme_preferences ?? [];
    queueMicrotask(() => {
      setThemes(next);
      baseline.current = next;
      onDirtyChange(false);
    });
  }, [preferences, onDirtyChange]);

  const onChange = useCallback(
    (next: string[]) => {
      setThemes(next);
      const same =
        next.length === baseline.current.length &&
        next.every((t) => baseline.current.includes(t)) &&
        baseline.current.every((t) => next.includes(t));
      onDirtyChange(!same);
    },
    [onDirtyChange]
  );

  const save = async () => {
    if (!user) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await updateUserPreferences(user.id, { theme_preferences: themes });
      await refreshMember();
      baseline.current = themes;
      onDirtyChange(false);
      setSuccess("선호 테마가 저장되었습니다.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-5">
      <ThemePreferencePicker
        value={themes}
        onChange={onChange}
        variant="chip"
        showLegacyValues
        label=""
        hint="여러 개 고를 수 있어요"
      />

      {error && <AuthMessage tone="error">{error}</AuthMessage>}
      {saveToast}

      <Button
        type="button"
        variant="accent"
        size="xl"
        className="w-full sm:w-auto sm:min-w-48"
        onClick={() => void save()}
        disabled={saving}
      >
        {saving ? "저장 중…" : "저장"}
      </Button>
    </div>
  );
}
