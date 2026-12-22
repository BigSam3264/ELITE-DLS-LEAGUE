import { useEffect } from 'react';
import {
  AlertTriangle,
  Clock,
  FileCheck2,
  Gavel,
  Scale,
  ShieldAlert,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';

interface RuleSection {
  number: number;
  title: string;
  icon: typeof Clock;
  intro?: string;
  bullets: string[];
  critical?: boolean;
}

const RULE_SECTIONS: RuleSection[] = [
  {
    number: 1,
    title: 'MATCH TIME',
    icon: Clock,
    bullets: [
      'Every match must be played within the scheduled time.',
      'Managers must contact their opponents to arrange their matches.',
      'Any manager who fails to show up within the agreed time risks a forfeit.',
      'No unnecessary delays or excuses.',
    ],
  },
  {
    number: 2,
    title: 'NETWORK ISSUES & DISCONNECTIONS',
    icon: WifiOff,
    critical: true,
    bullets: [
      'If a match disconnects due to network issues, both managers should try to reconnect and continue.',
      'Each manager is allowed a maximum of 3 network-related interruptions.',
      'Once a manager experiences the 3rd disconnection, that manager automatically forfeits the match.',
      'Any opponent that forfeits after 70mins will be recorded as loss as any excuse will not be tolerated.',
      'No fourth chance!',
      "Don't use network issues as an excuse to avoid losing.",
    ],
  },
  {
    number: 3,
    title: 'FORFEIT RULES',
    icon: ShieldAlert,
    intro: 'A manager automatically forfeits if:',
    bullets: [
      'They fail to play within the deadline.',
      'They refuse to respond to their opponent.',
      'They disconnect 3 times during a match.',
      'They deliberately waste time or disrupt the game.',
      'They refuse to follow the tournament rules.',
    ],
  },
  {
    number: 4,
    title: 'FAIR PLAY',
    icon: Scale,
    bullets: [
      'No cheating or exploiting game glitches.',
      'No intentional disconnection to avoid defeat.',
      'No insulting, fighting or disrespecting other managers.',
      'All managers must play fairly.',
    ],
  },
  {
    number: 5,
    title: 'MATCH RESULTS',
    icon: FileCheck2,
    bullets: [
      'Both managers must provide screenshots of their match results.',
      'Results must be reported immediately after each match.',
      'Any disputed result must be reported to the admin with evidence.',
    ],
  },
  {
    number: 6,
    title: 'DEADLINES',
    icon: Clock,
    bullets: [
      'Every fixture must be completed before the announced deadline.',
      'Managers should not wait until the last minute.',
      'Failure to complete a fixture without a valid reason may result in a 3-0 forfeit loss.',
    ],
  },
  {
    number: 7,
    title: 'ADMIN DECISIONS',
    icon: Gavel,
    bullets: [
      'The admin has the final say in all disputes.',
      'Anyone caught violating the rules may receive a warning, point deduction or disqualification.',
      'No manager is above the rules.',
    ],
  },
];

function RulesBody({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
        Welcome to the league, managers! This tournament is strictly for serious players who are
        ready to compete, show sportsmanship and fight for the trophy. Every manager is expected to
        follow the rules.{' '}
        <strong className="font-bold text-[var(--color-navy)]">No excuses!</strong>
      </p>

      <div
        className={
          compact
            ? 'grid grid-cols-1 gap-3'
            : 'grid grid-cols-1 gap-4 md:grid-cols-2'
        }
      >
        {RULE_SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <article
              key={section.number}
              className={`rounded-xl border p-4 sm:p-5 ${
                section.critical
                  ? 'border-red-200 bg-[var(--color-live-soft)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-elevated)]'
              } ${!compact && section.number === 7 ? 'md:col-span-2' : ''}`}
            >
              <div
                className={`flex items-center gap-2.5 border-b pb-2.5 ${
                  section.critical ? 'border-red-200' : 'border-[var(--color-line)]'
                }`}
              >
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    section.critical
                      ? 'bg-[var(--color-live)] text-white'
                      : 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-display text-base font-extrabold tracking-tight text-[var(--color-navy)] sm:text-lg">
                  {section.number}. {section.title}
                </h3>
              </div>

              {section.intro && (
                <p className="mt-3 text-xs font-semibold text-[var(--color-navy)]">
                  {section.intro}
                </p>
              )}

              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--color-ink-muted)] sm:text-[13px]">
                {section.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        section.critical ? 'bg-[var(--color-live)]' : 'bg-[var(--color-accent)]'
                      }`}
                    />
                    <span
                      className={
                        section.critical && bullet.includes('fourth')
                          ? 'font-bold text-[var(--color-live)]'
                          : ''
                      }
                    >
                      {bullet}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      {/* Final Warning Callout */}
      <div className="rounded-xl bg-[var(--color-navy)] p-5 sm:p-6 text-white shadow-sm">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>FINAL WARNING</span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">
          This is a competitive league, not a playground. Respect the game, respect your opponents
          and respect the rules.
        </p>
        <p className="font-display mt-3 text-lg font-extrabold tracking-tight text-white sm:text-xl">
          3 TIMES NETWORK DISCONNECTION = AUTOMATIC FORFEIT. NO 4TH CHANCE!
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs font-bold tracking-wide">
          <span className="inline-flex items-center gap-1.5 text-blue-300">
            <Trophy className="h-4 w-4" aria-hidden="true" />
            <span>LET THE BEST MANAGER WIN!</span>
          </span>
          <span className="text-emerald-300">GOOD LUCK TO ALL MANAGERS!</span>
        </div>
      </div>
    </div>
  );
}

interface RulesAndRegulationsSectionProps {
  id?: string;
  eyebrow?: string;
  className?: string;
}

export function RulesAndRegulationsSection({
  id = 'official-rules',
  eyebrow = 'Mandatory Tournament Guidelines',
  className = '',
}: RulesAndRegulationsSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`studio-card rounded-2xl p-5 sm:p-7 ${className}`}
    >
      <div className="mb-5 border-b border-[var(--color-line)] pb-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
          <Gavel className="h-4 w-4" aria-hidden="true" />
          <span>{eyebrow}</span>
        </div>
        <h2
          id={`${id}-title`}
          className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--color-navy)] sm:text-3xl [text-wrap:balance]"
        >
          DREAM LEAGUE SOCCER (DLS) TOURNAMENT – OFFICIAL RULES &amp; REGULATIONS
        </h2>
      </div>

      <RulesBody />
    </section>
  );
}

interface RulesModalProps {
  isOpen: boolean;
  onAcknowledge: () => void;
}

export function RulesModal({ isOpen, onAcknowledge }: RulesModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onAcknowledge();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onAcknowledge]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1324]/65 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onAcknowledge();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--color-line)] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-line)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent)]">
              <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Please Read Before Checking Fixtures</span>
            </div>
            <h2
              id="rules-modal-title"
              className="font-display mt-1 text-xl font-extrabold leading-tight tracking-tight text-[var(--color-navy)] sm:text-2xl"
            >
              DREAM LEAGUE SOCCER (DLS) TOURNAMENT – OFFICIAL RULES &amp; REGULATIONS
            </h2>
          </div>
          <button
            type="button"
            onClick={onAcknowledge}
            aria-label="Close rules dialog"
            className="shrink-0 rounded-lg p-1.5 text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-navy)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <RulesBody compact />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-5 py-3.5 sm:px-6">
          <span className="text-[11px] font-medium text-[var(--color-ink-muted)]">
            3 network disconnections = automatic forfeit. No 4th chance!
          </span>
          <button
            type="button"
            onClick={onAcknowledge}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] sm:text-sm whitespace-nowrap"
          >
            <span>I Understand &amp; Continue</span>
          </button>
        </div>
      </div>
    </div>
  );
}
