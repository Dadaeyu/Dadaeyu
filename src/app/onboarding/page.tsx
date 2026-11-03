"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AuthPageSkeleton } from "@/components/AuthLayout";
import {
  AUTH_INPUT_CLASS,
  AuthLabel,
  AuthMessage,
  AuthSection,
  AuthSubmitButton
} from "@/components/AuthForms";
import NicknameField from "@/components/NicknameField";
import {
  getNicknameSubmitError,
  isNicknameAvailable,
  updateMember,
  updateUserPreferences
} from "@/lib/supabase/member";
import ThemePreferencePicker from "@/components/ThemePreferencePicker";
import AccessibilityNeedsPicker from "@/components/AccessibilityNeedsPicker";
import { getSafeNextPath, hasEmailPasswordAuth } from "@/lib/auth/actions";
import { isGeneratedNickname, suggestedNicknameFromAuthUser } from "@/lib/auth/display-nickname";
import { AGE_GROUP_UI_OPTIONS, ageGroupFromLabel, genderFromLabel } from "@/lib/supabase/types";

const GENDERS = ["남성", "여성", "비공개"] as const;
const AGES = AGE_GROUP_UI_OPTIONS;

function OnboardingForm() {
  const searchParams = useSearchParams();
  const next = getSafeNextPath(searchParams.get("next"), "/");
  const { user, member, preferences, refreshMember, loading: authLoading } = useAuth();

  const skipNickname = hasEmailPasswordAuth(user);

  const [nickname, setNickname] = useState("");
  const [genderLabel, setGenderLabel] = useState<(typeof GENDERS)[number]>("비공개");
  const [ageLabel, setAgeLabel] = useState<(typeof AGES)[number]>("비공개");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nicknameCanSubmit, setNicknameCanSubmit] = useState(skipNickname);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [themes, setThemes] = useState<string[]>([]);
  const [accessNeeds, setAccessNeeds] = useState<string[]>([]);

  const suggestedNickname = user ? suggestedNicknameFromAuthUser(user) : "";

  useEffect(() => {
    const fromMember =
      member?.nickname && !isGeneratedNickname(member.nickname) ? member.nickname.trim() : "";
    const next = fromMember || suggestedNickname;
    queueMicrotask(() => {
      setNickname(next);
      setSetupError(null);
    });
  }, [member?.nickname, suggestedNickname]);

  useEffect(() => {
    if (!preferences?.theme_preferences?.length) return;
    const savedThemes = preferences.theme_preferences;
    queueMicrotask(() => setThemes(savedThemes));
  }, [preferences?.theme_preferences]);

  useEffect(() => {
    if (preferences?.accessibility_needs?.length) {
      queueMicrotask(() => setAccessNeeds(preferences.accessibility_needs));
    }
  }, [preferences?.accessibility_needs]);

  useEffect(() => {
    if (authLoading || !user || member) return;

    fetch("/api/auth/ensure-member", { method: "POST" })
      .then(async (res) => {
        if (res.ok) {
          await refreshMember();
          return;
        }
        setSetupError("프로필을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
      })
      .catch(() => {
        setSetupError("프로필을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
      });
  }, [authLoading, user, member, refreshMember]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmed = skipNickname ? (member?.nickname ?? nickname.trim()) : nickname.trim();

    if (!skipNickname) {
      if (isGeneratedNickname(trimmed)) {
        setError("닉네임을 2자 이상 입력해 주세요.");
        return;
      }
      const available = await isNicknameAvailable(trimmed, user.id);
      const validationError = getNicknameSubmitError(trimmed, available);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      if (themes.length > 0 || accessNeeds.length > 0) {
        await updateUserPreferences(user.id, {
          ...(themes.length > 0 ? { theme_preferences: themes } : {}),
          ...(accessNeeds.length > 0 ? { accessibility_needs: accessNeeds } : {})
        });
      }

      const patch: Parameters<typeof updateMember>[1] = {
        gender: genderFromLabel(genderLabel),
        age_group: ageGroupFromLabel(ageLabel),
        onboarding_completed: true
      };
      if (!skipNickname) {
        patch.nickname = trimmed;
      }

      await updateMember(user.id, patch);
      // soft router + refreshMember 대기로 「저장 중」에 멈추던 문제 방지.
      // 전체 이동으로 홈(또는 next) 진입 — AuthContext는 다음 페이지에서 다시 로드됨.
      window.location.assign(next);
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다.");
      setLoading(false);
    }
  };

  if (authLoading) {
    return <AuthPageSkeleton />;
  }

  return (
    <div className="mx-auto max-w-[440px] pt-3 pb-10 sm:py-10">
      <div className="mb-6 px-1">
        <p className="text-label text-accent font-semibold">거의 다 됐어요</p>
        <h1 className="text-display text-ink mt-1 break-keep">프로필 설정</h1>
        <p className="text-body text-steel mt-1.5 break-keep">
          {skipNickname
            ? "맞춤 추천을 위해 성별과 나이를 선택해 주세요."
            : "맞춤 추천을 위해 기본 정보를 입력해 주세요."}
        </p>
      </div>

      {setupError && (
        <div className="mb-3">
          <AuthMessage tone="error">{setupError}</AuthMessage>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <AuthSection title="기본 정보" className="space-y-5">
          {skipNickname ? (
            <div className="bg-surface flex min-h-14 items-center justify-between rounded-2xl px-4">
              <span className="text-label text-steel">닉네임</span>
              <span className="text-subheading text-ink">{member?.nickname}</span>
            </div>
          ) : (
            <div>
              <AuthLabel htmlFor="onboarding-nickname">닉네임</AuthLabel>
              <NicknameField
                id="onboarding-nickname"
                value={nickname}
                onChange={setNickname}
                userId={user?.id}
                initialNickname={member?.nickname}
                onCanSubmitChange={setNicknameCanSubmit}
                inputClassName={AUTH_INPUT_CLASS}
              />
            </div>
          )}

          <fieldset>
            <legend className="text-label text-slate mb-2 font-semibold">성별</legend>
            <div className="bg-surface grid grid-cols-3 gap-1 rounded-2xl p-1">
              {GENDERS.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={genderLabel === g}
                  onClick={() => setGenderLabel(g)}
                  className={`text-body focus-visible:ring-ring h-12 rounded-xl font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] focus-visible:ring-2 focus-visible:outline-none ${
                    genderLabel === g
                      ? "bg-elevated text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
                      : "text-steel hover:text-ink"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-label text-slate mb-2 font-semibold">나이</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {AGES.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={ageLabel === a}
                  onClick={() => setAgeLabel(a)}
                  className={`pressable text-body focus-visible:ring-ring h-12 rounded-xl px-2 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
                    ageLabel === a
                      ? "bg-accent-soft text-accent-soft-foreground ring-accent ring-2 ring-inset"
                      : "bg-surface text-slate hover:bg-elevated-pressed"
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </fieldset>
        </AuthSection>

        <AuthSection className="space-y-6 [--stagger:1]">
          <AccessibilityNeedsPicker
            value={accessNeeds}
            onChange={setAccessNeeds}
            disabled={loading}
          />
          <div className="bg-hairline-soft h-px" aria-hidden="true" />
          <ThemePreferencePicker value={themes} onChange={setThemes} disabled={loading} />
        </AuthSection>

        {error && <AuthMessage tone="error">{error}</AuthMessage>}

        <AuthSubmitButton
          disabled={loading || (!skipNickname && !nicknameCanSubmit)}
          className="mt-2"
        >
          {loading ? "저장 중..." : "시작하기"}
        </AuthSubmitButton>
      </form>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <OnboardingForm />
    </Suspense>
  );
}
