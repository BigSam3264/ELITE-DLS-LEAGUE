import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  logInWithUsername,
  resetPasswordWithVerifiedProof,
  signInAdminWithGoogle,
  signUpWithUsername,
  verifyPasswordResetAnswer,
} from '../services/leagueStore';
import type { AuthSession } from '../types/league';
import { isAdminAccessKey, normalizeUsername } from '../utils/cryptoAuth';
import { CountdownTimer } from './CountdownTimer';

import heroImg from '../assets/images/stadium_hero_banner_1797964466049.jpg';

const LAST_USERNAME_KEY = 'edls-last-username-v1';
const FORMATIONS = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '5-3-2'];

function formatAuthError(err: unknown): string {
  console.error('Auth error:', err);
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('webcrypto_unavailable')) {
    return 'Encrypted sign-in requires a secure HTTPS (https://) connection and a modern browser.';
  }
  if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
    return 'The league database rejected this request (permissions). Please refresh and try again, or contact the league admin.';
  }
  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Daily league database quota has been reached. Please try again after midnight Pacific or ask the admin to check Firebase quota.';
  }
  if (lower.includes('already-exists')) {
    return 'That username is already registered. Switch to Log In instead.';
  }
  if (lower.includes('client is offline') || lower.includes('unavailable') || lower.includes('failed to fetch')) {
    return 'Could not reach the league database. Check your internet connection, disable any VPN/ad-blocker blocking Google/Firebase, and try again.';
  }
  if (lower.includes('aborted')) {
    return 'Another player updated this record at the same time. Please tap submit once more.';
  }
  return 'Could not complete your request to the league database. Please check your connection and try again.';
}

interface SignUpPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

export function SignUpPage({ onAuthenticated }: SignUpPageProps) {
  const [mode, setMode] = useState<'signup' | 'login' | 'reset'>('signup');
  const [username, setUsername] = useState(() => {
    try {
      return window.localStorage.getItem(LAST_USERNAME_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [recoveryHandle, setRecoveryHandle] = useState('');

  const [resetStep, setResetStep] = useState<'handle' | 'formation' | 'new_password'>('handle');
  const [resetHandle, setResetHandle] = useState('');
  const [resetFormation, setResetFormation] = useState('4-3-3');
  const [verifiedUsernameKey, setVerifiedUsernameKey] = useState('');
  const [verifiedProof, setVerifiedProof] = useState('');
  const [verifiedVia, setVerifiedVia] = useState<'handle' | 'formation' | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [resetAttempts, setResetAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openResetMode = () => {
    setMode('reset');
    setResetStep('handle');
    setResetHandle('');
    setResetFormation('4-3-3');
    setVerifiedUsernameKey('');
    setVerifiedProof('');
    setVerifiedVia(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setError('');
    setResetNotice('');
  };

  const backToLogin = () => {
    setMode('login');
    setError('');
    setResetNotice('');
    setPassword('');
  };

  const previewKey = normalizeUsername(username);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetNotice('');

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError('Enter your username to continue.');
      return;
    }

    if (mode === 'reset') {
      if (cooldownUntil > Date.now()) {
        const secs = Math.ceil((cooldownUntil - Date.now()) / 1000);
        setError(`Too many unsuccessful attempts. Please wait ${secs}s before trying again.`);
        return;
      }

      setSubmitting(true);
      try {
        if (resetStep === 'handle') {
          const result = await verifyPasswordResetAnswer(
            trimmedUsername,
            'handle',
            resetHandle
          );
          if (result.ok && result.usernameKey && result.proofHash) {
            setVerifiedUsernameKey(result.usernameKey);
            setVerifiedProof(result.proofHash);
            setVerifiedVia('handle');
            setResetAttempts(0);
            setResetStep('new_password');
            return;
          }
          if (result.reason === 'mismatch') {
            const nextAttempts = resetAttempts + 1;
            setResetAttempts(nextAttempts);
            if (nextAttempts >= 5) {
              setCooldownUntil(Date.now() + 30_000);
            }
            if (result.hasTeam) {
              setResetNotice(
                result.error ??
                  'That email or WhatsApp handle did not match. Answer your backup security question below.'
              );
              setResetStep('formation');
            } else {
              setError(
                'That email or WhatsApp handle does not match our record for this username. Please double-check and try again, or contact the league admin.'
              );
            }
            return;
          }
          setError(result.error ?? 'Could not verify your handle. Please try again.');
          return;
        }

        if (resetStep === 'formation') {
          const result = await verifyPasswordResetAnswer(
            trimmedUsername,
            'formation',
            resetFormation
          );
          if (result.ok && result.usernameKey && result.proofHash) {
            setVerifiedUsernameKey(result.usernameKey);
            setVerifiedProof(result.proofHash);
            setVerifiedVia('formation');
            setResetAttempts(0);
            setResetStep('new_password');
            return;
          }
          const nextAttempts = resetAttempts + 1;
          setResetAttempts(nextAttempts);
          if (nextAttempts >= 5) {
            setCooldownUntil(Date.now() + 30_000);
          }
          setError(
            result.error ??
              'That preferred formation does not match our record. Please try again.'
          );
          return;
        }

        if (newPassword.length < 6) {
          setError('New password must be at least 6 characters long.');
          return;
        }
        if (newPassword !== confirmNewPassword) {
          setError('New passwords do not match. Please re-enter them.');
          return;
        }

        const result = await resetPasswordWithVerifiedProof(
          verifiedUsernameKey,
          verifiedProof,
          newPassword
        );
        if (!result.ok || !result.session) {
          setError(result.error ?? 'Could not save your new password. Please try again.');
          return;
        }

        try {
          window.localStorage.setItem(LAST_USERNAME_KEY, result.session.usernameKey);
        } catch {
          // Ignore storage error
        }
        onAuthenticated(result.session);
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const adminMatch = await isAdminAccessKey(trimmedUsername);
      if (adminMatch) {
        const session: AuthSession = {
          username: 'League Admin',
          usernameKey: 'league_admin',
          displayName: fullName.trim() || 'League Administrator',
          email: '',
          role: 'admin',
          authMethod: 'admin-key',
          signedInAt: new Date().toISOString(),
        };
        onAuthenticated(session);
        return;
      }

      if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters long.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match. Please re-enter your password.');
          return;
        }

        const result = await signUpWithUsername(
          trimmedUsername,
          password,
          fullName,
          recoveryHandle
        );
        if (!result.ok || !result.session) {
          setError(result.error ?? 'Could not create your account. Please try again.');
          return;
        }

        try {
          window.localStorage.setItem(LAST_USERNAME_KEY, result.session.usernameKey);
        } catch {
          // Ignore storage error
        }
        onAuthenticated(result.session);
      } else {
        const result = await logInWithUsername(trimmedUsername, password);
        if (!result.ok || !result.session) {
          setError(result.error ?? 'Could not log in. Check your username and password.');
          return;
        }

        try {
          window.localStorage.setItem(LAST_USERNAME_KEY, result.session.usernameKey);
        } catch {
          // Ignore storage error
        }
        onAuthenticated(result.session);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const result = await signInAdminWithGoogle();
      if (!result.ok || !result.session) {
        setError(result.error ?? 'Google Admin sign-in failed.');
        return;
      }
      onAuthenticated(result.session);
    } finally {
      setGoogleLoading(false);
    }
  };

  const inputBase =
    'w-full rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--color-navy)] placeholder:text-[var(--color-ink-subtle)] transition-colors focus:border-[var(--color-accent)] focus:bg-white focus:outline-none';

  return (
    <section className="landscape-compact-section relative flex min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] items-center overflow-hidden bg-[var(--color-navy)]">
      {!imgFailed ? (
        <img
          src={heroImg}
          alt="Modern European football stadium illuminated under a blue-hour sky"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
      ) : (
        <div
          aria-hidden="true"
          className="studio-hero-panel absolute inset-0"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0B1324]/92 via-[#0B1324]/78 to-[#0B1324]/65"
      />

      <div className="relative mx-auto w-full max-w-[1140px] px-4 py-8 sm:px-6 sm:py-12 landscape:py-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 landscape:grid-cols-12 landscape:gap-6 lg:grid-cols-12 lg:gap-12">
          <div className="landscape:col-span-6 lg:col-span-6">
            <p className="font-mono-num text-xs font-semibold uppercase tracking-widest text-blue-300">
              Season 2026 · Sunday, Dec 20 · 12:00 AM
            </p>
            <h1 className="font-display mt-3 text-[clamp(2.25rem,5.2vw,4.15rem)] leading-[0.98] font-extrabold tracking-tight text-white [text-wrap:balance]">
              Welcome to the{' '}
              <span className="text-blue-300">Elite Dream League Soccer</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base">
              Create your unique encrypted account to register your club and log back in anytime
              from any device to view your team pass, match history, and live league standings.
            </p>

            <div className="mt-7 sm:mt-9">
              <CountdownTimer
                size="md"
                tone="dark"
                label="Countdown to Matchday 1 · Sunday 12:00 AM"
              />
            </div>
          </div>

          <div className="landscape:col-span-6 lg:col-span-6">
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-white/20 bg-white p-5 sm:p-7 shadow-[0_24px_60px_-16px_rgba(11,19,36,0.55)]"
            >
              {mode === 'reset' ? (
                <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
                  <button
                    type="button"
                    onClick={backToLogin}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-navy)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to Log In</span>
                  </button>
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--color-accent)]">
                    {resetStep === 'handle'
                      ? 'Step 1 of 3'
                      : resetStep === 'formation'
                        ? 'Step 2 of 3'
                        : 'Step 3 of 3'}
                  </span>
                </div>
              ) : (
                <div
                  role="tablist"
                  aria-label="Account mode"
                  className="grid grid-cols-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => {
                      setMode('signup');
                      setError('');
                      setResetNotice('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
                      mode === 'signup'
                        ? 'bg-[var(--color-navy)] text-white shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]'
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Up</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setResetNotice('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
                      mode === 'login'
                        ? 'bg-[var(--color-navy)] text-white shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Log In</span>
                  </button>
                </div>
              )}

              <div className="mt-4 border-b border-[var(--color-line)] pb-3.5">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[var(--color-navy)]">
                  {mode === 'signup'
                    ? 'Create Player Account'
                    : mode === 'login'
                      ? 'Welcome Back'
                      : resetStep === 'handle'
                        ? 'Reset Password'
                        : resetStep === 'formation'
                          ? 'Backup Security Question'
                          : 'Set New Password'}
                </h2>
                <p className="mt-1 flex items-start gap-1.5 text-xs text-[var(--color-ink-muted)]">
                  {mode === 'reset' ? (
                    <KeyRound
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldCheck
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-pitch)]"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {mode === 'signup'
                      ? 'Passwords are encrypted with salted PBKDF2-SHA256 before saving.'
                      : mode === 'login'
                        ? 'Enter your unique username and password to restore your club & history.'
                        : resetStep === 'handle'
                          ? 'Enter your username and registered email or WhatsApp handle to verify your account.'
                          : resetStep === 'formation'
                            ? 'Confirm the preferred formation saved on your club registration.'
                            : 'For security, old passwords cannot be revealed. Create a new password below to log right back in.'}
                  </span>
                </p>
              </div>

              {resetNotice && (
                <div
                  role="status"
                  className="mt-4 rounded-lg border border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-accent)]"
                >
                  {resetNotice}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-[var(--color-live-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-live)]"
                >
                  {error}
                </div>
              )}

              {mode === 'reset' ? (
                <div className="mt-4 space-y-3.5">
                  {resetStep !== 'new_password' && (
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor="reset-username"
                          className="block text-xs font-semibold text-[var(--color-navy)]"
                        >
                          Unique Username *
                        </label>
                        {resetStep === 'formation' && (
                          <button
                            type="button"
                            onClick={() => {
                              setResetStep('handle');
                              setError('');
                              setResetNotice('');
                            }}
                            className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                          >
                            Change
                          </button>
                        )}
                      </div>
                      <input
                        id="reset-username"
                        type="text"
                        required
                        readOnly={resetStep === 'formation'}
                        autoComplete="username"
                        maxLength={40}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Your registered username"
                        className={`${inputBase} ${resetStep === 'formation' ? 'opacity-70' : ''}`}
                      />
                    </div>
                  )}

                  {resetStep === 'handle' && (
                    <div>
                      <label
                        htmlFor="reset-handle"
                        className="mb-1 block text-xs font-semibold text-[var(--color-navy)]"
                      >
                        Registered Email or WhatsApp Handle *
                      </label>
                      <input
                        id="reset-handle"
                        type="text"
                        required
                        maxLength={60}
                        value={resetHandle}
                        onChange={(e) => setResetHandle(e.target.value)}
                        placeholder="name@email.com or WhatsApp number / @handle"
                        className={inputBase}
                      />
                      <p className="mt-1 text-[11px] text-[var(--color-ink-subtle)]">
                        If this does not match, we will ask for your preferred formation.
                      </p>
                    </div>
                  )}

                  {resetStep === 'formation' && (
                    <div>
                      <span className="mb-1.5 block text-xs font-semibold text-[var(--color-navy)]">
                        Preferred Formation *
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {FORMATIONS.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setResetFormation(f)}
                            className={`rounded-lg border px-3 py-2 font-mono-num text-xs font-semibold transition-colors whitespace-nowrap ${
                              resetFormation === f
                                ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                                : 'border-[var(--color-line-strong)] bg-[var(--color-surface-elevated)] text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setResetStep('handle');
                          setError('');
                          setResetNotice('');
                        }}
                        className="mt-2.5 text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                      >
                        Try email or WhatsApp handle again
                      </button>
                    </div>
                  )}

                  {resetStep === 'new_password' && (
                    <>
                      <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-[var(--color-pitch-soft)] px-3.5 py-2.5 text-xs text-[var(--color-pitch)]">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-bold text-[var(--color-navy)]">
                            Identity verified for @{verifiedUsernameKey}
                          </p>
                          <p className="mt-0.5 text-[11px]">
                            Matched via{' '}
                            {verifiedVia === 'handle'
                              ? 'Email / WhatsApp handle'
                              : 'Preferred formation'}
                            . Choose your new encrypted password below.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reset-new-password"
                          className="mb-1 block text-xs font-semibold text-[var(--color-navy)]"
                        >
                          New Password (min 6 characters) *
                        </label>
                        <div className="relative">
                          <input
                            id="reset-new-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            maxLength={100}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Create a new strong password"
                            className={`${inputBase} pr-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--color-ink-subtle)] hover:text-[var(--color-navy)]"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reset-confirm-password"
                          className="mb-1 block text-xs font-semibold text-[var(--color-navy)]"
                        >
                          Confirm New Password *
                        </label>
                        <input
                          id="reset-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          maxLength={100}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Re-enter your new password"
                          className={inputBase}
                        />
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="auth-username"
                      className="mb-1 block text-xs font-semibold text-[var(--color-navy)]"
                    >
                      Unique Username *
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      required
                      autoComplete="username"
                      maxLength={40}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={mode === 'signup' ? 'e.g. samuel_fc' : 'Your username'}
                      className={inputBase}
                    />
                    {mode === 'signup' && previewKey.length >= 3 && (
                      <p className="mt-1 font-mono-num text-[11px] font-medium text-[var(--color-pitch)]">
                        Saved as @{previewKey}
                      </p>
                    )}
                  </div>

                  {mode === 'signup' && (
                    <>
                      <div>
                        <label
                          htmlFor="auth-fullname"
                          className="mb-1 block text-xs font-semibold text-[var(--color-navy)]"
                        >
                          Display Name (Optional)
                        </label>
                        <input
                          id="auth-fullname"
                          type="text"
                          maxLength={45}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your name"
                          className={inputBase}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="auth-recovery-handle"
                          className="mb-1 block text-xs font-semibold text-[var(--color-navy)]"
                        >
                          Email or WhatsApp Handle (For Password Reset)
                        </label>
                        <input
                          id="auth-recovery-handle"
                          type="text"
                          maxLength={60}
                          value={recoveryHandle}
                          onChange={(e) => setRecoveryHandle(e.target.value)}
                          placeholder="name@email.com or WhatsApp number"
                          className={inputBase}
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-semibold text-[var(--color-navy)]"
                      >
                        Password {mode === 'signup' ? '(min 6 characters) *' : '*'}
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={openResetMode}
                          className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                        >
                          Reset password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        maxLength={100}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'signup' ? 'Create a strong password' : 'Enter your password'
                        }
                        className={`${inputBase} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--color-ink-subtle)] hover:text-[var(--color-navy)]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        className="mb-1 block text-xs font-semibold text-[var(--color-navy)]"
                      >
                        Confirm Password *
                      </label>
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        maxLength={100}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        className={inputBase}
                      />
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="group mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>
                      {mode === 'signup'
                        ? 'Encrypting & Creating...'
                        : mode === 'reset'
                          ? resetStep === 'new_password'
                            ? 'Encrypting & Saving...'
                            : 'Checking Security Answer...'
                          : 'Verifying...'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'signup'
                        ? 'Create Account & Continue'
                        : mode === 'login'
                          ? 'Log In to My Team'
                          : resetStep === 'handle'
                            ? 'Verify Email / WhatsApp Handle'
                            : resetStep === 'formation'
                              ? 'Verify Preferred Formation'
                              : 'Save New Password & Log In'}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              <div className="mt-4 flex items-center gap-3 text-[11px] font-medium text-[var(--color-ink-subtle)]">
                <span className="h-px flex-1 bg-[var(--color-line)]" />
                <span>or league admin</span>
                <span className="h-px flex-1 bg-[var(--color-line)]" />
              </div>

              <button
                type="button"
                disabled={submitting || googleLoading}
                onClick={handleGoogleAdminSignIn}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--color-navy)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] disabled:opacity-60"
              >
                {googleLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                )}
                <span>Admin Sign-In with Google</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
