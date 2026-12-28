"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import type { User, Session } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { callEnsureMember } from "@/lib/auth/actions";
import { fetchMember, fetchUserPreferences } from "@/lib/supabase/member";
import type { DbMember, DbUserPreferences } from "@/lib/supabase/types";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { clearChatSession } from "@/lib/chat/session";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  member: DbMember | null;
  preferences: DbUserPreferences | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshMember: () => Promise<void>;
  /** 접근성 등 일부 필드만 로컬 preferences 캐시에 반영 */
  patchPreferences: (patch: Partial<DbUserPreferences>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const PUBLIC_SUPABASE_CONFIGURED = getPublicSupabaseConfig().isConfigured;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [member, setMember] = useState<DbMember | null>(null);
  const [preferences, setPreferences] = useState<DbUserPreferences | null>(null);
  const [loading, setLoading] = useState(PUBLIC_SUPABASE_CONFIGURED);
  const activeUserIdRef = useRef<string | null>(null);
  const loadGenerationRef = useRef(0);
  /** 앱이 열릴 때 getSession과 INITIAL_SESSION이 같은 회원을 연달아 요청하므로 진행 중인 조회를 함께 쓴다. */
  const pendingLoadRef = useRef<{ userId: string; promise: Promise<void> } | null>(null);
  /** signOut 직후 늦게 도착하는 INITIAL_SESSION/TOKEN_REFRESHED가 user를 다시 심지 못하게 */
  const suppressStaleSessionRef = useRef(false);
  /**
   * 로그아웃 요청이 끝날 때까지는 SIGNED_IN을 포함한 어떤 세션 이벤트도 user를 되살리지 못하게 한다.
   * (초기화가 끝나기 전에 로그아웃을 누르면 Supabase가 초기화 중 쌓아 둔 SIGNED_IN을
   *  signOut 처리보다 먼저 흘려보내, 홈에 이전 사용자 이름이 다시 보이던 문제)
   */
  const signingOutRef = useRef(false);

  const clearAuthState = useCallback(() => {
    activeUserIdRef.current = null;
    loadGenerationRef.current += 1;
    pendingLoadRef.current = null;
    setUser(null);
    setSession(null);
    setMember(null);
    setPreferences(null);
  }, []);

  const loadUserData = useCallback(
    async (userId: string) => {
      const generation = (loadGenerationRef.current += 1);
      activeUserIdRef.current = userId;

      const fetchProfile = () =>
        Promise.all([
          fetchMember(userId).catch(() => null),
          fetchUserPreferences(userId).catch(() => null)
        ]);

      let [m, prefs] = await fetchProfile();
      if (activeUserIdRef.current !== userId || loadGenerationRef.current !== generation) {
        return;
      }
      // 회원 행이나 가입 절차가 덜 끝났을 때만 서버에 보정을 맡긴다. 매번 부르면 첫 화면이 그만큼 늦어진다.
      if (m?.status !== "withdrawn" && (!m || !prefs || !m.onboarding_completed)) {
        await callEnsureMember().catch(() => {});
        [m, prefs] = await fetchProfile();
      }

      if (activeUserIdRef.current !== userId || loadGenerationRef.current !== generation) {
        return;
      }

      if (m?.status === "withdrawn") {
        suppressStaleSessionRef.current = true;
        const supabase = createClient();
        await supabase.auth.signOut().catch(() => {});
        if (activeUserIdRef.current !== userId || loadGenerationRef.current !== generation) {
          return;
        }
        clearAuthState();
        return;
      }

      setMember(m);
      setPreferences(prefs);
    },
    [clearAuthState]
  );

  const loadUserDataOnce = useCallback(
    (userId: string) => {
      const pending = pendingLoadRef.current;
      if (pending?.userId === userId) return pending.promise;
      const promise = loadUserData(userId).finally(() => {
        if (pendingLoadRef.current?.promise === promise) pendingLoadRef.current = null;
      });
      pendingLoadRef.current = { userId, promise };
      return promise;
    },
    [loadUserData]
  );

  const refreshMember = useCallback(async () => {
    if (!user) return;
    await loadUserData(user.id);
  }, [user, loadUserData]);

  const patchPreferences = useCallback((patch: Partial<DbUserPreferences>) => {
    setPreferences((prev) =>
      prev ? { ...prev, ...patch, updated_at: new Date().toISOString() } : prev
    );
  }, []);

  useEffect(() => {
    if (!PUBLIC_SUPABASE_CONFIGURED) return;

    const supabase = createClient();
    const sessionGeneration = loadGenerationRef.current;
    let isActive = true;

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!isActive || loadGenerationRef.current !== sessionGeneration) return;
      if (suppressStaleSessionRef.current && s?.user) return;

      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        loadUserDataOnce(s.user.id).finally(() => setLoading(false));
      } else {
        clearAuthState();
        setLoading(false);
      }
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") clearChatSession();
      if (s?.user) {
        if (signingOutRef.current) return;
        // 의도적 로그아웃 이후에는 실제 SIGNED_IN 전까지 옛 세션을 무시한다.
        if (suppressStaleSessionRef.current && event !== "SIGNED_IN") {
          return;
        }
        suppressStaleSessionRef.current = false;
        setSession(s);
        setUser(s.user);
        loadUserDataOnce(s.user.id).finally(() => setLoading(false));
        return;
      }

      clearAuthState();
      setLoading(false);
    });

    return () => {
      isActive = false;
      subscription.unsubscribe();
    };
  }, [clearAuthState, loadUserDataOnce]);

  const signOut = useCallback(async () => {
    clearChatSession();
    if (!PUBLIC_SUPABASE_CONFIGURED) return;
    suppressStaleSessionRef.current = true;
    signingOutRef.current = true;
    clearAuthState();
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      signingOutRef.current = false;
      // 로그아웃 처리 중 끼어든 세션 이벤트나 회원 정보 응답이 남긴 상태를 한 번 더 비운다.
      clearAuthState();
      setLoading(false);
    }
  }, [clearAuthState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      member,
      preferences,
      loading,
      signOut,
      refreshMember,
      patchPreferences
    }),
    [user, session, member, preferences, loading, signOut, refreshMember, patchPreferences]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

export function useOptionalAuth() {
  return useContext(AuthContext);
}
