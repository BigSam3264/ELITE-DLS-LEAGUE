import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Edit3, Gavel, LogOut } from 'lucide-react';
import type { RegisteredTeam } from '../types/league';
import { CountdownTimer } from './CountdownTimer';
import { RulesAndRegulationsSection } from './RulesAndRegulations';
import { TeamCrest } from './TeamCrest';

import tunnelImg from '../assets/images/registration_tunnel_banner_1797964468497.jpg';
import trophyImg from '../assets/images/championship_trophy_emblem_1797964466776.jpg';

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
  const [trophyFailed, setTrophyFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const registeredLabel = new Date(team.registeredAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="bg-[var(--color-canvas)]">
      {/* Dramatic Tunnel Hero Section */}
      <section className="landscape-compact-section relative flex min-h-[calc(70dvh)] flex-col justify-center overflow-hidden bg-[var(--color-navy)]">
        {!imgFailed ? (
          <img
            src={tunnelImg}
            alt="Modern European football club players tunnel opening to a bright pitch"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-60"
          />
        ) : (
          <div aria-hidden="true" className="studio-hero-panel absolute inset-0" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1324]/92 via-[#0B1324]/80 to-[#0B1324]/70"
        />

        <div className="relative mx-auto w-full max-w-[1140px] px-4 py-10 sm:px-6 sm:py-14 landscape:py-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-8 landscape:grid-cols-12 landscape:gap-6 lg:grid-cols-12 lg:gap-10">
            <div className="landscape:col-span-7 lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Official Club Pass Active</span>
              </div>

              {leagueStarted ? (
                <>
                  <h1 className="font-display mt-3 text-[clamp(2.25rem,4.8vw,3.9rem)] leading-[0.98] font-extrabold tracking-tight text-white [text-wrap:balance]">
                    The countdown is over —{' '}
                    <span className="text-blue-300">
                      Matchday 1 fixtures are live
                    </span>
                  </h1>
                  <p className="mt-4 max-w-lg text-sm sm:text-base leading-relaxed text-slate-200">
                    <strong className="font-semibold text-white">{team.teamName}</strong> is in the
                    official Round 1 &amp; Round 2 rotation. Open the Matchday Hub to see your
                    fixtures, results, and league table.
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-display mt-3 text-[clamp(2.25rem,4.8vw,3.9rem)] leading-[0.98] font-extrabold tracking-tight text-white [text-wrap:balance]">
                    You&apos;re all done for now,{' '}
                    <span className="text-blue-300">
                      check back after the countdown
                    </span>
                  </h1>
                  <p className="mt-4 max-w-lg text-sm sm:text-base leading-relaxed text-slate-200">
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
                  tone="dark"
                  label="Matchday 1 Release · Sunday, Dec 20 · 12:00 AM"
                />
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {leagueStarted && (
                  <button
                    type="button"
                    onClick={onViewFixtures}
                    className="group inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] whitespace-nowrap shrink-0"
                  >
                    <span>View Matchday Hub</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onEditTeam}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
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
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white px-4 py-3 text-sm font-semibold text-[var(--color-navy)] transition-colors hover:bg-blue-50 whitespace-nowrap shrink-0"
                >
                  <Gavel className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Official Rules</span>
                </button>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-2 px-3 py-3 text-sm font-medium text-white/80 transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {/* Crisp White Official Entry Pass Card with Trophy Artwork */}
            <div className="landscape:col-span-5 lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-white/20 bg-white shadow-[0_24px_60px_-16px_rgba(11,19,36,0.55)]">
                <div className="flex items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-6 py-3.5 text-xs">
                  <span className="font-bold uppercase tracking-wider text-[var(--color-accent)]">
                    Official Entry Pass
                  </span>
                  <span className="font-mono-num font-semibold text-[var(--color-navy)]">
                    {team.passNumber}
                  </span>
                </div>

                <div className="p-6">
                  <div className="flex items-center gap-4">
                    <TeamCrest team={team} size="lg" />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display truncate text-2xl sm:text-3xl font-extrabold leading-tight text-[var(--color-navy)]">
                        {team.teamName}
                      </h2>
                      <p className="mt-0.5 truncate text-sm text-[var(--color-ink-muted)]">
                        {team.managerName}
                      </p>
                    </div>
                    {!trophyFailed && (
                      <div className="hidden sm:block h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[#EAEEF3]">
                        <img
                          src={trophyImg}
                          alt="Championship trophy emblem"
                          referrerPolicy="no-referrer"
                          onError={() => setTrophyFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--color-line)] pt-5 text-xs">
                    <div>
                      <dt className="text-[var(--color-ink-subtle)]">Home Stadium</dt>
                      <dd className="mt-0.5 truncate font-semibold text-[var(--color-navy)]">
                        {team.stadium}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-ink-subtle)]">Formation</dt>
                      <dd className="mt-0.5 font-mono-num font-bold text-[var(--color-navy)]">
                        {team.formation}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-ink-subtle)]">Captain</dt>
                      <dd className="mt-0.5 truncate font-semibold text-[var(--color-navy)]">
                        {team.captain}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-ink-subtle)]">Registered</dt>
                      <dd className="mt-0.5 font-mono-num font-semibold text-[var(--color-navy)]">
                        {registeredLabel}
                      </dd>
                    </div>
                    <div className="col-span-2 flex items-center justify-between gap-2 border-t border-[var(--color-line)] pt-3">
                      <dt className="text-[var(--color-ink-subtle)]">Saved Account</dt>
                      <dd className="truncate font-mono-num font-bold text-[var(--color-pitch)]">
                        @{team.ownerUsername || 'player'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[var(--color-ink-subtle)]">Contact</dt>
                      <dd className="mt-0.5 truncate font-semibold text-[var(--color-navy)]">
                        {team.contact}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Official Tournament Rules on Daylight Canvas */}
      <div className="mx-auto max-w-[1140px] px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <RulesAndRegulationsSection
          id="post-reg-rules"
          eyebrow="Read Before Kickoff · 12:00 AM"
        />
      </div>
    </div>
  );
}
