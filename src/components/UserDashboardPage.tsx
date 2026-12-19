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

  const teamsById = new Map(teams.map((t) => [t.id, t]));
  // Users can ONLY see fixtures that the admin has explicitly posted
  const postedMatches = matches.filter(
    (m) => m.postedByAdmin === true && teamsById.has(m.homeTeamId) && teamsById.has(m.awayTeamId)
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
          : 'mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--color-line)] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--color-pitch)]">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {embeddedPreview ? 'User View Preview · Read-Only' : `Read-Only · Round ${activeRound}`}
            </span>
          </div>
          <h2 className="font-display mt-1.5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
            League Hub &amp; Table
          </h2>
          <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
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
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C] whitespace-nowrap shrink-0"
          >
            <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rules</span>
          </button>
          {teams.length > 0 && (
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[var(--color-gold-line)] whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--color-pitch)]" aria-hidden="true" />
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
                className="rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-4 py-2 text-xs font-semibold text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C] whitespace-nowrap shrink-0"
              >
                My Team Pass
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </>
          )}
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
          <section className="mt-8 rounded-xl border border-[var(--color-pitch)]/35 bg-[var(--color-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <TeamCrest team={myTeam} size="md" />
                <div className="min-w-0">
                  <p className="font-mono-num text-[11px] font-semibold text-[var(--color-pitch)]">
                    @{myTeam.ownerUsername} · My Club History
                  </p>
                  <h3 className="font-display truncate text-2xl font-bold leading-none text-white">
                    {myTeam.teamName}
                  </h3>
                </div>
              </div>
              <div className="flex flex-wrap gap-4 font-mono-num text-xs">
                <div>
                  <span className="block text-[10px] text-[var(--color-ink-subtle)]">Rank</span>
                  <span className="font-bold text-[var(--color-gold)]">
                    {myPosition > 0 ? `#${myPosition}` : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[var(--color-ink-subtle)]">Record</span>
                  <span className="font-bold text-white">
                    {myStanding ? `${myStanding.won}W-${myStanding.drawn}D-${myStanding.lost}L` : '0W-0D-0L'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[var(--color-ink-subtle)]">Goals</span>
                  <span className="font-bold text-white">
                    {myStanding ? `${myStanding.goalsFor}:${myStanding.goalsAgainst}` : '0:0'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[var(--color-ink-subtle)]">Appeals</span>
                  <span className="font-bold text-[var(--color-gold)]">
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
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                    >
                      <span className="text-[var(--color-ink-muted)]">
                        R{m.round} MD{m.matchday} vs{' '}
                        <strong className="font-semibold text-white">
                          {opp?.teamName ?? 'Opponent'}
                        </strong>
                      </span>
                      <span className="font-mono-num font-bold text-white">
                        {gf}–{ga}{' '}
                        <span
                          className={
                            outcome === 'W'
                              ? 'text-[var(--color-pitch)]'
                              : outcome === 'L'
                                ? 'text-[var(--color-live)]'
                                : 'text-[var(--color-gold)]'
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
        <div className="border-b border-[var(--color-line)] pb-3">
          <h3 className="font-display text-3xl font-bold tracking-tight text-white">
            Posted Matchday Fixtures
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            One match per team daily · Fixtures appear here only once posted by the league admin
          </p>
        </div>

        {postedOpenFixtures.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-center text-sm text-[var(--color-ink-muted)]">
            No matchday fixtures have been posted by the admin yet. Check back once the admin posts
            today&apos;s matchups.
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
                      <span className="font-semibold text-[var(--color-gold)]">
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
                            className={`rounded-xl border bg-gradient-to-br from-[#121D19] via-[#0B1210] to-[#1A1508] p-5 ${
                              isMyMatch
                                ? 'border-[var(--color-gold)] ring-1 ring-[var(--color-gold)]/40'
                                : 'border-[var(--color-gold-line)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 text-[11px]">
                              <span
                                className={
                                  isMyMatch
                                    ? 'font-bold text-[var(--color-gold)]'
                                    : 'font-medium text-[var(--color-ink-muted)]'
                                }
                              >
                                {isMyMatch
                                  ? 'Your Match Today'
                                  : `MD ${fixture.matchday} · R${fixture.round}`}
                              </span>
                              <span className="font-mono-num text-[var(--color-ink-muted)]">
                                {fixture.status === 'live'
                                  ? `Live · ${fixture.minute}'`
                                  : formatFixtureWindow(
                                      fixture.releasedAt,
                                      fixture.deadlineAt,
                                      nowMs
                                    )}
                              </span>
                            </div>

                            <div className="my-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
                              <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                                <TeamCrest team={home} size="md" />
                                <span className="w-full truncate text-xs font-bold text-white sm:text-sm">
                                  {home.teamName}
                                </span>
                              </div>
                              <div className="px-1 text-center">
                                <div className="font-display font-mono-num text-2xl font-bold text-white sm:text-3xl">
                                  {fixture.status === 'scheduled'
                                    ? 'vs'
                                    : `${fixture.homeScore}–${fixture.awayScore}`}
                                </div>
                                <p className="mt-1 max-w-[115px] truncate text-[10px] text-[var(--color-ink-muted)]">
                                  {fixture.kickoff} · {fixture.venue}
                                </p>
                              </div>
                              <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                                <TeamCrest team={away} size="md" />
                                <span className="w-full truncate text-xs font-bold text-white sm:text-sm">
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
          <h3 className="font-display text-3xl font-bold tracking-tight text-white">
            League Leaders
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            Golden Boot, Playmaker Assists, Highest Scoring Team, and Clean Sheets
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 landscape:grid-cols-2 lg:grid-cols-4">
          {/* Highest Goal Scorer */}
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
            <p className="text-xs font-medium text-[var(--color-gold)]">Golden Boot</p>
            {topScorer ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topScorer.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{topScorer.player}</p>
                      <p className="truncate text-[11px] text-[var(--color-ink-muted)]">
                        {topScorer.team.code}
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-bold text-[var(--color-gold)]">
                    {topScorer.goals}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {topScorers.slice(1, 4).map((item) => (
                    <li key={`${item.team.id}-${item.player}`}>
                      <div className="flex justify-between gap-2">
                        <span className="truncate text-white/90">{item.player}</span>
                        <span className="font-mono-num text-[var(--color-ink-muted)]">
                          {item.goals}
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded bg-white/10">
                        <div
                          className="h-full bg-[var(--color-gold)]/70"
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
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
            <p className="text-xs font-medium text-[var(--color-pitch)]">Top Assists</p>
            {topAssist ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topAssist.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{topAssist.player}</p>
                      <p className="truncate text-[11px] text-[var(--color-ink-muted)]">
                        {topAssist.team.code}
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-bold text-[var(--color-pitch)]">
                    {topAssist.assists}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {topAssists.slice(1, 4).map((item) => (
                    <li key={`${item.team.id}-${item.player}`}>
                      <div className="flex justify-between gap-2">
                        <span className="truncate text-white/90">{item.player}</span>
                        <span className="font-mono-num text-[var(--color-ink-muted)]">
                          {item.assists}
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded bg-white/10">
                        <div
                          className="h-full bg-[var(--color-pitch)]/70"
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
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
            <p className="text-xs font-medium text-[var(--color-gold)]">Highest Goals</p>
            {topAttackTeam && topAttackTeam.goalsFor > 0 ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topAttackTeam.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {topAttackTeam.team.teamName}
                      </p>
                      <p className="text-[11px] text-[var(--color-ink-muted)]">
                        {topAttackTeam.perGame}/match
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-bold text-white">
                    {topAttackTeam.goalsFor}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {highestScoringTeams.slice(1, 4).map((item) => (
                    <li key={item.team.id} className="flex justify-between gap-2">
                      <span className="truncate text-white/90">{item.team.teamName}</span>
                      <span className="font-mono-num text-[var(--color-ink-muted)]">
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
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
            <p className="text-xs font-medium text-white/80">Clean Sheets</p>
            {topCleanSheet ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest team={topCleanSheet.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {topCleanSheet.team.teamName}
                      </p>
                      <p className="text-[11px] text-[var(--color-ink-muted)]">
                        {topCleanSheet.played} played
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-mono-num text-3xl font-bold text-white">
                    {topCleanSheet.cleanSheets}
                  </p>
                </div>
                <ol className="mt-3 space-y-2 text-xs">
                  {cleanSheets
                    .filter((c) => c.team.id !== topCleanSheet.team.id && c.cleanSheets > 0)
                    .slice(0, 3)
                    .map((item) => (
                      <li key={item.team.id} className="flex justify-between gap-2">
                        <span className="truncate text-white/90">{item.team.teamName}</span>
                        <span className="font-mono-num text-[var(--color-ink-muted)]">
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
          <h3 className="font-display text-3xl font-bold tracking-tight text-white">
            Current League Table
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            {standings.length} registered clubs · Win 3 pts · Draw 1 pt · Loss 0 pts
          </p>
        </div>

        {standings.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-ink-muted)]">
            No teams have registered yet.
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-elevated)] text-xs font-medium text-[var(--color-ink-muted)]">
                    <th className="w-12 py-3 pl-5 pr-2">Pos</th>
                    <th className="py-3 pr-3">Club</th>
                    <th className="w-10 py-3 px-1 text-right font-mono-num">P</th>
                    <th className="w-10 py-3 px-1 text-right font-mono-num">W</th>
                    <th className="w-10 py-3 px-1 text-right font-mono-num">D</th>
                    <th className="w-10 py-3 px-1 text-right font-mono-num">L</th>
                    <th className="w-11 py-3 px-1 text-right font-mono-num">GF</th>
                    <th className="w-11 py-3 px-1 text-right font-mono-num">GA</th>
                    <th className="w-12 py-3 px-1 text-right font-mono-num">GD</th>
                    <th className="w-14 py-3 px-2 text-right font-mono-num font-semibold text-white">
                      Pts
                    </th>
                    <th className="hidden sm:table-cell py-3 pl-2 pr-5 text-right">Form</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((row, idx) => (
                    <tr
                      key={row.team.id}
                      className="border-b border-[var(--color-line)] last:border-b-0"
                    >
                      <td
                        className={`py-3 pl-5 pr-2 font-mono-num text-xs font-semibold ${
                          idx === 0 ? 'text-[var(--color-gold)]' : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {idx + 1}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <TeamCrest team={row.team} size="sm" />
                          <span className="truncate font-semibold text-white">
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
                        className={`py-3 px-1 text-right font-mono-num text-xs ${
                          row.goalDifference > 0
                            ? 'text-[var(--color-pitch)]'
                            : row.goalDifference < 0
                              ? 'text-[var(--color-live)]'
                              : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {getGoalDifferenceLabel(row.goalDifference)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-sm font-bold text-white">
                        {row.points}
                      </td>
                      <td className="hidden sm:table-cell py-3 pl-2 pr-5 text-right font-mono-num text-xs">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          {row.form.map((res, i) => (
                            <span
                              key={`${row.team.id}-f-${i}`}
                              className={`font-semibold ${
                                res === 'W'
                                  ? 'text-[var(--color-pitch)]'
                                  : res === 'L'
                                    ? 'text-[var(--color-live)]'
                                    : 'text-[var(--color-ink-subtle)]'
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

      {/* Match Results */}
      <section className="mt-14 pb-6">
        <div className="border-b border-[var(--color-line)] pb-3">
          <h3 className="font-display text-3xl font-bold tracking-tight text-white">
            Match Results
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
            {liveMatches.length > 0 ? `${liveMatches.length} live · ` : ''}
            {completedResults.length} completed
          </p>
        </div>

        {liveMatches.length === 0 && completedResults.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-ink-muted)]">
            No match results have been posted yet. Check back after Matchday 1 finishes.
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] divide-y divide-[var(--color-line)]">
            {[...liveMatches, ...completedResults].map((match) => {
              const home = teamsById.get(match.homeTeamId);
              const away = teamsById.get(match.awayTeamId);
              if (!home || !away) return null;
              const isLive = match.status === 'live';

              return (
                <div key={match.id} className="px-5 py-4">
                  <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[170px_1fr_140px]">
                    <div className="text-xs">
                      <span
                        className={`font-mono-num font-semibold ${
                          isLive
                            ? 'text-[var(--color-live)]'
                            : match.autoDraw
                              ? 'text-[var(--color-gold)]'
                              : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {isLive
                          ? `Live · ${match.minute}'`
                          : match.autoDraw
                            ? 'Auto-Draw (24h)'
                            : 'Full Time'}
                      </span>
                      <div className="text-[var(--color-ink-subtle)]">
                        Round {match.round} · MD {match.matchday} · {formatMatchDate(match.date)}
                      </div>
                    </div>

                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
                      <div className="flex items-center justify-end gap-2 sm:gap-2.5 min-w-0">
                        <span className="truncate text-xs sm:text-sm font-semibold text-white text-right">
                          {home.teamName}
                        </span>
                        <TeamCrest team={home} size="sm" />
                      </div>
                      <div className="min-w-[52px] sm:min-w-[64px] text-center font-display font-mono-num text-xl sm:text-2xl font-bold text-white">
                        {match.homeScore}–{match.awayScore}
                      </div>
                      <div className="flex items-center justify-start gap-2 sm:gap-2.5 min-w-0">
                        <TeamCrest team={away} size="sm" />
                        <span className="truncate text-xs sm:text-sm font-semibold text-white text-left">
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
                            <span className="font-medium text-white">{ev.player}</span>{' '}
                            <span className="font-mono-num text-[var(--color-gold)]">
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
