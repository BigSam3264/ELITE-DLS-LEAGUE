import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { AuthSession } from '../types/league';
import { CountdownTimer } from './CountdownTimer';

const HERO_IMG = '/src/assets/images/elite_stadium_gold_hero_1797617906931.jpg';
const ADMIN_ACCESS_KEY = '32649200';

interface SignUpPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

export function SignUpPage({ onAuthenticated }: SignUpPageProps) {
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUsername = username.trim();

    if (!trimmedUsername) {
      setError('Enter your username to continue.');
      return;
    }

    const isAdmin = trimmedUsername === ADMIN_ACCESS_KEY;

    const session: AuthSession = {
      username: isAdmin ? 'League Admin' : trimmedUsername,
      displayName: isAdmin
        ? fullName.trim() || 'League Administrator'
        : fullName.trim() || trimmedUsername,
      email: email.trim(),
      role: isAdmin ? 'admin' : 'user',
      signedInAt: new Date().toISOString(),
    };

    setError('');
    onAuthenticated(session);
  };

  return (
    <section className="landscape-compact-section relative flex min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] items-center overflow-hidden bg-[#060A09]">
      {!imgFailed ? (
        <img
          src={HERO_IMG}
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
              Sign up to register your team before the countdown ends. Matchday 1 fixtures release
              automatically at 12:00 AM on Sunday, Dec 20.
            </p>

            <div className="mt-6 sm:mt-8">
              <CountdownTimer size="md" label="Countdown to Matchday 1 · Sunday 12:00 AM" />
            </div>
          </div>

          <div className="landscape:col-span-6 lg:col-span-6">
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-[var(--color-gold-line)] bg-[#0A110F]/92 p-5 sm:p-8 backdrop-blur-md shadow-2xl"
            >
              <div className="border-b border-white/10 pb-4">
                <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                  Sign Up
                </h2>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                  Enter your details to proceed to team registration.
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

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="auth-username"
                    className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
                  >
                    Username *
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    required
                    autoComplete="username"
                    maxLength={40}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-gold)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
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

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
                  >
                    Email Address (Optional)
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    maxLength={80}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-gold)] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="group mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--color-gold)] px-5 py-3 text-sm font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)]"
              >
                <span>Continue</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
