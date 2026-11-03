"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { signInWithEmail, updatePassword } from "@/lib/auth/actions";
import { mapAuthError } from "@/lib/auth/errors";
import {
  getPasswordValidationError,
  isPasswordValid,
  PASSWORD_RULES_HINT
} from "@/lib/auth/password";
import { ChevronRight, LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AUTH_INPUT_CLASS, AuthMessage } from "@/components/AuthForms";
import { hasEmailPasswordAuth } from "@/lib/auth/auth-kind";
import { displayEmailFromAuthUser } from "@/lib/auth/display-email";

const inputClass = AUTH_INPUT_CLASS;

export function AccountSection() {
  const { user, member, signOut } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const canChangePassword = useMemo(() => hasEmailPasswordAuth(user), [user]);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) {
      setPasswordError("이메일 정보를 확인할 수 없습니다.");
      return;
    }

    if (!currentPassword) {
      setPasswordError("현재 비밀번호를 입력해 주세요.");
      return;
    }

    const validationError = getPasswordValidationError(newPassword);
    if (validationError) {
      setPasswordError(validationError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("새 비밀번호가 일치하지 않습니다.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError("현재 비밀번호와 다른 새 비밀번호를 입력해 주세요.");
      return;
    }

    setSavingPassword(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    try {
      const { error: verifyError } = await signInWithEmail(user.email, currentPassword);
      if (verifyError) {
        const mapped = mapAuthError(verifyError);
        const looksWrongPassword =
          verifyError.code === "invalid_credentials" ||
          (verifyError.message ?? "").includes("Invalid login credentials");
        setPasswordError(looksWrongPassword ? "현재 비밀번호가 올바르지 않습니다." : mapped);
        return;
      }

      const { error } = await updatePassword(newPassword);
      if (error) {
        setPasswordError(mapAuthError(error));
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("비밀번호가 변경되었습니다.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "비밀번호 변경에 실패했습니다.");
    } finally {
      setSavingPassword(false);
    }
  };

  const canSubmitPassword =
    !!currentPassword &&
    isPasswordValid(newPassword) &&
    newPassword === confirmPassword &&
    currentPassword !== newPassword;

  const rowClass =
    "hover:bg-surface-soft active:bg-surface focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset disabled:opacity-50";

  return (
    <div className="max-w-xl space-y-8">
      <dl className="border-hairline divide-hairline divide-y rounded-2xl border">
        <div className="flex min-h-14 items-center justify-between gap-4 px-4">
          <dt className="text-steel shrink-0 text-sm">이메일</dt>
          <dd className="text-ink min-w-0 truncate text-[15px] font-medium">
            {displayEmailFromAuthUser(user) || "—"}
          </dd>
        </div>
        <div className="flex min-h-14 items-center justify-between gap-4 px-4">
          <dt className="text-steel shrink-0 text-sm">닉네임</dt>
          <dd className="text-ink min-w-0 truncate text-[15px] font-medium">
            {member?.nickname ?? "—"}
          </dd>
        </div>
      </dl>

      <section className="space-y-3" aria-labelledby="account-password">
        <div>
          <h3 id="account-password" className="text-ink text-base font-semibold">
            비밀번호 변경
          </h3>
          {canChangePassword ? (
            <p className="text-stone mt-0.5 text-xs">{PASSWORD_RULES_HINT}</p>
          ) : (
            <p className="text-stone mt-0.5 text-xs break-keep">
              소셜 로그인 계정은 비밀번호를 여기서 바꿀 수 없어요.
            </p>
          )}
        </div>

        {canChangePassword && (
          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3">
            <div>
              <label className="text-ink mb-1.5 block text-sm font-semibold" htmlFor="current-pw">
                현재 비밀번호
              </label>
              <input
                id="current-pw"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
                disabled={savingPassword}
              />
            </div>
            <div>
              <label className="text-ink mb-1.5 block text-sm font-semibold" htmlFor="new-pw">
                새 비밀번호
              </label>
              <input
                id="new-pw"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-invalid={Boolean(newPassword) && !isPasswordValid(newPassword)}
                className={inputClass}
                disabled={savingPassword}
              />
              {newPassword && !isPasswordValid(newPassword) && (
                <p className="mt-1.5 text-xs text-red-700">
                  {getPasswordValidationError(newPassword)}
                </p>
              )}
            </div>
            <div>
              <label className="text-ink mb-1.5 block text-sm font-semibold" htmlFor="confirm-pw">
                새 비밀번호 확인
              </label>
              <input
                id="confirm-pw"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={Boolean(confirmPassword) && newPassword !== confirmPassword}
                className={inputClass}
                disabled={savingPassword}
              />
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="mt-1.5 text-xs text-red-700">비밀번호가 일치하지 않습니다.</p>
              )}
            </div>

            {passwordError && <AuthMessage tone="error">{passwordError}</AuthMessage>}
            {passwordSuccess && <AuthMessage tone="success">{passwordSuccess}</AuthMessage>}

            <Button
              type="submit"
              variant="accent"
              size="lg"
              className="w-full sm:w-auto sm:min-w-40"
              disabled={savingPassword || !canSubmitPassword}
            >
              {savingPassword ? "변경 중…" : "비밀번호 변경"}
            </Button>
          </form>
        )}
      </section>

      <section aria-label="계정 관리" className="space-y-2">
        <ul className="border-hairline divide-hairline divide-y overflow-hidden rounded-2xl border">
          <li>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className={rowClass}
            >
              <LogOut className="text-steel h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="text-ink flex-1 font-medium">
                {signingOut ? "로그아웃 중…" : "로그아웃"}
              </span>
            </button>
          </li>
          <li>
            <Link href="/privacy" className={rowClass}>
              <span className="text-ink flex-1 font-medium">개인정보 처리방침</span>
              <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href="/account-deletion" className={rowClass}>
              <span className="text-ink flex-1 font-medium">탈퇴·계정 삭제 안내</span>
              <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href="/mypage/settings/withdraw" className={rowClass}>
              <span className="flex-1 font-medium text-red-700 dark:text-red-400">회원 탈퇴</span>
              <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </li>
        </ul>
        <p className="text-stone px-1 text-xs leading-5 break-keep">
          탈퇴하면 계정과 개인정보가 익명 처리됩니다. 이메일 가입은 같은 주소로 다시 가입할 수
          있어요.
        </p>
      </section>
    </div>
  );
}
