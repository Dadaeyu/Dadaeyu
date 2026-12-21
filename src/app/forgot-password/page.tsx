"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import AuthLayout, { AuthPageSkeleton } from "@/components/AuthLayout";
import {
  AUTH_INPUT_CLASS,
  AuthLabel,
  AuthMessage,
  AuthSection,
  AuthSubmitButton
} from "@/components/AuthForms";
import { resetPasswordForEmail } from "@/lib/auth/actions";
import { mapAuthError } from "@/lib/auth/errors";

function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const emailInput = form.elements.namedItem("email") as HTMLInputElement | null;
    const submittedEmail = (emailInput?.value ?? email).trim();

    setLoading(true);
    setMessage(null);

    try {
      const { error } = await resetPasswordForEmail(submittedEmail);
      if (error) throw error;
      setSuccess(true);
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

  return (
    <AuthLayout
      title="비밀번호 찾기"
      subtitle="가입한 이메일로 재설정 링크를 보내 드려요"
      footer={
        <p className="text-center">
          <Link
            href="/login"
            className="text-label text-ink inline-flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline"
          >
            로그인으로 돌아가기
          </Link>
        </p>
      }
    >
      {success ? (
        <AuthMessage tone="success">
          등록된 이메일이면 재설정 링크를 보냈습니다. 메일함을 확인해 주세요.
        </AuthMessage>
      ) : (
        <AuthSection>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <AuthLabel htmlFor="forgot-email">이메일</AuthLabel>
              <input
                id="forgot-email"
                type="email"
                name="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onInput={(e) => setEmail(e.currentTarget.value)}
                placeholder="example@email.com"
                className={AUTH_INPUT_CLASS}
              />
            </div>
            <AuthSubmitButton disabled={loading}>
              {loading ? "전송 중..." : "재설정 링크 보내기"}
            </AuthSubmitButton>
            {message && <AuthMessage tone="error">{message}</AuthMessage>}
          </form>
        </AuthSection>
      )}
    </AuthLayout>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
