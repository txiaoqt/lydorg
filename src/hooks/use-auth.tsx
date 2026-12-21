import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  readAdminSession,
  type SeededAdminUser,
  writeAdminSession,
  ADMIN_SESSION_STORAGE_KEY,
  ADMIN_SESSION_CHANGE_EVENT,
  ADMIN_LAST_ACTIVITY_STORAGE_KEY,
  recordAdminActivity,
  isSessionExpiredDueToInactivity,
  readAdminLastActivity,
  updateAdminSessionExpiry,
  expireAdminSession,
  ADMIN_SESSION_EXPIRED_EVENT,
} from "@/lib/admin-auth";
import { ADMIN_SETTINGS_CHANGE_EVENT } from "@/lib/admin-system-settings";
import { toast } from "@/hooks/use-toast";
import { getAdminPermissionContextInSupabase } from "@/lib/lydo-connect-supabase";
import { getAuthCallbackUrl } from "@/lib/auth-redirect";
import { IS_LOCAL_ADMIN_DEMO_ALLOWED, IS_USER_SURFACE } from "@/lib/deployment-surface";
import { adminSignInError } from "@/lib/admin-sign-in-feedback";
import type { AdminLock } from "@/hooks/use-admin-lock-timer";
import { supabase, supabaseAuthStorageKey } from "@/lib/supabase";
import { normalizeUrn } from "@/lib/urn-registration";
import { clearSupabaseAuthStorage, isInvalidRefreshTokenError } from "@/lib/auth-session-recovery";
import {
  clearPasswordRecoveryState,
  isInviteJwt,
  isPasswordRecoveryActive,
  isRecoveryJwt,
  markPasswordRecoveryActive,
  parsePasswordRecoveryUrl,
  RECOVERY_ACTIVE_LOCAL_STORAGE_KEY,
  RECOVERY_STORAGE_KEY,
} from "@/lib/password-recovery";
import { PWA_AUTH_MARKER } from "@/user/pwa/pwaAuthFlow";

export type UserRole = "guest" | "youth" | "sk" | "staff" | "admin";
export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  givenName?: string;
  familyName?: string;
  roleCode?: string;
  permissionCodes?: string[];
  isEmailVerified?: boolean;
  profileHints?: {
    contactNumber?: string;
    district?: string;
    barangay?: string;
    isExistingOrganization?: boolean;
    organizationIdentifierNumber?: string;
  };
};

type SignInParams =
  | {
      mode: "user";
      email: string;
      password: string;
    }
  | {
      mode: "admin";
      email?: string;
      username?: string;
      password: string;
    };

type SignUpParams = {
  email: string;
  password: string;
  organizationName?: string;
  contactNumber?: string;
  isExistingOrganization?: boolean;
  organizationIdentifierNumber?: string;
  pwaFlow?: boolean;
};

type AuthContextValue = {
  isAuthenticated: boolean;
  isInitialized: boolean;
  isPasswordRecoverySession: boolean;
  role: UserRole;
  user: AuthUser | null;
  signIn: (params: SignInParams) => Promise<{ error?: string; lock?: AdminLock }>;
  signUp: (params: SignUpParams) => Promise<{
    error?: string;
    flow?: "registration_otp" | "existing_magic_link";
    needsEmailConfirmation?: boolean;
  }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const LOCAL_ADMIN_ALLOWED = !IS_USER_SURFACE;
const DEMO_ADMIN_USERNAME = String(import.meta.env.VITE_DEMO_ADMIN_USERNAME ?? "lydoadmin").trim();
const DEMO_ADMIN_PASSWORDS = new Set(
  [
    import.meta.env.VITE_DEMO_ADMIN_PASSWORD,
    "lydoadminpassword",
    "lydoadminnpassword",
  ]
    .filter((value): value is string => Boolean(value))
    .map((value) => String(value).trim()),
);
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12;


const toAuthUser = (adminUser: SeededAdminUser): AuthUser => ({
  id: adminUser.id,
  email: adminUser.email,
  displayName: adminUser.displayName,
  roleCode: adminUser.roleCode,
  permissionCodes: adminUser.permissionCodes,
  isEmailVerified: adminUser.isEmailVerified ?? true,
});

const createDemoAdminSession = (username: string): SeededAdminUser => {
  const now = Date.now();
  const sessionToken =
    globalThis.crypto?.randomUUID?.() ?? `demo-admin-${now.toString(36)}-${Math.random().toString(36).slice(2)}`;

  return {
    id: "admin-demo",
    username,
    email: `${username}@lydoconnect.local`,
    displayName: "Admin User",
    sessionToken,
    expiresAt: new Date(now + ADMIN_SESSION_TTL_MS).toISOString(),
  };
};

const isRecoverableSupabaseAuthError = (message: string) =>
  /invalid api key|jwt|network|fetch failed|failed to fetch|auth/i.test(message);

const priorityRole = (codes: string[]): UserRole => {
  if (codes.includes("admin")) return "admin";
  if (codes.includes("staff")) return "staff";
  if (codes.includes("sk")) return "sk";
  if (codes.includes("youth")) return "youth";
  return "youth";
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isPasswordRecoverySession, setIsPasswordRecoverySession] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const isRecovery = isPasswordRecoveryActive({ url: window.location.href });
    if (isRecovery) {
      markPasswordRecoveryActive();
    }
    return isRecovery;
  });
  const [role, setRole] = useState<UserRole>("guest");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const applySessionVersionRef = useRef(0);
  const profileRoleHydrationRef = useRef(new Map<string, Promise<{
    profile: { display_name?: string | null; full_name?: string | null; email?: string | null; contact_number?: string | null } | null;
    roleCodes: string[];
    cacheable: boolean;
  }>>());

  useEffect(() => {
    let mounted = true;
    const supabaseClient = supabase;

    const applySession = async (session: Session | null, eventName?: string) => {
      const applyVersion = ++applySessionVersionRef.current;
      if (!mounted) return;

      const isRecovery = isPasswordRecoveryActive({
        url: window.location.href,
        eventName,
        session,
      });

      if (typeof window !== "undefined") {
        console.debug("[AuthDebug] applySession:", {
          eventName: eventName ?? "NONE",
          pathname: window.location.pathname,
          url: window.location.href,
          hasSessionUser: Boolean(session?.user),
          isRecoveryJwt: isRecoveryJwt(session?.access_token),
          isRecovery,
          localStorageFlag: window.localStorage.getItem(RECOVERY_ACTIVE_LOCAL_STORAGE_KEY),
          sessionStorageFlag: window.sessionStorage.getItem(RECOVERY_STORAGE_KEY),
        });
      }

      const isConfirmedNormalSession =
        Boolean(session?.user && session?.access_token && !isRecoveryJwt(session.access_token)) &&
        eventName !== "PASSWORD_RECOVERY";

      if (isRecovery && !isConfirmedNormalSession) {
        markPasswordRecoveryActive(session?.user?.id);
        setIsPasswordRecoverySession(true);
      } else {
        if (isConfirmedNormalSession) {
          clearPasswordRecoveryState();
        }
        setIsPasswordRecoverySession(false);
      }

      if (!session?.user) {
        profileRoleHydrationRef.current.clear();
        const storedAdmin = LOCAL_ADMIN_ALLOWED ? readAdminSession() : null;
        if (storedAdmin && !isRecovery) {
          if (supabaseClient) {
            const { data, error } = await supabaseClient.rpc("validate_admin_session_token", {
              _session_token: storedAdmin.sessionToken,
            });
            if (!mounted || applyVersion !== applySessionVersionRef.current
              || readAdminSession()?.sessionToken !== storedAdmin.sessionToken) return;
            const validatedAdmin = Array.isArray(data) ? data[0] : null;
            const canTrustLocalAdminSession = Boolean(error && isRecoverableSupabaseAuthError(error.message));
            if ((!validatedAdmin && !canTrustLocalAdminSession) || (error && !canTrustLocalAdminSession)) {
              writeAdminSession(null);
              setIsAuthenticated(false);
              setRole("guest");
              setUser(null);
              setIsInitialized(true);
              return;
            }

            const permissionContext = await getAdminPermissionContextInSupabase(storedAdmin.sessionToken);
            if (!mounted || applyVersion !== applySessionVersionRef.current
              || readAdminSession()?.sessionToken !== storedAdmin.sessionToken) return;
            if (validatedAdmin?.expires_at) storedAdmin.expiresAt = String(validatedAdmin.expires_at);
            if (permissionContext) {
              storedAdmin.roleCode = permissionContext.roleCode;
              storedAdmin.permissionCodes = permissionContext.permissionCodes;
              writeAdminSession(storedAdmin);
            }
          }
          setIsAuthenticated(true);
          setRole("admin");
          setUser(previous => {
            const next = toAuthUser(storedAdmin);
            return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
          });
          setIsInitialized(true);
          return;
        }

        setIsAuthenticated(false);
        setRole("guest");
        setUser(null);
        setIsInitialized(true);
        return;
      }

      const authUser = session.user;
      const defaultDisplayName =
        (authUser.user_metadata?.organization_name as string | undefined) ??
        (authUser.user_metadata?.display_name as string | undefined) ??
        (authUser.user_metadata?.full_name as string | undefined) ??
        authUser.email?.split("@")[0] ??
        "User";

      // A profile edit can update display/contact details without changing the
      // auth identity. Re-read those fields on USER_UPDATED, while keeping the
      // initial-session/SIGNED_IN race deduplicated.
      if (eventName === "USER_UPDATED") {
        profileRoleHydrationRef.current.delete(authUser.id);
      }

      let hydration = profileRoleHydrationRef.current.get(authUser.id);
      if (!hydration) {
        hydration = Promise.all([
          supabaseClient!
            .from("user_profiles")
            .select("display_name,full_name,email,contact_number")
            .eq("user_id", authUser.id)
            .maybeSingle(),
          supabaseClient!.from("user_roles").select("roles(code)").eq("user_id", authUser.id),
        ]).then(([profileResp, rolesResp]) => {
          const roleCodes = rolesResp.data
            ?.map((entry) => {
              const related = (entry as { roles?: { code?: string } | Array<{ code?: string }> }).roles;
              if (Array.isArray(related)) return related[0]?.code;
              return related?.code;
            })
            .filter((code): code is string => Boolean(code)) ?? [];
          return {
            profile: profileResp.data,
            roleCodes,
            cacheable: !profileResp.error && !rolesResp.error,
          };
        });
        profileRoleHydrationRef.current.set(authUser.id, hydration);
      }
      const { profile, roleCodes, cacheable } = await hydration;
      if (!cacheable && profileRoleHydrationRef.current.get(authUser.id) === hydration) {
        profileRoleHydrationRef.current.delete(authUser.id);
      }

      // Ignore stale async results if a newer auth event was already applied
      // (e.g., signUp emits SIGNED_IN then we immediately force SIGNED_OUT).
      if (!mounted || applyVersion !== applySessionVersionRef.current) return;

      const isInviteSession =
        isInviteJwt(session.access_token) ||
        (typeof window !== "undefined" && window.location.pathname === "/admin/create-password");

      const hasNoOrgOrRoleData = !profile && roleCodes.length === 0;

      // Scoped guard: A transient shadow admin invitation session during password setup
      // must NOT be classified as an ordinary organization youth user.
      if (isInviteSession && hasNoOrgOrRoleData) {
        setIsAuthenticated(false);
        setRole("guest");
        setUser(null);
        setIsInitialized(true);
        return;
      }

      const resolvedRole = priorityRole(roleCodes);
      const isEmailConfirmed = Boolean(
        authUser.email_confirmed_at ||
        authUser.confirmed_at ||
        authUser.app_metadata?.email_verified ||
        authUser.user_metadata?.email_verified,
      );
      const resolvedUser: AuthUser = {
        id: authUser.id,
        email: profile?.email ?? authUser.email ?? "",
        displayName:
          profile?.display_name?.trim() ||
          profile?.full_name?.trim() ||
          defaultDisplayName,
        givenName:
          (authUser.user_metadata?.given_name as string | undefined)?.trim() ||
          (authUser.user_metadata?.first_name as string | undefined)?.trim() ||
          "",
        familyName:
          (authUser.user_metadata?.family_name as string | undefined)?.trim() ||
          (authUser.user_metadata?.last_name as string | undefined)?.trim() ||
          "",
        isEmailVerified: isEmailConfirmed,
        profileHints: {
          contactNumber:
            profile?.contact_number ??
            (authUser.user_metadata?.contact_number as string | undefined) ??
            "",
          district: (authUser.user_metadata?.district as string | undefined) ?? "",
          barangay: (authUser.user_metadata?.barangay_name as string | undefined) ?? "",
          isExistingOrganization: Boolean(authUser.user_metadata?.is_existing_organization),
          organizationIdentifierNumber: (authUser.user_metadata?.organization_identifier_number as string | undefined) ?? "",
        },
      };

      setIsAuthenticated(true);
      setRole(resolvedRole);
      setUser(resolvedUser);
      setIsInitialized(true);
    };

    const storedAdmin = LOCAL_ADMIN_ALLOWED ? readAdminSession() : null;
    if (storedAdmin) {
      setIsAuthenticated(true);
      setRole("admin");
      setUser(previous => {
            const next = toAuthUser(storedAdmin);
            return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
          });
      setIsInitialized(true);
    }

    if (!supabaseClient) {
      if (!storedAdmin) {
        setIsInitialized(true);
      }
      return;
    }

    const recoverInvalidRefreshSession = async (error: unknown) => {
      if (!isInvalidRefreshTokenError(error)) return false;
      clearSupabaseAuthStorage(supabaseAuthStorageKey);
      try {
        await supabaseClient.auth.signOut({ scope: "local" });
      } catch {
        // Storage was already cleared directly; local sign-out is best effort.
      }
      if (mounted) await applySession(null);
      return true;
    };

    void supabaseClient.auth.getSession()
      .then(async ({ data, error }) => {
        if (error && await recoverInvalidRefreshSession(error)) return;
        if (mounted) await applySession(data.session ?? null);
      })
      .catch(async (error: unknown) => {
        if (await recoverInvalidRefreshSession(error)) return;
        if (mounted) await applySession(null);
      });

    const handleUnhandledAuthRejection = (event: PromiseRejectionEvent) => {
      if (!isInvalidRefreshTokenError(event.reason)) return;
      event.preventDefault();
      void recoverInvalidRefreshSession(event.reason);
    };
    window.addEventListener("unhandledrejection", handleUnhandledAuthRejection);

    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === RECOVERY_ACTIVE_LOCAL_STORAGE_KEY ||
        e.key === RECOVERY_STORAGE_KEY
      ) {
        setIsPasswordRecoverySession(e.newValue === "1");
      } else if (e.key === supabaseAuthStorageKey) {
        void supabaseClient?.auth.getSession().then(({ data }) => {
          if (mounted) {
            void applySession(data.session ?? null);
          }
        });
      } else if (e.key === ADMIN_SESSION_STORAGE_KEY) {
        ++applySessionVersionRef.current;
        if (!e.newValue) {
          setIsAuthenticated(false);
          setRole("guest");
          setUser(null);
        } else {
          const storedAdmin = readAdminSession();
          if (storedAdmin) {
            setIsAuthenticated(true);
            setRole("admin");
            setUser(previous => {
            const next = toAuthUser(storedAdmin);
            return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
          });
          } else {
            setIsAuthenticated(false);
            setRole("guest");
            setUser(null);
          }
        }
      }
    };
    window.addEventListener("storage", handleStorage);

    const handleAdminSessionChange = () => {
      ++applySessionVersionRef.current;
      const storedAdmin = readAdminSession();
      if (storedAdmin) {
        setIsAuthenticated(true);
        setRole("admin");
        setUser(previous => {
            const next = toAuthUser(storedAdmin);
            return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
          });
      } else {
        setIsAuthenticated(false);
        setRole("guest");
        setUser(null);
      }
    };
    window.addEventListener(ADMIN_SESSION_CHANGE_EVENT, handleAdminSessionChange);

    const { data: authListener } = supabaseClient.auth.onAuthStateChange((event, session) => {
      void applySession(session, event);
    });

    return () => {
      mounted = false;
      window.removeEventListener("unhandledrejection", handleUnhandledAuthRejection);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(ADMIN_SESSION_CHANGE_EVENT, handleAdminSessionChange);
      authListener.subscription.unsubscribe();
    };
  }, []);

  // ── Administrator Continuous Inactivity Monitor ─────────────────────────────
  useEffect(() => {
    if (role !== "admin" || !isAuthenticated) return;

    let isExpiring = false;
    let disposed = false;
    let renewalInFlight = false;
    let lastRenewalAttempt = 0;
    let renewedActivity = 0;
    let lastInteractionCheck = 0;

    const renewActiveSession = async () => {
      const activity = readAdminLastActivity();
      if (disposed || isExpiring || renewalInFlight || isSessionExpiredDueToInactivity()
        || activity <= renewedActivity || Date.now() - lastRenewalAttempt < 60_000) return;
      const session = readAdminSession();
      if (!supabase || !session) return;
      lastRenewalAttempt = Date.now();
      renewalInFlight = true;
      try {
        const { data, error } = await supabase.rpc("admin_refresh_session", { _session_token: session.sessionToken });
        if (disposed || error) return;
        const expiresAt = typeof data === "string" ? data : null;
        if (expiresAt) {
          updateAdminSessionExpiry(session.sessionToken, expiresAt);
          renewedActivity = activity;
        }
      } catch {
        // A transient failure does not revoke a still-valid server session.
      } finally {
        renewalInFlight = false;
      }
    };

    const handleServerExpiry = () => {
      if (isExpiring) return;
      isExpiring = true;
      setIsAuthenticated(false);
      setRole("guest");
      setUser(null);
      toast({ title: "Session Expired", description: "Please sign in again to continue.", variant: "destructive" });
    };
    window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleServerExpiry);

    const handleInactivityExpiry = async () => {
      if (isExpiring) return;
      isExpiring = true;

      const storedAdmin = readAdminSession();
      if (supabase && storedAdmin?.sessionToken) {
        // Do not keep the expired UI mounted while waiting for the network.
        void Promise.resolve(supabase.rpc("revoke_admin_session_token", {
            _session_token: storedAdmin.sessionToken,
          })).catch(() => { /* Best effort backend revocation. */ });
      }

      writeAdminSession(null);
      setIsAuthenticated(false);
      setRole("guest");
      setUser(null);

      toast({
        title: "Session Expired",
        description: "Your administrator session expired due to inactivity. Please sign in again.",
        variant: "destructive",
      });
    };

    // User interactions that constitute meaningful activity
    const onUserActivity = () => {
      if (Date.now() - lastInteractionCheck < 1_000) return;
      lastInteractionCheck = Date.now();
      if (isSessionExpiredDueToInactivity() || !readAdminSession()) {
        void handleInactivityExpiry();
        return;
      }
      recordAdminActivity();
      void renewActiveSession();
    };

    const interactionEvents = [
      "mousedown",
      "keydown",
      "pointerdown",
      "touchstart",
      "touchend",
      "wheel",
    ] as const;

    interactionEvents.forEach((evt) => {
      window.addEventListener(evt, onUserActivity, { passive: true, capture: true });
    });

    // Check inactivity on visibility change (e.g. background tab restored) and focus
    const onVisibilityOrFocusChange = () => {
      if (document.visibilityState !== "visible") return;
      if (isSessionExpiredDueToInactivity()) {
        void handleInactivityExpiry();
      } else {
        void renewActiveSession();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityOrFocusChange);
    window.addEventListener("focus", onVisibilityOrFocusChange);

    // Heartbeat check interval to catch inactivity transitions while idle
    const inactivityInterval = window.setInterval(() => {
      if (isSessionExpiredDueToInactivity()) {
        void handleInactivityExpiry();
      } else if (!readAdminSession()) {
        expireAdminSession();
      } else {
        void renewActiveSession();
      }
    }, 10_000);

    // React immediately if administrator updates security timeout in Admin Settings
    const onSettingsChange = () => {
      if (isSessionExpiredDueToInactivity()) {
        void handleInactivityExpiry();
      }
    };
    window.addEventListener(ADMIN_SETTINGS_CHANGE_EVENT, onSettingsChange);

    return () => {
      disposed = true;
      window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleServerExpiry);
      interactionEvents.forEach((evt) => {
        window.removeEventListener(evt, onUserActivity, { capture: true } as EventListenerOptions);
      });
      document.removeEventListener("visibilitychange", onVisibilityOrFocusChange);
      window.removeEventListener("focus", onVisibilityOrFocusChange);
      window.clearInterval(inactivityInterval);
      window.removeEventListener(ADMIN_SETTINGS_CHANGE_EVENT, onSettingsChange);
    };
  }, [role, isAuthenticated]);

  const signIn = async (params: SignInParams) => {
    if (params.mode === "admin") {
      if (!LOCAL_ADMIN_ALLOWED) {
        return { error: "Admin login is disabled on this deployment." };
      }

      const identifier = (params.email ?? params.username ?? "").trim();
      const password = params.password;
      const canUseLocalDemoCredentials =
        IS_LOCAL_ADMIN_DEMO_ALLOWED &&
        identifier.toLowerCase() === DEMO_ADMIN_USERNAME.toLowerCase() &&
        DEMO_ADMIN_PASSWORDS.has(password.trim());
      const signInWithLocalDemoAccount = async () => {
        if (!IS_LOCAL_ADMIN_DEMO_ALLOWED || !canUseLocalDemoCredentials) return null;

        const failLocalDemoSignIn = (expectedToken?: string) => {
          if (expectedToken) expireAdminSession(expectedToken);
          setIsAuthenticated(false);
          setRole("guest");
          setUser(null);
          setIsInitialized(true);
          return { error: "Admin demo sign-in could not establish a server-side session." };
        };

        if (!supabase) return failLocalDemoSignIn();

        const adminUser = createDemoAdminSession(identifier);
        writeAdminSession(adminUser);

        try {
          const { data, error } = await supabase.rpc("ensure_admin_demo_session", {
            _session_token: adminUser.sessionToken,
            _username: identifier,
          });
          const sessionResult =
            data && typeof data === "object" && !Array.isArray(data)
              ? (data as Record<string, unknown>)
              : null;
          const expiresAt = sessionResult?.expires_at;
          const expiresAtTime =
            typeof expiresAt === "string" && /T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(expiresAt)
              ? Date.parse(expiresAt)
              : Number.NaN;
          const hasExpectedSessionResult =
            !error &&
            sessionResult?.success === true &&
            typeof sessionResult.admin_id === "string" &&
            /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sessionResult.admin_id) &&
            Number.isFinite(expiresAtTime) &&
            expiresAtTime > Date.now();

          if (!hasExpectedSessionResult) return failLocalDemoSignIn(adminUser.sessionToken);
        } catch {
          return failLocalDemoSignIn(adminUser.sessionToken);
        }

        setIsAuthenticated(true);
        setRole("admin");
        setUser(toAuthUser(adminUser));
        setIsInitialized(true);
        return {};
      };

      if (!supabase) {
        const demoResult = await signInWithLocalDemoAccount();
        if (demoResult) return demoResult;
        return { error: "Supabase is not configured. Use the seeded demo admin credentials or set the Supabase env vars." };
      }

      const { data, error } = await supabase.rpc("admin_sign_in_with_feedback", {
        _username: identifier,
        _password: password,
      });

      if (error) {
        const demoResult = isRecoverableSupabaseAuthError(error.message) ? await signInWithLocalDemoAccount() : null;
        if (demoResult) return demoResult;
        return { error: error.message };
      }

      const adminAccount = data?.account;
      if (!adminAccount?.session_token || !adminAccount.admin_id) {
        const demoResult = await signInWithLocalDemoAccount();
        if (demoResult) return demoResult;
        const lock = data?.remaining === 0 && data.timer_id && data.retry_seconds > 0
          ? { timerId: data.timer_id, seconds: data.retry_seconds }
          : undefined;
        return { error: adminSignInError(data), lock };
      }

      const adminUser: SeededAdminUser = {
        id: String(adminAccount.admin_id),
        username: String(adminAccount.username ?? identifier),
        email: String(adminAccount.email ?? identifier),
        displayName: String(adminAccount.display_name ?? "Admin User"),
        sessionToken: String(adminAccount.session_token ?? ""),
        expiresAt: String(adminAccount.expires_at ?? ""),
        isEmailVerified: adminAccount.is_email_verified !== false,
      };

      const permissionContext = await getAdminPermissionContextInSupabase(adminUser.sessionToken);
      if (permissionContext) {
        adminUser.roleCode = permissionContext.roleCode;
        adminUser.permissionCodes = permissionContext.permissionCodes;
      }

      await supabase.auth.signOut();
      writeAdminSession(adminUser);
      setIsAuthenticated(true);
      setRole("admin");
      setUser(toAuthUser(adminUser));
      return {};
    }

    writeAdminSession(null);

    if (!supabase) {
      return {
        error: "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.",
      };
    }

    clearPasswordRecoveryState();
    setIsPasswordRecoverySession(false);

    const { error } = await supabase.auth.signInWithPassword({
      email: params.email.trim(),
      password: params.password,
    });
    if (error) return { error: error.message };
    return {};
  };

  const signUp = async ({
    email,
    password,
    organizationName,
    contactNumber,
    isExistingOrganization,
    organizationIdentifierNumber,
    pwaFlow,
  }: SignUpParams) => {
    if (!supabase) {
      return {
        error: "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      };
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Check if email already belongs to a registered account in Supabase Auth
    let isExistingRegistered = false;
    try {
      const { data: status, error: statusErr } = await supabase.rpc("check_signup_email_status", {
        _email: normalizedEmail,
      });
      if (!statusErr && status === "registered") {
        isExistingRegistered = true;
      }
    } catch {
      // Continue to safe signUp fallback if RPC is unavailable
    }

    // 2. Existing User Flow -> Send Supabase Magic/Sign-in Link (shouldCreateUser: false)
    if (isExistingRegistered) {
      const { error: magicLinkError } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: getAuthCallbackUrl({ pwaFlow }),
        },
      });

      if (magicLinkError) {
        return { error: magicLinkError.message };
      }

      return {
        flow: "existing_magic_link",
        needsEmailConfirmation: false,
      };
    }

    // 3. New User Flow -> Send Registration OTP via supabase.auth.signUp()
    const metadata = {
      full_name: organizationName ?? "",
      display_name: organizationName ?? "",
      organization_name: organizationName ?? "",
      contact_number: contactNumber ?? "",
      is_existing_organization: Boolean(isExistingOrganization),
      organization_identifier_number: organizationIdentifierNumber ?? "",
      registration_type: isExistingOrganization ? "existing_urn" : "new_organization",
      urn: isExistingOrganization ? normalizeUrn(organizationIdentifierNumber ?? "") : "",
      urn_review_status: isExistingOrganization ? "pending" : "not_applicable",
      municipality: "Prototype Municipality",
    };

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: getAuthCallbackUrl({ pwaFlow }),
        data: metadata,
      },
    });

    if (signUpError) {
      // If error indicates user is already registered, fallback to sending Magic Link
      if (/already registered|already exists|user already/i.test(signUpError.message)) {
        const { error: magicLinkError } = await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: {
            shouldCreateUser: false,
            emailRedirectTo: getAuthCallbackUrl({ pwaFlow }),
          },
        });
        if (magicLinkError) return { error: magicLinkError.message };
        return {
          flow: "existing_magic_link",
          needsEmailConfirmation: false,
        };
      }
      return { error: signUpError.message };
    }

    // Obfuscated user with empty identities returned for existing account (anti-enumeration mode)
    if (signUpData?.user && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
      const { error: magicLinkError } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: getAuthCallbackUrl({ pwaFlow }),
        },
      });
      if (magicLinkError) return { error: magicLinkError.message };
      return {
        flow: "existing_magic_link",
        needsEmailConfirmation: false,
      };
    }

    return {
      flow: "registration_otp",
      needsEmailConfirmation: true,
    };
  };

  const signOut = async () => {
    clearPasswordRecoveryState();
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(PWA_AUTH_MARKER);
      window.dispatchEvent(new Event("lydo-auth-reset"));
    }
    setIsPasswordRecoverySession(false);
    const storedAdmin = readAdminSession();
    if (supabase && storedAdmin?.sessionToken) {
      try {
        await supabase.rpc("revoke_admin_session_token", {
          _session_token: storedAdmin.sessionToken,
        });
      } catch (err) {
        console.warn("Revoke admin session notice:", err);
      }
    }
    writeAdminSession(null);
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn("Supabase auth signOut notice:", err);
      }
    }
    setIsAuthenticated(false);
    setRole("guest");
    setUser(null);
  };

  const value = useMemo(
    () => ({
      isAuthenticated,
      isInitialized,
      isPasswordRecoverySession,
      role,
      user,
      signIn,
      signUp,
      signOut,
    }),
    [isAuthenticated, isInitialized, isPasswordRecoverySession, role, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
