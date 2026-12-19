import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Copy,
  Eye,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  Target,
  Trash2,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import type { AppealRecord, AuthSession, Match, RegisteredTeam } from '../types/league';
import {
  buildLeagueShareSummary,
  computeHighestScoringTeams,
  computeTopAssists,
  computeTopScorers,
  getActiveRound,
} from '../utils/leagueStats';
import {
  formatFixtureWindow,
  getTodaysMatchday,
  isLegacySingleMatchPerDaySchedule,
} from '../utils/scheduler';
import { computeStandings, formatMatchDate, getGoalDifferenceLabel } from '../utils/standings';
import { CountdownTimer } from './CountdownTimer';
import { ResultScorerUploader } from './ResultScorerUploader';
import { TeamCrest } from './TeamCrest';
import { UserDashboardPage } from './UserDashboardPage';

const MAX_LEAGUE_APPEALS = 3;

interface AdminDashboardPageProps {
  session: AuthSession;
  teams: RegisteredTeam[];
  matches: Match[];
  appeals: AppealRecord[];
  appealsByTeam: Record<string, number>;
  countdownFinished: boolean;
  ringerMuted: boolean;
  alertedStagesByMatch: Record<string, 0 | 1 | 2>;
  activeRingerAlerts: Array<{ match: Match; stage: 1 | 2 }>;
  nowMs: number;
  onToggleRingerMute: () => void;
  onTestRinger: () => void;
  onRegenerateSchedule: () => void;
  onSimulateAutoDraw: (matchId: string) => void;
  onAddMatch: () => void;
  onEditMatch: (match: Match) => void;
  onSaveMatch: (match: Match, isNew: boolean) => void;
  onDeleteMatch: (matchId: string) => void;
  onTogglePostFixture: (matchId: string) => void;
  onPostMatchdayFixtures: (matchday: number) => void;
  openUploadSignal?: number;
  onSubmitAppeal: (
    teamId: string,
    matchId: string,
    reason: string,
    reopenMatch: boolean
  ) => { ok: boolean; error?: string };
  onRemoveRegisteredTeam: (id: string) => void;
  onGoToRegisterTeam: () => void;
  onViewTeamPass: () => void;
  onResetLeague: () => void;
  onSignOut: () => void;
}

export function AdminDashboardPage({
  session,
  teams,
  matches,
  appeals,
  appealsByTeam,
  countdownFinished,
  ringerMuted,
  alertedStagesByMatch,
  activeRingerAlerts,
  nowMs,
  onToggleRingerMute,
  onTestRinger,
  onRegenerateSchedule,
  onSimulateAutoDraw,
  onAddMatch,
  onEditMatch,
  onSaveMatch,
  onDeleteMatch,
  onTogglePostFixture,
  onPostMatchdayFixtures,
  openUploadSignal = 0,
  onSubmitAppeal,
  onRemoveRegisteredTeam,
  onGoToRegisterTeam,
  onViewTeamPass,
  onResetLeague,
  onSignOut,
}: AdminDashboardPageProps) {
  const [activeTab, setActiveTab] = useState<'console' | 'upload' | 'user-view'>('console');
  const [uploadInitialMatchId, setUploadInitialMatchId] = useState<string | null>(null);
  const [selectedRound, setSelectedRound] = useState<'all' | 1 | 2>('all');
  const [appealTeamId, setAppealTeamId] = useState('');
  const [appealMatchId, setAppealMatchId] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [reopenMatch, setReopenMatch] = useState(true);
  const [appealError, setAppealError] = useState('');
  const [appealSuccess, setAppealSuccess] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    if (openUploadSignal > 0) {
      setActiveTab('upload');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [openUploadSignal]);

  const handleCopySummary = async () => {
    const summary = buildLeagueShareSummary(teams, matches);
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = summary;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedSummary(true);
        window.setTimeout(() => setCopiedSummary(false), 2400);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const standings = computeStandings(teams, matches, appealsByTeam, true);
  const topScorer = computeTopScorers(matches, teams, true)[0] ?? null;
  const topAssist = computeTopAssists(matches, teams, true)[0] ?? null;
  const topTeam = computeHighestScoringTeams(matches, teams, true)[0] ?? null;
  const activeRound = getActiveRound(matches);

  const effectiveAppealTeamId =
    appealTeamId && teams.some((t) => t.id === appealTeamId)
      ? appealTeamId
      : teams[0]?.id ?? '';

  const visibleMatches = matches
    .filter((m) => (selectedRound === 'all' ? true : m.round === selectedRound))
    .sort((a, b) => a.matchday - b.matchday || a.homeTeamId.localeCompare(b.homeTeamId));

  const groupedMatchdays = (() => {
    const map = new Map<
      number,
      { matchday: number; round: 1 | 2; date: string; fixtures: Match[] }
    >();
    for (const m of visibleMatches) {
      let group = map.get(m.matchday);
      if (!group) {
        group = { matchday: m.matchday, round: m.round, date: m.date, fixtures: [] };
        map.set(m.matchday, group);
      }
      group.fixtures.push(m);
    }
    return Array.from(map.values()).sort((a, b) => a.matchday - b.matchday);
  })();

  const todaysMatchday = getTodaysMatchday(matches, nowMs);
  const todaysFixtures =
    todaysMatchday !== null ? matches.filter((m) => m.matchday === todaysMatchday) : [];
  const todaysUnpostedCount = todaysFixtures.filter(
    (m) => !m.postedByAdmin && m.status !== 'final'
  ).length;
  const legacyScheduleDetected = isLegacySingleMatchPerDaySchedule(matches, teams);

  const pendingMatches = matches
    .filter((m) => m.status !== 'final')
    .sort((a, b) => a.matchday - b.matchday);
  const nextPendingMatch = pendingMatches[0] ?? null;

  const handleOpenUploader = (matchId?: string) => {
    setUploadInitialMatchId(matchId ?? nextPendingMatch?.id ?? null);
    setActiveTab('upload');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const teamMatches = matches
    .filter(
      (m) => m.homeTeamId === effectiveAppealTeamId || m.awayTeamId === effectiveAppealTeamId
    )
    .sort((a, b) => a.matchday - b.matchday);

  const totalAppealsUsed = appeals.length;
  const appealLimitReached = totalAppealsUsed >= MAX_LEAGUE_APPEALS;

  const handleAppealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppealSuccess('');

    if (!effectiveAppealTeamId) {
      setAppealError('Wait for teams to register before submitting an appeal.');
      return;
    }
    if (appealLimitReached) {
      setAppealError(
        'The admin has already used all 3 allowed appeals before the league ends.'
      );
      return;
    }
    const chosenMatchId =
      appealMatchId && teamMatches.some((m) => m.id === appealMatchId)
        ? appealMatchId
        : teamMatches[0]?.id ?? '';
    if (!chosenMatchId) {
      setAppealError('No match exists yet for this team.');
      return;
    }
    if (appealReason.trim().length < 10) {
      setAppealError('Enter a reasonable excuse for the appeal (at least 10 characters).');
      return;
    }

    const res = onSubmitAppeal(
      effectiveAppealTeamId,
      chosenMatchId,
      appealReason.trim(),
      reopenMatch
    );
    if (!res.ok) {
      setAppealError(res.error ?? 'Could not submit appeal.');
      return;
    }
    setAppealReason('');
    setAppealError('');
    setAppealSuccess(
      `Admin appeal recorded (${totalAppealsUsed + 1} / ${MAX_LEAGUE_APPEALS} total league appeals used).`
    );
  };

  // Strictly locked until 12:00 AM Sunday Dec 20 countdown finishes
  const leagueLive = countdownFinished;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-8 pb-28 sm:px-6 sm:pt-10 lg:px-8">
      {/* Header + Console / User View Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--color-line)] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-gold)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Admin Access · All Features Unlocked Anytime</span>
          </div>
          <h1 className="font-display mt-1.5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
            {activeTab === 'console'
              ? 'Admin Control Console'
              : activeTab === 'upload'
                ? 'Upload Results & Scorers'
                : 'User Page Preview'}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
            Signed in as {session.displayName}. Registered teams count starts from zero as real
            players sign up and register.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Admin Console / Upload Results / User Page View */}
          <div
            role="tablist"
            aria-label="Switch admin view"
            className="inline-flex flex-wrap rounded-md border border-[var(--color-gold-line)] bg-[var(--color-surface)] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'console'}
              onClick={() => setActiveTab('console')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'console'
                  ? 'bg-[var(--color-gold)] text-[#0A0E0C]'
                  : 'text-[var(--color-ink-muted)] hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Page</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'upload'}
              onClick={() => handleOpenUploader()}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'upload'
                  ? 'bg-[var(--color-gold)] text-[#0A0E0C]'
                  : 'text-[var(--color-gold)] hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload Results</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'user-view'}
              onClick={() => setActiveTab('user-view')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'user-view'
                  ? 'bg-[var(--color-gold)] text-[#0A0E0C]'
                  : 'text-[var(--color-ink-muted)] hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>User Page</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Dedicated Upload Results & Scorers View */}
      {activeTab === 'upload' ? (
        <ResultScorerUploader
          teams={teams}
          matches={matches}
          fixturesUnlocked={leagueLive}
          initialMatchId={uploadInitialMatchId}
          onSaveMatch={onSaveMatch}
          onDeleteMatch={onDeleteMatch}
          onGoToRegisterTeam={onGoToRegisterTeam}
        />
      ) : activeTab === 'user-view' ? (
        <div className="mt-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-pitch)]/35 bg-[var(--color-pitch-soft)] px-4 py-3 text-xs text-white/90">
            <span>
              Viewing the exact read-only screen users see{' '}
              {leagueLive
                ? 'right now (fixtures live).'
                : 'once the Sunday 12:00 AM countdown completes.'}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('console')}
              className="font-semibold text-[var(--color-gold)] underline-offset-4 hover:underline whitespace-nowrap"
            >
              Return to Admin Page
            </button>
          </div>

          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)]">
            <UserDashboardPage
              session={{
                ...session,
                role: 'user',
                displayName: 'User Preview',
              }}
              teams={teams}
              matches={matches}
              appealsByTeam={appealsByTeam}
              nowMs={nowMs}
              onSignOut={onSignOut}
              onViewTeamPass={onViewTeamPass}
              embeddedPreview
            />
          </div>
        </div>
      ) : (
        <>
          {/* Quick Admin Actions Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {!leagueLive && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-gold)] whitespace-nowrap">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Fixtures Locked Until 12:00 AM</span>
                </span>
              )}
              {leagueLive && teams.length >= 2 && todaysMatchday !== null && (
                <button
                  type="button"
                  disabled={todaysUnpostedCount === 0}
                  onClick={() => onPostMatchdayFixtures(todaysMatchday)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    todaysUnpostedCount > 0
                      ? 'bg-[var(--color-gold)] text-[#0A0E0C] hover:bg-[var(--color-gold-hover)]'
                      : 'border border-[var(--color-pitch)]/40 bg-[var(--color-pitch-soft)] text-[var(--color-pitch)] cursor-default'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {todaysUnpostedCount > 0
                      ? `Post Matchday ${todaysMatchday} (${todaysUnpostedCount} ${todaysUnpostedCount === 1 ? 'fixture' : 'fixtures'})`
                      : `Matchday ${todaysMatchday} Posted (${todaysFixtures.length})`}
                  </span>
                </button>
              )}
              {leagueLive && teams.length >= 2 && (
                <button
                  type="button"
                  onClick={onRegenerateSchedule}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[var(--color-gold-line)] whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rotate Schedule</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoToRegisterTeam}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[var(--color-gold-line)] whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Register Team</span>
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[var(--color-gold-line)] whitespace-nowrap"
              >
                {copiedSummary ? (
                  <Check className="h-3.5 w-3.5 text-[var(--color-pitch)]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedSummary ? 'Copied Summary' : 'Copy Summary'}</span>
              </button>
              {leagueLive && teams.length >= 2 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenUploader()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-gold)] px-4 py-2 text-xs font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)] whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Upload Result &amp; Scorers</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAddMatch}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[var(--color-gold-line)] whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>New Match</span>
                  </button>
                </>
              )}
            </div>

            {(teams.length > 0 || matches.length > 0 || appeals.length > 0) && (
              <button
                type="button"
                onClick={onResetLeague}
                className="text-xs font-medium text-[var(--color-ink-subtle)] underline-offset-4 hover:text-[var(--color-live)] hover:underline whitespace-nowrap"
              >
                Clear All League Data
              </button>
            )}
          </div>

          {/* KPI Strip — Registered Teams Count Front & Center */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[var(--color-gold-line)] bg-gradient-to-br from-[#121D19] via-[#0B1210] to-[#1A1508] p-4">
              <p className="text-xs font-medium text-[var(--color-gold)]">
                Registered Teams
              </p>
              <p className="font-display font-mono-num mt-1 text-4xl font-bold leading-none text-white">
                {teams.length}
              </p>
              <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
                {teams.length < 2
                  ? `Need ${2 - teams.length} more to start fixtures`
                  : `Round ${activeRound} · ${matches.length} fixtures`}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-[var(--color-ink-muted)]">Highest Goal Scorer</p>
                {leagueLive && teams.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => handleOpenUploader()}
                    aria-label="Upload match result and scorers"
                    title="Upload match result & scorers"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C]"
                  >
                    <Upload className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="mt-1 truncate text-lg font-bold text-white">
                {topScorer ? topScorer.player : '—'}
              </p>
              <p className="mt-0.5 font-mono-num text-xs text-[var(--color-gold)]">
                {topScorer ? `${topScorer.goals} goals · ${topScorer.team.code}` : 'No goals yet'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-[var(--color-ink-muted)]">Top Assist Provider</p>
                {leagueLive && teams.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => handleOpenUploader()}
                    aria-label="Upload match result and assists"
                    title="Upload match result & assists"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C]"
                  >
                    <Upload className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="mt-1 truncate text-lg font-bold text-white">
                {topAssist ? topAssist.player : '—'}
              </p>
              <p className="mt-0.5 font-mono-num text-xs text-[var(--color-pitch)]">
                {topAssist
                  ? `${topAssist.assists} assists · ${topAssist.team.code}`
                  : 'No assists yet'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
              <p className="text-xs text-[var(--color-ink-muted)]">Highest Scoring Team</p>
              <p className="mt-1 truncate text-lg font-bold text-white">
                {topTeam && topTeam.goalsFor > 0 ? topTeam.team.teamName : '—'}
              </p>
              <p className="mt-0.5 font-mono-num text-xs text-white/80">
                {topTeam && topTeam.goalsFor > 0
                  ? `${topTeam.goalsFor} goals (${topTeam.perGame}/match)`
                  : 'No goals yet'}
              </p>
            </div>
          </div>

          {/* Dedicated Admin Upload Match Results & Scorers Icon Panel */}
          <section
            aria-label="Upload match results and scorers"
            className="mt-6 flex flex-col gap-4 rounded-xl border border-[var(--color-gold-line)] bg-[var(--color-surface)] p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4 min-w-0">
              <button
                type="button"
                onClick={() => handleOpenUploader()}
                aria-label="Open match result and scorer uploader"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-gold)] text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)]"
              >
                <Upload className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-gold)]">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin-Only Uploader</span>
                </div>
                <h2 className="font-display mt-0.5 text-2xl font-bold leading-tight tracking-tight text-white">
                  Upload Match Results &amp; Scorers
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                  {!leagueLive
                    ? 'Posting match fixtures and results is strictly locked until 12:00 AM on Sunday, Dec 20.'
                    : teams.length < 2
                      ? 'Register at least 2 teams to unlock match score, goal scorer, and assist uploads.'
                      : nextPendingMatch
                        ? `${pendingMatches.length} pending ${
                            pendingMatches.length === 1 ? 'fixture' : 'fixtures'
                          } waiting for scores, goal scorers, and assists.`
                        : 'All scheduled fixtures are updated. Post a custom match result anytime.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!leagueLive ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-4 py-2 text-xs font-semibold text-[var(--color-ink-muted)] whitespace-nowrap">
                  <Lock className="h-3.5 w-3.5 text-[var(--color-gold)]" aria-hidden="true" />
                  <span>Unlocks at 12:00 AM</span>
                </span>
              ) : teams.length < 2 ? (
                <button
                  type="button"
                  onClick={onGoToRegisterTeam}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-gold)] px-4 py-2 text-xs font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)] whitespace-nowrap"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Register Teams</span>
                </button>
              ) : (
                <>
                  {nextPendingMatch && (
                    <button
                      type="button"
                      onClick={() => onEditMatch(nextPendingMatch)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-gold)] px-4 py-2 text-xs font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)] whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload MD {nextPendingMatch.matchday}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onAddMatch}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C] whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>New Result &amp; Scorers</span>
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Countdown banner */}
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-medium text-[var(--color-gold)]">
                {leagueLive
                  ? 'League Fixtures Released'
                  : 'Scheduled Kickoff · Sunday, Dec 20 · 12:00 AM'}
              </p>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                {leagueLive
                  ? 'Users can now view their read-only Matchday 1 fixtures and table.'
                  : 'Admin cannot post or release match fixtures until the 12:00 AM countdown finishes. Registered teams stay synced live.'}
              </p>
            </div>
            <div className="w-full max-w-[390px]">
              <CountdownTimer size="md" />
            </div>
          </div>

          {/* Result Reminder Ringer Timer (alerts twice per pending match) */}
          <section
            aria-label="Result reminder ringer timer"
            className={`mt-6 rounded-xl border p-5 transition-colors ${
              activeRingerAlerts.some((a) => a.stage === 2)
                ? 'border-[var(--color-live)] bg-[var(--color-live-soft)]'
                : activeRingerAlerts.length > 0
                  ? 'border-[var(--color-gold-line)] bg-[var(--color-gold-soft)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface)]'
            }`}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-gold)]">
                  {ringerMuted ? (
                    <BellOff className="h-4 w-4 text-[var(--color-ink-subtle)]" aria-hidden="true" />
                  ) : (
                    <Bell className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Result Reminder Ringer · Alerts Twice Per Match</span>
                </div>
                <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                  {activeRingerAlerts.length > 0
                    ? `${activeRingerAlerts.length} pending ${
                        activeRingerAlerts.length === 1 ? 'fixture needs' : 'fixtures need'
                      } a match result before the 24-hour auto-draw deadline.`
                    : 'Rings Alert 1 at 12 hours left and Alert 2 (Final) at 1 hour left if a result has not been uploaded.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleRingerMute}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-xs font-medium text-white transition-colors hover:border-[var(--color-gold-line)] whitespace-nowrap"
                >
                  {ringerMuted ? (
                    <>
                      <BellOff className="h-3.5 w-3.5 text-[var(--color-ink-subtle)]" aria-hidden="true" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <Bell className="h-3.5 w-3.5 text-[var(--color-pitch)]" aria-hidden="true" />
                      <span>Sound On</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onTestRinger}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-3 py-2 text-xs font-semibold text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C] whitespace-nowrap"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Test Ringer (2x)</span>
                </button>
              </div>
            </div>

            {activeRingerAlerts.length > 0 && (
              <div className="mt-4 divide-y divide-[var(--color-line)] rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)]/70">
                {activeRingerAlerts.map(({ match, stage }) => {
                  const home = teamsById.get(match.homeTeamId);
                  const away = teamsById.get(match.awayTeamId);
                  if (!home || !away) return null;
                  const alertedCount = alertedStagesByMatch[match.id] ?? stage;
                  return (
                    <div
                      key={match.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white">
                          Round {match.round} · MD {match.matchday}: {home.teamName} vs{' '}
                          {away.teamName}
                        </p>
                        <p
                          className={`mt-0.5 font-mono-num font-medium ${
                            stage === 2 ? 'text-[var(--color-live)]' : 'text-[var(--color-gold)]'
                          }`}
                        >
                          {stage === 2
                            ? 'Alert 2 of 2 · Final (1h left)'
                            : 'Alert 1 of 2 (12h left)'}{' '}
                          · {formatFixtureWindow(match.releasedAt, match.deadlineAt, nowMs)} · Rang{' '}
                          {alertedCount}/2
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditMatch(match)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-gold)] px-3 py-1.5 text-xs font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)] whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Upload Result</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Registered Teams List */}
          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-line)] pb-3">
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                  Registered Teams ({teams.length})
                </h2>
                <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
                  Live count updates automatically as new players register their clubs
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToRegisterTeam}
                className="text-xs font-semibold text-[var(--color-gold)] underline-offset-4 hover:underline whitespace-nowrap"
              >
                + Register a Team
              </button>
            </div>

            {teams.length === 0 ? (
              <div className="mt-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-8 text-center">
                <p className="text-base font-semibold text-white">No teams registered yet</p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--color-ink-muted)]">
                  Share the link so players can sign up and register their teams. Once at least 2
                  teams register, Round 1 and Round 2 fixtures generate automatically (one match
                  per day).
                </p>
              </div>
            ) : (
              <div className="mt-5 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] divide-y divide-[var(--color-line)]">
                {teams.map((team, index) => (
                  <div
                    key={team.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-6 font-mono-num text-xs text-[var(--color-ink-subtle)]">
                        {index + 1}.
                      </span>
                      <TeamCrest team={team} size="md" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">{team.teamName}</p>
                        <p className="truncate text-xs text-[var(--color-ink-muted)]">
                          {team.managerName} · {team.stadium} · {team.formation} · {team.contact}
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] text-[var(--color-gold)]">
                          {team.passNumber} ·{' '}
                          <span className="text-[var(--color-pitch)]">
                            @{team.ownerUsername || 'player'}
                          </span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveRegisteredTeam(team.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] px-3 py-1.5 text-xs font-medium text-[var(--color-live)] transition-colors hover:bg-[var(--color-live-soft)] whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Rotating Schedule (Round 1 & Round 2) */}
          <section className="mt-14">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-3">
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                  Rotating Schedule (Round 1 &amp; Round 2)
                </h2>
                <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
                  One match per team daily · No repeated opponents within a round · 24h auto-draw
                  once posted
                </p>
              </div>
              {leagueLive && matches.length > 0 && (
                <div className="inline-flex rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] p-0.5">
                  {(['all', 1, 2] as const).map((r) => (
                    <button
                      key={String(r)}
                      type="button"
                      onClick={() => setSelectedRound(r)}
                      className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedRound === r
                          ? 'bg-[var(--color-surface-subtle)] text-white'
                          : 'text-[var(--color-ink-muted)] hover:text-white'
                      }`}
                    >
                      {r === 'all' ? 'All Rounds' : `Round ${r}`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {leagueLive && legacyScheduleDetected && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-950/35 px-4 py-3 text-xs text-amber-100">
                <span>
                  Current fixtures do not pair all {teams.length} registered teams equally (
                  {Math.floor(teams.length / 2)} fixtures per matchday, zero repeats). Rebuild to
                  group all teams into proper daily matchdays while keeping uploaded results.
                </span>
                <button
                  type="button"
                  onClick={onRegenerateSchedule}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-gold)] px-3 py-1.5 font-bold text-[#0A0E0C] hover:bg-[var(--color-gold-hover)] whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rebuild Daily Fixtures</span>
                </button>
              </div>
            )}

            {!leagueLive ? (
              <div className="mt-5 flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--color-gold-line)] bg-[var(--color-surface)] p-8 text-center">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-gold-soft)] text-[var(--color-gold)]">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="font-display text-2xl font-bold text-white">
                  Match Fixtures Locked Until 12:00 AM
                </p>
                <p className="max-w-md text-sm text-[var(--color-ink-muted)]">
                  Admin cannot post or release match fixtures before kickoff at{' '}
                  <strong className="font-semibold text-white">12:00 AM on Sunday, Dec 20</strong>.
                  Once the countdown ends, daily fixtures for every registered team generate
                  automatically ({teams.length} {teams.length === 1 ? 'team' : 'teams'} registered).
                </p>
                <div className="mt-2 w-full max-w-[380px]">
                  <CountdownTimer size="md" />
                </div>
              </div>
            ) : visibleMatches.length === 0 ? (
              <div className="mt-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-ink-muted)]">
                Fixtures will appear here automatically once at least 2 real teams have registered.
              </div>
            ) : (
              <div className="mt-5 space-y-8">
                {([1, 2] as const)
                  .filter((roundNum) => groupedMatchdays.some((g) => g.round === roundNum))
                  .map((roundNum) => {
                    const roundGroups = groupedMatchdays.filter((g) => g.round === roundNum);
                    const firstMd = roundGroups[0].matchday;
                    const lastMd = roundGroups[roundGroups.length - 1].matchday;
                    const fixturesPerMd = roundGroups[0].fixtures.filter(
                      (m) => teamsById.has(m.homeTeamId) && teamsById.has(m.awayTeamId)
                    ).length;

                    return (
                      <div key={`round-${roundNum}`} className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-subtle)]/60 px-4 py-2.5 text-xs">
                          <span className="font-display text-lg font-bold tracking-tight text-white">
                            Round {roundNum} · Matchdays {firstMd}–{lastMd}
                          </span>
                          <span className="font-mono-num text-[var(--color-gold)]">
                            {roundNum === 1 ? 'First Round' : 'Second Round (Reversed Home/Away)'} ·{' '}
                            {fixturesPerMd} {fixturesPerMd === 1 ? 'Match' : 'Matches'} / Matchday
                          </span>
                        </div>

                        <div className="space-y-5">
                          {roundGroups.map((group) => {
                            const validFixtures = group.fixtures.filter(
                              (m) => teamsById.has(m.homeTeamId) && teamsById.has(m.awayTeamId)
                            );
                            if (validFixtures.length === 0) return null;
                            const unpostedCount = validFixtures.filter(
                              (m) => !m.postedByAdmin && m.status !== 'final'
                            ).length;
                            const allFinished = validFixtures.every((m) => m.status === 'final');
                            const isTodayMd = todaysMatchday === group.matchday;
                            const playingIds = new Set<string>();
                            for (const m of validFixtures) {
                              playingIds.add(m.homeTeamId);
                              playingIds.add(m.awayTeamId);
                            }
                            const byeTeams = teams.filter((t) => !playingIds.has(t.id));

                            return (
                              <div
                                key={group.matchday}
                                className={`overflow-hidden rounded-xl border bg-[var(--color-surface)] ${
                                  isTodayMd
                                    ? 'border-[var(--color-gold-line)]'
                                    : 'border-[var(--color-line)]'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] bg-white/[0.02] px-4 py-3 sm:px-5">
                                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                                    <span className="font-display text-lg font-bold tracking-tight text-white">
                                      Matchday {group.matchday}
                                    </span>
                                    <span className="font-mono-num text-[var(--color-gold)]">
                                      Round {group.round}
                                    </span>
                                    <span className="text-[var(--color-ink-subtle)]">
                                      · {formatMatchDate(group.date)} · {validFixtures.length}{' '}
                                      {validFixtures.length === 1 ? 'Fixture' : 'Fixtures'} (
                                      {validFixtures.length * 2} teams)
                                    </span>
                                    {byeTeams.length > 0 && teams.length >= 3 && (
                                      <span className="text-[var(--color-ink-subtle)]">
                                        · Bye: {byeTeams.map((t) => t.teamName).join(', ')}
                                      </span>
                                    )}
                                    {isTodayMd && (
                                      <span className="rounded bg-[var(--color-gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-gold)]">
                                        TODAY
                                      </span>
                                    )}
                                  </div>

                                  {!allFinished && (
                                    <button
                                      type="button"
                                      disabled={unpostedCount === 0}
                                      onClick={() => onPostMatchdayFixtures(group.matchday)}
                                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                                        unpostedCount > 0
                                          ? 'bg-[var(--color-gold)] text-[#0A0E0C] hover:bg-[var(--color-gold-hover)]'
                                          : 'border border-[var(--color-pitch)]/40 bg-[var(--color-pitch-soft)] text-[var(--color-pitch)] cursor-default'
                                      }`}
                                    >
                                      <Send className="h-3 w-3" aria-hidden="true" />
                                      <span>
                                        {unpostedCount > 0
                                          ? `Post Matchday ${group.matchday} (${unpostedCount} ${unpostedCount === 1 ? 'fixture' : 'fixtures'})`
                                          : `Matchday ${group.matchday} Posted (${validFixtures.length})`}
                                      </span>
                                    </button>
                                  )}
                                </div>

                      <div className="divide-y divide-[var(--color-line)]">
                        {validFixtures.map((match) => {
                          const home = teamsById.get(match.homeTeamId)!;
                          const away = teamsById.get(match.awayTeamId)!;

                          return (
                            <div
                              key={match.id}
                              className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                            >
                              <div className="grid flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
                                <div className="flex min-w-0 items-center justify-end gap-2">
                                  <span className="truncate text-right text-xs font-semibold text-white sm:text-sm">
                                    {home.teamName}
                                  </span>
                                  <TeamCrest team={home} size="sm" />
                                </div>
                                <div className="min-w-[50px] text-center font-display font-mono-num text-xl font-bold text-white sm:min-w-[60px] sm:text-2xl">
                                  {match.status === 'scheduled' ? (
                                    <span className="font-sans text-xs text-[var(--color-ink-subtle)]">
                                      vs
                                    </span>
                                  ) : (
                                    `${match.homeScore}–${match.awayScore}`
                                  )}
                                </div>
                                <div className="flex min-w-0 items-center justify-start gap-2">
                                  <TeamCrest team={away} size="sm" />
                                  <span className="truncate text-left text-xs font-semibold text-white sm:text-sm">
                                    {away.teamName}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 sm:w-[340px] sm:justify-end">
                                <span
                                  className={`font-mono-num text-[11px] font-medium ${
                                    match.autoDraw
                                      ? 'text-[var(--color-gold)]'
                                      : match.status === 'final'
                                        ? 'text-[var(--color-pitch)]'
                                        : !match.postedByAdmin
                                          ? 'text-[var(--color-ink-subtle)]'
                                          : (alertedStagesByMatch[match.id] ?? 0) === 2
                                            ? 'text-[var(--color-live)]'
                                            : (alertedStagesByMatch[match.id] ?? 0) === 1
                                              ? 'text-[var(--color-gold)]'
                                              : 'text-[var(--color-ink-muted)]'
                                  }`}
                                >
                                  {match.autoDraw
                                    ? 'Auto-Draw (1pt each)'
                                    : match.status === 'final'
                                      ? 'Result Uploaded'
                                      : !match.postedByAdmin
                                        ? 'Draft · Not Posted'
                                        : `${formatFixtureWindow(match.releasedAt, match.deadlineAt, nowMs)}${
                                            (alertedStagesByMatch[match.id] ?? 0) > 0
                                              ? ` · Alert ${alertedStagesByMatch[match.id]}/2`
                                              : ''
                                          }`}
                                </span>

                                <div className="flex flex-wrap items-center gap-2">
                                  {match.status !== 'final' && (
                                    <button
                                      type="button"
                                      onClick={() => onTogglePostFixture(match.id)}
                                      className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                        match.postedByAdmin
                                          ? 'border-[var(--color-pitch)]/50 bg-[var(--color-pitch-soft)] text-[var(--color-pitch)] hover:bg-[var(--color-pitch)] hover:text-[#0A0E0C]'
                                          : 'border-[var(--color-gold)] bg-[var(--color-gold)] text-[#0A0E0C] hover:bg-[var(--color-gold-hover)]'
                                      }`}
                                    >
                                      {match.postedByAdmin ? 'Posted · Hide' : 'Post'}
                                    </button>
                                  )}
                                  {match.status !== 'final' && match.postedByAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => onSimulateAutoDraw(match.id)}
                                      className="rounded-md border border-[var(--color-line-strong)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-ink-muted)] transition-colors hover:border-[var(--color-gold-line)] hover:text-[var(--color-gold)] whitespace-nowrap"
                                      title="Apply 24-hour auto-draw (0–0, 1 pt each)"
                                    >
                                      24h Draw
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onEditMatch(match)}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-gold)] transition-colors hover:bg-[var(--color-gold)] hover:text-[#0A0E0C] whitespace-nowrap"
                                  >
                                    <Upload className="h-3 w-3" aria-hidden="true" />
                                    <span>
                                      {match.status === 'final' ? 'Edit Result' : 'Upload Result'}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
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
          </section>

          {/* Admin-Only Appeals (Max 3 Total Before League Ends) */}
          <section className="mt-14">
            <div className="border-b border-[var(--color-line)] pb-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-gold)]">
                <Scale className="h-4 w-4" aria-hidden="true" />
                <span>Admin-Only Appeal Space</span>
              </div>
              <h2 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
                League Appeals ({totalAppealsUsed} / {MAX_LEAGUE_APPEALS} Used)
              </h2>
              <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
                Only the admin can appeal for a team with a reasonable excuse — maximum of 3
                appeals total before the league ends.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAppealSubmit}
                className="rounded-xl border border-[var(--color-gold-line)] bg-[var(--color-surface)] p-5 lg:col-span-5"
              >
                {appealError && (
                  <div className="mb-4 rounded-md border border-red-400/40 bg-[var(--color-live-soft)] px-3 py-2 text-xs font-medium text-[var(--color-live)]">
                    {appealError}
                  </div>
                )}
                {appealSuccess && (
                  <div className="mb-4 rounded-md border border-[var(--color-pitch)]/40 bg-[var(--color-pitch-soft)] px-3 py-2 text-xs font-medium text-[var(--color-pitch)]">
                    {appealSuccess}
                  </div>
                )}

                {teams.length === 0 ? (
                  <p className="text-sm text-[var(--color-ink-muted)]">
                    Appeals become available once teams register and fixtures are created.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                        Team
                      </label>
                      <select
                        value={effectiveAppealTeamId}
                        disabled={appealLimitReached}
                        onChange={(e) => {
                          setAppealTeamId(e.target.value);
                          setAppealMatchId('');
                          setAppealError('');
                          setAppealSuccess('');
                        }}
                        className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white disabled:opacity-50"
                      >
                        {teams.map((t) => {
                          const count = appealsByTeam[t.id] ?? 0;
                          return (
                            <option key={t.id} value={t.id}>
                              {t.teamName} ({count} team {count === 1 ? 'appeal' : 'appeals'})
                            </option>
                          );
                        })}
                      </select>
                      <p className="mt-1 font-mono-num text-[11px] text-[var(--color-gold)]">
                        Remaining league appeals:{' '}
                        {Math.max(0, MAX_LEAGUE_APPEALS - totalAppealsUsed)} of{' '}
                        {MAX_LEAGUE_APPEALS}
                      </p>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                        Match
                      </label>
                      <select
                        value={appealMatchId || teamMatches[0]?.id || ''}
                        disabled={appealLimitReached}
                        onChange={(e) => setAppealMatchId(e.target.value)}
                        className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white disabled:opacity-50"
                      >
                        {teamMatches.length === 0 && (
                          <option value="">No matches yet</option>
                        )}
                        {teamMatches.map((m) => {
                          const h = teamsById.get(m.homeTeamId);
                          const a = teamsById.get(m.awayTeamId);
                          return (
                            <option key={m.id} value={m.id}>
                              R{m.round} MD{m.matchday}: {h?.code} vs {a?.code}
                              {m.autoDraw ? ' (Auto-Draw)' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                        Reasonable Excuse (min 10 characters)
                      </label>
                      <textarea
                        rows={3}
                        maxLength={220}
                        disabled={appealLimitReached}
                        value={appealReason}
                        onChange={(e) => setAppealReason(e.target.value)}
                        placeholder="State the reasonable excuse for appealing this match or auto-draw..."
                        className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-gold)] focus:outline-none disabled:opacity-50"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
                      <input
                        type="checkbox"
                        checked={reopenMatch}
                        disabled={appealLimitReached}
                        onChange={(e) => setReopenMatch(e.target.checked)}
                        className="accent-[#F5B942]"
                      />
                      <span>Reopen match &amp; reset 24h deadline so result can be uploaded</span>
                    </label>

                    <button
                      type="submit"
                      disabled={appealLimitReached || teamMatches.length === 0}
                      className="w-full rounded-md bg-[var(--color-gold)] px-4 py-2.5 text-xs font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {appealLimitReached
                        ? `League Appeal Limit Reached (${MAX_LEAGUE_APPEALS} / ${MAX_LEAGUE_APPEALS})`
                        : `Submit Admin Appeal (${totalAppealsUsed + 1} of ${MAX_LEAGUE_APPEALS})`}
                    </button>
                  </div>
                )}
              </form>

              <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 lg:col-span-7">
                <h3 className="font-display text-xl font-bold text-white">
                  Appeals Log ({appeals.length})
                </h3>
                {appeals.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
                    No appeals have been filed yet.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[var(--color-line)]">
                    {appeals.map((ap) => {
                      const team = teamsById.get(ap.teamId);
                      const match = matches.find((m) => m.id === ap.matchId);
                      return (
                        <div key={ap.id} className="py-3.5 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-white">
                              {team?.teamName ?? ap.teamId}{' '}
                              <span className="font-mono-num text-[var(--color-gold)]">
                                · League Appeal {ap.appealNumber}/{MAX_LEAGUE_APPEALS}
                              </span>
                            </span>
                            <span className="font-mono-num text-[var(--color-ink-subtle)]">
                              {match ? `Round ${match.round} MD${match.matchday}` : 'Match'}{' '}
                              {ap.reopenedMatch ? '· Reopened' : ''}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                            {ap.reason}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Standings */}
          {standings.length > 0 && (
            <section className="mt-14 pb-10">
              <div className="border-b border-[var(--color-line)] pb-3">
                <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                  Current Standings
                </h2>
              </div>

              <div className="mt-5 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-left text-sm">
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
                        <th className="w-20 py-3 pl-2 pr-5 text-right font-mono-num">Appeals</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((row, idx) => (
                        <tr
                          key={row.team.id}
                          className="border-b border-[var(--color-line)] last:border-b-0"
                        >
                          <td className="py-3 pl-5 pr-2 font-mono-num text-xs font-semibold text-[var(--color-gold)]">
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
                          <td className="py-3 px-1 text-right font-mono-num text-xs text-[var(--color-ink-muted)]">
                            {getGoalDifferenceLabel(row.goalDifference)}
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num text-sm font-bold text-white">
                            {row.points}
                          </td>
                          <td className="py-3 pl-2 pr-5 text-right font-mono-num text-xs text-[var(--color-gold)]">
                            {row.appealsUsed}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
