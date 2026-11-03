import Link from "next/link";
import { LegalLinks } from "@/components/legal/LegalLinks";
import type { ReactNode } from "react";
import { Mascot } from "@/components/ui/Mascot";

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** 로그인·가입처럼 첫 만남인 화면 — 다유 캐릭터 히어로로 시작한다. */
  hero?: ReactNode;
}

// 로그인·가입·비밀번호 화면 공통 틀 (v2).
// 회색 캔버스 위 큰 제목 → 흰 그룹 카드(AuthSection)들을 12px 간격으로 쌓는다.
// 로고는 상단 앱 헤더에 이미 있으므로 본문에서 반복하지 않는다.
// hero 가 있으면 제목 자리에 다유 캐릭터 + 인사 문구(브랜드 첫인상)를 둔다.
export default function AuthLayout({ title, subtitle, children, footer, hero }: AuthLayoutProps) {
  return (
    <div className="flex min-h-[calc(100dvh-10rem)] justify-center pt-1 pb-8 sm:items-center sm:py-10">
      <div className="w-full max-w-[440px]">
        {hero ? (
          <div className="animate-rise mb-5 flex items-end gap-2 px-1">
            <div className="min-w-0 flex-1 pb-2">
              <h1 className="text-label text-accent font-bold">{title}</h1>
              <p className="text-title text-ink mt-1.5 break-keep">{hero}</p>
              {subtitle && <p className="text-label text-steel mt-1.5 break-keep">{subtitle}</p>}
            </div>
            <div className="relative shrink-0">
              <span
                aria-hidden="true"
                className="bg-accent-soft absolute inset-x-2 bottom-1 h-6 rounded-[50%] opacity-80 blur-[2px]"
              />
              <Mascot size={116} float className="relative" />
            </div>
          </div>
        ) : (
          <div className="mb-6 px-1">
            <h1 className="text-display text-ink break-keep">{title}</h1>
            {subtitle && <p className="text-body text-steel mt-1.5 break-keep">{subtitle}</p>}
          </div>
        )}

        <div className="space-y-3">{children}</div>

        <div className="mt-8 space-y-2">
          {footer ?? (
            <p className="text-center">
              <Link
                href="/"
                className="text-label text-steel hover:text-ink inline-flex min-h-11 items-center px-2 underline-offset-4 hover:underline"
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

/** Suspense 대기용 — 실제 화면과 같은 자리에 시머 블록. */
export function AuthPageSkeleton() {
  return (
    <div className="flex justify-center pt-3 pb-8 sm:py-10" role="status" aria-label="불러오는 중">
      <div className="w-full max-w-[440px]" aria-hidden="true">
        <div className="mb-6 space-y-2 px-1">
          <div className="skeleton h-9 w-32" />
          <div className="skeleton h-5 w-56" />
        </div>
        <div className="surface-group space-y-2 p-5">
          <div className="skeleton h-14 rounded-2xl" />
          <div className="skeleton h-14 rounded-2xl" />
          <div className="skeleton h-14 rounded-2xl" />
        </div>
        <div className="surface-group mt-3 space-y-2 p-5">
          <div className="skeleton h-14 rounded-2xl" />
          <div className="skeleton h-14 rounded-2xl" />
          <div className="skeleton mt-4 h-14 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
