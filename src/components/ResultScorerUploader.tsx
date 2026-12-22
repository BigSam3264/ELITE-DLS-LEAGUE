import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Plus, Target, Trash2, Upload, Users, X } from 'lucide-react';
import type { GoalEvent, Match, MatchStatus, RegisteredTeam } from '../types/league';
import { findTeamDateConflict, getNextOpenMatchDate } from '../utils/scheduler';
import { formatMatchDate } from '../utils/standings';
import { CountdownTimer } from './CountdownTimer';
import { TeamCrest } from './TeamCrest';

interface ResultScorerUploaderProps {
  teams: RegisteredTeam[];
  matches: Match[];
  fixturesUnlocked: boolean;
  initialMatchId?: string | null;
  onSaveMatch: (match: Match, isNew: boolean) => void;
  onDeleteMatch: (matchId: string) => void;
  onGoToRegisterTeam: () => void;
}

export function ResultScorerUploader({
  teams,
  matches,
  fixturesUnlocked,
  initialMatchId = null,
  onSaveMatch,
  onDeleteMatch,
  onGoToRegisterTeam,
}: ResultScorerUploaderProps) {
  const sortedMatches = useMemo(
    () => [...matches].sort((a, b) => a.matchday - b.matchday),
    [matches]
  );

  const defaultSelection = useMemo(() => {
    if (initialMatchId && sortedMatches.some((m) => m.id === initialMatchId)) {
      return initialMatchId;
    }
    const nextPending = sortedMatches.find((m) => m.status !== 'final');
    return nextPending?.id ?? sortedMatches[0]?.id ?? 'new';
  }, [initialMatchId, sortedMatches]);

  const [selectedId, setSelectedId] = useState<string>(defaultSelection);
  const selectedMatch =
    selectedId !== 'new' ? sortedMatches.find((m) => m.id === selectedId) ?? null : null;
  const isNew = !selectedMatch;

  const [round, setRound] = useState<1 | 2>(1);
  const [matchday, setMatchday] = useState(1);
  const [homeTeamId, setHomeTeamId] = useState(teams[0]?.id ?? '');
  const [awayTeamId, setAwayTeamId] = useState(teams[1]?.id ?? '');
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [status, setStatus] = useState<MatchStatus>('final');
  const [minute, setMinute] = useState(90);
  const [date, setDate] = useState('2026-12-20');
  const [kickoff, setKickoff] = useState('18:00');
  const [venue, setVenue] = useState(teams[0]?.stadium ?? 'Main Stadium');
  const [events, setEvents] = useState<GoalEvent[]>([]);

  const [scorerName, setScorerName] = useState('');
  const [assistName, setAssistName] = useState('');
  const [scorerTeamId, setScorerTeamId] = useState(teams[0]?.id ?? '');
  const [scorerMinute, setScorerMinute] = useState(45);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (initialMatchId && sortedMatches.some((m) => m.id === initialMatchId)) {
      setSelectedId(initialMatchId);
    }
  }, [initialMatchId, sortedMatches]);

  useEffect(() => {
    setError('');
    setScorerName('');
    setAssistName('');

    if (selectedMatch) {
      setRound(selectedMatch.round);
      setMatchday(selectedMatch.matchday);
      setHomeTeamId(selectedMatch.homeTeamId);
      setAwayTeamId(selectedMatch.awayTeamId);
      setHomeScore(selectedMatch.homeScore);
      setAwayScore(selectedMatch.awayScore);
      setStatus(selectedMatch.status === 'scheduled' ? 'final' : selectedMatch.status);
      setMinute(selectedMatch.status === 'live' ? selectedMatch.minute : 90);
      setDate(selectedMatch.date);
      setKickoff(selectedMatch.kickoff);
      setVenue(selectedMatch.venue);
      setEvents(selectedMatch.events);
      setScorerTeamId(selectedMatch.homeTeamId);
      setScorerMinute(selectedMatch.status === 'live' ? selectedMatch.minute : 45);
    } else {
      const nextMd =
        sortedMatches.length > 0
          ? Math.max(...sortedMatches.map((m) => m.matchday)) + 1
          : 1;
      setRound(1);
      setMatchday(nextMd);
      setHomeTeamId(teams[0]?.id ?? '');
      setAwayTeamId(teams[1]?.id ?? '');
      setHomeScore(0);
      setAwayScore(0);
      setStatus('final');
      setMinute(90);
      setDate(getNextOpenMatchDate(sortedMatches));
      setKickoff('18:00');
      setVenue(teams[0]?.stadium ?? 'Main Stadium');
      setEvents([]);
      setScorerTeamId(teams[0]?.id ?? '');
      setScorerMinute(45);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selectedMatch?.id, selectedMatch?.status, selectedMatch?.autoDraw]);

  if (!fixturesUnlocked) {
    return (
      <div className="studio-card mt-6 flex flex-col items-center rounded-2xl p-8 text-center">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-display mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--color-navy)]">
          Match Fixtures Locked Until 12:00 AM
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-ink-muted)]">
          Admin cannot post match fixtures, scores, or scorers before kickoff at{' '}
          <strong className="font-semibold text-[var(--color-navy)]">
            12:00 AM on Sunday, Dec 20
          </strong>
          . Uploading unlocks automatically once the countdown reaches zero.
        </p>
        <div className="mt-6 w-full max-w-[420px]">
          <CountdownTimer size="md" label="Unlocks Automatically at 12:00 AM" />
        </div>
      </div>
    );
  }

  if (teams.length < 2) {
    return (
      <div className="studio-card mt-6 rounded-2xl p-8 text-center">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          <Upload className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-display mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--color-navy)]">
          Upload Match Results &amp; Scorers
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-ink-muted)]">
          Register at least 2 teams first. As soon as 2 clubs join, fixtures generate
          automatically and you can upload full-time scores, goal scorers, and assists here.
        </p>
        <button
          type="button"
          onClick={onGoToRegisterTeam}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)]"
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Register Teams</span>
        </button>
      </div>
    );
  }

  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const homeTeam = teamsById.get(homeTeamId);
  const awayTeam = teamsById.get(awayTeamId);

  const handleAddGoal = () => {
    const trimmed = scorerName.trim();
    if (!trimmed) {
      setError('Enter the goal scorer name before clicking Add Goal.');
      return;
    }
    const targetTeamId =
      scorerTeamId === homeTeamId || scorerTeamId === awayTeamId ? scorerTeamId : homeTeamId;
    const safeMin = Math.max(1, Math.min(120, Number(scorerMinute) || 1));

    const newEvent: GoalEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      teamId: targetTeamId,
      player: trimmed,
      assist: assistName.trim() || undefined,
      minute: safeMin,
    };

    setEvents((prev) => [...prev, newEvent].sort((a, b) => a.minute - b.minute));
    if (targetTeamId === homeTeamId) {
      setHomeScore((prev) => prev + 1);
    } else if (targetTeamId === awayTeamId) {
      setAwayScore((prev) => prev + 1);
    }
    setScorerName('');
    setAssistName('');
    setError('');
    setSuccessMsg('');
  };

  const handleRemoveGoal = (eventId: string) => {
    const removed = events.find((e) => e.id === eventId);
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    if (removed?.teamId === homeTeamId) {
      setHomeScore((prev) => Math.max(0, prev - 1));
    } else if (removed?.teamId === awayTeamId) {
      setAwayScore((prev) => Math.max(0, prev - 1));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');

    if (!fixturesUnlocked) {
      setError('Posting match fixtures and results is locked until 12:00 AM.');
      return;
    }

    if (!homeTeamId || !awayTeamId) {
      setError('Select both home and away teams.');
      return;
    }
    if (homeTeamId === awayTeamId) {
      setError('Home and away teams must be different.');
      return;
    }
    if (!venue.trim()) {
      setError('Enter a stadium or venue name.');
      return;
    }
    const dateConflict = findTeamDateConflict(
      sortedMatches,
      date,
      homeTeamId,
      awayTeamId,
      selectedMatch?.id
    );
    if (dateConflict) {
      const conflictTeamId =
        dateConflict.homeTeamId === homeTeamId || dateConflict.awayTeamId === homeTeamId
          ? homeTeamId
          : awayTeamId;
      const conflictTeamName =
        teams.find((t) => t.id === conflictTeamId)?.teamName ?? 'One of these teams';
      setError(
        `One match per team daily rule: ${conflictTeamName} already has a fixture on ${formatMatchDate(date)} (Matchday ${dateConflict.matchday}).`
      );
      return;
    }

    const parts = date.split('-').map(Number);
    const releasedDate =
      parts.length === 3 && !parts.some(Number.isNaN)
        ? new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0)
        : new Date();

    const savedMatch: Match = {
      id: selectedMatch?.id ?? `r${round}-md${matchday}-${Date.now()}`,
      round,
      matchday: Math.max(1, Math.min(99, Number(matchday) || 1)),
      homeTeamId,
      awayTeamId,
      homeScore: Math.max(0, Number(homeScore) || 0),
      awayScore: Math.max(0, Number(awayScore) || 0),
      status,
      minute:
        status === 'live'
          ? Math.max(1, Math.min(120, Number(minute) || 1))
          : status === 'final'
            ? 90
            : 0,
      date,
      kickoff,
      venue: venue.trim(),
      releasedAt: selectedMatch?.releasedAt ?? releasedDate.toISOString(),
      deadlineAt:
        selectedMatch?.deadlineAt ??
        new Date(releasedDate.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      autoDraw: false,
      resultUploadedByAdmin: status === 'final',
      postedByAdmin: true,
      events,
    };

    onSaveMatch(savedMatch, isNew);
    setSelectedId(savedMatch.id);
    setError('');
    setSuccessMsg(
      `Saved ${homeTeam?.teamName ?? 'Home'} ${savedMatch.homeScore}–${savedMatch.awayScore} ${
        awayTeam?.teamName ?? 'Away'
      } with ${events.length} ${events.length === 1 ? 'goal scorer' : 'goal scorers'}. Table & leaderboards updated.`
    );
  };

  const fieldCls =
    'w-full rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-elevated)] px-3 py-2 text-sm text-[var(--color-navy)] focus:border-[var(--color-accent)] focus:bg-white focus:outline-none disabled:opacity-50';

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Match Picker Sidebar */}
      <aside className="studio-card rounded-2xl p-4 lg:col-span-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-extrabold tracking-tight text-[var(--color-navy)]">
              Select Fixture
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedId('new');
              setSuccessMsg('');
              setError('');
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
              selectedId === 'new'
                ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                : 'border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white'
            }`}
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>New</span>
          </button>
        </div>

        <div className="mt-3 max-h-[540px] space-y-4 overflow-y-auto pr-1">
          {sortedMatches.length === 0 ? (
            <p className="py-4 text-xs text-[var(--color-ink-muted)]">
              No scheduled fixtures yet. Click &ldquo;+ New&rdquo; to upload a match result.
            </p>
          ) : (
            (() => {
              const awaiting = sortedMatches.filter((m) => m.status !== 'final');
              const completed = sortedMatches
                .filter((m) => m.status === 'final')
                .sort((a, b) => b.matchday - a.matchday);

              const renderItem = (m: Match) => {
                const h = teamsById.get(m.homeTeamId);
                const a = teamsById.get(m.awayTeamId);
                if (!h || !a) return null;
                const isSelected = selectedId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(m.id);
                      setSuccessMsg('');
                    }}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all ${
                      isSelected
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] ring-1 ring-[var(--color-accent)]/30'
                        : m.status === 'final'
                          ? 'border-emerald-200 bg-[var(--color-pitch-soft)]/50 hover:border-emerald-400'
                          : 'border-[var(--color-line)] bg-[var(--color-surface-elevated)] hover:border-[var(--color-line-strong)] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-num font-bold text-[var(--color-navy)]">
                        R{m.round} · MD {m.matchday}
                      </span>
                      <span
                        className={`font-mono-num font-semibold ${
                          m.autoDraw
                            ? 'text-[var(--color-warn)]'
                            : m.status === 'final'
                              ? 'text-[var(--color-pitch)]'
                              : m.status === 'live'
                                ? 'text-[var(--color-live)]'
                                : 'text-[var(--color-ink-subtle)]'
                        }`}
                      >
                        {m.autoDraw
                          ? 'Auto-Draw'
                          : m.status === 'final'
                            ? `${m.homeScore}–${m.awayScore} FT`
                            : m.status === 'live'
                              ? `${m.homeScore}–${m.awayScore} (${m.minute}')`
                              : m.postedByAdmin
                                ? 'Posted · Pending'
                                : 'Pending'}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-[var(--color-navy)]">
                      {h.teamName} vs {a.teamName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-ink-subtle)]">
                      {formatMatchDate(m.date)} · {m.events.length}{' '}
                      {m.events.length === 1 ? 'scorer' : 'scorers'}
                    </p>
                  </button>
                );
              };

              return (
                <>
                  {awaiting.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-[var(--color-accent)]">
                        Unplayed / Awaiting Results ({awaiting.length})
                      </p>
                      {awaiting.map(renderItem)}
                    </div>
                  )}
                  {completed.length > 0 && (
                    <div className="space-y-1.5 border-t border-[var(--color-line)] pt-3">
                      <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-[var(--color-pitch)]">
                        Played &amp; Completed ({completed.length})
                      </p>
                      {completed.map(renderItem)}
                    </div>
                  )}
                </>
              );
            })()
          )}
        </div>
      </aside>

      {/* Main Upload Form */}
      <form
        onSubmit={handleSubmit}
        className="studio-card rounded-2xl p-5 sm:p-6 lg:col-span-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-navy)] text-white shadow-sm">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-xl font-extrabold leading-none tracking-tight text-[var(--color-navy)] sm:text-2xl">
                {isNew ? 'Post New Match Result & Scorers' : 'Upload Match Result & Scorers'}
              </h2>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Admin-only upload center · Updates league table, Golden Boot &amp; Assist leaders
                instantly.
              </p>
            </div>
          </div>
          {!isNew && selectedMatch && (
            <button
              type="button"
              onClick={() => {
                onDeleteMatch(selectedMatch.id);
                setSelectedId('new');
                setSuccessMsg('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-[var(--color-live-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-live)] transition-colors hover:bg-red-100 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete Match</span>
            </button>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-[var(--color-live-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-live)]">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-[var(--color-pitch-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--color-pitch)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Match Metadata */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-navy)]">
              Round
            </label>
            <select
              value={round}
              onChange={(e) => setRound(Number(e.target.value) as 1 | 2)}
              className={fieldCls}
            >
              <option value={1}>Round 1</option>
              <option value={2}>Round 2</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-navy)]">
              Matchday
            </label>
            <input
              type="number"
              min={1}
              max={99}
              value={matchday}
              onChange={(e) => setMatchday(Number(e.target.value))}
              className={`${fieldCls} font-mono-num`}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-navy)]">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => {
                const next = e.target.value as MatchStatus;
                setStatus(next);
                if (next === 'live' && minute === 0) setMinute(1);
                if (next === 'final') setMinute(90);
                if (next === 'scheduled') {
                  setMinute(0);
                  setHomeScore(0);
                  setAwayScore(0);
                }
              }}
              className={fieldCls}
            >
              <option value="final">Full Time</option>
              <option value="live">Live</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-navy)]">
              Minute
            </label>
            <input
              type="number"
              min={0}
              max={120}
              disabled={status !== 'live'}
              value={minute}
              onChange={(e) => setMinute(Number(e.target.value))}
              className={`${fieldCls} font-mono-num`}
            />
          </div>
        </div>

        {/* High-Contrast Broadcast Scoreboard Input Card */}
        <div className="studio-hero-panel mt-5 rounded-2xl p-5 sm:p-6 text-white shadow-inner">
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] landscape:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-2.5 text-center">
              {homeTeam && <TeamCrest team={homeTeam} size="md" />}
              <select
                value={homeTeamId}
                disabled={!isNew}
                onChange={(e) => {
                  const id = e.target.value;
                  setHomeTeamId(id);
                  const found = teamsById.get(id);
                  if (found && isNew) setVenue(found.stadium);
                }}
                className="w-full max-w-[200px] rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-center text-xs font-semibold text-white disabled:opacity-80"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id} className="text-[var(--color-navy)]">
                    {t.teamName}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                max={30}
                disabled={status === 'scheduled'}
                value={homeScore}
                onChange={(e) => setHomeScore(Number(e.target.value))}
                aria-label="Home team goals"
                className="w-20 rounded-xl border border-white/25 bg-white px-2 py-2 text-center font-display font-mono-num text-3xl font-extrabold text-[var(--color-navy)] shadow-sm disabled:opacity-50"
              />
            </div>

            <span className="text-center font-display text-2xl font-extrabold text-blue-300">
              —
            </span>

            <div className="flex flex-col items-center gap-2.5 text-center">
              {awayTeam && <TeamCrest team={awayTeam} size="md" />}
              <select
                value={awayTeamId}
                disabled={!isNew}
                onChange={(e) => setAwayTeamId(e.target.value)}
                className="w-full max-w-[200px] rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-center text-xs font-semibold text-white disabled:opacity-80"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id} className="text-[var(--color-navy)]">
                    {t.teamName}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                max={30}
                disabled={status === 'scheduled'}
                value={awayScore}
                onChange={(e) => setAwayScore(Number(e.target.value))}
                aria-label="Away team goals"
                className="w-20 rounded-xl border border-white/25 bg-white px-2 py-2 text-center font-display font-mono-num text-3xl font-extrabold text-[var(--color-navy)] shadow-sm disabled:opacity-50"
              />
            </div>
          </div>
        </div>

        {/* Goal Scorers & Assists Logger */}
        {status !== 'scheduled' && homeTeam && awayTeam && (
          <div className="mt-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-navy)]">
                <Target className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                <span>Goal Scorers &amp; Assists ({events.length})</span>
              </div>
              <span className="text-[11px] text-[var(--color-ink-subtle)]">
                Adding a scorer auto-updates the score above
              </span>
            </div>

            {events.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {events.map((ev) => {
                  const team = teamsById.get(ev.teamId);
                  return (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-xs"
                    >
                      <span className="truncate">
                        <span className="font-semibold text-[var(--color-navy)]">{ev.player}</span>
                        {ev.assist && (
                          <span className="text-[var(--color-ink-muted)]">
                            {' '}
                            (ast. {ev.assist})
                          </span>
                        )}
                        <span className="text-[var(--color-ink-subtle)]">
                          {' '}
                          · {team?.teamName ?? team?.code} ·{' '}
                        </span>
                        <span className="font-mono-num font-bold text-[var(--color-accent)]">
                          {ev.minute}&apos;
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveGoal(ev.id)}
                        aria-label={`Remove goal by ${ev.player}`}
                        className="shrink-0 text-[var(--color-ink-subtle)] transition-colors hover:text-[var(--color-live)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6">
              <input
                type="text"
                value={scorerName}
                maxLength={40}
                onChange={(e) => setScorerName(e.target.value)}
                placeholder="Scorer name"
                className="col-span-2 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs text-[var(--color-navy)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
              />
              <input
                type="text"
                value={assistName}
                maxLength={40}
                onChange={(e) => setAssistName(e.target.value)}
                placeholder="Assist (optional)"
                className="col-span-2 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs text-[var(--color-navy)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
              />
              <select
                value={
                  scorerTeamId === homeTeamId || scorerTeamId === awayTeamId
                    ? scorerTeamId
                    : homeTeamId
                }
                onChange={(e) => setScorerTeamId(e.target.value)}
                aria-label="Scoring team"
                className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-2 text-xs text-[var(--color-navy)]"
              >
                <option value={homeTeam.id}>{homeTeam.code}</option>
                <option value={awayTeam.id}>{awayTeam.code}</option>
              </select>
              <input
                type="number"
                min={1}
                max={120}
                value={scorerMinute}
                onChange={(e) => setScorerMinute(Number(e.target.value))}
                aria-label="Goal minute"
                placeholder="Min"
                className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-2 font-mono-num text-xs text-[var(--color-navy)]"
              />
            </div>

            <button
              type="button"
              onClick={handleAddGoal}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] px-4 py-2 text-xs font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-accent)] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Goal Scorer &amp; Assist</span>
            </button>
          </div>
        )}

        {/* Date / Kickoff / Venue */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-navy)]">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${fieldCls} font-mono-num text-xs`}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-navy)]">
              Kickoff
            </label>
            <input
              type="time"
              value={kickoff}
              onChange={(e) => setKickoff(e.target.value)}
              className={`${fieldCls} font-mono-num text-xs`}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-navy)]">
              Venue
            </label>
            <input
              type="text"
              value={venue}
              maxLength={60}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Stadium name"
              className={`${fieldCls} text-xs`}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[var(--color-line)] pt-4">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{isNew ? 'Upload Result & Scorers' : 'Save Result & Scorers'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
