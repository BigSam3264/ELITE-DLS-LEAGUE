import { useEffect, useState } from 'react';
import { Plus, Target, Trash2, Upload, X } from 'lucide-react';
import type { GoalEvent, Match, MatchStatus, RegisteredTeam } from '../types/league';

import { findTeamDateConflict, getNextOpenMatchDate } from '../utils/scheduler';
import { formatMatchDate } from '../utils/standings';

interface MatchModalProps {
  isOpen: boolean;
  match: Match | null;
  teams: RegisteredTeam[];
  existingMatches: Match[];
  fixturesUnlocked: boolean;
  onClose: () => void;
  onSave: (match: Match, isNew: boolean) => void;
  onDelete: (matchId: string) => void;
}

export function MatchModal({
  isOpen,
  match,
  teams,
  existingMatches,
  fixturesUnlocked,
  onClose,
  onSave,
  onDelete,
}: MatchModalProps) {
  const isNew = !match;

  const [round, setRound] = useState<1 | 2>(1);
  const [matchday, setMatchday] = useState(1);
  const [homeTeamId, setHomeTeamId] = useState('');
  const [awayTeamId, setAwayTeamId] = useState('');
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [status, setStatus] = useState<MatchStatus>('final');
  const [minute, setMinute] = useState(90);
  const [date, setDate] = useState('2026-12-20');
  const [kickoff, setKickoff] = useState('18:00');
  const [venue, setVenue] = useState('');
  const [events, setEvents] = useState<GoalEvent[]>([]);

  const [scorerName, setScorerName] = useState('');
  const [assistName, setAssistName] = useState('');
  const [scorerTeamId, setScorerTeamId] = useState('');
  const [scorerMinute, setScorerMinute] = useState(45);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setScorerName('');
    setAssistName('');

    if (match) {
      setRound(match.round);
      setMatchday(match.matchday);
      setHomeTeamId(match.homeTeamId);
      setAwayTeamId(match.awayTeamId);
      setHomeScore(match.homeScore);
      setAwayScore(match.awayScore);
      setStatus(match.status === 'scheduled' ? 'final' : match.status);
      setMinute(match.status === 'live' ? match.minute : 90);
      setDate(match.date);
      setKickoff(match.kickoff);
      setVenue(match.venue);
      setEvents(match.events);
      setScorerTeamId(match.homeTeamId);
      setScorerMinute(match.status === 'live' ? match.minute : 45);
    } else {
      const nextMd =
        existingMatches.length > 0
          ? Math.max(...existingMatches.map((m) => m.matchday)) + 1
          : 1;
      setRound(1);
      setMatchday(nextMd);
      setHomeTeamId(teams[0]?.id ?? '');
      setAwayTeamId(teams[1]?.id ?? '');
      setHomeScore(0);
      setAwayScore(0);
      setStatus('final');
      setMinute(90);
      setDate(getNextOpenMatchDate(existingMatches));
      setKickoff('18:00');
      setVenue(teams[0]?.stadium ?? 'Main Stadium');
      setEvents([]);
      setScorerTeamId(teams[0]?.id ?? '');
      setScorerMinute(45);
    }
  }, [isOpen, match, teams, existingMatches]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const homeTeam = teams.find((t) => t.id === homeTeamId);
  const awayTeam = teams.find((t) => t.id === awayTeamId);

  const handleAddEvent = () => {
    const trimmed = scorerName.trim();
    if (!trimmed) {
      setError('Enter a scorer name before adding a goal.');
      return;
    }
    const targetTeamId =
      scorerTeamId === homeTeamId || scorerTeamId === awayTeamId ? scorerTeamId : homeTeamId;
    const safeMinute = Math.max(1, Math.min(120, Number(scorerMinute) || 1));

    const newEvent: GoalEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      teamId: targetTeamId,
      player: trimmed,
      assist: assistName.trim() || undefined,
      minute: safeMinute,
    };

    const nextEvents = [...events, newEvent].sort((a, b) => a.minute - b.minute);
    setEvents(nextEvents);
    if (targetTeamId === homeTeamId) {
      setHomeScore((prev) => prev + 1);
    } else if (targetTeamId === awayTeamId) {
      setAwayScore((prev) => prev + 1);
    }
    setScorerName('');
    setAssistName('');
    setError('');
  };

  const handleRemoveEvent = (eventId: string) => {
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
    if (!fixturesUnlocked) {
      setError('Match fixtures and results cannot be posted until 12:00 AM.');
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
      existingMatches,
      date,
      homeTeamId,
      awayTeamId,
      match?.id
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
    const releasedAt = match?.releasedAt ?? releasedDate.toISOString();
    const deadlineAt =
      match?.deadlineAt ??
      new Date(releasedDate.getTime() + 24 * 60 * 60 * 1000).toISOString();

    const savedMatch: Match = {
      id: match?.id ?? `r${round}-md${matchday}-${Date.now()}`,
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
      releasedAt,
      deadlineAt,
      autoDraw: false,
      resultUploadedByAdmin: status === 'final',
      postedByAdmin: true,
      events,
    };

    onSave(savedMatch, isNew);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] text-[var(--color-gold)]">
              <Upload className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="match-modal-title"
                className="font-display text-2xl font-bold leading-none tracking-tight text-white"
              >
                {isNew ? 'Upload Result & Scorers' : 'Upload / Edit Result & Scorers'}
              </h2>
              <p className="mt-1 text-[11px] text-[var(--color-ink-muted)]">
                Admin-only · Record scores, goal scorers, and assists
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-md border border-red-400/40 bg-[var(--color-live-soft)] px-3 py-2 text-xs font-medium text-[var(--color-live)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Round
              </label>
              <select
                value={round}
                onChange={(e) => setRound(Number(e.target.value) as 1 | 2)}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white"
              >
                <option value={1}>Round 1</option>
                <option value={2}>Round 2</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Matchday
              </label>
              <input
                type="number"
                min={1}
                max={99}
                value={matchday}
                onChange={(e) => setMatchday(Number(e.target.value))}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono-num text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Home Team
              </label>
              <select
                value={homeTeamId}
                disabled={!isNew}
                onChange={(e) => {
                  const id = e.target.value;
                  setHomeTeamId(id);
                  const found = teams.find((t) => t.id === id);
                  if (found && isNew) setVenue(found.stadium);
                }}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.teamName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Away Team
              </label>
              <select
                value={awayTeamId}
                disabled={!isNew}
                onChange={(e) => setAwayTeamId(e.target.value)}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.teamName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const nextStatus = e.target.value as MatchStatus;
                  setStatus(nextStatus);
                  if (nextStatus === 'live' && minute === 0) setMinute(1);
                  if (nextStatus === 'final') setMinute(90);
                  if (nextStatus === 'scheduled') {
                    setMinute(0);
                    setHomeScore(0);
                    setAwayScore(0);
                  }
                }}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white"
              >
                <option value="scheduled">Scheduled</option>
                <option value="live">Live</option>
                <option value="final">Full Time</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                {homeTeam?.code ?? 'Home'} Goals
              </label>
              <input
                type="number"
                min={0}
                max={30}
                disabled={status === 'scheduled'}
                value={homeScore}
                onChange={(e) => setHomeScore(Number(e.target.value))}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono-num text-sm text-white disabled:opacity-50"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                {awayTeam?.code ?? 'Away'} Goals
              </label>
              <input
                type="number"
                min={0}
                max={30}
                disabled={status === 'scheduled'}
                value={awayScore}
                onChange={(e) => setAwayScore(Number(e.target.value))}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono-num text-sm text-white disabled:opacity-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono-num text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Kickoff
              </label>
              <input
                type="time"
                value={kickoff}
                onChange={(e) => setKickoff(e.target.value)}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono-num text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Minute
              </label>
              <input
                type="number"
                min={0}
                max={120}
                disabled={status !== 'live'}
                value={minute}
                onChange={(e) => setMinute(Number(e.target.value))}
                className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 font-mono-num text-sm text-white disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
              Venue
            </label>
            <input
              type="text"
              value={venue}
              maxLength={60}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Stadium name"
              className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-white"
            />
          </div>

          {status !== 'scheduled' && homeTeam && awayTeam && (
            <div className="border-t border-[var(--color-line)] pt-4">
              <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                <Target className="h-3.5 w-3.5 text-[var(--color-gold)]" aria-hidden="true" />
                <span>Goal Scorers &amp; Assists</span>
              </p>

              {events.length > 0 && (
                <ul className="mb-3 space-y-1.5">
                  {events.map((ev) => {
                    const team = teams.find((t) => t.id === ev.teamId);
                    return (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between rounded-md bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs"
                      >
                        <span className="truncate pr-2">
                          <span className="font-semibold text-white">{ev.player}</span>
                          {ev.assist && (
                            <span className="text-[var(--color-ink-muted)]">
                              {' '}
                              (ast. {ev.assist})
                            </span>
                          )}{' '}
                          <span className="text-[var(--color-ink-subtle)]">
                            · {team?.code} ·{' '}
                          </span>
                          <span className="font-mono-num text-[var(--color-gold)]">
                            {ev.minute}&apos;
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveEvent(ev.id)}
                          className="text-[var(--color-ink-subtle)] hover:text-[var(--color-live)] shrink-0"
                          aria-label={`Remove goal by ${ev.player}`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  value={scorerName}
                  maxLength={40}
                  onChange={(e) => setScorerName(e.target.value)}
                  placeholder="Scorer name"
                  className="col-span-1 w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                />
                <input
                  type="text"
                  value={assistName}
                  maxLength={40}
                  onChange={(e) => setAssistName(e.target.value)}
                  placeholder="Assist (optional)"
                  className="col-span-1 w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                />
                <select
                  value={
                    scorerTeamId === homeTeamId || scorerTeamId === awayTeamId
                      ? scorerTeamId
                      : homeTeamId
                  }
                  onChange={(e) => setScorerTeamId(e.target.value)}
                  className="rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-2 py-1.5 text-xs text-white"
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
                  className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-2 py-1.5 font-mono-num text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleAddEvent}
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-gold)] hover:bg-[var(--color-gold)] hover:text-[#0A0E0C] whitespace-nowrap transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Goal &amp; Assist</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-[var(--color-line)] pt-4">
            {!isNew && match ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(match.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-live)] transition-opacity hover:opacity-80"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete Match</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--color-surface-elevated)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-gold)] px-4 py-2 text-xs font-bold text-[#0A0E0C] transition-colors hover:bg-[var(--color-gold-hover)]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isNew ? 'Upload Result & Scorers' : 'Save Result & Scorers'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
