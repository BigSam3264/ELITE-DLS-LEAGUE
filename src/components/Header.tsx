import { Trophy, Upload } from 'lucide-react';
import type { AuthSession } from '../types/league';

export type AppView = 'auth' | 'register' | 'complete' | 'user' | 'admin';

interface HeaderProps {
  currentView: AppView;
  session: AuthSession | null;
  hasRegistration: boolean;
  leagueStarted: boolean;
  onNavigate: (view: AppView) => void;
  onPrimaryAction: () => void;
  onOpenUploader?: () => void;
}

export function Header({
  currentView,
  session,
  hasRegistration,
  leagueStarted,
  onNavigate,
  onPrimaryAction,
  onOpenUploader,
}: HeaderProps) {
  if (currentView === 'auth' || !session) {
    return (
      <header className="sticky top-0 z-30 border-b border-[var(--color-line)] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-[1200px] items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[var(--color-navy)] text-white shadow-sm">
              <Trophy className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
            </span>
            <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[var(--color-navy)] whitespace-nowrap">
              Elite Dream League
            </span>
          </div>
          <span className="truncate font-mono-num text-[11px] sm:text-xs font-semibold text-[var(--color-accent)] whitespace-nowrap shrink-0">
            Season 2026 · Dec 20
          </span>
        </div>
      </header>
    );
  }

  const isAdmin = session.role === 'admin';

  const primaryLabel = isAdmin
    ? currentView === 'admin'
      ? 'Upload Result'
      : 'Admin Console'
    : leagueStarted && currentView !== 'user'
      ? 'Matchday Hub'
      : currentView === 'complete'
        ? 'Edit Team'
        : hasRegistration
          ? 'My Team Pass'
          : 'Register Team';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-line)] bg-white/92 backdrop-blur-md shadow-[0_1px_2px_rgba(11,19,36,0.03)]">
      <div className="mx-auto flex h-14 sm:h-16 max-w-[1200px] items-center justify-between gap-3 sm:gap-6 px-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() =>
            onNavigate(
              isAdmin
                ? 'admin'
                : leagueStarted
                  ? 'user'
                  : hasRegistration
                    ? 'complete'
                    : 'register'
            )
          }
          className="group flex items-center gap-2.5 shrink-0 whitespace-nowrap"
        >
          <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[var(--color-navy)] text-white transition-colors group-hover:bg-[var(--color-accent)]">
            <Trophy className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
          </span>
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[var(--color-navy)] transition-colors group-hover:text-[var(--color-accent)]">
            Elite Dream League
          </span>
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--color-ink-muted)]"
        >
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`relative py-5 whitespace-nowrap shrink-0 transition-colors hover:text-[var(--color-navy)] ${
                  currentView === 'admin'
                    ? 'font-semibold text-[var(--color-accent)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[var(--color-accent)]'
                    : ''
                }`}
              >
                Admin Console
              </button>
              {onOpenUploader && (
                <button
                  type="button"
                  onClick={onOpenUploader}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[var(--color-navy)] transition-colors hover:text-[var(--color-accent)]"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload Results</span>
                </button>
              )}
            </>
          )}

          {!isAdmin && leagueStarted && (
            <button
              type="button"
              onClick={() => onNavigate('user')}
              className={`relative py-5 whitespace-nowrap shrink-0 transition-colors hover:text-[var(--color-navy)] ${
                currentView === 'user'
                  ? 'font-semibold text-[var(--color-accent)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[var(--color-accent)]'
                  : ''
              }`}
            >
              Fixtures &amp; Table
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('register')}
            className={`relative py-5 whitespace-nowrap shrink-0 transition-colors hover:text-[var(--color-navy)] ${
              currentView === 'register'
                ? 'font-semibold text-[var(--color-accent)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[var(--color-accent)]'
                : ''
            }`}
          >
            Team Registration
          </button>

          {hasRegistration && (
            <button
              type="button"
              onClick={() => onNavigate('complete')}
              className={`relative py-5 whitespace-nowrap shrink-0 transition-colors hover:text-[var(--color-navy)] ${
                currentView === 'complete'
                  ? 'font-semibold text-[var(--color-accent)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[var(--color-accent)]'
                  : ''
              }`}
            >
              My Team Pass
            </button>
          )}
        </nav>

        <button
          type="button"
          onClick={onPrimaryAction}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)]"
        >
          {isAdmin && currentView === 'admin' && (
            <Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          )}
          <span>{primaryLabel}</span>
        </button>
      </div>
    </header>
  );
}
