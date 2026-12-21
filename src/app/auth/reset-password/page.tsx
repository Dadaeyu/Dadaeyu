"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthLayout, { AuthPageSkeleton } from "@/components/AuthLayout";
import { KeyRound } from "lucide-react";
import {
  AUTH_INPUT_CLASS,
  AuthMessage,
  AuthSection,
  AuthSubmitButton
} from "@/components/AuthForms";
import { updatePassword } from "@/lib/auth/actions";
import { mapAuthError } from "@/lib/auth/errors";
import {
  getPasswordValidationError,
  isPasswordValid,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULES_HINT
} from "@/lib/auth/password";
import { createClient } from "@/lib/supabase/client";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionState, setSessionState] = useState<"checking" | "ready" | "invalid">("checking");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    const establishSession = async () => {
      const code = searchParams.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!cancelled) {
          setSessionState(error ? "invalid" : "ready");
        }
        return;
      }

      const {
        data: { session }
      } = await supabase.auth.getSession();
      if (!cancelled) {
        setSessionState(session ? "ready" : "invalid");
      }
    };

    establishSession();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setSessionState("ready");
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [searchParams]);

  const passwordValid = isPasswordValid(password);
  const passwordsMatch = password === passwordConfirm && passwordValid;
  const passwordError = password ? getPasswordValidationError(password) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      const supabase = createClient();
      const { error } = await updatePassword(password);
      if (error) throw error;
      await supabase.auth.signOut();
      router.push("/login?notice=password_reset");
      router.refresh();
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

  if (sessionState === "checking") {
    return (
      <AuthLayout title="비밀번호 재설정" subtitle="링크를 확인하는 중이에요">
        <AuthSection>
          <div role="status" aria-label="링크 확인 중" className="space-y-2.5">
            <div className="skeleton h-14 rounded-2xl" />
            <div className="skeleton h-14 rounded-2xl" />
          </div>
        </AuthSection>
      </AuthLayout>
    );
  }

  if (sessionState === "invalid") {
    return (
      <AuthLayout title="비밀번호 재설정" subtitle="링크를 확인할 수 없어요">
        <AuthSection className="flex flex-col items-center py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-subheading text-ink">만료되었거나 잘못된 링크예요</p>
            <p className="text-label text-stone mt-1">재설정 메일을 다시 받아 주세요.</p>
          </div>
          <Link
            href="/forgot-password"
            className="bg-accent text-accent-foreground hover:bg-accent-hover pressable flex h-12 items-center justify-center rounded-2xl px-6 text-[0.9375rem] font-semibold"
          >
            다시 요청하기
          </Link>
        </AuthSection>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="새 비밀번호 설정" subtitle={PASSWORD_RULES_HINT}>
      <AuthSection>
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input
            type="password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="새 비밀번호"
            aria-label="새 비밀번호"
            aria-invalid={Boolean(passwordError)}
            className={AUTH_INPUT_CLASS}
          />
          {passwordError && <p className="text-caption px-1 text-red-700">{passwordError}</p>}
          <input
            type="password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            placeholder="새 비밀번호 확인"
            aria-label="새 비밀번호 확인"
            aria-invalid={Boolean(passwordConfirm) && password !== passwordConfirm}
            className={AUTH_INPUT_CLASS}
          />
          {passwordConfirm && password !== passwordConfirm && (
            <p className="text-caption px-1 text-red-700">비밀번호가 일치하지 않습니다.</p>
          )}
          <AuthSubmitButton disabled={loading || !passwordsMatch} className="mt-3">
            {loading ? "변경 중..." : "비밀번호 변경"}
          </AuthSubmitButton>
        </form>
      </AuthSection>
      {message && <AuthMessage tone="error">{message}</AuthMessage>}
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
