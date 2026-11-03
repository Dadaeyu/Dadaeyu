"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AUTH_INPUT_CLASS, AuthMessage } from "@/components/AuthForms";
import { hasEmailPasswordAuth } from "@/lib/auth/auth-kind";
import { WITHDRAW_CONFIRM_TEXT } from "@/lib/auth/withdraw";

const inputClass = AUTH_INPUT_CLASS;

export function WithdrawAccountPage() {
  const { user, member, signOut } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isEmailUser = hasEmailPasswordAuth(user);
  const canSubmit = isEmailUser
    ? password.length > 0
    : confirmText.trim() === WITHDRAW_CONFIRM_TEXT;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEmailUser ? { password } : { confirmText: confirmText.trim() })
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "탈퇴 처리에 실패했습니다.");
        return;
      }
      await signOut().catch(() => {});
      window.location.replace("/login?notice=withdrawn");
      return;
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg pb-8">
      <div className="mb-3 flex items-center gap-1">
        <Link
          href="/mypage/settings/account"
          aria-label="계정 설정으로 돌아가기"
          className="text-ink hover:bg-elevated pressable focus-visible:ring-ring -ml-2.5 inline-flex h-11 w-11 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </Link>
        <h1 className="text-title text-ink">회원 탈퇴</h1>
      </div>
      <p className="text-body text-steel mb-5 px-1">
        {member?.nickname ? `${member.nickname}님, ` : ""}탈퇴 전에 아래 내용을 꼭 확인해 주세요.
      </p>

      <section
        className="surface-group animate-rise p-5"
        role="note"
        aria-labelledby="withdraw-notice"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-300">
            <TriangleAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="withdraw-notice" className="text-heading text-ink">
            탈퇴 시 안내
          </h2>
        </div>
        <ul className="divide-hairline-soft text-body text-slate mt-3 divide-y">
          <li className="py-3">계정으로 다시 로그인할 수 없습니다.</li>
          <li className="py-3">닉네임·이메일·전화번호 등 개인정보는 삭제(익명화)됩니다.</li>
          <li className="py-3">
            작성하신 게시글·댓글은 커뮤니티에 남으며, 작성자는 「탈퇴한 사용자」으로 표시됩니다.
          </li>
          <li className="py-3">즐겨찾기·좋아요 등 개인 활동 기록은 함께 삭제됩니다.</li>
          <li className="pt-3 font-semibold text-red-700 dark:text-red-400">
            이 작업은 되돌릴 수 없습니다.
          </li>
        </ul>
      </section>

      <form
        onSubmit={handleSubmit}
        className="surface-group animate-rise mt-3 space-y-4 p-5"
        style={{ "--stagger": 1 } as React.CSSProperties}
      >
        {isEmailUser ? (
          <label className="block">
            <span className="text-label text-slate mb-2 block font-semibold">비밀번호 확인</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              placeholder="현재 비밀번호"
              required
            />
          </label>
        ) : (
          <label className="block">
            <span className="text-label text-slate mb-2 block font-semibold">
              확인을 위해{" "}
              <span className="text-red-700 dark:text-red-400">{WITHDRAW_CONFIRM_TEXT}</span> 를
              입력해 주세요
            </span>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className={inputClass}
              placeholder={WITHDRAW_CONFIRM_TEXT}
              autoComplete="off"
              required
            />
          </label>
        )}

        {error ? <AuthMessage tone="error">{error}</AuthMessage> : null}

        <div className="grid grid-cols-[1fr_1.4fr] gap-2 pt-1">
          <Button
            type="button"
            variant="tonal"
            size="xl"
            onClick={() => router.push("/mypage/settings/account")}
            disabled={submitting}
          >
            취소
          </Button>
          <Button type="submit" variant="destructive" size="xl" disabled={!canSubmit || submitting}>
            {submitting ? "처리 중…" : "탈퇴하기"}
          </Button>
        </div>
      </form>
    </div>
  );
}
