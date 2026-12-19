import type { Match, RegisteredTeam } from '../types/league';

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Generates a strict double round-robin schedule using the circle (Berger) method:
 * - Round 1: every unique pair of teams meets EXACTLY ONCE (no repeat opponents).
 * - Round 2: begins strictly AFTER Round 1 finishes, swapping home/away, zero repeats inside Round 2.
 * - Strictly ONE match per day (each fixture drops 24 hours after the previous fixture).
 * - Each fixture has a full 24-hour result deadline before auto-drawing 0-0 and dropping the next fixture.
 *
 * When `anchorToExactTime` is false (default for scheduled Sunday 00:00 kickoff), Matchday 1
 * starts at 00:00:00 of `startDate`. When true (manual early release), Matchday 1 starts at
 * `startDate`'s exact timestamp so it receives a full 24 hours before auto-draw.
 */
export function generateLeagueSchedule(
  teams: RegisteredTeam[],
  startDate: Date,
  anchorToExactTime = false
): Match[] {
  if (teams.length < 2) return [];

  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const ids = teams.map((t) => t.id);

  // Add a BYE placeholder if odd number of teams
  const hasBye = ids.length % 2 === 1;
  const list = hasBye ? [...ids, '__BYE__'] : [...ids];
  const n = list.length;
  const totalSlots = n - 1;
  const half = n / 2;

  const round1Pairs: Array<{ homeTeamId: string; awayTeamId: string }> = [];

  for (let slot = 0; slot < totalSlots; slot++) {
    for (let i = 0; i < half; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a === '__BYE__' || b === '__BYE__') continue;

      if ((slot + i) % 2 === 0) {
        round1Pairs.push({ homeTeamId: a, awayTeamId: b });
      } else {
        round1Pairs.push({ homeTeamId: b, awayTeamId: a });
      }
    }

    // Rotate all elements except index 0
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  // Round 2 mirrors Round 1 with swapped home & away — strictly after Round 1 ends
  const round2Pairs = round1Pairs.map((pair) => ({
    homeTeamId: pair.awayTeamId,
    awayTeamId: pair.homeTeamId,
  }));

  const matches: Match[] = [];
  const baseTime = anchorToExactTime
    ? new Date(startDate.getTime())
    : new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate(),
        0,
        0,
        0
      );

  const pushPairs = (
    pairs: Array<{ homeTeamId: string; awayTeamId: string }>,
    round: 1 | 2,
    startIndex: number
  ) => {
    pairs.forEach((pair, idx) => {
      const dayOffset = startIndex + idx;
      const releasedAt = new Date(baseTime.getTime() + dayOffset * ONE_DAY_MS);
      const deadlineAt = new Date(releasedAt.getTime() + ONE_DAY_MS);
      const homeTeam = teamsById.get(pair.homeTeamId);

      matches.push({
        id: `r${round}-md${dayOffset + 1}-${pair.homeTeamId}-${pair.awayTeamId}`,
        round,
        matchday: dayOffset + 1,
        homeTeamId: pair.homeTeamId,
        awayTeamId: pair.awayTeamId,
        homeScore: 0,
        awayScore: 0,
        status: 'scheduled',
        minute: 0,
        date: toLocalDateStr(releasedAt),
        kickoff: '18:00',
        venue: homeTeam?.stadium ?? 'Main Stadium',
        releasedAt: releasedAt.toISOString(),
        deadlineAt: deadlineAt.toISOString(),
        autoDraw: false,
        resultUploadedByAdmin: false,
        postedByAdmin: false,
        events: [],
      });
    });
  };

  pushPairs(round1Pairs, 1, 0);
  pushPairs(round2Pairs, 2, round1Pairs.length);

  return matches;
}

/**
 * Enforces the 24-hour rule:
 * Once 24 hours pass after a fixture drops (right as the next matchday fixture drops)
 * and admin has NOT uploaded a result, mark both teams as a 0-0 draw (1 pt each).
 */
export function applyAutoDraws(
  matches: Match[],
  nowMs: number = Date.now()
): { matches: Match[]; changed: boolean; newlyAutoDrawnIds: string[] } {
  let changed = false;
  const newlyAutoDrawnIds: string[] = [];

  const updated = matches.map((match) => {
    if (match.status === 'final' || match.resultUploadedByAdmin || !match.postedByAdmin) {
      return match;
    }

    const deadlineMs = new Date(match.deadlineAt).getTime();
    if (!Number.isNaN(deadlineMs) && nowMs >= deadlineMs) {
      changed = true;
      newlyAutoDrawnIds.push(match.id);
      return {
        ...match,
        status: 'final' as const,
        minute: 90,
        homeScore: 0,
        awayScore: 0,
        autoDraw: true,
        resultUploadedByAdmin: false,
        events: [],
      };
    }

    return match;
  });

  return { matches: updated, changed, newlyAutoDrawnIds };
}

/**
 * Returns true if the match fixture's scheduled release time has arrived.
 */
export function isMatchDropped(match: Match, nowMs: number = Date.now()): boolean {
  const releasedMs = new Date(match.releasedAt).getTime();
  if (Number.isNaN(releasedMs)) return true;
  return nowMs >= releasedMs;
}

/**
 * Returns the next available calendar date (`YYYY-MM-DD`) that does not already have a match,
 * upholding the strict one-match-per-day rule.
 */
export function getNextOpenMatchDate(
  matches: Match[],
  fallbackDate: Date = new Date(2026, 11, 20)
): string {
  const occupied = new Set(matches.map((m) => m.date));
  let cursor = new Date(
    fallbackDate.getFullYear(),
    fallbackDate.getMonth(),
    fallbackDate.getDate(),
    0,
    0,
    0
  );

  if (matches.length > 0) {
    const latest = [...matches].sort((a, b) => a.date.localeCompare(b.date))[
      matches.length - 1
    ];
    const parts = latest.date.split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      cursor = new Date(parts[0], parts[1] - 1, parts[2] + 1, 0, 0, 0);
    }
  }

  for (let i = 0; i < 365; i++) {
    const candidate = toLocalDateStr(cursor);
    if (!occupied.has(candidate)) return candidate;
    cursor = new Date(cursor.getTime() + ONE_DAY_MS);
  }
  return toLocalDateStr(cursor);
}

/**
 * Human-readable status for a fixture's 24-hour release / auto-draw window.
 */
export function formatFixtureWindow(
  releasedIso: string,
  deadlineIso: string,
  nowMs: number = Date.now()
): string {
  const releasedMs = new Date(releasedIso).getTime();
  const deadlineMs = new Date(deadlineIso).getTime();

  if (!Number.isNaN(releasedMs) && nowMs < releasedMs) {
    const waitMs = releasedMs - nowMs;
    const totalMinutes = Math.floor(waitMs / 60000);
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const minutes = totalMinutes % 60;
    if (days > 0) return `Drops in ${days}d ${hours}h`;
    if (hours > 0) return `Drops in ${hours}h ${minutes}m`;
    return `Drops in ${Math.max(1, minutes)}m`;
  }

  if (Number.isNaN(deadlineMs)) return '';
  const diff = deadlineMs - nowMs;
  if (diff <= 0) return '24h passed · Auto-Draw';

  const totalMinutes = Math.floor(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m left before auto-draw`;
  return `${Math.max(1, minutes)}m left before auto-draw`;
}

export function formatDeadlineRemaining(deadlineIso: string, nowMs: number = Date.now()): string {
  const diff = new Date(deadlineIso).getTime() - nowMs;
  if (Number.isNaN(diff)) return '';
  if (diff <= 0) return 'Deadline passed · Auto-Draw';

  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h left to upload`;
  if (hours > 0) return `${hours}h ${minutes}m left to upload`;
  return `${Math.max(1, minutes)}m left to upload`;
}
