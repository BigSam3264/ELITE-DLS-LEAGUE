import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Edit3, Gavel, LogOut } from 'lucide-react';
import type { RegisteredTeam } from '../types/league';
import { CountdownTimer } from './CountdownTimer';
import { RulesAndRegulationsSection } from './RulesAndRegulations';
import { TeamCrest } from './TeamCrest';

import tunnelImg from '../assets/images/elite_tunnel_walkout_1797617907327.jpg';

interface RegistrationCompletePageProps {
  team: RegisteredTeam;
  leagueStarted: boolean;
  onEditTeam: () => void;
  onViewFixtures: () => void;
  onSignOut: () => void;
}

export function RegistrationCompletePage({
  team,
  leagueStarted,
  onEditTeam,
  onViewFixtures,
  onSignOut,
}: RegistrationCompletePageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const registeredLabel = new Date(team.registeredAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <section className="landscape-compact-section relative flex min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] flex-col justify-center overflow-hidden bg-[#060A09]">
      {!imgFailed ? (
        <img
          src={tunnelImg}
          alt="Stadium players tunnel opening out to a floodlit emerald pitch"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-50"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#07130F] via-[#060A09] to-[#141007]"
        />
      )}

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#060A09]/85 via-[#060A09]/78 to-[#060A09]/95"
      />

      <div className="relative mx-auto w-full max-w-[1100px] px-4 py-10 sm:px-6 sm:py-14 landscape:py-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 items-center gap-8 landscape:grid-cols-12 landscape:gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="landscape:col-span-7 lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-pitch)]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>My Team Pass</span>
            </div>

            {leagueStarted ? (
              <>
                <h1 className="font-display mt-3 text-[clamp(2.4rem,5vw,4.25rem)] leading-[0.98] font-bold tracking-tight text-white [text-wrap:balance]">
                  The countdown is over —{' '}
                  <span className="text-[var(--color-gold)]">
                    Matchday 1 fixtures are live
                  </span>
                </h1>
                <p className="mt-4 max-w-lg text-base leading-relaxed text-white/80">
                  <strong className="font-semibold text-white">{team.teamName}</strong> is in the
                  official Round 1 &amp; Round 2 rotation. Open the Matchday 1 view to see your
                  fixtures, results, and league table.
                </p>
              </>
            ) : (
              <>
                <h1 className="font-display mt-3 text-[clamp(2.4rem,5vw,4.25rem)] leading-[0.98] font-bold tracking-tight text-white [text-wrap:balance]">
                  You&apos;re all done for now,{' '}
                  <span className="text-[var(--color-gold)]">
                    check back after the countdown
                  </span>
                </h1>
                <p className="mt-4 max-w-lg text-base leading-relaxed text-white/80">
                  <strong className="font-semibold text-white">{team.teamName}</strong> is
                  registered. Matchday 1 fixtures will automatically appear here at{' '}
                  <strong className="font-semibold text-white">
                    12:00 AM on Sunday, Dec 20, 2026
                  </strong>
                  .
                </p>
              </>
            )}

            <div className="mt-8">
              <CountdownTimer
                size="lg"
                label="Matchday 1 Release · Sunday, Dec 20 · 12:00 AM"
              />
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              {leagueStarted && (
                <button
                  type="button"
                  onClick={onViewFixtures}
                  className="group inline-flex items-center gap-2 rounded-md bg-[var(--color-gold)] px-5 py-3 text-sm font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)] whitespace-nowrap shrink-0"
                >
                  <span>View Matchday 1 Fixtures</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              )}

              <button
                type="button"
                onClick={onEditTeam}
                className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-white/5 px-4 py-3 text-sm font-medium text-white transition-colors hover:border-[var(--color-gold-line)] hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <Edit3 className="h-4 w-4" aria-hidden="true" />
                <span>Edit Team</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  document
                    .getElementById('post-reg-rules')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-2 rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C] whitespace-nowrap shrink-0"
              >
                <Gavel className="h-4 w-4" aria-hidden="true" />
                <span>Official Rules</span>
              </button>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-3 py-3 text-sm font-medium text-white/75 transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <div className="landscape:col-span-5 lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-[var(--color-gold-line)] bg-[#0A110F]/92 p-6 sm:p-7 backdrop-blur-md shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5 text-xs">
                <span className="font-semibold text-[var(--color-gold)]">
                  Official Entry Pass
                </span>
                <span className="font-mono-num text-white/75">{team.passNumber}</span>
              </div>

              <div className="my-6 flex items-center gap-4">
                <TeamCrest team={team} size="lg" />
                <div className="min-w-0">
                  <h2 className="font-display truncate text-3xl font-bold leading-none text-white">
                    {team.teamName}
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--color-ink-muted)] truncate">
                    {team.managerName}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-4 border-t border-white/10 pt-5 text-xs">
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Home Stadium</dt>
                  <dd className="mt-0.5 font-medium text-white truncate">{team.stadium}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Formation</dt>
                  <dd className="mt-0.5 font-mono-num font-semibold text-white">
                    {team.formation}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Captain</dt>
                  <dd className="mt-0.5 font-medium text-white truncate">{team.captain}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Registered</dt>
                  <dd className="mt-0.5 font-mono-num text-white">{registeredLabel}</dd>
                </div>
                <div className="col-span-2 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <dt className="text-[var(--color-ink-subtle)]">Saved Account</dt>
                  <dd className="font-mono-num font-semibold text-[var(--color-pitch)] truncate">
                    @{team.ownerUsername || 'player'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[var(--color-ink-subtle)]">Contact</dt>
                  <dd className="mt-0.5 font-medium text-white truncate">{team.contact}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Official Tournament Rules & Regulations shown immediately after registration */}
        <div className="mt-12 sm:mt-16">
          <RulesAndRegulationsSection
            id="post-reg-rules"
            eyebrow="Read Before Kickoff · 12:00 AM"
          />
        </div>
      </div>
    </section>
  );
}
