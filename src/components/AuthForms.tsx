"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { OAuthProvider } from "@/lib/auth/actions";
import { cn } from "@/components/ui/utils";

/** 인증 화면 공통 입력칸 — 48px, 포커스 시 accent 테두리 + 옅은 링, aria-invalid 시 빨간 테두리. */
export const AUTH_INPUT_CLASS =
  "border-hairline bg-background text-ink placeholder:text-stone h-12 w-full rounded-xl border px-4 text-[15px] transition-colors focus:border-accent focus:ring-4 focus:ring-accent/15 focus:outline-none aria-[invalid=true]:border-red-600 aria-[invalid=true]:focus:ring-red-600/15 disabled:opacity-60";

export function AuthLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-ink mb-1.5 block text-sm font-semibold">
      {children}
    </label>
  );
}

/** 인증 화면 주 행동 버튼 — 48px accent 필. */
export function AuthSubmitButton({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="submit"
      {...props}
      className={cn(
        "bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring focus-visible:ring-offset-background flex h-12 w-full items-center justify-center rounded-xl text-base font-semibold whitespace-nowrap transition-[background-color,transform,opacity] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        className
      )}
    >
      {children}
    </button>
  );
}

/** 오류·완료 안내 한 덩어리. 오류는 role=alert, 완료/안내는 role=status. */
export function AuthMessage({
  tone,
  children
}: {
  tone: "error" | "success";
  children: ReactNode;
}) {
  const isError = tone === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-xl px-3.5 py-3 text-sm leading-5 break-keep",
        isError
          ? "bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-200"
          : "bg-accent-soft text-accent-soft-foreground"
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function KakaoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 3.5c-5.25 0-9.5 3.33-9.5 7.44 0 2.66 1.78 4.99 4.46 6.31l-.91 3.33c-.08.3.26.54.52.37l3.97-2.62c.48.05.96.08 1.46.08 5.25 0 9.5-3.33 9.5-7.47S17.25 3.5 12 3.5Z"
      />
    </svg>
  );
}

function NaverIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="currentColor" d="M15.6 12.8 8.1 2H2v20h6.4V11.2L15.9 22H22V2h-6.4z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.96 10.96 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

// 각 사 브랜드 가이드 색(카카오 #FEE500 / 네이버 #03C75A)은 브랜드 고정값이라 토큰 예외.
const OAUTH_BUTTONS: {
  provider: OAuthProvider;
  label: string;
  className: string;
  icon: ReactNode;
}[] = [
  {
    provider: "kakao",
    label: "카카오로 계속하기",
    className: "bg-[#FEE500] text-[#191600] hover:brightness-95",
    icon: <KakaoIcon />
  },
  {
    provider: "naver",
    label: "네이버로 계속하기",
    // 네이버 그린 #03C75A 위 흰 글자는 2.2:1 — 같은 색상의 짙은 톤 #02883E 로 4.6:1 확보
    className: "bg-[#02883E] text-fixed-white hover:brightness-95",
    icon: <NaverIcon />
  },
  {
    provider: "google",
    label: "Google로 계속하기",
    className: "border-hairline bg-background text-ink hover:bg-surface border",
    icon: <GoogleIcon />
  }
];

interface OAuthButtonsProps {
  disabled?: boolean;
  onOAuth: (provider: OAuthProvider) => void;
}

export default function OAuthButtons({ disabled, onOAuth }: OAuthButtonsProps) {
  return (
    <div className="flex flex-col gap-2">
      {OAUTH_BUTTONS.map(({ provider, label, className, icon }) => (
        <button
          key={provider}
          type="button"
          disabled={disabled}
          onClick={() => onOAuth(provider)}
          className={cn(
            "focus-visible:ring-ring focus-visible:ring-offset-background relative flex h-12 w-full items-center justify-center rounded-xl px-12 text-[15px] font-semibold whitespace-nowrap transition-[filter,background-color,transform] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
            className
          )}
        >
          <span className="absolute left-4 flex h-5 w-5 items-center justify-center">{icon}</span>
          {label}
        </button>
      ))}
    </div>
  );
}

export function AuthDivider({ label = "또는 이메일로" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3" role="separator" aria-label={label}>
      <div className="bg-hairline h-px flex-1" />
      <span className="text-stone text-xs">{label}</span>
      <div className="bg-hairline h-px flex-1" />
    </div>
  );
}

const authLinkClass =
  "text-ink inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline";

export function AuthLinks({ variant }: { variant: "login" | "signup" }) {
  if (variant === "login") {
    return (
      <div className="text-steel flex items-center justify-center gap-1 text-sm">
        <Link href="/forgot-password" className={cn(authLinkClass, "text-steel px-2 font-medium")}>
          비밀번호 찾기
        </Link>
        <span aria-hidden="true" className="bg-hairline h-3 w-px" />
        <span className="px-2">
          계정이 없으신가요?{" "}
          <Link href="/signup" className={authLinkClass}>
            회원가입
          </Link>
        </span>
      </div>
    );
  }

  return (
    <p className="text-steel text-center text-sm">
      이미 계정이 있으신가요?{" "}
      <Link href="/login" className={authLinkClass}>
        로그인
      </Link>
    </p>
  );
}
