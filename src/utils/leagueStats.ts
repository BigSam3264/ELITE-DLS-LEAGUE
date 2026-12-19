import type { Match, RegisteredTeam } from '../types/league';
import { computeStandings, formatMatchDate } from './standings';

export interface ScorerStat {
  player: string;
  team: RegisteredTeam;
  goals: number;
}

export interface AssistStat {
  player: string;
  team: RegisteredTeam;
  assists: number;
}

export interface TeamGoalsStat {
  team: RegisteredTeam;
  goalsFor: number;
  played: number;
  perGame: string;
}

export interface CleanSheetStat {
  team: RegisteredTeam;
  cleanSheets: number;
  played: number;
}

export function computeTopScorers(
  matches: Match[],
  teams: RegisteredTeam[],
  includeLive: boolean
): ScorerStat[] {
  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const map = new Map<string, ScorerStat>();

  for (const match of matches) {
    if (match.status === 'scheduled') continue;
    if (match.status === 'live' && !includeLive) continue;

    for (const ev of match.events) {
      const team = teamsById.get(ev.teamId);
      const name = ev.player.trim();
      if (!team || !name) continue;
      const key = `${team.id}::${name.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.goals += 1;
      } else {
        map.set(key, { player: name, team, goals: 1 });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.goals !== a.goals) return b.goals - a.goals;
    return a.player.localeCompare(b.player);
  });
}

export function computeTopAssists(
  matches: Match[],
  teams: RegisteredTeam[],
  includeLive: boolean
): AssistStat[] {
  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const map = new Map<string, AssistStat>();

  for (const match of matches) {
    if (match.status === 'scheduled') continue;
    if (match.status === 'live' && !includeLive) continue;

    for (const ev of match.events) {
      const team = teamsById.get(ev.teamId);
      const name = ev.assist?.trim();
      if (!team || !name) continue;
      const key = `${team.id}::${name.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.assists += 1;
      } else {
        map.set(key, { player: name, team, assists: 1 });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.assists !== a.assists) return b.assists - a.assists;
    return a.player.localeCompare(b.player);
  });
}

export function computeHighestScoringTeams(
  matches: Match[],
  teams: RegisteredTeam[],
  includeLive: boolean
): TeamGoalsStat[] {
  const rows = computeStandings(teams, matches, {}, includeLive);
  return rows
    .map((row) => ({
      team: row.team,
      goalsFor: row.goalsFor,
      played: row.played,
      perGame: row.played > 0 ? (row.goalsFor / row.played).toFixed(2) : '0.00',
    }))
    .sort((a, b) => {
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      if (a.played !== b.played) return a.played - b.played;
      return a.team.teamName.localeCompare(b.team.teamName);
    });
}

export function computeCleanSheets(
  matches: Match[],
  teams: RegisteredTeam[]
): CleanSheetStat[] {
  const map = new Map<string, CleanSheetStat>(
    teams.map((t) => [t.id, { team: t, cleanSheets: 0, played: 0 }])
  );

  for (const match of matches) {
    if (match.status !== 'final' || match.autoDraw) continue;
    const home = map.get(match.homeTeamId);
    const away = map.get(match.awayTeamId);
    if (home) {
      home.played += 1;
      if (match.awayScore === 0) home.cleanSheets += 1;
    }
    if (away) {
      away.played += 1;
      if (match.homeScore === 0) away.cleanSheets += 1;
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.cleanSheets !== a.cleanSheets) return b.cleanSheets - a.cleanSheets;
    return a.team.teamName.localeCompare(b.team.teamName);
  });
}

export function getNextFixtures(matches: Match[], count = 2): Match[] {
  return matches
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => a.matchday - b.matchday)
    .slice(0, count);
}

export function getCompletedResults(matches: Match[]): Match[] {
  return matches
    .filter((m) => m.status === 'final')
    .sort((a, b) => b.matchday - a.matchday);
}

export function getActiveRound(matches: Match[]): 1 | 2 {
  const round1 = matches.filter((m) => m.round === 1);
  if (round1.length === 0) return 1;
  const allRound1Done = round1.every((m) => m.status === 'final');
  return allRound1Done ? 2 : 1;
}

export function buildLeagueShareSummary(
  teams: RegisteredTeam[],
  matches: Match[]
): string {
  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const standings = computeStandings(teams, matches, {}, true);
  const nextTwo = getNextFixtures(matches, 2);
  const topScorer = computeTopScorers(matches, teams, true)[0];
  const topAssist = computeTopAssists(matches, teams, true)[0];

  const lines: string[] = [
    'ELITE DREAM LEAGUE SOCCER — UPDATE',
    `Registered Teams: ${teams.length}`,
    '',
  ];

  if (standings.length > 0) {
    lines.push('LEAGUE TABLE:');
    standings.forEach((row, i) => {
      lines.push(
        `${i + 1}. ${row.team.teamName} (${row.played}P ${row.won}W ${row.drawn}D ${row.lost}L) — ${row.points} pts`
      );
    });
    lines.push('');
  }

  if (topScorer || topAssist) {
    lines.push('LEADERS:');
    if (topScorer) lines.push(`Top Scorer: ${topScorer.player} (${topScorer.goals} goals)`);
    if (topAssist) lines.push(`Top Assist: ${topAssist.player} (${topAssist.assists} assists)`);
    lines.push('');
  }

  if (nextTwo.length > 0) {
    lines.push('NEXT FIXTURES:');
    nextTwo.forEach((m) => {
      const h = teamsById.get(m.homeTeamId)?.teamName ?? 'TBD';
      const a = teamsById.get(m.awayTeamId)?.teamName ?? 'TBD';
      lines.push(`R${m.round} MD${m.matchday} (${formatMatchDate(m.date)}): ${h} vs ${a}`);
    });
  }

  return lines.join('\n').trim();
}
