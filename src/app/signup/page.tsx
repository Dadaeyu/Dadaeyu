"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AuthLayout, { AuthPageSkeleton } from "@/components/AuthLayout";
import OAuthButtons, {
  AUTH_INPUT_CLASS,
  AuthLabel,
  AuthLinks,
  AuthMessage,
  AuthSection,
  AuthSubmitButton
} from "@/components/AuthForms";
import NicknameField from "@/components/NicknameField";
import EmailField from "@/components/EmailField";
import { getNicknameSubmitError, isNicknameAvailable } from "@/lib/supabase/member";
import { normalizeEmail } from "@/lib/auth/email";
import {
  getPasswordValidationError,
  isPasswordValid,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULES_HINT
} from "@/lib/auth/password";
import { mapAuthError } from "@/lib/auth/errors";
import ThemePreferencePicker from "@/components/ThemePreferencePicker";
import AccessibilityNeedsPicker from "@/components/AccessibilityNeedsPicker";
import {
  getSafeNextPath,
  signInWithOAuth,
  signUpWithEmail,
  type OAuthProvider
} from "@/lib/auth/actions";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = getSafeNextPath(searchParams.get("next"), "/mypage");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [nicknameCanSubmit, setNicknameCanSubmit] = useState(false);
  const [emailCanSubmit, setEmailCanSubmit] = useState(false);
  const [themes, setThemes] = useState<string[]>([]);
  const [accessNeeds, setAccessNeeds] = useState<string[]>([]);

  const passwordValid = isPasswordValid(password);
  const passwordsMatch = password === passwordConfirm && passwordValid;
  const passwordError = password ? getPasswordValidationError(password) : null;
  const canSubmit = emailCanSubmit && nicknameCanSubmit && passwordsMatch && !loading;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const emailInput = form.elements.namedItem("email") as HTMLInputElement | null;
    const submittedEmail = normalizeEmail(emailInput?.value ?? email);

    if (!submittedEmail) {
      setMessage("이메일을 입력해 주세요.");
      return;
    }
    if (submittedEmail !== email) {
      setEmail(submittedEmail);
    }
    if (!emailCanSubmit) {
      setMessage("이메일 중복 여부를 확인해 주세요.");
      return;
    }

    if (!passwordValid) {
      setMessage(getPasswordValidationError(password) ?? "비밀번호 규칙을 확인해 주세요.");
      return;
    }
    if (password !== passwordConfirm) {
      setMessage("비밀번호가 일치하지 않습니다.");
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const emailRes = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: submittedEmail })
      });
      if (!emailRes.ok) {
        setMessage("이메일 확인에 실패했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }
      const emailData = await emailRes.json();
      if (!emailData.available) {
        setMessage("이미 가입된 이메일입니다.");
        return;
      }

      const trimmedNick = nickname.trim();
      const available = await isNicknameAvailable(trimmedNick);
      const nickError = getNicknameSubmitError(trimmedNick, available);
      if (nickError) {
        setMessage(nickError);
        return;
      }

      const signupResult = await signUpWithEmail(
        submittedEmail,
        password,
        {
          nickname: trimmedNick,
          ...(themes.length > 0 ? { theme_preferences: themes } : {}),
          ...(accessNeeds.length > 0 ? { accessibility_needs: accessNeeds } : {})
        },
        next
      );
      if (signupResult.error) throw signupResult.error;

      const params = new URLSearchParams({ email: submittedEmail });
      router.push(`/signup/check-email?${params.toString()}`);
    } catch (err) {
      setMessage(
        mapAuthError(
          err && typeof err === "object" ? (err as { message?: string; code?: string }) : {}
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: OAuthProvider) => {
    setLoading(true);
    setMessage(null);
    try {
      const { error } = await signInWithOAuth(provider, next);
      if (error) throw error;
    } catch (err) {
      setMessage(
        mapAuthError(
          err && typeof err === "object" ? (err as { message?: string; code?: string }) : {}
        )
      );
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="회원가입"
      hero={
        <>
          다유와 함께
          <br />
          대전 여행을 시작해요
        </>
      }
      subtitle="이메일 인증 후 계정이 활성화됩니다"
    >
      <AuthSection>
        <OAuthButtons disabled={loading} onOAuth={handleOAuth} />
      </AuthSection>

      <form onSubmit={handleSubmit} className="space-y-3">
        <AuthSection title="이메일로 가입" className="space-y-3 [--stagger:1]">
          <div>
            <AuthLabel htmlFor="signup-email">이메일</AuthLabel>
            <EmailField
              id="signup-email"
              value={email}
              onChange={setEmail}
              onCanSubmitChange={setEmailCanSubmit}
              inputClassName={AUTH_INPUT_CLASS}
            />
          </div>

          <div>
            <AuthLabel htmlFor="signup-password">비밀번호</AuthLabel>
            <input
              id="signup-password"
              type="password"
              required
              autoComplete="new-password"
              minLength={PASSWORD_MIN_LENGTH}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8자 이상"
              aria-invalid={Boolean(passwordError)}
              aria-describedby="signup-password-hint"
              className={AUTH_INPUT_CLASS}
            />
            <p
              id="signup-password-hint"
              className={`text-caption mt-1.5 ${passwordError ? "text-red-700" : "text-stone"}`}
            >
              {passwordError ?? PASSWORD_RULES_HINT}
            </p>
          </div>

          <div>
            <AuthLabel htmlFor="signup-password-confirm">비밀번호 확인</AuthLabel>
            <input
              id="signup-password-confirm"
              type="password"
              required
              autoComplete="new-password"
              minLength={PASSWORD_MIN_LENGTH}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder="비밀번호 다시 입력"
              aria-invalid={Boolean(passwordConfirm) && password !== passwordConfirm}
              className={AUTH_INPUT_CLASS}
            />
            {passwordConfirm && password !== passwordConfirm && (
              <p className="text-caption mt-1.5 text-red-700">비밀번호가 일치하지 않습니다.</p>
            )}
          </div>

          <div>
            <AuthLabel htmlFor="signup-nickname">닉네임</AuthLabel>
            <NicknameField
              id="signup-nickname"
              value={nickname}
              onChange={setNickname}
              onCanSubmitChange={setNicknameCanSubmit}
              inputClassName={AUTH_INPUT_CLASS}
            />
          </div>
        </AuthSection>

        <AuthSection className="space-y-6 [--stagger:2]">
          <AccessibilityNeedsPicker
            value={accessNeeds}
            onChange={setAccessNeeds}
            disabled={loading}
          />
          <div className="bg-hairline-soft h-px" aria-hidden="true" />
          <ThemePreferencePicker value={themes} onChange={setThemes} disabled={loading} />
        </AuthSection>

        <AuthSubmitButton disabled={!canSubmit} className="mt-2">
          {loading ? "가입 중..." : "가입하기"}
        </AuthSubmitButton>
      </form>

      {message && <AuthMessage tone="error">{message}</AuthMessage>}

      <AuthLinks variant="signup" />
    </AuthLayout>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <SignupForm />
    </Suspense>
  );
}
