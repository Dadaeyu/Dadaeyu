"use client";

import { Suspense, useEffect, useState } from "react";

import Link from "next/link";

import { useSearchParams } from "next/navigation";

import { MailCheck } from "lucide-react";
import AuthLayout, { AuthPageSkeleton } from "@/components/AuthLayout";
import { AuthMessage, AuthSection } from "@/components/AuthForms";

import { resendSignupConfirmation } from "@/lib/auth/actions";

import { mapAuthError } from "@/lib/auth/errors";

const RESEND_COOLDOWN_SEC = 5;

function CheckEmailForm() {
  const searchParams = useSearchParams();

  const email = searchParams.get("email") ?? "";

  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const [devLink, setDevLink] = useState<string | null>(null);

  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    const link = sessionStorage.getItem("devConfirmationLink");
    const noticeText = sessionStorage.getItem("devConfirmationNotice");
    sessionStorage.removeItem("devConfirmationLink");
    sessionStorage.removeItem("devConfirmationNotice");
    queueMicrotask(() => {
      if (link) setDevLink(link);
      if (noticeText) setNotice(noticeText);
    });
  }, []);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setTimeout(() => setCooldownSec((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSec]);

  const handleResend = async () => {
    if (!email) {
      setMessage("이메일 정보가 없습니다. 회원가입을 다시 진행해 주세요.");

      return;
    }

    if (cooldownSec > 0) return;

    setLoading(true);

    setMessage(null);

    setNotice(null);

    setDevLink(null);

    try {
      const { data, error } = await resendSignupConfirmation(email);

      if (error) throw error;

      setCooldownSec(RESEND_COOLDOWN_SEC);

      if (data?.devLink) {
        setDevLink(data.devLink);

        setNotice(
          data.message ?? "메일 한도에 걸려 테스트용 링크를 표시합니다. 아래 링크로 인증해 주세요."
        );
      } else {
        setNotice("인증 메일을 다시 보냈습니다.");
      }
    } catch (err) {
      const authErr =
        err && typeof err === "object"
          ? (err as { message?: string; code?: string; retryAfterMs?: number })
          : {};

      if (authErr.code === "resend_cooldown" && authErr.retryAfterMs) {
        setCooldownSec(Math.max(1, Math.ceil(authErr.retryAfterMs / 1000)));
      }

      setMessage(mapAuthError(authErr));
    } finally {
      setLoading(false);
    }
  };

  const buttonLabel = loading
    ? "발송 중..."
    : cooldownSec > 0
      ? `${cooldownSec}초 후 다시 보내기`
      : "인증 메일 다시 보내기";

  return (
    <AuthLayout
      title="이메일을 확인해 주세요"
      subtitle={
        devLink
          ? "메일 대신 아래 링크로 인증을 완료할 수 있습니다"
          : "가입을 완료하려면 메일함의 인증 링크를 눌러 주세요"
      }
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
      <AuthSection>
        <div className="flex items-center gap-3">
          <span className="bg-accent-soft text-accent-soft-foreground flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-subheading text-ink truncate">{email || "입력하신 이메일"}</p>
            <p className="text-label text-stone">
              {devLink ? "아래 링크로 인증할 수 있어요" : "이 주소로 인증 메일을 보냈어요"}
            </p>
          </div>
        </div>

        <ul className="divide-hairline-soft border-hairline-soft text-label text-steel divide-y border-t">
          <li className="py-2.5">메일이 보이지 않으면 스팸함을 확인해 주세요.</li>
          <li className="py-2.5">
            메일 링크를 누른 뒤 「이메일 인증 완료하기」 버튼을 눌러 주세요.
          </li>
          <li className="py-2.5">
            가입한 브라우저와 같은 환경에서 링크를 여는 것이 가장 안정적입니다.
          </li>
          <li className="py-2.5">인증 전에는 로그인할 수 없습니다.</li>
          <li className="py-2.5">
            재발송 버튼은 <span className="tabular">{RESEND_COOLDOWN_SEC}</span>초에 한 번 누를 수
            있습니다.
          </li>
        </ul>

        <button
          type="button"
          onClick={handleResend}
          disabled={loading || !email || cooldownSec > 0}
          className="bg-surface text-ink hover:bg-elevated-pressed pressable tabular flex h-14 w-full items-center justify-center rounded-2xl text-base font-semibold disabled:opacity-50"
        >
          {buttonLabel}
        </button>
      </AuthSection>

      {notice && (
        <AuthMessage tone="success">
          <span className={devLink ? "text-ink" : undefined}>{notice}</span>
        </AuthMessage>
      )}

      {devLink && (
        <AuthSection title="인증 링크" description="메일의 링크가 안 되면 이 버튼을 사용해 주세요.">
          <a
            href={devLink}
            className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable flex h-14 w-full items-center justify-center rounded-2xl text-base font-bold whitespace-nowrap"
          >
            여기를 눌러 가입 완료하기
          </a>
        </AuthSection>
      )}

      {message && <AuthMessage tone="error">{message}</AuthMessage>}
    </AuthLayout>
  );
}

export default function CheckEmailPage() {
  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <CheckEmailForm />
    </Suspense>
  );
}
