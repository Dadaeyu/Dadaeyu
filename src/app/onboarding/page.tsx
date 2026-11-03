"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AuthPageSkeleton } from "@/components/AuthLayout";
import { AUTH_INPUT_CLASS, AuthLabel, AuthMessage, AuthSubmitButton } from "@/components/AuthForms";
import { Mascot } from "@/components/ui/Mascot";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { cn } from "@/components/ui/utils";
import { haptic } from "@/lib/haptics";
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

type StepKey = "nickname" | "profile" | "access" | "themes";

/** 한 화면에 질문 하나 — 제목·보조 문구·대표 아이콘 */
const STEP_COPY: Record<StepKey, { title: string; hint: string; icon?: SymbolIconName }> = {
  nickname: { title: "다유가 뭐라고 불러 드릴까요?", hint: "커뮤니티에서 보이는 이름이에요" },
  profile: {
    title: "나이와 성별을 알려 주세요",
    hint: "비슷한 여행자의 추천을 보여 드릴 때만 써요",
    icon: "handshake"
  },
  access: {
    title: "여행할 때 어떤 도움이 필요하세요?",
    hint: "고른 조건에 맞는 장소부터 보여 드려요 · 여러 개 선택"
  },
  themes: {
    title: "어떤 여행을 좋아하세요?",
    hint: "홈 추천과 코스에 반영돼요 · 여러 개 선택"
  }
};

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
  const [stepIndex, setStepIndex] = useState(0);
  const [checkingNickname, setCheckingNickname] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstStepRenderRef = useRef(true);

  const steps: StepKey[] = skipNickname
    ? ["profile", "access", "themes"]
    : ["nickname", "profile", "access", "themes"];
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeIndex];
  const isLastStep = safeIndex === steps.length - 1;

  // 단계가 바뀌면 새 질문 제목으로 포커스를 옮겨 스크린리더가 바로 읽게 한다.
  useEffect(() => {
    if (firstStepRenderRef.current) {
      firstStepRenderRef.current = false;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [safeIndex]);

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
        setStepIndex(0);
        haptic("error");
        return;
      }
      const available = await isNicknameAvailable(trimmed, user.id);
      const validationError = getNicknameSubmitError(trimmed, available);
      if (validationError) {
        setError(validationError);
        setStepIndex(0);
        haptic("error");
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
      haptic("success");
      // soft router + refreshMember 대기로 「저장 중」에 멈추던 문제 방지.
      // 전체 이동으로 홈(또는 next) 진입 — AuthContext는 다음 페이지에서 다시 로드됨.
      window.location.assign(next);
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다.");
      haptic("error");
      setLoading(false);
    }
  };

  if (authLoading) {
    return <AuthPageSkeleton />;
  }

  const goBack = () => {
    setError(null);
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const goNext = async () => {
    setError(null);
    if (step === "nickname" && user) {
      const trimmed = nickname.trim();
      if (isGeneratedNickname(trimmed)) {
        setError("닉네임을 2자 이상 입력해 주세요.");
        haptic("error");
        return;
      }
      setCheckingNickname(true);
      try {
        const available = await isNicknameAvailable(trimmed, user.id);
        const validationError = getNicknameSubmitError(trimmed, available);
        if (validationError) {
          setError(validationError);
          haptic("error");
          return;
        }
      } finally {
        setCheckingNickname(false);
      }
    }
    setStepIndex((i) => Math.min(steps.length - 1, i + 1));
  };

  const onFormSubmit = (e: React.FormEvent) => {
    if (!isLastStep) {
      // 입력칸에서 Enter 를 눌러도 저장이 아니라 다음 질문으로
      e.preventDefault();
      void goNext();
      return;
    }
    void handleSubmit(e);
  };

  const copy = STEP_COPY[step];
  const optionalStep = step === "access" || step === "themes";
  const primaryDisabled =
    loading || checkingNickname || (step === "nickname" && !nicknameCanSubmit);
  const primaryLabel = isLastStep
    ? loading
      ? "저장 중..."
      : "시작하기"
    : checkingNickname
      ? "확인 중..."
      : step === "access" && accessNeeds.length === 0
        ? "필요 없어요, 다음"
        : "다음";

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-[440px] flex-col pt-1 pb-10 sm:py-10">
      {/* 상단: 뒤로 · 진행 점 · 건너뛰기 */}
      <div className="mb-5 flex h-11 items-center gap-2">
        <div className="w-11 shrink-0">
          {safeIndex > 0 && (
            <button
              type="button"
              onClick={goBack}
              disabled={loading}
              aria-label="이전 질문"
              className="text-ink hover:bg-elevated pressable focus-visible:ring-ring -ml-2.5 inline-flex h-11 w-11 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none"
            >
              <ArrowLeft className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
        <div
          className="flex flex-1 items-center justify-center gap-1.5"
          role="progressbar"
          aria-label="프로필 설정 진행"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={safeIndex + 1}
          aria-valuetext={`${steps.length}단계 중 ${safeIndex + 1}단계`}
        >
          {steps.map((key, i) => (
            <span
              key={key}
              aria-hidden="true"
              className={cn(
                "h-2 rounded-full transition-[width,background-color] duration-300 ease-out",
                i === safeIndex
                  ? "bg-accent w-6"
                  : i < safeIndex
                    ? "bg-accent/45 w-2"
                    : "bg-hairline w-2"
              )}
            />
          ))}
        </div>
        <div className="flex w-11 shrink-0 justify-end">
          {optionalStep && !isLastStep && (
            <button
              type="button"
              onClick={() => setStepIndex((i) => i + 1)}
              className="text-label text-steel hover:text-ink focus-visible:ring-ring -mr-2 min-h-11 rounded-xl px-2 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
            >
              건너뛰기
            </button>
          )}
        </div>
      </div>

      {setupError && (
        <div className="mb-3">
          <AuthMessage tone="error">{setupError}</AuthMessage>
        </div>
      )}

      <form onSubmit={onFormSubmit} className="flex flex-1 flex-col">
        <div key={step} className="animate-rise flex-1">
          <div className="mb-6 px-1">
            {step === "nickname" || (skipNickname && safeIndex === 0) ? (
              <Mascot size={96} float className="mb-3 -ml-1" />
            ) : copy.icon ? (
              <SymbolIcon name={copy.icon} size={56} className="mb-3" />
            ) : null}
            {safeIndex === 0 && (
              <p className="text-label text-accent font-bold">
                반가워요{member?.nickname && skipNickname ? `, ${member.nickname}님` : ""}!
              </p>
            )}
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="text-title text-ink mt-1 break-keep outline-none"
            >
              {copy.title}
            </h1>
            <p className="text-body text-steel mt-1.5 break-keep">{copy.hint}</p>
          </div>

          {step === "nickname" && (
            <div className="surface-group p-5">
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

          {step === "profile" && (
            <div className="surface-group space-y-6 p-5">
              <fieldset>
                <legend className="text-subheading text-ink mb-3">성별</legend>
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
                <legend className="text-subheading text-ink mb-3">나이</legend>
                <div className="grid grid-cols-3 gap-2">
                  {AGES.map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={ageLabel === a}
                      onClick={() => setAgeLabel(a)}
                      className={`pressable text-body focus-visible:ring-ring h-14 rounded-2xl px-2 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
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
            </div>
          )}

          {step === "access" && (
            <AccessibilityNeedsPicker
              value={accessNeeds}
              onChange={setAccessNeeds}
              disabled={loading}
              variant="tile"
              label=""
              hint=""
            />
          )}

          {step === "themes" && (
            <ThemePreferencePicker
              value={themes}
              onChange={setThemes}
              disabled={loading}
              variant="tile"
              label=""
              hint=""
            />
          )}
        </div>

        <div className="mt-6 space-y-3">
          {error && <AuthMessage tone="error">{error}</AuthMessage>}
          {isLastStep ? (
            <AuthSubmitButton disabled={primaryDisabled}>{primaryLabel}</AuthSubmitButton>
          ) : (
            <button
              type="button"
              onClick={() => void goNext()}
              disabled={primaryDisabled}
              className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable focus-visible:ring-ring focus-visible:ring-offset-background flex h-14 w-full items-center justify-center rounded-2xl text-base font-bold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
            >
              {primaryLabel}
            </button>
          )}
        </div>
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
