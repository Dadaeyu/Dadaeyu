"use client";

import { useCallback, useMemo, useState } from "react";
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
import { ChevronRight, FileText, LogOut, ShieldAlert, UserX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AUTH_INPUT_CLASS, AuthMessage } from "@/components/AuthForms";
import { hasEmailPasswordAuth } from "@/lib/auth/auth-kind";
import { displayEmailFromAuthUser } from "@/lib/auth/display-email";
import { useSaveFeedback } from "@/components/screens/mypage-settings/useSaveFeedback";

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
  const clearSuccess = useCallback(() => setPasswordSuccess(null), []);
  const saveToast = useSaveFeedback({
    success: passwordSuccess,
    error: passwordError,
    clearSuccess
  });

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

  // 그룹 카드(p-5) 안 전체 폭 행 — 카드 안 카드 대신 행 + 구분선
  const rowClass =
    "pressable-row focus-visible:ring-ring -mx-5 flex min-h-14 w-[calc(100%+2.5rem)] items-center gap-3.5 px-5 text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset disabled:opacity-50 md:-mx-7 md:w-[calc(100%+3.5rem)] md:px-7";
  const iconTile = "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl";

  return (
    <div className="max-w-xl space-y-8">
      <dl className="bg-surface divide-hairline-soft divide-y rounded-2xl">
        <div className="flex min-h-14 items-center justify-between gap-4 px-4">
          <dt className="text-label text-steel shrink-0">이메일</dt>
          <dd className="text-body text-ink min-w-0 truncate font-semibold">
            {displayEmailFromAuthUser(user) || "—"}
          </dd>
        </div>
        <div className="flex min-h-14 items-center justify-between gap-4 px-4">
          <dt className="text-label text-steel shrink-0">닉네임</dt>
          <dd className="text-body text-ink min-w-0 truncate font-semibold">
            {member?.nickname ?? "—"}
          </dd>
        </div>
      </dl>

      <section className="space-y-3" aria-labelledby="account-password">
        <div>
          <h3 id="account-password" className="text-subheading text-ink">
            비밀번호 변경
          </h3>
          {canChangePassword ? (
            <p className="text-label text-stone mt-0.5">{PASSWORD_RULES_HINT}</p>
          ) : (
            <p className="text-label text-stone mt-0.5 break-keep">
              소셜 로그인 계정은 비밀번호를 여기서 바꿀 수 없어요.
            </p>
          )}
        </div>

        {canChangePassword && (
          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3">
            <div>
              <label
                className="text-label text-slate mb-2 block font-semibold"
                htmlFor="current-pw"
              >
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
              <label className="text-label text-slate mb-2 block font-semibold" htmlFor="new-pw">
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
                <p className="text-caption mt-1.5 text-red-700">
                  {getPasswordValidationError(newPassword)}
                </p>
              )}
            </div>
            <div>
              <label
                className="text-label text-slate mb-2 block font-semibold"
                htmlFor="confirm-pw"
              >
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
                <p className="text-caption mt-1.5 text-red-700">비밀번호가 일치하지 않습니다.</p>
              )}
            </div>

            {passwordError && <AuthMessage tone="error">{passwordError}</AuthMessage>}
            {saveToast}

            <Button
              type="submit"
              variant="accent"
              size="xl"
              className="w-full sm:w-auto sm:min-w-48"
              disabled={savingPassword || !canSubmitPassword}
            >
              {savingPassword ? "변경 중…" : "비밀번호 변경"}
            </Button>
          </form>
        )}
      </section>

      <section aria-label="계정 관리" className="border-hairline-soft space-y-2 border-t pt-2">
        <ul className="divide-hairline-soft divide-y">
          <li>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className={rowClass}
            >
              <span className={`${iconTile} bg-surface text-slate`}>
                <LogOut className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-subheading text-ink flex-1">
                {signingOut ? "로그아웃 중…" : "로그아웃"}
              </span>
            </button>
          </li>
          <li>
            <Link href="/privacy" className={rowClass}>
              <span
                className={`${iconTile} bg-navy-50 text-navy-600 dark:bg-navy-900/50 dark:text-navy-200`}
              >
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-subheading text-ink flex-1">개인정보 처리방침</span>
              <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href="/account-deletion" className={rowClass}>
              <span
                className={`${iconTile} bg-gold-50 text-gold-600 dark:bg-gold-900/40 dark:text-gold-200`}
              >
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-subheading text-ink flex-1">탈퇴·계정 삭제 안내</span>
              <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href="/mypage/settings/withdraw" className={rowClass}>
              <span
                className={`${iconTile} bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-300`}
              >
                <UserX className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-subheading flex-1 text-red-700 dark:text-red-400">
                회원 탈퇴
              </span>
              <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>
          </li>
        </ul>
        <p className="text-caption text-stone break-keep">
          탈퇴하면 계정과 개인정보가 익명 처리됩니다. 이메일 가입은 같은 주소로 다시 가입할 수
          있어요.
        </p>
      </section>
    </div>
  );
}
