import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { ADMIN_BOOTSTRAP_EMAIL, auth } from '../firebase';
import { ThemeToggle } from './ThemeToggle';
import { User } from 'firebase/auth';

export type AdminAuthView = 'login' | 'forgot' | 'reset';

interface AdminAuthGateProps {
  firebaseUser: User | null;
  isAdmin: boolean;
  adminSessionToken: string | null;
  initialView: AdminAuthView;
  resetToken: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  authError: string | null;
  authSubmitting: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onExitAdminPortal: () => void;
  onAdminLoginSuccess: (token: string) => void;
  onClearAdminSession: () => void;
  onNavigateAdminView: (view: 'login' | 'forgot' | 'reset', token?: string) => void;
}

export function AdminAuthGate({
  firebaseUser,
  isAdmin,
  adminSessionToken,
  initialView,
  resetToken,
  theme,
  onToggleTheme,
  authError,
  authSubmitting,
  onGoogleSignIn,
  onSignOut,
  onExitAdminPortal,
  onAdminLoginSuccess,
  onClearAdminSession,
  onNavigateAdminView,
}: AdminAuthGateProps) {
  const [view, setView] = useState<AdminAuthView>(initialView);
  const [needsInitialSetup, setNeedsInitialSetup] = useState<boolean | null>(null);
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] = useState(false);

  // Login & initial setup fields
  const [emailInput, setEmailInput] = useState(ADMIN_BOOTSTRAP_EMAIL);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmSetupPassword, setConfirmSetupPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSentInfo, setForgotSentInfo] = useState<string | null>(null);
  const [needsOwnerGoogleVerify, setNeedsOwnerGoogleVerify] = useState(false);
  const [verifiedResetUrl, setVerifiedResetUrl] = useState<string | null>(null);

  // Reset password state
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);

  useEffect(() => {
    setView(initialView);
    setLocalError(null);
    if (initialView !== 'login') {
      setLocalSuccess(null);
    }
  }, [initialView]);

  // Load server admin auth status
  const refreshStatus = async () => {
    try {
      const res = await fetch('/api/admin-auth/status');
      if (res.ok) {
        const data = (await res.json()) as {
          needsInitialSetup: boolean;
          emailDeliveryConfigured: boolean;
        };
        setNeedsInitialSetup(Boolean(data.needsInitialSetup));
        setEmailDeliveryConfigured(Boolean(data.emailDeliveryConfigured));
      } else {
        setNeedsInitialSetup(false);
      }
    } catch {
      setNeedsInitialSetup(false);
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  // Validate reset token whenever landing on reset view
  useEffect(() => {
    if (view !== 'reset') return;
    setResetSuccessMessage(null);
    setNewPassword('');
    setConfirmNewPassword('');
    if (!resetToken) {
      setTokenValid(false);
      setTokenError('Missing reset token. Please request a new password reset link.');
      return;
    }

    let cancelled = false;
    setTokenValid(null);
    setTokenError(null);

    fetch(`/api/admin-auth/verify-reset-token?token=${encodeURIComponent(resetToken)}`)
      .then(async (res) => {
        const data = (await res.json()) as { valid?: boolean; error?: string };
        if (cancelled) return;
        if (res.ok && data.valid) {
          setTokenValid(true);
        } else {
          setTokenValid(false);
          setTokenError(
            data.error || 'This reset link is invalid or expired (30-minute limit).'
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTokenValid(false);
          setTokenError('Unable to verify reset link. Please try again.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [view, resetToken]);

  // If a non-admin Google user lands here, keep strict restriction
  if (firebaseUser && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F1E17] p-6 text-white">
        <div className="w-full max-w-md rounded-xl border border-emerald-900 bg-[#14271E] p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold tracking-wide text-emerald-300">
              KIBARUWA DAILY · ADMIN PORTAL
            </p>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="dark-surface" />
          </div>
          <h1 className="font-display mt-2 text-2xl font-bold text-white">Access Restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Admin access is restricted to the owner only ({ADMIN_BOOTSTRAP_EMAIL}). Employer and
            Employee accounts cannot access the Admin Portal.
          </p>
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={onExitAdminPortal}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-emerald-900/50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Public Website</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleInitialSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);

    if (emailInput.trim().toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL) {
      setLocalError(`Only ${ADMIN_BOOTSTRAP_EMAIL} can configure the Admin password.`);
      return;
    }
    if (passwordInput.length < 8) {
      setLocalError('Password must be at least 8 characters.');
      return;
    }
    if (passwordInput !== confirmSetupPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin-auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
          confirmPassword: confirmSetupPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        setLocalError(data.error || 'Could not save Admin password.');
        return;
      }
      setNeedsInitialSetup(false);
      setPasswordInput('');
      setConfirmSetupPassword('');
      setLocalSuccess(data.message || 'Admin password saved. Please sign in below.');
    } catch {
      setLocalError('Network error while saving Admin password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminPasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);

    const cleanEmail = emailInput.trim().toLowerCase();
    if (cleanEmail !== ADMIN_BOOTSTRAP_EMAIL) {
      setLocalError(`Admin login is restricted to ${ADMIN_BOOTSTRAP_EMAIL} only.`);
      return;
    }
    if (!passwordInput) {
      setLocalError('Enter your Admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password: passwordInput,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setLocalError(data.error || 'Invalid Admin email or password.');
        return;
      }
      setPasswordInput('');
      onAdminLoginSuccess(data.token);
    } catch {
      setLocalError('Unable to verify Admin login. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetLink = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setForgotSentInfo(null);
    setVerifiedResetUrl(null);
    setNeedsOwnerGoogleVerify(false);

    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (cleanEmail !== ADMIN_BOOTSTRAP_EMAIL) {
      setLocalError(
        `Forgot Password is ONLY for Admin (${ADMIN_BOOTSTRAP_EMAIL}), not for Employer or Worker.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin-auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        emailSent?: boolean;
        requiresOwnerGoogleVerification?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setLocalError(data.error || 'Unable to process reset request.');
        return;
      }
      setForgotSentInfo(
        data.message || `Reset link sent to ${ADMIN_BOOTSTRAP_EMAIL}. Valid for 30 minutes.`
      );
      if (!data.emailSent && data.requiresOwnerGoogleVerification) {
        setNeedsOwnerGoogleVerify(true);
      }
    } catch {
      setLocalError('Network error while requesting password reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyGoogleForResetLink = async () => {
    setLocalError(null);
    setSubmitting(true);
    try {
      if (!auth.currentUser || auth.currentUser.email !== ADMIN_BOOTSTRAP_EMAIL) {
        await onGoogleSignIn();
      }
      const user = auth.currentUser;
      if (!user || user.email !== ADMIN_BOOTSTRAP_EMAIL || !user.emailVerified) {
        setLocalError(`Please sign in with Google as ${ADMIN_BOOTSTRAP_EMAIL} to open the reset link.`);
        return;
      }
      const idToken = await user.getIdToken(true);
      const res = await fetch('/api/admin-auth/forgot-password-google-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json()) as { ok?: boolean; resetUrl?: string; error?: string };
      if (!res.ok || !data.ok || !data.resetUrl) {
        setLocalError(data.error || 'Owner Google verification failed.');
        return;
      }
      setVerifiedResetUrl(data.resetUrl);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to verify Owner Google account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!resetToken) {
      setLocalError('Missing reset token.');
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      setLocalError('New password must be between 8 and 128 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setLocalError('New Password and Confirm New Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin-auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setLocalError(data.error || 'Could not save new password.');
        return;
      }
      onClearAdminSession();
      setNewPassword('');
      setConfirmNewPassword('');
      setResetSuccessMessage(data.message || 'Password changed successfully, please login as Admin');
    } catch {
      setLocalError('Network error while saving new password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F1E17] p-6 text-white">
      <div className="w-full max-w-md rounded-xl border border-emerald-900 bg-[#14271E] p-7 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold tracking-wide text-emerald-300">
            KIBARUWA DAILY · OWNER ADMIN PORTAL
          </p>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="dark-surface" />
        </div>

        {/* VIEW 1: RESET PASSWORD PAGE (#/admin/reset-password?token=...) */}
        {view === 'reset' && (
          <div className="mt-4">
            <div className="flex items-center gap-2 text-emerald-300">
              <KeyRound className="h-5 w-5" />
              <h1 className="font-display text-2xl font-bold text-white">Set New Admin Password</h1>
            </div>
            <p className="mt-1.5 text-xs text-slate-300">
              Owner Admin account: <span className="font-semibold text-white">{ADMIN_BOOTSTRAP_EMAIL}</span>
            </p>

            {resetSuccessMessage ? (
              <div className="mt-5 space-y-4">
                <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-950/70 p-4 text-sm text-emerald-100">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <p className="font-semibold">{resetSuccessMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResetSuccessMessage(null);
                    setLocalSuccess('Password changed successfully, please login as Admin');
                    onNavigateAdminView('login');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Back to Admin Login</span>
                </button>
              </div>
            ) : tokenValid === null ? (
              <p className="mt-6 text-sm text-slate-300">Verifying your 30-minute reset link...</p>
            ) : tokenValid === false ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-lg border border-red-400/40 bg-red-950/60 p-4 text-xs leading-relaxed text-red-200">
                  {tokenError || 'This reset link is invalid or has expired (30-minute limit).'}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateAdminView('forgot')}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <span>Request New Reset Link</span>
                </button>
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateAdminView('login')}
                    className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2 cursor-pointer"
                  >
                    Back to Admin Login
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveNewPassword} className="mt-5 space-y-4">
                {localError && (
                  <p className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                    {localError}
                  </p>
                )}

                <div>
                  <label htmlFor="admin-new-password" className="block text-xs font-semibold text-slate-200">
                    New Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="admin-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowNewPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-confirm-new-password"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="admin-confirm-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="mt-1.5 h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : 'Save'}</span>
                </button>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => onNavigateAdminView('login')}
                    className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2 cursor-pointer"
                  >
                    Back to Admin Login
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* VIEW 2: FORGOT PASSWORD PAGE (#/admin/forgot-password) */}
        {view === 'forgot' && (
          <div className="mt-4">
            <div className="flex items-center gap-2 text-emerald-300">
              <Mail className="h-5 w-5" />
              <h1 className="font-display text-2xl font-bold text-white">Enter your Admin Email</h1>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Forgot Password is restricted exclusively to the Owner Admin account (
              <span className="font-semibold text-white">{ADMIN_BOOTSTRAP_EMAIL}</span>). Reset links
              expire after 30 minutes.
            </p>

            {localError && (
              <p className="mt-4 rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {localError}
              </p>
            )}

            {forgotSentInfo && (
              <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-950/70 p-3.5 text-xs leading-relaxed text-emerald-100">
                <p className="font-semibold">{forgotSentInfo}</p>
              </div>
            )}

            {needsOwnerGoogleVerify && !verifiedResetUrl && (
              <div className="mt-4 rounded-lg border border-amber-400/30 bg-amber-950/40 p-3.5 text-xs text-amber-100 space-y-2.5">
                <p className="leading-relaxed">
                  Verify your identity with your Owner Google Account ({ADMIN_BOOTSTRAP_EMAIL}) to
                  open your 30-minute reset link directly in preview:
                </p>
                <button
                  type="button"
                  disabled={submitting || authSubmitting}
                  onClick={handleVerifyGoogleForResetLink}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-60 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {submitting || authSubmitting
                      ? 'Verifying Owner Google Account...'
                      : 'Verify Owner Google Account to Open Reset Link'}
                  </span>
                </button>
              </div>
            )}

            {verifiedResetUrl && (
              <div className="mt-4 rounded-lg border border-emerald-400/40 bg-emerald-900/50 p-3.5 text-xs text-emerald-100 space-y-2">
                <p className="font-semibold">
                  Owner verified! Click below to open your 30-minute password reset link:
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const hashPart = verifiedResetUrl.split('#')[1] || '';
                    const tokenMatch = hashPart.match(/token=([a-f0-9]+)/i);
                    if (tokenMatch) {
                      onNavigateAdminView('reset', tokenMatch[1]);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Open Password Reset Page</span>
                </button>
              </div>
            )}

            <form onSubmit={handleSendResetLink} className="mt-5 space-y-4">
              <div>
                <label htmlFor="admin-forgot-email" className="block text-xs font-semibold text-slate-200">
                  Admin Email
                </label>
                <input
                  id="admin-forgot-email"
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder={ADMIN_BOOTSTRAP_EMAIL}
                  className="mt-1.5 h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
              >
                <Mail className="h-4 w-4" />
                <span>{submitting ? 'Sending Reset Link...' : 'Send Reset Link'}</span>
              </button>

              {!emailDeliveryConfigured && !forgotSentInfo && (
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Reset links are sent to {ADMIN_BOOTSTRAP_EMAIL} and expire after 30 minutes.
                </p>
              )}

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => onNavigateAdminView('login')}
                  className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2 cursor-pointer"
                >
                  Back to Admin Login
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 3: ADMIN LOGIN PAGE (#/admin) */}
        {view === 'login' && (
          <div className="mt-4">
            {/* Step 2 if Password Verified but Google Firebase Session not yet connected */}
            {adminSessionToken && !isAdmin ? (
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Connect Owner Google Account
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Your Admin password is verified. Sign in once with the owner Google account (
                  <span className="font-semibold text-white">{ADMIN_BOOTSTRAP_EMAIL}</span>) to sync
                  live database records.
                </p>

                {authError && (
                  <p className="mt-4 rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                    {authError}
                  </p>
                )}

                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={authSubmitting}
                    onClick={onGoogleSignIn}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {authSubmitting ? 'Connecting...' : 'Continue with Owner Google Account'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearAdminSession}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-800 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-emerald-900/50 cursor-pointer"
                  >
                    <span>Switch Admin Password</span>
                  </button>
                </div>
              </div>
            ) : needsInitialSetup === true ? (
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Create Owner Admin Password
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Admin access is restricted to the owner only ({ADMIN_BOOTSTRAP_EMAIL}). Set your
                  Admin login password below to secure the Admin Portal.
                </p>

                {localError && (
                  <p className="mt-4 rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                    {localError}
                  </p>
                )}

                <form onSubmit={handleInitialSetupSubmit} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="admin-setup-email" className="block text-xs font-semibold text-slate-200">
                      Admin Email
                    </label>
                    <input
                      id="admin-setup-email"
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-setup-password" className="block text-xs font-semibold text-slate-200">
                      Create Admin Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-setup-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="At least 8 characters"
                        className="h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="admin-setup-confirm"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmSetupPassword}
                      onChange={(e) => setConfirmSetupPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1.5 h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                  >
                    <Lock className="h-4 w-4" />
                    <span>{submitting ? 'Saving...' : 'Save Admin Password'}</span>
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <h1 className="font-display text-2xl font-bold text-white">Owner Admin Sign In</h1>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Admin access is restricted to the owner only ({ADMIN_BOOTSTRAP_EMAIL}).
                </p>

                {localSuccess && (
                  <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{localSuccess}</span>
                  </div>
                )}

                {(localError || authError) && (
                  <p className="mt-4 rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                    {localError || authError}
                  </p>
                )}

                <form onSubmit={handleAdminPasswordLogin} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="admin-login-email" className="block text-xs font-semibold text-slate-200">
                      Admin Email
                    </label>
                    <input
                      id="admin-login-email"
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder={ADMIN_BOOTSTRAP_EMAIL}
                      className="mt-1.5 h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-login-password" className="block text-xs font-semibold text-slate-200">
                      Admin Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Enter Admin password"
                        className="h-11 w-full rounded-lg border border-emerald-800 bg-[#0F1E17] px-3.5 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    {/* Forgot Password? button/link directly under the password box (Admin ONLY) */}
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail('');
                          setForgotSentInfo(null);
                          setVerifiedResetUrl(null);
                          setNeedsOwnerGoogleVerify(false);
                          onNavigateAdminView('forgot');
                        }}
                        className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2 cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || needsInitialSetup === null}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{submitting ? 'Signing In...' : 'Sign In as Admin'}</span>
                  </button>
                </form>
              </div>
            )}

            <div className="mt-4 border-t border-emerald-900/70 pt-4">
              <button
                type="button"
                onClick={onExitAdminPortal}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-emerald-900/50 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Public Website</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
