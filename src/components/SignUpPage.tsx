import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import {
  logInWithUsername,
  signInAdminWithGoogle,
  signUpWithUsername,
} from '../services/leagueStore';
import type { AuthSession } from '../types/league';
import { isAdminAccessKey, normalizeUsername } from '../utils/cryptoAuth';
import { CountdownTimer } from './CountdownTimer';

import heroImg from '../assets/images/elite_stadium_gold_hero_1797617906931.jpg';

const LAST_USERNAME_KEY = 'edls-last-username-v1';

interface SignUpPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

export function SignUpPage({ onAuthenticated }: SignUpPageProps) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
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
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const previewKey = normalizeUsername(username);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError('Enter your username to continue.');
      return;
    }

    setSubmitting(true);
    try {
      // Check hashed admin key without exposing it in source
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

        const result = await signUpWithUsername(trimmedUsername, password, fullName);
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
    } catch {
      setError('Network error while connecting to league servers. Please try again.');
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

  return (
    <section className="landscape-compact-section relative flex min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] items-center overflow-hidden bg-[#060A09]">
      {!imgFailed ? (
        <img
          src={heroImg}
          alt="Championship football stadium illuminated by golden floodlights at night"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#07130F] via-[#060A09] to-[#1A1408]"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#060A09]/78 via-[#060A09]/72 to-[#060A09]/94"
      />

      <div className="relative mx-auto w-full max-w-[1100px] px-4 py-8 sm:px-6 sm:py-12 landscape:py-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 landscape:grid-cols-12 landscape:gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="landscape:col-span-6 lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-[var(--color-gold)]">
              Season 2026 · Kickoff Sunday, Dec 20 · 12:00 AM
            </p>
            <h1 className="font-display mt-2.5 text-[clamp(2.2rem,5.2vw,4.25rem)] leading-[0.96] font-bold tracking-tight text-white [text-wrap:balance]">
              Welcome to the{' '}
              <span className="text-[var(--color-gold)]">Elite Dream League Soccer</span>
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
              Create your unique encrypted account to register your club and log back in anytime
              from any device to view your team pass, match history, and live league standings.
            </p>

            <div className="mt-6 sm:mt-8">
              <CountdownTimer size="md" label="Countdown to Matchday 1 · Sunday 12:00 AM" />
            </div>
          </div>

          <div className="landscape:col-span-6 lg:col-span-6">
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-[var(--color-gold-line)] bg-[#0A110F]/92 p-5 sm:p-7 backdrop-blur-md shadow-2xl"
            >
              {/* Mode Switcher: Sign Up / Log In */}
              <div
                role="tablist"
                aria-label="Account mode"
                className="grid grid-cols-2 rounded-lg border border-white/10 bg-[var(--color-canvas)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold transition-colors ${
                    mode === 'signup'
                      ? 'bg-[var(--color-gold)] text-[#0A0E0C]'
                      : 'text-[var(--color-ink-muted)] hover:text-white'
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
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold transition-colors ${
                    mode === 'login'
                      ? 'bg-[var(--color-gold)] text-[#0A0E0C]'
                      : 'text-[var(--color-ink-muted)] hover:text-white'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Log In</span>
                </button>
              </div>

              <div className="mt-4 border-b border-white/10 pb-3">
                <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                  {mode === 'signup' ? 'Create Player Account' : 'Welcome Back'}
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--color-ink-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--color-pitch)]" aria-hidden="true" />
                  <span>
                    {mode === 'signup'
                      ? 'Passwords are encrypted with salted PBKDF2-SHA256 before saving.'
                      : 'Enter your unique username and password to restore your club & history.'}
                  </span>
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-md border border-red-400/40 bg-[var(--color-live-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-live)]"
                >
                  {error}
                </div>
              )}

              <div className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="auth-username"
                    className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]"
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
                    className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-gold)] focus:outline-none"
                  />
                  {mode === 'signup' && previewKey.length >= 3 && (
                    <p className="mt-1 font-mono-num text-[11px] text-[var(--color-pitch)]">
                      Saved as @{previewKey}
                    </p>
                  )}
                </div>

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]"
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
                      className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-gold)] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]"
                  >
                    Password {mode === 'signup' ? '(min 6 characters) *' : '*'}
                  </label>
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
                      className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] py-2.5 pl-3.5 pr-10 text-sm text-white placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-gold)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--color-ink-subtle)] hover:text-white"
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
                      className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]"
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
                      className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-gold)] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="group mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--color-gold)] px-5 py-3 text-sm font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{mode === 'signup' ? 'Encrypting & Creating...' : 'Verifying...'}</span>
                  </>
                ) : (
                  <>
                    <span>{mode === 'signup' ? 'Create Account & Continue' : 'Log In to My Team'}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              <div className="mt-4 flex items-center gap-3 text-[11px] text-[var(--color-ink-subtle)]">
                <span className="h-px flex-1 bg-white/10" />
                <span>or league admin</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <button
                type="button"
                disabled={submitting || googleLoading}
                onClick={handleGoogleAdminSignIn}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-[var(--color-gold-line)] disabled:opacity-60"
              >
                {googleLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-gold)]" aria-hidden="true" />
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
