import Link from "next/link";
import { LegalLinks } from "@/components/legal/LegalLinks";
import type { ReactNode } from "react";

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

// 로그인·가입·비밀번호 화면 공통 틀.
// 로고는 상단 앱 헤더에 이미 있으므로 본문에서 반복하지 않는다.
// 모바일은 테두리 없는 평면, 넓은 화면에서만 hairline 패널 하나로 감싼다(카드 안 카드 금지).
export default function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-[calc(100dvh-10rem)] justify-center pt-2 pb-8 sm:items-center sm:py-10">
      <div className="w-full max-w-[420px]">
        <div className="sm:border-hairline sm:bg-background sm:rounded-2xl sm:border sm:p-8">
          <div className="mb-6">
            <h1 className="text-ink text-[22px] leading-tight font-bold tracking-[-0.02em] break-keep">
              {title}
            </h1>
            {subtitle && (
              <p className="text-steel mt-1.5 text-sm leading-5 break-keep">{subtitle}</p>
            )}
          </div>

          <div className="space-y-5">{children}</div>
        </div>

        <div className="mt-6 space-y-3">
          {footer ?? (
            <p className="text-center text-sm">
              <Link
                href="/"
                className="text-steel hover:text-ink inline-flex min-h-11 items-center px-2 underline-offset-4 hover:underline"
              >
                로그인 없이 둘러보기
              </Link>
            </p>
          )}
          <LegalLinks />
        </div>
      </div>
    </div>
  );
}

/** Suspense 대기용 — 실제 화면과 같은 자리에 회색 블록. */
export function AuthPageSkeleton() {
  return (
    <div className="flex justify-center pt-2 pb-8 sm:py-10" role="status" aria-label="불러오는 중">
      <div className="w-full max-w-[420px] animate-pulse space-y-3">
        <div className="bg-surface mb-6 h-7 w-28 rounded-lg" />
        <div className="bg-surface h-12 rounded-xl" />
        <div className="bg-surface h-12 rounded-xl" />
        <div className="bg-surface h-12 rounded-xl" />
        <div className="bg-surface mt-8 h-12 rounded-xl" />
        <div className="bg-surface h-12 rounded-xl" />
      </div>
    </div>
  );
}
