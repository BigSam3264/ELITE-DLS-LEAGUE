import type { Match, RegisteredTeam } from '../types/league';
import { toLocalDateStr } from './scheduler';

export type AdminTab =
  | 'console'
  | 'today'
  | 'previous'
  | 'forthcoming'
  | 'upload'
  | 'user-view';

export interface LastAdminAction {
  label: string;
  at: string;
}

export interface MatchdayBucket {
  matchday: number;
  round: 1 | 2;
  date: string;
  fixtures: Match[];
}

const ADMIN_TAB_KEY = 'edls-admin-tab-v1';
const ADMIN_LAST_ACTION_KEY = 'edls-admin-last-action-v1';
const PENDING_MATCH_WRITES_KEY = 'edls-pending-match-writes-v1';

const VALID_ADMIN_TABS: ReadonlySet<string> = new Set([
  'console',
  'today',
  'previous',
  'forthcoming',
  'upload',
  'user-view',
]);

export function loadSavedAdminTab(): AdminTab {
  try {
    const raw = window.localStorage.getItem(ADMIN_TAB_KEY);
    if (raw && VALID_ADMIN_TABS.has(raw)) {
      return raw as AdminTab;
    }
  } catch {
    // Ignore storage errors
  }
  return 'today';
}

export function saveAdminTab(tab: AdminTab): void {
  try {
    window.localStorage.setItem(ADMIN_TAB_KEY, tab);
  } catch {
    // Ignore storage errors
  }
}

export function loadLastAdminAction(): LastAdminAction | null {
  try {
    const raw = window.localStorage.getItem(ADMIN_LAST_ACTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastAdminAction>;
    if (parsed && typeof parsed.label === 'string' && typeof parsed.at === 'string') {
      return { label: parsed.label, at: parsed.at };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveLastAdminAction(action: LastAdminAction): void {
  try {
    window.localStorage.setItem(ADMIN_LAST_ACTION_KEY, JSON.stringify(action));
  } catch {
    // Ignore storage errors
  }
}

export function loadPendingMatchWrites(): Record<string, Match> {
  try {
    const raw = window.localStorage.getItem(PENDING_MATCH_WRITES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, Match>;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function queuePendingMatchWrites(matches: Match[]): void {
  if (matches.length === 0) return;
  try {
    const current = loadPendingMatchWrites();
    for (const m of matches) {
      current[m.id] = m;
    }
    window.localStorage.setItem(PENDING_MATCH_WRITES_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function clearPendingMatchWrites(matchIds: string[]): void {
  if (matchIds.length === 0) return;
  try {
    const current = loadPendingMatchWrites();
    let changed = false;
    for (const id of matchIds) {
      if (id in current) {
        delete current[id];
        changed = true;
      }
    }
    if (changed) {
      window.localStorage.setItem(PENDING_MATCH_WRITES_KEY, JSON.stringify(current));
    }
  } catch {
    // Ignore storage errors
  }
}

export function mergePendingWritesIntoMatches(
  serverMatches: Match[],
  pendingMap: Record<string, Match>
): Match[] {
  const pendingIds = Object.keys(pendingMap);
  if (pendingIds.length === 0) return serverMatches;

  const seen = new Set<string>();
  const merged = serverMatches.map((m) => {
    const pending = pendingMap[m.id];
    if (pending) {
      seen.add(m.id);
      return pending;
    }
    return m;
  });

  for (const id of pendingIds) {
    if (!seen.has(id)) {
      merged.push(pendingMap[id]);
    }
  }

  return merged.sort((a, b) => a.matchday - b.matchday);
}

function groupByMatchday(list: Match[]): MatchdayBucket[] {
  const map = new Map<number, MatchdayBucket>();
  for (const m of list) {
    let bucket = map.get(m.matchday);
    if (!bucket) {
      bucket = {
        matchday: m.matchday,
        round: m.round,
        date: m.date,
        fixtures: [],
      };
      map.set(m.matchday, bucket);
    }
    bucket.fixtures.push(m);
  }
  for (const bucket of map.values()) {
    bucket.fixtures.sort((a, b) => a.homeTeamId.localeCompare(b.homeTeamId));
  }
  return Array.from(map.values());
}

/**
 * Strictly partitions fixtures by calendar date against today:
 * - Today Match: fixtures scheduled on today's date (m.date === todayStr).
 * - Previous Matches: fixtures strictly before today (m.date < todayStr), newest matchday first.
 * - Forthcoming Matches: fixtures strictly after today (m.date > todayStr), earliest matchday first.
 * Automatically rolls yesterday's Today Match into Previous Matches every day at midnight.
 */
export function partitionMatchesByDay(
  matches: Match[],
  teamsById: Map<string, RegisteredTeam>,
  nowMs: number = Date.now()
): {
  todayStr: string;
  todayGroups: MatchdayBucket[];
  previousGroups: MatchdayBucket[];
  forthcomingGroups: MatchdayBucket[];
} {
  const todayStr = toLocalDateStr(new Date(nowMs));
  const valid = matches.filter(
    (m) => teamsById.has(m.homeTeamId) && teamsById.has(m.awayTeamId)
  );

  const todayList = valid.filter((m) => m.date === todayStr);
  const previousList = valid.filter((m) => m.date < todayStr);
  const forthcomingList = valid.filter((m) => m.date > todayStr);

  return {
    todayStr,
    todayGroups: groupByMatchday(todayList).sort((a, b) => a.matchday - b.matchday),
    previousGroups: groupByMatchday(previousList).sort((a, b) => b.matchday - a.matchday),
    forthcomingGroups: groupByMatchday(forthcomingList).sort((a, b) => a.matchday - b.matchday),
  };
}

export function formatActionTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
