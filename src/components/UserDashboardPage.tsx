import { useState } from 'react';
import { Check, Copy, Eye, Gavel, LogOut } from 'lucide-react';
import type { AuthSession, Match, RegisteredTeam } from '../types/league';
import {
  buildLeagueShareSummary,
  computeCleanSheets,
  computeHighestScoringTeams,
  computeTopAssists,
  computeTopScorers,
  getActiveRound,
  getCompletedResults,
} from '../utils/leagueStats';
import { formatFixtureWindow } from '../utils/scheduler';
import { computeStandings, formatMatchDate, getGoalDifferenceLabel } from '../utils/standings';
import { RulesAndRegulationsSection } from './RulesAndRegulations';
import { TeamCrest } from './TeamCrest';

import pitchBannerImg from '../assets/images/matchday_pitch_banner_1797964466108.jpg';

interface UserDashboardPageProps {
  session: AuthSession;
  teams: RegisteredTeam[];
  matches: Match[];
  appealsByTeam: Record<string, number>;
  nowMs?: number;
  onSignOut: () => void;
  onViewTeamPass: () => void;
  embeddedPreview?: boolean;
}

export function UserDashboardPage({
  session,
  teams,
  matches,
  appealsByTeam,
  nowMs = Date.now(),
  onSignOut,
  onViewTeamPass,
  embeddedPreview = false,
}: UserDashboardPageProps) {
  const [copied, setCopied] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  const teamsById = new Map(teams.map((t) => [t.id, t]));
  // Users see fixtures posted by admin AND any finalized/auto-drawn results so scores are never hidden
  const postedMatches = matches.filter(
    (m) =>
      (m.postedByAdmin === true || m.status === 'final' || m.autoDraw === true) &&
      teamsById.has(m.homeTeamId) &&
      teamsById.has(m.awayTeamId)
  );
  const postedOpenFixtures = postedMatches
    .filter((m) => m.status !== 'final')
    .sort((a, b) => a.matchday - b.matchday);
  const activeRound = getActiveRound(postedMatches);
  const completedResults = getCompletedResults(postedMatches);
  const liveMatches = postedMatches.filter((m) => m.status === 'live');

  const standings = computeStandings(teams, postedMatches, appealsByTeam, true);
  const topScorers = computeTopScorers(postedMatches, teams, true);
  const topAssists = computeTopAssists(postedMatches, teams, true);
  const highestScoringTeams = computeHighestScoringTeams(postedMatches, teams, true);
  const cleanSheets = computeCleanSheets(postedMatches, teams);

  const topScorer = topScorers[0] ?? null;
  const topAssist = topAssists[0] ?? null;
  const topAttackTeam = highestScoringTeams[0] ?? null;
  const topCleanSheet = cleanSheets.find((c) => c.cleanSheets > 0) ?? null;

  const handleCopySummary = async () => {
    const text = buildLeagueShareSummary(teams, postedMatches);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <div
      className={
        embeddedPreview
          ? 'px-5 py-6 sm:px-6'
          : 'mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8'
      }
    >
      {/* Editorial Stadium Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[var(--color-navy)] p-6 sm:p-8 text-white shadow-md">
        {!bannerFailed ? (
          <img
            src={pitchBannerImg}
            alt="Architectural football pitch with crisp morning light"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-40"
          />
        ) : (
          <div aria-hidden="true" className="studio-hero-panel absolute inset-0" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1324]/92 via-[#0B1324]/78 to-[#0B1324]/60"
        />

        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {embeddedPreview ? 'User View Preview · Read-Only' : `Read-Only · Round ${activeRound}`}
              </span>
            </div>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              League Hub &amp; Table
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-200">
              Signed in as {session.displayName}. One match per team daily — fixtures without an
              uploaded result after 24 hours auto-draw (0–0, 1 pt each). Only the admin can appeal
              (max 3 times total before the league ends).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById('user-official-rules')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[var(--color-navy)] shadow-sm transition-colors hover:bg-blue-50 whitespace-nowrap shrink-0"
            >
              <Gavel className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
              <span>Rules</span>
            </button>
            {teams.length > 0 && (
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>
            )}
            {!embeddedPreview && (
              <>
                <button
                  type="button"
                  onClick={onViewTeamPass}
                  className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] whitespace-nowrap shrink-0"
                >
                  My Team Pass
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Personal Club History saved under user's unique username */}
      {(() => {
        if (embeddedPreview || session.role === 'admin') return null;
        const myTeam = teams.find((t) => t.ownerUsername === session.usernameKey);
        if (!myTeam) return null;
        const myStanding = standings.find((r) => r.team.id === myTeam.id);
        const myPosition = standings.findIndex((r) => r.team.id === myTeam.id) + 1;
        const myHistory = postedMatches
          .filter(
            (m) =>
              (m.homeTeamId === myTeam.id || m.awayTeamId === myTeam.id) &&
              m.status !== 'scheduled'
          )
          .sort((a, b) => b.matchday - a.matchday);

        return (
          <section className="studio-card mt-8 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <TeamCrest team={myTeam} size="md" />
                <div className="min-w-0">
                  <p className="font-mono-num text-[11px] font-semibold text-[var(--color-pitch)]">
                    @{myTeam.ownerUsername} · My Club History
                  </p>
                  <h3 className="font-display truncate text-2xl font-extrabold leading-none text-[var(--color-navy)]">
                    {myTeam.teamName}
                  </h3>
                </div>
              </div>
              <div className="flex flex-wrap gap-5 font-mono-num text-xs">
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    Rank
                  </span>
                  <span className="text-sm font-bold text-[var(--color-accent)]">
                    {myPosition > 0 ? `#${myPosition}` : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    Record
                  </span>
                  <span className="text-sm font-bold text-[var(--color-navy)]">
                    {myStanding
                      ? `${myStanding.won}W-${myStanding.drawn}D-${myStanding.lost}L`
                      : '0W-0D-0L'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    Goals
                  </span>
                  <span className="text-sm font-bold text-[var(--color-navy)]">
                    {myStanding ? `${myStanding.goalsFor}:${myStanding.goalsAgainst}` : '0:0'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    Appeals
                  </span>
                  <span className="text-sm font-bold text-[var(--color-accent)]">
                    {appealsByTeam[myTeam.id] ?? 0}/3
                  </span>
                </div>
              </div>
            </div>

            {myHistory.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--color-ink-muted)]">
                No completed matches yet for {myTeam.teamName}. Your match history will be saved
                here under @{myTeam.ownerUsername} automatically.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--color-line)]">
                {myHistory.slice(0, 6).map((m) => {
                  const isHome = m.homeTeamId === myTeam.id;
                  const opp = teamsById.get(isHome ? m.awayTeamId : m.homeTeamId);
                  const gf = isHome ? m.homeScore : m.awayScore;
                  const ga = isHome ? m.awayScore : m.homeScore;
                  const outcome = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
                  return (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <span className="text-[var(--color-ink-muted)]">
                        R{m.round} MD{m.matchday} vs{' '}
                        <strong className="font-semibold text-[var(--color-navy)]">
                          {opp?.teamName ?? 'Opponent'}
                        </strong>
                      </span>
                      <span className="font-mono-num font-bold text-[var(--color-navy)]">
                        {gf}–{ga}{' '}
                        <span
                          className={
                            outcome === 'W'
                              ? 'text-[var(--color-pitch)]'
                              : outcome === 'L'
                                ? 'text-[var(--color-live)]'
                                : 'text-[var(--color-warn)]'
                          }
                        >
                          ({outcome})
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* Official Posted Matchday Fixtures (hidden until Admin posts them) */}
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-line)] pb-3">
          <div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--color-navy)]">
              Posted Matchday Fixtures
            </h3>
            <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
              One match per team daily · Only unplayed fixtures awaiting results appear here
            </p>
          </div>
          {completedResults.length > 0 && (
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById('user-match-results')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="font-mono-num text-xs font-bold text-[var(--color-pitch)] underline-offset-4 hover:underline whitespace-nowrap"
            >
              {completedResults.length} played {completedResults.length === 1 ? 'result' : 'results'} below ↓
            </button>
          )}
        </div>

        {postedOpenFixtures.length === 0 ? (
          <div className="studio-card mt-5 rounded-2xl p-6 text-center text-sm text-[var(--color-ink-muted)]">
            {completedResults.length > 0
              ? 'All posted fixtures have been played. Scroll down to Match Results to see the uploaded scores.'
              : "No matchday fixtures have been posted by the admin yet. Check back once the admin posts today's matchups."}
          </div>
        ) : (
          (() => {
            const myTeam =
              !embeddedPreview && session.role !== 'admin'
                ? teams.find((t) => t.ownerUsername === session.usernameKey) ?? null
                : null;
            const byMd = new Map<
              number,
              { matchday: number; round: 1 | 2; date: string; fixtures: Match[] }
            >();
            for (const f of postedOpenFixtures) {
              let g = byMd.get(f.matchday);
              if (!g) {
                g = { matchday: f.matchday, round: f.round, date: f.date, fixtures: [] };
                byMd.set(f.matchday, g);
              }
              g.fixtures.push(f);
            }
            const groups = Array.from(byMd.values()).sort((a, b) => a.matchday - b.matchday);

            return (
              <div className="mt-5 space-y-6">
                {groups.map((group) => (
                  <div key={group.matchday}>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[var(--color-accent)]">
                        Matchday {group.matchday} · Round {group.round} ·{' '}
                        {formatMatchDate(group.date)}
                      </span>
                      <span className="font-mono-num text-[var(--color-ink-subtle)]">
                        {group.fixtures.length}{' '}
                        {group.fixtures.length === 1 ? 'Match' : 'Matches'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {group.fixtures.map((fixture) => {
                        const home = teamsById.get(fixture.homeTeamId);
                        const away = teamsById.get(fixture.awayTeamId);
                        if (!home || !away) return null;
                        const isMyMatch = Boolean(
                          myTeam &&
                            (fixture.homeTeamId === myTeam.id ||
                              fixture.awayTeamId === myTeam.id)
                        );

                        return (
                          <article
                            key={fixture.id}
                            className={`studio-card overflow-hidden rounded-2xl transition-shadow hover:shadow-md ${
                              isMyMatch
                                ? 'border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/40'
                                : 'border-[var(--color-line)]'
                            }`}
                          >
                            <div
                              className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-[11px] ${
                                isMyMatch
                                  ? 'border-[var(--color-accent-line)] bg-[var(--color-accent-soft)]'
                                  : 'border-[var(--color-line)] bg-[var(--color-surface-elevated)]'
                              }`}
                            >
                              <span
                                className={
                                  isMyMatch
                                    ? 'font-bold text-[var(--color-accent)]'
                                    : 'font-semibold text-[var(--color-ink-muted)]'
                                }
                              >
                                {isMyMatch
                                  ? 'Your Match Today'
                                  : `MD ${fixture.matchday} · R${fixture.round}`}
                              </span>
                              <span className="font-mono-num font-medium text-[var(--color-ink-muted)]">
                                {fixture.status === 'live'
                                  ? `Live · ${fixture.minute}'`
                                  : formatFixtureWindow(
                                      fixture.releasedAt,
                                      fixture.deadlineAt,
                                      nowMs
                                    )}
                              </span>
                            </div>

                            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 p-5 sm:gap-3">
                              <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                                <TeamCrest team={home} size="md" />
                                <span className="w-full truncate text-xs font-bold text-[var(--color-navy)] sm:text-sm">
                                  {home.teamName}
                                </span>
                              </div>
                              <div className="px-2 text-center">
                                <div className="rounded-lg bg-[var(--color-navy)] px-3 py-1.5 font-display font-mono-num text-xl font-extrabold text-white sm:text-2xl shadow-sm">
                                  {fixture.status === 'scheduled'
                                    ? 'VS'
                                    : `${fixture.homeScore}–${fixture.awayScore}`}
                                </div>
                                <p className="mt-1.5 max-w-[125px] truncate text-[10px] font-medium text-[var(--color-ink-subtle)]">
                                  {fixture.kickoff} · {fixture.venue}
                                </p>
                              </div>
                              <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                                <TeamCrest team={away} size="md" />
                                <span className="w-full truncate text-xs font-bold text-[var(--color-navy)] sm:text-sm">
                                  {away.teamName}
                                </span>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()
        )}
      </section>

      {/* Season Leaders: Golden Boot, Playmaker, Highest Goals, Clean Sheets */}
      <section className="mt-12">
        <div className="border-b border-[var(--color-line)] pb-3">
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--color-navy)]">
            League Leaders
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            Golden Boot, Playmaker Assists, Highest Scoring Team, and Clean Sheets
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 landscape:grid-cols-2 lg:grid-cols-4">
          {/* Golden Boot */}
          <div className="studio-card rounded-2xl p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-accent)]">
              Golden Boot
            </p>
            {topScorer ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topScorer.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--color-navy)]">
                        {topScorer.player}
                      </p>
                      <p className="truncate text-[11px] text-[var(--color-ink-subtle)]">
                        {topScorer.team.code}
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-extrabold text-[var(--color-accent)]">
                    {topScorer.goals}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {topScorers.slice(1, 4).map((item) => (
                    <li key={`${item.team.id}-${item.player}`}>
                      <div className="flex justify-between gap-2">
                        <span className="truncate font-medium text-[var(--color-navy)]">
                          {item.player}
                        </span>
                        <span className="font-mono-num font-semibold text-[var(--color-ink-muted)]">
                          {item.goals}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--color-accent)]"
                          style={{ width: `${Math.round((item.goals / topScorer.goals) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="mt-4 text-xs text-[var(--color-ink-muted)]">No goals uploaded yet.</p>
            )}
          </div>

          {/* Top Assist */}
          <div className="studio-card rounded-2xl p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-pitch)]">
              Top Assists
            </p>
            {topAssist ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topAssist.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--color-navy)]">
                        {topAssist.player}
                      </p>
                      <p className="truncate text-[11px] text-[var(--color-ink-subtle)]">
                        {topAssist.team.code}
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-extrabold text-[var(--color-pitch)]">
                    {topAssist.assists}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {topAssists.slice(1, 4).map((item) => (
                    <li key={`${item.team.id}-${item.player}`}>
                      <div className="flex justify-between gap-2">
                        <span className="truncate font-medium text-[var(--color-navy)]">
                          {item.player}
                        </span>
                        <span className="font-mono-num font-semibold text-[var(--color-ink-muted)]">
                          {item.assists}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--color-pitch)]"
                          style={{
                            width: `${Math.round((item.assists / topAssist.assists) * 100)}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
                No assists uploaded yet.
              </p>
            )}
          </div>

          {/* Highest Scoring Team */}
          <div className="studio-card rounded-2xl p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-navy)]">
              Highest Goals
            </p>
            {topAttackTeam && topAttackTeam.goalsFor > 0 ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topAttackTeam.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--color-navy)]">
                        {topAttackTeam.team.teamName}
                      </p>
                      <p className="text-[11px] text-[var(--color-ink-subtle)]">
                        {topAttackTeam.perGame}/match
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-extrabold text-[var(--color-navy)]">
                    {topAttackTeam.goalsFor}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {highestScoringTeams.slice(1, 4).map((item) => (
                    <li key={item.team.id} className="flex justify-between gap-2">
                      <span className="truncate font-medium text-[var(--color-navy)]">
                        {item.team.teamName}
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--color-ink-muted)]">
                        {item.goalsFor}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
                No team goals recorded yet.
              </p>
            )}
          </div>

          {/* Clean Sheets */}
          <div className="studio-card rounded-2xl p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
              Clean Sheets
            </p>
            {topCleanSheet ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topCleanSheet.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--color-navy)]">
                        {topCleanSheet.team.teamName}
                      </p>
                      <p className="text-[11px] text-[var(--color-ink-subtle)]">
                        {topCleanSheet.played} played
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-extrabold text-[var(--color-navy)]">
                    {topCleanSheet.cleanSheets}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {cleanSheets
                    .filter((c) => c.team.id !== topCleanSheet.team.id && c.cleanSheets > 0)
                    .slice(0, 3)
                    .map((item) => (
                      <li key={item.team.id} className="flex justify-between gap-2">
                        <span className="truncate font-medium text-[var(--color-navy)]">
                          {item.team.teamName}
                        </span>
                        <span className="font-mono-num font-semibold text-[var(--color-ink-muted)]">
                          {item.cleanSheets}
                        </span>
                      </li>
                    ))}
                </ol>
              </>
            ) : (
              <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
                No clean sheets yet.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Current League Table */}
      <section className="mt-14">
        <div className="border-b border-[var(--color-line)] pb-3">
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--color-navy)]">
            Current League Table
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            {standings.length} registered clubs · Win 3 pts · Draw 1 pt · Loss 0 pts
          </p>
        </div>

        {standings.length === 0 ? (
          <div className="studio-card mt-5 rounded-2xl p-6 text-sm text-[var(--color-ink-muted)]">
            No teams have registered yet.
          </div>
        ) : (
          <div className="studio-card mt-5 overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)] bg-[var(--color-navy)] text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                    <th className="w-12 py-3.5 pl-5 pr-2">Pos</th>
                    <th className="py-3.5 pr-3">Club</th>
                    <th className="w-10 py-3.5 px-1 text-right font-mono-num">P</th>
                    <th className="w-10 py-3.5 px-1 text-right font-mono-num">W</th>
                    <th className="w-10 py-3.5 px-1 text-right font-mono-num">D</th>
                    <th className="w-10 py-3.5 px-1 text-right font-mono-num">L</th>
                    <th className="w-11 py-3.5 px-1 text-right font-mono-num">GF</th>
                    <th className="w-11 py-3.5 px-1 text-right font-mono-num">GA</th>
                    <th className="w-12 py-3.5 px-1 text-right font-mono-num">GD</th>
                    <th className="w-14 py-3.5 px-2 text-right font-mono-num font-bold text-white">
                      Pts
                    </th>
                    <th className="hidden sm:table-cell py-3.5 pl-2 pr-5 text-right">Form</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((row, idx) => (
                    <tr
                      key={row.team.id}
                      className={`border-b border-[var(--color-line)] last:border-b-0 transition-colors hover:bg-[var(--color-surface-elevated)] ${
                        idx === 0 ? 'bg-[var(--color-accent-soft)]/50' : 'bg-white'
                      }`}
                    >
                      <td
                        className={`py-3 pl-5 pr-2 font-mono-num text-xs font-bold ${
                          idx === 0 ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {idx + 1}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <TeamCrest team={row.team} size="sm" />
                          <span className="truncate font-bold text-[var(--color-navy)]">
                            {row.team.teamName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-1 text-right font-mono-num text-xs text-[var(--color-ink-muted)]">
                        {row.played}
                      </td>
                      <td className="py-3 px-1 text-right font-mono-num text-xs text-[var(--color-ink-muted)]">
                        {row.won}
                      </td>
                      <td className="py-3 px-1 text-right font-mono-num text-xs text-[var(--color-ink-muted)]">
                        {row.drawn}
                      </td>
                      <td className="py-3 px-1 text-right font-mono-num text-xs text-[var(--color-ink-muted)]">
                        {row.lost}
                      </td>
                      <td className="py-3 px-1 text-right font-mono-num text-xs text-[var(--color-ink-muted)]">
                        {row.goalsFor}
                      </td>
                      <td className="py-3 px-1 text-right font-mono-num text-xs text-[var(--color-ink-muted)]">
                        {row.goalsAgainst}
                      </td>
                      <td
                        className={`py-3 px-1 text-right font-mono-num text-xs font-semibold ${
                          row.goalDifference > 0
                            ? 'text-[var(--color-pitch)]'
                            : row.goalDifference < 0
                              ? 'text-[var(--color-live)]'
                              : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {getGoalDifferenceLabel(row.goalDifference)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-sm font-extrabold text-[var(--color-navy)]">
                        {row.points}
                      </td>
                      <td className="hidden sm:table-cell py-3 pl-2 pr-5 text-right font-mono-num text-xs">
                        <span className="inline-flex items-center justify-end gap-1">
                          {row.form.map((res, i) => (
                            <span
                              key={`${row.team.id}-f-${i}`}
                              className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                                res === 'W'
                                  ? 'bg-[var(--color-pitch)] text-white'
                                  : res === 'L'
                                    ? 'bg-[var(--color-live)] text-white'
                                    : 'bg-[var(--color-surface-subtle)] text-[var(--color-ink-muted)]'
                              }`}
                            >
                              {res}
                            </span>
                          ))}
                          {row.form.length === 0 && (
                            <span className="text-[var(--color-ink-subtle)]">–</span>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Played Match Results */}
      <section id="user-match-results" className="mt-14 pb-6 scroll-mt-20">
        <div className="border-b border-[var(--color-line)] pb-3">
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--color-navy)]">
            Played Match Results
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            {liveMatches.length > 0 ? `${liveMatches.length} live · ` : ''}
            {completedResults.length} completed · Grouped by matchday
          </p>
        </div>

        {liveMatches.length === 0 && completedResults.length === 0 ? (
          <div className="studio-card mt-5 rounded-2xl p-6 text-sm text-[var(--color-ink-muted)]">
            No match results have been posted yet. Check back after Matchday 1 finishes.
          </div>
        ) : (
          (() => {
            const byMd = new Map<
              number,
              { matchday: number; round: 1 | 2; date: string; matches: Match[] }
            >();
            for (const match of [...liveMatches, ...completedResults]) {
              let group = byMd.get(match.matchday);
              if (!group) {
                group = {
                  matchday: match.matchday,
                  round: match.round,
                  date: match.date,
                  matches: [],
                };
                byMd.set(match.matchday, group);
              }
              group.matches.push(match);
            }
            const resultGroups = Array.from(byMd.values()).sort(
              (a, b) => b.matchday - a.matchday
            );

            return (
              <div className="mt-5 space-y-6">
                {resultGroups.map((group) => (
                  <div
                    key={`results-md-${group.matchday}`}
                    className="studio-card overflow-hidden rounded-2xl border-emerald-200"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-[var(--color-pitch-soft)] px-5 py-3 text-xs">
                      <span className="font-display text-base font-extrabold text-[var(--color-navy)]">
                        Matchday {group.matchday} · Round {group.round} ·{' '}
                        <span className="font-sans text-xs font-medium text-[var(--color-ink-muted)]">
                          {formatMatchDate(group.date)}
                        </span>
                      </span>
                      <span className="font-mono-num font-bold text-[var(--color-pitch)]">
                        {group.matches.length}{' '}
                        {group.matches.length === 1 ? 'Result' : 'Results'}
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--color-line)] bg-white">
                      {group.matches.map((match) => {
                        const home = teamsById.get(match.homeTeamId);
                        const away = teamsById.get(match.awayTeamId);
                        if (!home || !away) return null;
                        const isLive = match.status === 'live';

                        return (
                          <div key={match.id} className="px-5 py-4">
                            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[170px_1fr_140px]">
                              <div className="text-xs">
                                <span
                                  className={`font-mono-num font-bold ${
                                    isLive
                                      ? 'text-[var(--color-live)]'
                                      : match.autoDraw
                                        ? 'text-[var(--color-warn)]'
                                        : 'text-[var(--color-pitch)]'
                                  }`}
                                >
                                  {isLive
                                    ? `LIVE · ${match.minute}'`
                                    : match.autoDraw
                                      ? 'AUTO-DRAW (24h)'
                                      : 'FULL TIME · PLAYED'}
                                </span>
                                <div className="text-[var(--color-ink-subtle)]">
                                  Round {match.round} · MD {match.matchday}
                                </div>
                              </div>

                              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
                                <div className="flex items-center justify-end gap-2 sm:gap-2.5 min-w-0">
                                  <span className="truncate text-xs sm:text-sm font-bold text-[var(--color-navy)] text-right">
                                    {home.teamName}
                                  </span>
                                  <TeamCrest team={home} size="sm" />
                                </div>
                                <div className="min-w-[58px] sm:min-w-[70px] rounded-lg bg-[var(--color-navy)] px-2 py-1 text-center font-display font-mono-num text-lg sm:text-xl font-extrabold text-white shadow-sm">
                                  {match.homeScore}–{match.awayScore}
                                </div>
                                <div className="flex items-center justify-start gap-2 sm:gap-2.5 min-w-0">
                                  <TeamCrest team={away} size="sm" />
                                  <span className="truncate text-xs sm:text-sm font-bold text-[var(--color-navy)] text-left">
                                    {away.teamName}
                                  </span>
                                </div>
                              </div>

                              <div className="text-xs text-[var(--color-ink-subtle)] sm:text-right truncate">
                                {match.venue}
                              </div>
                            </div>

                            {match.events.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--color-line)] pt-2.5 text-xs text-[var(--color-ink-muted)]">
                                {match.events.map((ev) => {
                                  const team = teamsById.get(ev.teamId);
                                  return (
                                    <span key={ev.id}>
                                      <span className="font-semibold text-[var(--color-navy)]">
                                        {ev.player}
                                      </span>{' '}
                                      <span className="font-mono-num font-bold text-[var(--color-accent)]">
                                        {ev.minute}&apos;
                                      </span>{' '}
                                      <span className="text-[var(--color-ink-subtle)]">
                                        ({team?.code}
                                        {ev.assist ? ` · ast. ${ev.assist}` : ''})
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()
        )}
      </section>

      {/* Official Rules & Regulations visible on every user screen */}
      <div className="mt-14 pb-8">
        <RulesAndRegulationsSection
          id="user-official-rules"
          eyebrow="Mandatory Tournament Guidelines"
        />
      </div>
    </div>
  );
}
