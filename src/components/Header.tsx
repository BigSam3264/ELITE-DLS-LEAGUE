import { Upload } from 'lucide-react';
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
      <header className="sticky top-0 z-30 border-b border-[var(--color-line)] bg-[#060A09]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-[1200px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <span className="font-display text-lg sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Elite Dream League
          </span>
          <span className="truncate text-[11px] sm:text-xs font-medium text-[var(--color-gold)] whitespace-nowrap shrink-0">
            Kickoff Dec 20 · 12 AM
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
      ? 'Matchday 1'
      : currentView === 'complete'
        ? 'Edit Team'
        : hasRegistration
          ? 'My Team Pass'
          : 'Register Team';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-line)] bg-[#060A09]/92 backdrop-blur-md">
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
          className="font-display text-lg sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 transition-colors hover:text-[var(--color-gold)]"
        >
          Elite Dream League
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-[var(--color-ink-muted)]"
        >
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  currentView === 'admin' ? 'text-[var(--color-gold)]' : ''
                }`}
              >
                Admin Console
              </button>
              {onOpenUploader && (
                <button
                  type="button"
                  onClick={onOpenUploader}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[var(--color-gold)] transition-colors hover:text-white"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload Results &amp; Scorers</span>
                </button>
              )}
            </>
          )}

          {!isAdmin && leagueStarted && (
            <button
              type="button"
              onClick={() => onNavigate('user')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                currentView === 'user' ? 'text-[var(--color-gold)]' : ''
              }`}
            >
              Fixtures &amp; Table
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('register')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentView === 'register' ? 'text-[var(--color-gold)]' : ''
            }`}
          >
            Team Registration
          </button>

          {hasRegistration && (
            <button
              type="button"
              onClick={() => onNavigate('complete')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                currentView === 'complete' ? 'text-[var(--color-gold)]' : ''
              }`}
            >
              My Team Pass
            </button>
          )}
        </nav>

        <button
          type="button"
          onClick={onPrimaryAction}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[var(--color-gold)] px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)]"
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
