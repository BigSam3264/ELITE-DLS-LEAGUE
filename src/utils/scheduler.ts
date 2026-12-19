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
 * - Strictly ONE match PER TEAM daily: every round-robin slot schedules all teams simultaneously
 *   on the same matchday date (with at most 1 bye if there is an odd number of teams).
 * - Each fixture receives a full 24-hour result deadline once posted by the admin before auto-drawing 0-0.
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

  const round1Slots: Array<Array<{ homeTeamId: string; awayTeamId: string }>> = [];

  for (let slot = 0; slot < totalSlots; slot++) {
    const slotPairs: Array<{ homeTeamId: string; awayTeamId: string }> = [];
    for (let i = 0; i < half; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a === '__BYE__' || b === '__BYE__') continue;

      if ((slot + i) % 2 === 0) {
        slotPairs.push({ homeTeamId: a, awayTeamId: b });
      } else {
        slotPairs.push({ homeTeamId: b, awayTeamId: a });
      }
    }
    round1Slots.push(slotPairs);

    // Rotate all elements except index 0
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  // Round 2 mirrors Round 1 with swapped home & away — strictly after Round 1 ends
  const round2Slots = round1Slots.map((slotPairs) =>
    slotPairs.map((pair) => ({
      homeTeamId: pair.awayTeamId,
      awayTeamId: pair.homeTeamId,
    }))
  );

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

  const pushSlots = (
    slots: Array<Array<{ homeTeamId: string; awayTeamId: string }>>,
    round: 1 | 2,
    startDayOffset: number
  ) => {
    slots.forEach((slotPairs, slotIdx) => {
      const dayOffset = startDayOffset + slotIdx;
      const releasedAt = new Date(baseTime.getTime() + dayOffset * ONE_DAY_MS);
      const deadlineAt = new Date(releasedAt.getTime() + ONE_DAY_MS);
      const dateStr = toLocalDateStr(releasedAt);

      slotPairs.forEach((pair) => {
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
          date: dateStr,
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
    });
  };

  pushSlots(round1Slots, 1, 0);
  pushSlots(round2Slots, 2, round1Slots.length);

  return matches;
}

/**
 * Checks whether the current schedule properly pairs ALL registered teams in every matchday
 * with ZERO duplicate teams per matchday across Round 1 and Round 2.
 * For 12 teams: Round 1 = Matchdays 1–11 (6 matches each), Round 2 = Matchdays 12–22 (6 matches each).
 */
export function needsDailyScheduleRebuild(
  matches: Match[],
  teams: RegisteredTeam[]
): boolean {
  if (teams.length < 2) return false;
  if (matches.length === 0) return true;

  const teamIds = new Set(teams.map((t) => t.id));
  const validMatches = matches.filter(
    (m) => teamIds.has(m.homeTeamId) && teamIds.has(m.awayTeamId) && m.homeTeamId !== m.awayTeamId
  );

  const n = teams.length;
  const expectedMatchesPerMd = Math.floor(n / 2);
  const expectedRoundSlots = n % 2 === 0 ? n - 1 : n;
  const expectedTotalMatches = expectedRoundSlots * expectedMatchesPerMd * 2;

  // Must match total expected fixture count for all registered teams (both rounds)
  if (validMatches.length !== expectedTotalMatches) return true;

  const byMd = new Map<number, Match[]>();
  for (const m of validMatches) {
    const list = byMd.get(m.matchday);
    if (list) list.push(m);
    else byMd.set(m.matchday, [m]);
  }

  // Must have exact contiguous matchdays 1..(2 * expectedRoundSlots)
  if (byMd.size !== expectedRoundSlots * 2) return true;

  for (let md = 1; md <= expectedRoundSlots * 2; md++) {
    const mdMatches = byMd.get(md);
    if (!mdMatches || mdMatches.length !== expectedMatchesPerMd) return true;

    const seenTeams = new Set<string>();
    const expectedRound = md <= expectedRoundSlots ? 1 : 2;
    for (const m of mdMatches) {
      if (m.round !== expectedRound) return true;
      if (seenTeams.has(m.homeTeamId) || seenTeams.has(m.awayTeamId)) {
        return true; // Duplicate team in same matchday!
      }
      seenTeams.add(m.homeTeamId);
      seenTeams.add(m.awayTeamId);
    }
  }

  return false;
}

/**
 * Backward-compatible alias for schedule integrity checks.
 */
export function isLegacySingleMatchPerDaySchedule(
  matches: Match[],
  teams: RegisteredTeam[]
): boolean {
  return needsDailyScheduleRebuild(matches, teams);
}

/**
 * Picks today's active matchday for the Admin "Post Today's Fixtures" button:
 * 1) Prefers a matchday scheduled for today's calendar date that still has unposted matches.
 * 2) Otherwise picks the earliest matchday with unposted, unfinished matches.
 * 3) Otherwise falls back to the matchday matching today's date or the latest matchday.
 */
export function getTodaysMatchday(matches: Match[], nowMs: number = Date.now()): number | null {
  if (matches.length === 0) return null;
  const todayStr = toLocalDateStr(new Date(nowMs));

  const todayMatches = matches.filter((m) => m.date === todayStr);
  if (todayMatches.some((m) => !m.postedByAdmin && m.status !== 'final')) {
    return todayMatches[0].matchday;
  }

  const unposted = matches
    .filter((m) => !m.postedByAdmin && m.status !== 'final')
    .sort((a, b) => a.matchday - b.matchday);
  if (unposted.length > 0) {
    return unposted[0].matchday;
  }

  if (todayMatches.length > 0) {
    return todayMatches[0].matchday;
  }

  const pending = matches
    .filter((m) => m.status !== 'final')
    .sort((a, b) => a.matchday - b.matchday);
  if (pending.length > 0) {
    return pending[0].matchday;
  }

  return Math.min(...matches.map((m) => m.matchday));
}

/**
 * Checks whether either team already has a fixture scheduled on the same calendar date
 * (enforcing "one match per team daily" while allowing multiple different pairs per day).
 */
export function findTeamDateConflict(
  matches: Match[],
  date: string,
  homeTeamId: string,
  awayTeamId: string,
  ignoreMatchId?: string
): Match | null {
  return (
    matches.find(
      (m) =>
        m.id !== ignoreMatchId &&
        m.date === date &&
        (m.homeTeamId === homeTeamId ||
          m.awayTeamId === homeTeamId ||
          m.homeTeamId === awayTeamId ||
          m.awayTeamId === awayTeamId)
    ) ?? null
  );
}

/**
 * Enforces the 24-hour rule:
 * Once 24 hours pass after a posted fixture drops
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
 * Returns the next available calendar date (`YYYY-MM-DD`) starting after the latest matchday.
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

