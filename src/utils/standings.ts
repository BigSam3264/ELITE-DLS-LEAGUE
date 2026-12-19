import type { FormResult, Match, RegisteredTeam, StandingRow } from '../types/league';

export function computeStandings(
  teams: RegisteredTeam[],
  matches: Match[],
  appealsByTeam: Record<string, number>,
  includeLive: boolean
): StandingRow[] {
  const tableMap = new Map<string, StandingRow>();

  for (const team of teams) {
    tableMap.set(team.id, {
      team,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
      hasLiveMatch: false,
      appealsUsed: appealsByTeam[team.id] ?? 0,
    });
  }

  const relevantMatches = matches
    .filter(
      (match) =>
        match.status === 'final' || (includeLive && match.status === 'live')
    )
    .sort((a, b) => a.matchday - b.matchday);

  for (const match of relevantMatches) {
    const home = tableMap.get(match.homeTeamId);
    const away = tableMap.get(match.awayTeamId);
    if (!home || !away) continue;

    if (match.status === 'live') {
      home.hasLiveMatch = true;
      away.hasLiveMatch = true;
    }

    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeScore;
    home.goalsAgainst += match.awayScore;
    away.goalsFor += match.awayScore;
    away.goalsAgainst += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
      home.form.push('W');
      away.form.push('L');
    } else if (match.homeScore < match.awayScore) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
      home.form.push('L');
      away.form.push('W');
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
      home.form.push('D');
      away.form.push('D');
    }
  }

  const rows = Array.from(tableMap.values()).map((row) => ({
    ...row,
    goalDifference: row.goalsFor - row.goalsAgainst,
    form: row.form.slice(-5) as FormResult[],
  }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.team.teamName.localeCompare(b.team.teamName);
  });

  return rows;
}

export function formatMatchDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function getGoalDifferenceLabel(gd: number): string {
  if (gd > 0) return `+${gd}`;
  return `${gd}`;
}
