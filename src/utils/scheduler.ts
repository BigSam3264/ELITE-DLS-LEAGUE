import type { Match, RegisteredTeam } from '../types/league';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Generates a strict double round-robin schedule using the circle (Berger) method:
 * - Round 1: every unique pair of teams meets EXACTLY ONCE (no repeat opponents).
 * - Round 2: begins strictly AFTER Round 1 finishes, swapping home/away, again zero repeats inside Round 2.
 * - Strictly ONE match per calendar day (matchday 1 = day 1, matchday 2 = day 2, ...).
 * - Each fixture has a 24-hour result deadline starting at 00:00 of its match date.
 */
export function generateLeagueSchedule(
  teams: RegisteredTeam[],
  startDate: Date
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

      // Alternate home/away for fairness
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
  const baseDay = new Date(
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
      const matchDate = new Date(baseDay.getTime() + dayOffset * ONE_DAY_MS);
      const releasedAt = new Date(
        matchDate.getFullYear(),
        matchDate.getMonth(),
        matchDate.getDate(),
        0,
        0,
        0
      );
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
        date: toLocalDateStr(matchDate),
        kickoff: '18:00',
        venue: homeTeam?.stadium ?? 'Main Stadium',
        releasedAt: releasedAt.toISOString(),
        deadlineAt: deadlineAt.toISOString(),
        autoDraw: false,
        resultUploadedByAdmin: false,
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
 * If more than 24 hours have passed since a match fixture was released and
 * admin has NOT uploaded a result, mark both teams as a 0-0 draw (1 pt each).
 */
export function applyAutoDraws(
  matches: Match[],
  nowMs: number = Date.now()
): { matches: Match[]; changed: boolean } {
  let changed = false;

  const updated = matches.map((match) => {
    if (match.status === 'final' || match.resultUploadedByAdmin) {
      return match;
    }

    const deadlineMs = new Date(match.deadlineAt).getTime();
    if (!Number.isNaN(deadlineMs) && nowMs >= deadlineMs) {
      changed = true;
      return {
        ...match,
        status: 'final' as const,
        minute: 90,
        homeScore: 0,
        awayScore: 0,
        autoDraw: true,
        events: [],
      };
    }

    return match;
  });

  return { matches: updated, changed };
}

export function formatDeadlineRemaining(deadlineIso: string, nowMs: number = Date.now()): string {
  const diff = new Date(deadlineIso).getTime() - nowMs;
  if (Number.isNaN(diff)) return '';
  if (diff <= 0) return 'Deadline passed';

  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h left to upload`;
  if (hours > 0) return `${hours}h ${minutes}m left to upload`;
  return `${Math.max(1, minutes)}m left to upload`;
}
