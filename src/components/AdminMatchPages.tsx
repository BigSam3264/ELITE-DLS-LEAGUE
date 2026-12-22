import { useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Lock,
  Send,
  Upload,
} from 'lucide-react';
import type { Match, RegisteredTeam, StandingRow } from '../types/league';
import type { MatchdayBucket } from '../utils/adminSync';
import { formatFixtureWindow } from '../utils/scheduler';
import { formatMatchDate, getGoalDifferenceLabel } from '../utils/standings';
import { TeamCrest } from './TeamCrest';

interface SharedMatchActionsProps {
  teams: RegisteredTeam[];
  teamsById: Map<string, RegisteredTeam>;
  leagueLive: boolean;
  alertedStagesByMatch: Record<string, 0 | 1 | 2>;
  nowMs: number;
  onEditMatch: (match: Match) => void;
  onTogglePostFixture: (matchId: string) => void;
  onPostMatchdayFixtures: (matchday: number) => void;
  onSimulateAutoDraw: (matchId: string) => void;
}

function AdminStandingsTable({
  standings,
  title = 'Current League Standings',
  subtitle,
}: {
  standings: StandingRow[];
  title?: string;
  subtitle?: string;
}) {
  if (standings.length === 0) return null;

  return (
    <section className="mt-10" id="admin-page-standings">
      <div className="border-b border-[var(--color-line)] pb-3">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--color-navy)]">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
          {subtitle ??
            `${standings.length} registered clubs · Updates live whenever a result is uploaded or edited`}
        </p>
      </div>

      <div className="studio-card mt-5 overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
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
                <th className="w-20 py-3.5 pl-2 pr-5 text-right font-mono-num">Appeals</th>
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
                  <td className="py-3 pl-2 pr-5 text-right font-mono-num text-xs font-bold text-[var(--color-accent)]">
                    {row.appealsUsed}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function FixtureRow({
  match,
  teamsById,
  leagueLive,
  alertedStagesByMatch,
  nowMs,
  onEditMatch,
  onTogglePostFixture,
  onSimulateAutoDraw,
  emphasizeEditLabel,
}: {
  match: Match;
  teamsById: Map<string, RegisteredTeam>;
  leagueLive: boolean;
  alertedStagesByMatch: Record<string, 0 | 1 | 2>;
  nowMs: number;
  onEditMatch: (match: Match) => void;
  onTogglePostFixture: (matchId: string) => void;
  onSimulateAutoDraw: (matchId: string) => void;
  emphasizeEditLabel?: boolean;
}) {
  const home = teamsById.get(match.homeTeamId);
  const away = teamsById.get(match.awayTeamId);
  if (!home || !away) return null;

  const isPlayed = match.status === 'final';

  return (
    <div
      className={`flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--color-surface-elevated)] sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
        isPlayed ? 'bg-[var(--color-pitch-soft)]/35' : 'bg-white'
      }`}
    >
      <div className="grid flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
        <div className="flex min-w-0 items-center justify-end gap-2">
          <span className="truncate text-right text-xs font-bold text-[var(--color-navy)] sm:text-sm">
            {home.teamName}
          </span>
          <TeamCrest team={home} size="sm" />
        </div>
        <div
          className={`min-w-[58px] text-center font-display font-mono-num text-lg font-extrabold sm:min-w-[68px] sm:text-xl ${
            isPlayed
              ? 'rounded-lg bg-[var(--color-pitch)] px-2 py-0.5 text-white shadow-sm'
              : 'rounded-lg bg-[var(--color-surface-subtle)] px-2 py-0.5 text-[var(--color-navy)]'
          }`}
        >
          {match.status === 'scheduled' ? (
            <span className="font-sans text-xs font-semibold text-[var(--color-ink-subtle)]">
              vs
            </span>
          ) : (
            `${match.homeScore}–${match.awayScore}`
          )}
        </div>
        <div className="flex min-w-0 items-center justify-start gap-2">
          <TeamCrest team={away} size="sm" />
          <span className="truncate text-left text-xs font-bold text-[var(--color-navy)] sm:text-sm">
            {away.teamName}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:w-[360px] sm:justify-end">
        <span
          className={`font-mono-num text-[11px] font-semibold ${
            match.autoDraw
              ? 'text-[var(--color-warn)]'
              : isPlayed
                ? 'text-[var(--color-pitch)]'
                : !match.postedByAdmin
                  ? 'text-[var(--color-ink-subtle)]'
                  : (alertedStagesByMatch[match.id] ?? 0) === 2
                    ? 'text-[var(--color-live)]'
                    : (alertedStagesByMatch[match.id] ?? 0) === 1
                      ? 'text-[var(--color-warn)]'
                      : 'text-[var(--color-ink-muted)]'
          }`}
        >
          {match.autoDraw
            ? 'PLAYED · Auto-Draw (1pt)'
            : isPlayed
              ? `PLAYED · Result Uploaded${match.events.length > 0 ? ` (${match.events.length})` : ''}`
              : !match.postedByAdmin
                ? emphasizeEditLabel
                  ? 'Unplayed · Result Missing'
                  : 'Unplayed · Draft'
                : `Posted · ${formatFixtureWindow(match.releasedAt, match.deadlineAt, nowMs)}`}
        </span>

        {leagueLive && (
          <div className="flex flex-wrap items-center gap-2">
            {!isPlayed && (
              <button
                type="button"
                onClick={() => onTogglePostFixture(match.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                  match.postedByAdmin
                    ? 'border-emerald-200 bg-[var(--color-pitch-soft)] text-[var(--color-pitch)] hover:bg-[var(--color-pitch)] hover:text-white'
                    : 'border-[var(--color-navy)] bg-[var(--color-navy)] text-white hover:bg-[var(--color-accent)] hover:border-[var(--color-accent)]'
                }`}
              >
                {match.postedByAdmin ? 'Posted · Hide' : 'Post'}
              </button>
            )}
            {!isPlayed && match.postedByAdmin && (
              <button
                type="button"
                onClick={() => onSimulateAutoDraw(match.id)}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--color-ink-muted)] transition-colors hover:border-[var(--color-warn)] hover:text-[var(--color-warn)] whitespace-nowrap"
                title="Apply 24-hour auto-draw (0–0, 1 pt each)"
              >
                24h Draw
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditMatch(match)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-accent)] hover:text-white whitespace-nowrap"
            >
              <Upload className="h-3 w-3" aria-hidden="true" />
              <span>{isPlayed ? 'Edit Result' : 'Upload Result'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function TodayMatchPage({
  todayStr,
  todayGroups,
  standings,
  teams,
  teamsById,
  leagueLive,
  alertedStagesByMatch,
  nowMs,
  onEditMatch,
  onTogglePostFixture,
  onPostMatchdayFixtures,
  onSimulateAutoDraw,
  onNavigateTab,
}: SharedMatchActionsProps & {
  todayStr: string;
  todayGroups: MatchdayBucket[];
  standings: StandingRow[];
  onNavigateTab: (tab: 'previous' | 'forthcoming') => void;
}) {
  const allTodayFixtures = todayGroups.flatMap((g) => g.fixtures);
  const postedCount = allTodayFixtures.filter(
    (m) => m.postedByAdmin || m.status === 'final'
  ).length;
  const playedCount = allTodayFixtures.filter((m) => m.status === 'final').length;
  const awaitingCount = allTodayFixtures.length - playedCount;

  return (
    <div className="mt-6 space-y-6">
      {/* KPI strip strictly for Today's Match */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="studio-hero-panel rounded-2xl p-5 text-white shadow-md">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Today&apos;s Date</span>
          </p>
          <p className="font-display mt-1.5 text-2xl font-extrabold text-white">
            {formatMatchDate(todayStr)}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            {todayGroups.length > 0
              ? `Matchday ${todayGroups[0].matchday} · Round ${todayGroups[0].round}`
              : 'Rest day — no match scheduled'}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-5">
          <p className="text-xs font-semibold text-[var(--color-ink-subtle)]">
            Today&apos;s Fixtures
          </p>
          <p className="font-display font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--color-navy)]">
            {allTodayFixtures.length}
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {allTodayFixtures.length > 0
              ? `${allTodayFixtures.length * 2} teams playing today`
              : 'Only today’s matches show here'}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-5">
          <p className="text-xs font-semibold text-[var(--color-ink-subtle)]">Posted to Users</p>
          <p className="font-display font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--color-accent)]">
            {postedCount}/{allTodayFixtures.length}
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {postedCount === allTodayFixtures.length && allTodayFixtures.length > 0
              ? 'Live on the User Page'
              : 'Click Post to publish to users'}
          </p>
        </div>

        <div className="studio-card rounded-2xl p-5">
          <p className="text-xs font-semibold text-[var(--color-ink-subtle)]">Results Uploaded</p>
          <p className="font-display font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--color-pitch)]">
            {playedCount}/{allTodayFixtures.length}
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {awaitingCount > 0
              ? `${awaitingCount} awaiting results`
              : allTodayFixtures.length > 0
                ? 'All today’s results uploaded'
                : 'No results due today'}
          </p>
        </div>
      </div>

      {!leagueLive && (
        <div className="studio-card flex items-center gap-3 rounded-2xl border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] p-5 text-sm text-[var(--color-navy)]">
          <Lock className="h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          <span>
            Posting today&apos;s fixtures and uploading results is locked until the 12:00 AM kickoff
            countdown completes.
          </span>
        </div>
      )}

      {todayGroups.length === 0 ? (
        <div className="studio-card rounded-2xl p-8 text-center">
          <p className="font-display text-2xl font-extrabold text-[var(--color-navy)]">
            No Fixtures Scheduled for Today ({formatMatchDate(todayStr)})
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--color-ink-muted)]">
            This page displays only today&apos;s matches. Use Previous Matches to edit past scores
            or Forthcoming Matches to view upcoming fixtures.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('previous')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2 text-xs font-bold text-[var(--color-navy)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Previous Matches</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('forthcoming')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-accent-hover)]"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Forthcoming Matches</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {todayGroups.map((group) => {
            const unpostedCount = group.fixtures.filter(
              (m) => !m.postedByAdmin && m.status !== 'final'
            ).length;
            const groupPlayedCount = group.fixtures.filter((m) => m.status === 'final').length;
            const playingIds = new Set<string>();
            for (const m of group.fixtures) {
              playingIds.add(m.homeTeamId);
              playingIds.add(m.awayTeamId);
            }
            const byeTeams = teams.filter((t) => !playingIds.has(t.id));

            return (
              <div
                key={`today-md-${group.matchday}`}
                className="studio-card overflow-hidden rounded-2xl border-[var(--color-accent-line)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="font-display text-2xl font-extrabold tracking-tight text-[var(--color-navy)]">
                      Matchday {group.matchday}
                    </span>
                    <span className="font-mono-num font-bold text-[var(--color-accent)]">
                      Round {group.round}
                    </span>
                    <span className="text-[var(--color-ink-muted)]">
                      · {formatMatchDate(group.date)} · {group.fixtures.length}{' '}
                      {group.fixtures.length === 1 ? 'Fixture' : 'Fixtures'} (
                      {group.fixtures.length * 2} teams)
                    </span>
                    <span className="rounded-md bg-[var(--color-pitch)] px-2 py-0.5 text-[10px] font-bold text-white">
                      {groupPlayedCount}/{group.fixtures.length} PLAYED
                    </span>
                    {byeTeams.length > 0 && teams.length >= 3 && (
                      <span className="text-[var(--color-ink-subtle)]">
                        · Bye: {byeTeams.map((t) => t.teamName).join(', ')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById('admin-page-standings')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-navy)] hover:border-[var(--color-accent)] whitespace-nowrap"
                    >
                      Check Standings ↓
                    </button>

                    {leagueLive && groupPlayedCount < group.fixtures.length && (
                      <button
                        type="button"
                        disabled={unpostedCount === 0}
                        onClick={() => onPostMatchdayFixtures(group.matchday)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                          unpostedCount > 0
                            ? 'bg-[var(--color-accent)] text-white shadow-sm hover:bg-[var(--color-accent-hover)]'
                            : 'border border-emerald-200 bg-[var(--color-pitch-soft)] text-[var(--color-pitch)] cursor-default'
                        }`}
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {unpostedCount > 0
                            ? `Post Today's Match (${unpostedCount} ${unpostedCount === 1 ? 'fixture' : 'fixtures'})`
                            : `Today Posted (${group.fixtures.length})`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-[var(--color-line)]">
                  {group.fixtures.map((match) => (
                    <FixtureRow
                      key={match.id}
                      match={match}
                      teamsById={teamsById}
                      leagueLive={leagueLive}
                      alertedStagesByMatch={alertedStagesByMatch}
                      nowMs={nowMs}
                      onEditMatch={onEditMatch}
                      onTogglePostFixture={onTogglePostFixture}
                      onSimulateAutoDraw={onSimulateAutoDraw}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminStandingsTable
        standings={standings}
        title="Current League Standings"
        subtitle="Check live table standings right after uploading today's results"
      />
    </div>
  );
}

export function PreviousMatchesPage({
  previousGroups,
  standings,
  teamsById,
  leagueLive,
  alertedStagesByMatch,
  nowMs,
  onEditMatch,
  onTogglePostFixture,
  onPostMatchdayFixtures,
  onSimulateAutoDraw,
}: SharedMatchActionsProps & {
  previousGroups: MatchdayBucket[];
  standings: StandingRow[];
}) {
  const [filter, setFilter] = useState<'all' | 'uploaded' | 'missing'>('all');

  const allPrev = previousGroups.flatMap((g) => g.fixtures);
  const uploadedTotal = allPrev.filter((m) => m.status === 'final').length;
  const missingTotal = allPrev.length - uploadedTotal;

  const filteredGroups = previousGroups
    .map((group) => ({
      ...group,
      fixtures: group.fixtures.filter((m) =>
        filter === 'all' ? true : filter === 'uploaded' ? m.status === 'final' : m.status !== 'final'
      ),
    }))
    .filter((g) => g.fixtures.length > 0);

  return (
    <div className="mt-6 space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="studio-card rounded-2xl p-5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink-subtle)]">
            <History className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
            <span>Previous Matchdays</span>
          </p>
          <p className="font-display font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--color-navy)]">
            {previousGroups.length}
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Synced automatically every day from Today Match
          </p>
        </div>

        <div className="studio-card rounded-2xl border-emerald-200 bg-[var(--color-pitch-soft)]/50 p-5">
          <p className="text-xs font-bold text-[var(--color-pitch)]">Results Uploaded</p>
          <p className="font-display font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--color-pitch)]">
            {uploadedTotal}/{allPrev.length}
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Click Edit Result on any fixture to update
          </p>
        </div>

        <div className="studio-card rounded-2xl p-5">
          <p className="text-xs font-bold text-[var(--color-accent)]">Missing Results</p>
          <p className="font-display font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--color-navy)]">
            {missingTotal}
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {missingTotal > 0 ? 'Upload missing scores anytime' : 'All past matchdays complete'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(
            [
              { id: 'all', label: `All Previous (${allPrev.length})` },
              { id: 'uploaded', label: `Results Uploaded (${uploadedTotal})` },
              { id: 'missing', label: `Missing Results (${missingTotal})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-lg border px-3 py-1.5 font-bold transition-colors whitespace-nowrap ${
                filter === item.id
                  ? 'border-[var(--color-navy)] bg-[var(--color-navy)] text-white'
                  : 'border-[var(--color-line-strong)] bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            document
              .getElementById('admin-page-standings')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="text-xs font-bold text-[var(--color-accent)] underline-offset-4 hover:underline whitespace-nowrap"
        >
          Check Standings ↓
        </button>
      </div>

      {filteredGroups.length === 0 ? (
        <div className="studio-card rounded-2xl p-8 text-center text-sm text-[var(--color-ink-muted)]">
          {previousGroups.length === 0
            ? 'No previous matchdays yet. Yesterday’s matches will move here automatically every day.'
            : 'No previous fixtures match this filter.'}
        </div>
      ) : (
        <div className="space-y-5">
          {filteredGroups.map((group) => {
            const fullGroup = previousGroups.find((g) => g.matchday === group.matchday);
            const fullCount = fullGroup?.fixtures.length ?? group.fixtures.length;
            const groupPlayed = (fullGroup?.fixtures ?? group.fixtures).filter(
              (m) => m.status === 'final'
            ).length;
            const groupUnposted = (fullGroup?.fixtures ?? group.fixtures).filter(
              (m) => !m.postedByAdmin && m.status !== 'final'
            ).length;

            return (
              <div
                key={`prev-md-${group.matchday}`}
                className={`studio-card overflow-hidden rounded-2xl ${
                  groupPlayed === fullCount
                    ? 'border-emerald-200'
                    : 'border-[var(--color-accent-line)]'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5 ${
                    groupPlayed === fullCount
                      ? 'border-emerald-200 bg-[var(--color-pitch-soft)]'
                      : 'border-[var(--color-accent-line)] bg-[var(--color-accent-soft)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    {groupPlayed === fullCount ? (
                      <CheckCircle2
                        className="h-4 w-4 text-[var(--color-pitch)] shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Clock
                        className="h-4 w-4 text-[var(--color-accent)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-display text-xl font-extrabold tracking-tight text-[var(--color-navy)]">
                      Matchday {group.matchday}
                    </span>
                    <span className="font-mono-num font-bold text-[var(--color-accent)]">
                      Round {group.round}
                    </span>
                    <span className="text-[var(--color-ink-muted)]">
                      · {formatMatchDate(group.date)} · {groupPlayed}/{fullCount} Results Uploaded
                    </span>
                  </div>

                  {leagueLive && groupUnposted > 0 && (
                    <button
                      type="button"
                      onClick={() => onPostMatchdayFixtures(group.matchday)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-accent-hover)] whitespace-nowrap"
                    >
                      <Send className="h-3 w-3" aria-hidden="true" />
                      <span>Post Missing ({groupUnposted})</span>
                    </button>
                  )}
                </div>

                <div className="divide-y divide-[var(--color-line)]">
                  {group.fixtures.map((match) => (
                    <FixtureRow
                      key={match.id}
                      match={match}
                      teamsById={teamsById}
                      leagueLive={leagueLive}
                      alertedStagesByMatch={alertedStagesByMatch}
                      nowMs={nowMs}
                      onEditMatch={onEditMatch}
                      onTogglePostFixture={onTogglePostFixture}
                      onSimulateAutoDraw={onSimulateAutoDraw}
                      emphasizeEditLabel
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminStandingsTable
        standings={standings}
        title="Current League Standings"
        subtitle="Any edits to previous match results immediately recalculate this table and the User Page"
      />
    </div>
  );
}

export function ForthcomingMatchesPage({
  forthcomingGroups,
  teams,
  teamsById,
  leagueLive,
  alertedStagesByMatch,
  nowMs,
  onEditMatch,
  onTogglePostFixture,
  onPostMatchdayFixtures,
  onSimulateAutoDraw,
}: SharedMatchActionsProps & {
  forthcomingGroups: MatchdayBucket[];
}) {
  const [selectedRound, setSelectedRound] = useState<'all' | 1 | 2>('all');
  const visibleGroups = forthcomingGroups.filter((g) =>
    selectedRound === 'all' ? true : g.round === selectedRound
  );
  const totalFixtures = forthcomingGroups.reduce((acc, g) => acc + g.fixtures.length, 0);

  return (
    <div className="mt-6 space-y-6">
      <div className="studio-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upcoming Schedule</span>
          </p>
          <p className="font-display mt-1 text-2xl font-extrabold text-[var(--color-navy)]">
            {forthcomingGroups.length} Forthcoming Matchdays · {totalFixtures} Fixtures
          </p>
          <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
            Each upcoming day automatically becomes Today Match at 12:00 AM. Round 2 starts after
            Round 1 finishes.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-elevated)] p-1">
          {(['all', 1, 2] as const).map((r) => (
            <button
              key={String(r)}
              type="button"
              onClick={() => setSelectedRound(r)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                selectedRound === r
                  ? 'bg-[var(--color-navy)] text-white shadow-sm'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]'
              }`}
            >
              {r === 'all' ? 'All Rounds' : `Round ${r}`}
            </button>
          ))}
        </div>
      </div>

      {visibleGroups.length === 0 ? (
        <div className="studio-card rounded-2xl p-8 text-center text-sm text-[var(--color-ink-muted)]">
          No forthcoming matches left in this round.
        </div>
      ) : (
        <div className="space-y-8">
          {([1, 2] as const)
            .filter((r) => visibleGroups.some((g) => g.round === r))
            .map((roundNum) => {
              const roundGroups = visibleGroups.filter((g) => g.round === roundNum);
              const firstMd = roundGroups[0].matchday;
              const lastMd = roundGroups[roundGroups.length - 1].matchday;

              return (
                <div key={`forth-round-${roundNum}`} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--color-navy)] px-4 py-3 text-xs text-white shadow-sm">
                    <span className="font-display text-lg font-extrabold tracking-tight">
                      Round {roundNum} · Matchdays {firstMd}–{lastMd}
                    </span>
                    <span className="font-mono-num text-blue-200">
                      {roundNum === 1 ? 'First Round' : 'Second Round (Reversed Home/Away)'}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {roundGroups.map((group) => {
                      const unpostedCount = group.fixtures.filter(
                        (m) => !m.postedByAdmin && m.status !== 'final'
                      ).length;
                      const playingIds = new Set<string>();
                      for (const m of group.fixtures) {
                        playingIds.add(m.homeTeamId);
                        playingIds.add(m.awayTeamId);
                      }
                      const byeTeams = teams.filter((t) => !playingIds.has(t.id));

                      return (
                        <div
                          key={`forth-md-${group.matchday}`}
                          className="studio-card overflow-hidden rounded-2xl"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-4 py-3 sm:px-5">
                            <div className="flex flex-wrap items-center gap-2.5 text-xs">
                              <span className="font-display text-lg font-extrabold tracking-tight text-[var(--color-navy)]">
                                Matchday {group.matchday}
                              </span>
                              <span className="font-mono-num font-bold text-[var(--color-accent)]">
                                Round {group.round}
                              </span>
                              <span className="text-[var(--color-ink-muted)]">
                                · {formatMatchDate(group.date)} · {group.fixtures.length}{' '}
                                {group.fixtures.length === 1 ? 'Fixture' : 'Fixtures'} (
                                {group.fixtures.length * 2} teams)
                              </span>
                              {byeTeams.length > 0 && teams.length >= 3 && (
                                <span className="text-[var(--color-ink-subtle)]">
                                  · Bye: {byeTeams.map((t) => t.teamName).join(', ')}
                                </span>
                              )}
                            </div>

                            {leagueLive && (
                              <button
                                type="button"
                                disabled={unpostedCount === 0}
                                onClick={() => onPostMatchdayFixtures(group.matchday)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                                  unpostedCount > 0
                                    ? 'border border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white'
                                    : 'border border-emerald-200 bg-[var(--color-pitch-soft)] text-[var(--color-pitch)] cursor-default'
                                }`}
                              >
                                <Send className="h-3 w-3" aria-hidden="true" />
                                <span>
                                  {unpostedCount > 0
                                    ? `Post Matchday ${group.matchday} (${unpostedCount})`
                                    : `Posted (${group.fixtures.length})`}
                                </span>
                              </button>
                            )}
                          </div>

                          <div className="divide-y divide-[var(--color-line)]">
                            {group.fixtures.map((match) => (
                              <FixtureRow
                                key={match.id}
                                match={match}
                                teamsById={teamsById}
                                leagueLive={leagueLive}
                                alertedStagesByMatch={alertedStagesByMatch}
                                nowMs={nowMs}
                                onEditMatch={onEditMatch}
                                onTogglePostFixture={onTogglePostFixture}
                                onSimulateAutoDraw={onSimulateAutoDraw}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
