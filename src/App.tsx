import { useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { Footer } from './components/Footer';
import { Header, type AppView } from './components/Header';
import { MatchModal } from './components/MatchModal';
import { RegistrationCompletePage } from './components/RegistrationCompletePage';
import { RulesModal } from './components/RulesAndRegulations';
import { SignUpPage } from './components/SignUpPage';
import { TeamRegistrationPage } from './components/TeamRegistrationPage';
import { UserDashboardPage } from './components/UserDashboardPage';
import { onAuthStateChanged } from 'firebase/auth';
import { ADMIN_EMAIL, auth } from './firebase';
import {
  deleteMatchDoc,
  removeTeamAndReleaseLogo,
  replaceScheduleMatches,
  saveAppealDoc,
  saveMatchDoc,
  saveMatchesBatch,
  saveTeamWithLogoLock,
  signOutFirebaseIfActive,
  subscribeLeagueData,
} from './services/leagueStore';
import type { AppealRecord, AuthSession, Match, RegisteredTeam } from './types/league';
import {
  clearPendingMatchWrites,
  loadLastAdminAction,
  loadPendingMatchWrites,
  mergePendingWritesIntoMatches,
  queuePendingMatchWrites,
  saveLastAdminAction,
  type LastAdminAction,
} from './utils/adminSync';
import { getCountdownParts, LEAGUE_START_DATE } from './utils/countdown';
import { evaluateRingerStage, playDoubleAlertRinger } from './utils/ringer';
import {
  applyAutoDraws,
  generateLeagueSchedule,
  needsDailyScheduleRebuild,
  ONE_DAY_MS,
} from './utils/scheduler';

// Keep only local browser UI preferences in localStorage; all league data lives in Firestore
const RINGER_STAGES_KEY = 'edls-ringer-stages-v1';
const RINGER_MUTED_KEY = 'edls-ringer-muted-v1';
const MAX_LEAGUE_APPEALS = 3;

function cleanupLegacyLocalKeys() {
  try {
    [
      'edls-teams-v2',
      'edls-matches-v3',
      'dream-league-matches-v1',
      'dream-league-matches-v2',
      'edls-teams-fresh-v1',
      'edls-matches-fresh-v1',
      'edls-appeals-fresh-v1',
      'edls-released-fresh-v1',
    ].forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

function loadRingerStages(): Record<string, 0 | 1 | 2> {
  try {
    const saved = window.localStorage.getItem(RINGER_STAGES_KEY);
    if (!saved) return {};
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, 0 | 1 | 2>)
      : {};
  } catch {
    return {};
  }
}

function loadRingerMuted(): boolean {
  try {
    return window.localStorage.getItem(RINGER_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

function hasMatchProgress(match: Match): boolean {
  return Boolean(
    match.status === 'final' ||
      match.status === 'live' ||
      match.autoDraw ||
      match.resultUploadedByAdmin ||
      (match.events && match.events.length > 0)
  );
}

function mergePreservedResults(existing: Match[], generated: Match[]): Match[] {
  const usedIds = new Set<string>();
  const merged = generated.map((fresh) => {
    const exact = existing.find(
      (old) =>
        !usedIds.has(old.id) &&
        old.round === fresh.round &&
        old.homeTeamId === fresh.homeTeamId &&
        old.awayTeamId === fresh.awayTeamId
    );
    const swapped =
      exact ??
      existing.find(
        (old) =>
          !usedIds.has(old.id) &&
          old.round === fresh.round &&
          old.homeTeamId === fresh.awayTeamId &&
          old.awayTeamId === fresh.homeTeamId
      );
    const crossRound =
      swapped ??
      existing.find(
        (old) =>
          !usedIds.has(old.id) &&
          ((old.homeTeamId === fresh.homeTeamId && old.awayTeamId === fresh.awayTeamId) ||
            (old.homeTeamId === fresh.awayTeamId && old.awayTeamId === fresh.homeTeamId))
      );

    if (!crossRound) return fresh;
    const shouldPreserve = hasMatchProgress(crossRound) || Boolean(crossRound.postedByAdmin);
    if (!shouldPreserve) return fresh;

    usedIds.add(crossRound.id);
    const sameOrientation = crossRound.homeTeamId === fresh.homeTeamId;
    return {
      ...fresh,
      homeScore: sameOrientation ? crossRound.homeScore : crossRound.awayScore,
      awayScore: sameOrientation ? crossRound.awayScore : crossRound.homeScore,
      status: crossRound.status,
      minute: crossRound.minute,
      autoDraw: crossRound.autoDraw,
      resultUploadedByAdmin: crossRound.resultUploadedByAdmin,
      postedByAdmin: Boolean(crossRound.postedByAdmin || hasMatchProgress(crossRound)),
      releasedAt: crossRound.releasedAt || fresh.releasedAt,
      deadlineAt: crossRound.deadlineAt || fresh.deadlineAt,
      events: crossRound.events ?? [],
    };
  });

  // Never delete unmatched matches that already have uploaded results, live scores, or auto-draws
  for (const old of existing) {
    if (!usedIds.has(old.id) && hasMatchProgress(old)) {
      merged.push(old);
    }
  }

  return merged;
}

export default function App() {
  useEffect(() => {
    cleanupLegacyLocalKeys();
  }, []);

  const [teams, setTeams] = useState<RegisteredTeam[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [syncError, setSyncError] = useState<string>('');
  const [teamsLoaded, setTeamsLoaded] = useState(false);
  const [matchesLoaded, setMatchesLoaded] = useState(false);
  const [lastAdminAction, setLastAdminAction] = useState<LastAdminAction | null>(
    loadLastAdminAction
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(
    () => Object.keys(loadPendingMatchWrites()).length
  );

  const [alertedStagesByMatch, setAlertedStagesByMatch] = useState<Record<string, 0 | 1 | 2>>(
    loadRingerStages
  );
  const [ringerMuted, setRingerMuted] = useState<boolean>(loadRingerMuted);
  const [ringerNowMs, setRingerNowMs] = useState<number>(() => Date.now());

  const [session, setSession] = useState<AuthSession | null>(null);
  const [userTeamId, setUserTeamId] = useState<string | null>(null);
  const [editingTeam, setEditingTeam] = useState<RegisteredTeam | null>(null);

  // Strict wiring: Sign Up / Log In on launch (admin auto-restores across refreshes via Firebase Auth)
  const [view, setView] = useState<AppView>('auth');
  const [countdownFinished, setCountdownFinished] = useState<boolean>(
    () => getCountdownParts().isComplete
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [uploadTabSignal, setUploadTabSignal] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);

  const matchesRef = useRef<Match[]>([]);
  const roleRef = useRef<AuthSession['role'] | null>(null);
  const persistingAutoDrawIdsRef = useRef<Set<string>>(new Set());
  const autoPostingScheduleRef = useRef(false);
  const replayingPendingRef = useRef(false);
  const lastRebuiltKeyRef = useRef<string>('');

  const recordAdminAction = (label: string) => {
    const action: LastAdminAction = { label, at: new Date().toISOString() };
    setLastAdminAction(action);
    saveLastAdminAction(action);
  };

  const replayPendingMatchWrites = async () => {
    if (replayingPendingRef.current) return;
    const pendingMap = loadPendingMatchWrites();
    const pendingList = Object.values(pendingMap);
    if (pendingList.length === 0) {
      setPendingSyncCount(0);
      return;
    }

    replayingPendingRef.current = true;
    setPendingSyncCount(pendingList.length);
    try {
      await saveMatchesBatch(pendingList);
      clearPendingMatchWrites(pendingList.map((m) => m.id));
      const remaining = Object.keys(loadPendingMatchWrites()).length;
      setPendingSyncCount(remaining);
      setSyncError('');
      recordAdminAction(
        `Auto-synced ${pendingList.length} pending ${pendingList.length === 1 ? 'update' : 'updates'} after refresh`
      );
    } catch {
      setSyncError(
        'Pending match changes are safely saved locally and will auto-sync once the connection returns.'
      );
    } finally {
      replayingPendingRef.current = false;
    }
  };

  useEffect(() => {
    matchesRef.current = matches;
  }, [matches]);

  useEffect(() => {
    roleRef.current = session?.role ?? null;
  }, [session?.role]);

  // Restore verified Admin session immediately after browser refresh and auto-sync any pending actions
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) return;
      const email = (fbUser.email ?? '').toLowerCase();
      if (email === ADMIN_EMAIL && fbUser.emailVerified) {
        setSession((prev) =>
          prev?.role === 'admin'
            ? prev
            : {
                username: 'League Admin',
                usernameKey: 'league_admin',
                displayName: fbUser.displayName || 'League Administrator',
                email,
                role: 'admin',
                authMethod: 'google',
                signedInAt: new Date().toISOString(),
              }
        );
        setView((prev) => (prev === 'auth' ? 'admin' : prev));
        void replayPendingMatchWrites();
      }
    });
    return () => unsubAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live cross-device Firestore subscription (teams, matches, appeals, league release state)
  useEffect(() => {
    const unsubscribe = subscribeLeagueData({
      onTeams: (rows) => {
        setSyncError('');
        setTeams(rows);
        setTeamsLoaded(true);
      },
      onMatches: (rows) => {
        setSyncError('');
        const pendingMap = loadPendingMatchWrites();
        const withPending = mergePendingWritesIntoMatches(rows, pendingMap);
        const res = applyAutoDraws(withPending, Date.now());
        setMatches(res.matches);
        setMatchesLoaded(true);

        // If any fixture is already past its 24h deadline when loaded by admin, persist 0-0 auto-draw
        if (res.changed && roleRef.current === 'admin') {
          for (const id of res.newlyAutoDrawnIds) {
            if (persistingAutoDrawIdsRef.current.has(id)) continue;
            const matchObj = res.matches.find((m) => m.id === id);
            if (!matchObj) continue;
            persistingAutoDrawIdsRef.current.add(id);
            void saveMatchDoc(matchObj).finally(() => {
              persistingAutoDrawIdsRef.current.delete(id);
            });
          }
        }
      },
      onAppeals: (rows) => {
        setAppeals(rows);
      },
      onReleased: () => {
        // Fixtures strictly follow the 12:00 AM countdown — early release is disabled
      },
      onSyncError: (msg) => {
        setSyncError(msg);
      },
    });
    return () => unsubscribe();
  }, []);

  const userTeam = useMemo(() => {
    if (userTeamId) {
      const byId = teams.find((t) => t.id === userTeamId);
      if (byId) return byId;
    }
    if (session?.role === 'user') {
      return teams.find((t) => t.ownerUsername === session.usernameKey) ?? null;
    }
    return null;
  }, [teams, userTeamId, session]);

  const appealsByTeam = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ap of appeals) {
      counts[ap.teamId] = (counts[ap.teamId] ?? 0) + 1;
    }
    return counts;
  }, [appeals]);

  // Strictly unlock fixtures ONLY when the 12:00 AM Sunday countdown finishes
  const leagueStarted = countdownFinished;

  // Automatically generate initial daily matchdays ONLY when schedule is empty or strictly unposted/unplayed.
  // Never silently replace schedules once any fixture has been posted, started, or finalized.
  useEffect(() => {
    if (!teamsLoaded || !matchesLoaded) return;
    if (!countdownFinished || teams.length < 2) return;
    if (autoPostingScheduleRef.current) return;
    if (!needsDailyScheduleRebuild(matches, teams)) return;

    const hasPostedOrFinal = matches.some(
      (m) => m.postedByAdmin || hasMatchProgress(m)
    );
    if (hasPostedOrFinal) return;

    const rebuildKey = `${teams.map((t) => t.id).sort().join(',')}|${matches.length}|${matches.filter((m) => m.status === 'final').length}`;
    if (lastRebuiltKeyRef.current === rebuildKey) return;
    lastRebuiltKeyRef.current = rebuildKey;

    autoPostingScheduleRef.current = true;
    const prevIds = matches.map((m) => m.id);
    const rawSchedule = generateLeagueSchedule(teams, LEAGUE_START_DATE, false);
    const nextSchedule = mergePreservedResults(matches, rawSchedule);
    setMatches(nextSchedule);
    void replaceScheduleMatches(prevIds, nextSchedule)
      .catch(() => {
        setSyncError('Could not save the generated schedule. Please check your connection and try again.');
      })
      .finally(() => {
        autoPostingScheduleRef.current = false;
      });
  }, [teamsLoaded, matchesLoaded, countdownFinished, teams, matches]);

  // Automatically reveal Matchday 1 view the moment the countdown finishes for waiting users
  useEffect(() => {
    if (session?.role === 'user' && leagueStarted && view === 'complete' && userTeam) {
      setView('user');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [session?.role, leagueStarted, view, userTeam]);

  // Persist local UI preferences
  useEffect(() => {
    try {
      window.localStorage.setItem(RINGER_STAGES_KEY, JSON.stringify(alertedStagesByMatch));
    } catch {
      // Ignore quota errors
    }
  }, [alertedStagesByMatch]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RINGER_MUTED_KEY, String(ringerMuted));
    } catch {
      // Ignore quota errors
    }
  }, [ringerMuted]);

  const activeRingerAlerts = useMemo(() => {
    const alerts: Array<{ match: Match; stage: 1 | 2 }> = [];
    for (const match of matches) {
      if (
        !match.postedByAdmin ||
        match.status === 'final' ||
        match.resultUploadedByAdmin ||
        match.autoDraw
      ) {
        continue;
      }
      const stage = evaluateRingerStage(match.deadlineAt, ringerNowMs);
      if (stage === 1 || stage === 2) {
        alerts.push({ match, stage });
      }
    }
    return alerts.sort((a, b) => b.stage - a.stage || a.match.matchday - b.match.matchday);
  }, [matches, ringerNowMs]);

  // Monitor countdown every 1 second so Matchday 1 releases on time and 24h auto-draws trigger immediately
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      setRingerNowMs(now);
      if (getCountdownParts().isComplete) {
        setCountdownFinished(true);
      }

      const currentMatches = matchesRef.current;
      if (currentMatches.length === 0) return;

      const res = applyAutoDraws(currentMatches, now);
      if (res.changed) {
        setMatches(res.matches);
        // Admin persists auto-drawn 0-0 results to Firestore immediately when 24h expires
        if (roleRef.current === 'admin') {
          for (const id of res.newlyAutoDrawnIds) {
            if (persistingAutoDrawIdsRef.current.has(id)) continue;
            const updated = res.matches.find((m) => m.id === id);
            if (!updated) continue;
            persistingAutoDrawIdsRef.current.add(id);
            void saveMatchDoc(updated).finally(() => {
              persistingAutoDrawIdsRef.current.delete(id);
            });
          }
        }
      }
    };

    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Trigger double-alert chime up to 2 times per pending match (Alert 1 at 12h left, Alert 2 at 1h left)
  useEffect(() => {
    if (session?.role !== 'admin' || matches.length === 0) return;

    const upgrades: Record<string, 0 | 1 | 2> = {};
    let shouldRing = false;

    for (const match of matches) {
      if (
        !match.postedByAdmin ||
        match.status === 'final' ||
        match.resultUploadedByAdmin ||
        match.autoDraw
      ) {
        continue;
      }
      const stage = evaluateRingerStage(match.deadlineAt, ringerNowMs);
      const prevStage = alertedStagesByMatch[match.id] ?? 0;
      if (stage > prevStage) {
        upgrades[match.id] = stage;
        shouldRing = true;
      }
    }

    if (shouldRing) {
      setAlertedStagesByMatch((prev) => ({ ...prev, ...upgrades }));
      if (!ringerMuted) {
        playDoubleAlertRinger();
      }
    }
  }, [session?.role, matches, alertedStagesByMatch, ringerMuted, ringerNowMs]);

  const handleAuthenticated = (nextSession: AuthSession) => {
    setSession(nextSession);
    if (nextSession.role === 'admin') {
      // Admin accesses all features anytime, even before the countdown
      setView('admin');
      // Immediately persist any overdue auto-draws upon admin sign-in
      const res = applyAutoDraws(matchesRef.current, Date.now());
      if (res.changed) {
        setMatches(res.matches);
        for (const id of res.newlyAutoDrawnIds) {
          const updated = res.matches.find((m) => m.id === id);
          if (updated) void saveMatchDoc(updated);
        }
      }
    } else {
      setEditingTeam(null);
      const existingUserTeam = teams.find((t) => t.ownerUsername === nextSession.usernameKey);
      if (existingUserTeam) {
        setUserTeamId(existingUserTeam.id);
        setView(leagueStarted ? 'user' : 'complete');
        // Show official tournament rules every time a manager logs in
        setShowRulesModal(true);
      } else {
        setUserTeamId(null);
        setView('register');
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = () => {
    void signOutFirebaseIfActive();
    setSession(null);
    setUserTeamId(null);
    setEditingTeam(null);
    setShowRulesModal(false);
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteRegistration = async (
    team: RegisteredTeam,
    isEdit: boolean
  ): Promise<{ ok: boolean; error?: string }> => {
    const previousLogoId = isEdit ? editingTeam?.logoId ?? null : null;
    const res = await saveTeamWithLogoLock(team, previousLogoId);
    if (!res.ok) {
      return res;
    }

    const nextTeams = isEdit
      ? teams.map((t) => (t.id === team.id ? team : t))
      : [...teams.filter((t) => t.id !== team.id), team];

    setTeams(nextTeams);

    // Auto-build (or refresh unposted draft) daily per-team fixtures once countdown has started
    const hasPostedOrFinal = matches.some(
      (m) => m.postedByAdmin || m.status === 'final' || m.autoDraw
    );
    if (
      !isEdit &&
      nextTeams.length >= 2 &&
      getCountdownParts().isComplete &&
      (matches.length === 0 || !hasPostedOrFinal)
    ) {
      const nextSchedule = generateLeagueSchedule(nextTeams, LEAGUE_START_DATE, false);
      const prevIds = matches.map((m) => m.id);
      setMatches(nextSchedule);
      setAlertedStagesByMatch({});
      void replaceScheduleMatches(prevIds, nextSchedule);
    }

    setUserTeamId(team.id);
    setEditingTeam(null);
    const nextView = session?.role === 'admin' ? 'admin' : leagueStarted ? 'user' : 'complete';
    setView(nextView);
    if (session?.role === 'user' && !isEdit) {
      // Display official rules immediately after team registration (before 12:00 AM too)
      setShowRulesModal(true);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return { ok: true };
  };

  const handleRemoveRegisteredTeam = (id: string) => {
    if (session?.role !== 'admin') return;
    const targetTeam = teams.find((t) => t.id === id);
    if (!targetTeam) return;

    const appealsToDelete = appeals.filter((ap) => ap.teamId === id);
    const nextTeams = teams.filter((t) => t.id !== id);
    const unlocked = getCountdownParts().isComplete;
    const rawSchedule =
      unlocked && nextTeams.length >= 2
        ? generateLeagueSchedule(nextTeams, LEAGUE_START_DATE, false)
        : [];
    const nextSchedule =
      unlocked && nextTeams.length >= 2
        ? mergePreservedResults(matches, rawSchedule)
        : matches.filter(hasMatchProgress);

    setTeams(nextTeams);
    setAppeals((prev) => prev.filter((ap) => ap.teamId !== id));
    if (unlocked) {
      setMatches(nextSchedule);
      setAlertedStagesByMatch({});
    }
    if (userTeamId === id) {
      setUserTeamId(null);
    }

    void removeTeamAndReleaseLogo(targetTeam, appealsToDelete).catch(() => {
      setSyncError('Could not remove team from database. Please check your connection and try again.');
    });
    if (unlocked) {
      void replaceScheduleMatches(
        matches.map((m) => m.id),
        nextSchedule
      ).catch(() => {
        setSyncError('Could not update schedule after team removal. Please try again.');
      });
    }
  };

  const handleRegenerateSchedule = () => {
    if (session?.role !== 'admin' || teams.length < 2) return;
    if (!getCountdownParts().isComplete) return;
    lastRebuiltKeyRef.current = '';
    const rawSchedule = generateLeagueSchedule(teams, LEAGUE_START_DATE, false);
    const nextSchedule = mergePreservedResults(matches, rawSchedule);
    setMatches(nextSchedule);
    setAlertedStagesByMatch({});
    void replaceScheduleMatches(
      matches.map((m) => m.id),
      nextSchedule
    )
      .then(() => setSyncError(''))
      .catch(() => {
        setSyncError('Could not rebuild schedule in database. Please try again.');
      });
  };

  const handleSimulateAutoDraw = (matchId: string) => {
    if (session?.role !== 'admin') return;
    if (!getCountdownParts().isComplete) return;
    const target = matches.find((m) => m.id === matchId);
    if (!target) return;

    const autoDrawn: Match = {
      ...target,
      status: 'final',
      minute: 90,
      homeScore: 0,
      awayScore: 0,
      autoDraw: true,
      resultUploadedByAdmin: false,
      events: [],
    };
    setMatches((prev) => prev.map((m) => (m.id === matchId ? autoDrawn : m)));
    setAlertedStagesByMatch((prev) => {
      if (!(matchId in prev)) return prev;
      const next = { ...prev };
      delete next[matchId];
      return next;
    });
    queuePendingMatchWrites([autoDrawn]);
    setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
    recordAdminAction(`Applied 24h auto-draw on Matchday ${target.matchday}`);
    void saveMatchDoc(autoDrawn)
      .then(() => {
        clearPendingMatchWrites([autoDrawn.id]);
        setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
        setSyncError('');
      })
      .catch(() => {
        setSyncError(
          'Auto-draw saved locally and will auto-sync to the database when connection returns.'
        );
      });
  };

  const handleSubmitAppeal = (
    teamId: string,
    matchId: string,
    reason: string,
    reopen: boolean
  ): { ok: boolean; error?: string } => {
    if (session?.role !== 'admin') {
      return { ok: false, error: 'Only the league admin is allowed to submit appeals.' };
    }
    if (appeals.length >= MAX_LEAGUE_APPEALS) {
      return {
        ok: false,
        error: 'The maximum of 3 appeals for the entire league has been reached.',
      };
    }
    const cleanReason = reason.trim();
    if (cleanReason.length < 10) {
      return {
        ok: false,
        error: 'Provide a reasonable excuse of at least 10 characters.',
      };
    }

    const appealNumber = appeals.length + 1;
    const record: AppealRecord = {
      id: `ap-${Date.now()}`,
      teamId,
      matchId,
      reason: cleanReason,
      appealNumber,
      reopenedMatch: reopen,
      createdAt: new Date().toISOString(),
    };
    setAppeals((prev) => [record, ...prev]);
    void saveAppealDoc(record);
    recordAdminAction(`Submitted admin appeal ${appealNumber}/${MAX_LEAGUE_APPEALS}`);

    if (reopen) {
      const target = matches.find((m) => m.id === matchId);
      if (target) {
        const newReleased = new Date();
        const newDeadline = new Date(newReleased.getTime() + ONE_DAY_MS);
        const reopened: Match = {
          ...target,
          status: 'scheduled',
          minute: 0,
          homeScore: 0,
          awayScore: 0,
          autoDraw: false,
          resultUploadedByAdmin: false,
          releasedAt: newReleased.toISOString(),
          deadlineAt: newDeadline.toISOString(),
          events: [],
        };
        setMatches((prev) => prev.map((m) => (m.id === matchId ? reopened : m)));
        queuePendingMatchWrites([reopened]);
        setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
        void saveMatchDoc(reopened).then(() => {
          clearPendingMatchWrites([reopened.id]);
          setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
        });
      }
      setAlertedStagesByMatch((prev) => {
        if (!(matchId in prev)) return prev;
        const next = { ...prev };
        delete next[matchId];
        return next;
      });
    }

    return { ok: true };
  };

  const handleTogglePostFixture = (matchId: string) => {
    if (session?.role !== 'admin') return;
    if (!getCountdownParts().isComplete) return;
    const target = matches.find((m) => m.id === matchId);
    if (!target) return;

    const posting = !target.postedByAdmin;
    const now = new Date();
    const updated: Match = posting
      ? {
          ...target,
          postedByAdmin: true,
          releasedAt: now.toISOString(),
          deadlineAt: new Date(now.getTime() + ONE_DAY_MS).toISOString(),
        }
      : {
          ...target,
          postedByAdmin: false,
        };

    setMatches((prev) => prev.map((m) => (m.id === matchId ? updated : m)));
    if (!posting) {
      setAlertedStagesByMatch((prev) => {
        if (!(matchId in prev)) return prev;
        const next = { ...prev };
        delete next[matchId];
        return next;
      });
    }
    queuePendingMatchWrites([updated]);
    setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
    recordAdminAction(
      posting
        ? `Posted Matchday ${target.matchday} fixture`
        : `Hid Matchday ${target.matchday} fixture from User Page`
    );
    void saveMatchDoc(updated)
      .then(() => {
        clearPendingMatchWrites([updated.id]);
        setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
        setSyncError('');
      })
      .catch(() => {
        setSyncError(
          'Fixture change saved locally and will auto-sync to the database when connection returns.'
        );
      });
  };

  const handlePostMatchdayFixtures = (matchday: number) => {
    if (session?.role !== 'admin') return;
    if (!getCountdownParts().isComplete) return;
    const now = new Date();
    const deadlineIso = new Date(now.getTime() + ONE_DAY_MS).toISOString();
    const releasedIso = now.toISOString();

    const toPost = matches.filter(
      (m) => m.matchday === matchday && m.status !== 'final' && !m.postedByAdmin
    );
    if (toPost.length === 0) return;

    const updatedById = new Map<string, Match>();
    const updatedList: Match[] = toPost.map((m) => {
      const next: Match = {
        ...m,
        postedByAdmin: true,
        releasedAt: releasedIso,
        deadlineAt: deadlineIso,
      };
      updatedById.set(m.id, next);
      return next;
    });

    setMatches((prev) => prev.map((m) => updatedById.get(m.id) ?? m));
    queuePendingMatchWrites(updatedList);
    setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
    recordAdminAction(
      `Posted Matchday ${matchday} (${updatedList.length} ${updatedList.length === 1 ? 'fixture' : 'fixtures'})`
    );
    void saveMatchesBatch(updatedList)
      .then(() => {
        clearPendingMatchWrites(updatedList.map((m) => m.id));
        setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
        setSyncError('');
      })
      .catch(() => {
        setSyncError(
          `Matchday ${matchday} is queued locally and will auto-sync once the connection returns.`
        );
      });
  };

  const handleSaveMatch = (savedMatch: Match, isNew: boolean) => {
    if (session?.role !== 'admin') return;
    // Strictly block posting match fixtures/results before 12:00 AM
    if (!getCountdownParts().isComplete) return;
    setMatches((prev) =>
      isNew
        ? [...prev, savedMatch]
        : prev.map((m) => (m.id === savedMatch.id ? savedMatch : m))
    );
    if (savedMatch.status === 'final') {
      setAlertedStagesByMatch((prev) => {
        if (!(savedMatch.id in prev)) return prev;
        const next = { ...prev };
        delete next[savedMatch.id];
        return next;
      });
    }
    const homeName = teams.find((t) => t.id === savedMatch.homeTeamId)?.teamName ?? 'Home';
    const awayName = teams.find((t) => t.id === savedMatch.awayTeamId)?.teamName ?? 'Away';
    queuePendingMatchWrites([savedMatch]);
    setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
    recordAdminAction(
      `Saved MD ${savedMatch.matchday}: ${homeName} ${savedMatch.homeScore}–${savedMatch.awayScore} ${awayName}`
    );
    void saveMatchDoc(savedMatch)
      .then(() => {
        clearPendingMatchWrites([savedMatch.id]);
        setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
        setSyncError('');
      })
      .catch(() => {
        setSyncError(
          'Result is safely saved locally and will auto-sync to the database after refresh or once online.'
        );
      });
  };

  const handleDeleteMatch = (matchId: string) => {
    if (session?.role !== 'admin') return;
    setMatches((prev) => prev.filter((m) => m.id !== matchId));
    clearPendingMatchWrites([matchId]);
    setPendingSyncCount(Object.keys(loadPendingMatchWrites()).length);
    setAlertedStagesByMatch((prev) => {
      if (!(matchId in prev)) return prev;
      const next = { ...prev };
      delete next[matchId];
      return next;
    });
    recordAdminAction('Removed a custom fixture');
    void deleteMatchDoc(matchId)
      .then(() => setSyncError(''))
      .catch(() => {
        setSyncError('Could not delete match from database. Please try again.');
      });
  };

  const handleResetLeague = () => {
    // League data clearing is permanently disabled so records can never be wiped.
    setSyncError('League data clearing is disabled to protect all accounts, teams, and results.');
  };

  const handleNavigate = (nextView: AppView) => {
    if (!session) {
      setView('auth');
      return;
    }
    if (nextView === 'admin' && session.role !== 'admin') {
      return;
    }
    if (nextView === 'user' && session.role !== 'admin' && !leagueStarted) {
      setView(userTeam ? 'complete' : 'register');
      return;
    }
    if (nextView === 'complete' && !userTeam) {
      setView('register');
      return;
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrimaryAction = () => {
    if (!session) {
      setView('auth');
      return;
    }
    if (session.role === 'admin') {
      if (view === 'admin') {
        handleOpenAdminUploader();
      } else {
        handleNavigate('admin');
      }
      return;
    }
    if (leagueStarted && view !== 'user') {
      handleNavigate('user');
    } else if (view === 'complete' && userTeam) {
      setEditingTeam(userTeam);
      setView('register');
    } else if (userTeam) {
      handleNavigate('complete');
    } else {
      handleNavigate('register');
    }
  };

  const handleOpenAdminUploader = () => {
    if (session?.role !== 'admin') return;
    setView('admin');
    setUploadTabSignal((prev) => prev + 1);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <Header
        currentView={view}
        session={session}
        hasRegistration={Boolean(userTeam)}
        leagueStarted={leagueStarted}
        onNavigate={handleNavigate}
        onPrimaryAction={handlePrimaryAction}
        onOpenUploader={session?.role === 'admin' ? handleOpenAdminUploader : undefined}
      />

      <main className="flex-1">
        {syncError && (
          <div
            role="alert"
            className="mx-auto mt-3 max-w-[1200px] px-4 sm:px-6 lg:px-8"
          >
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 shadow-sm">
              {syncError}
            </div>
          </div>
        )}

        {view === 'auth' && <SignUpPage onAuthenticated={handleAuthenticated} />}

        {view === 'register' && session && (
          <TeamRegistrationPage
            editingTeam={editingTeam}
            existingTeams={teams}
            ownerUsername={session.usernameKey}
            onBack={() =>
              handleNavigate(
                session.role === 'admin'
                  ? 'admin'
                  : userTeam
                    ? leagueStarted
                      ? 'user'
                      : 'complete'
                    : 'auth'
              )
            }
            onComplete={handleCompleteRegistration}
          />
        )}

        {view === 'complete' && session && userTeam && (
          <RegistrationCompletePage
            team={userTeam}
            leagueStarted={leagueStarted}
            onEditTeam={() => {
              setEditingTeam(userTeam);
              setView('register');
            }}
            onViewFixtures={() => handleNavigate('user')}
            onSignOut={handleSignOut}
          />
        )}

        {view === 'user' && session && (leagueStarted || session.role === 'admin') && (
          <UserDashboardPage
            session={session}
            teams={teams}
            matches={matches}
            appealsByTeam={appealsByTeam}
            nowMs={ringerNowMs}
            onSignOut={handleSignOut}
            onViewTeamPass={() => handleNavigate(userTeam ? 'complete' : 'register')}
          />
        )}

        {view === 'admin' && session?.role === 'admin' && (
          <AdminDashboardPage
            session={session}
            teams={teams}
            matches={matches}
            appeals={appeals}
            appealsByTeam={appealsByTeam}
            countdownFinished={countdownFinished}
            ringerMuted={ringerMuted}
            alertedStagesByMatch={alertedStagesByMatch}
            activeRingerAlerts={activeRingerAlerts}
            nowMs={ringerNowMs}
            lastAdminAction={lastAdminAction}
            pendingSyncCount={pendingSyncCount}
            onToggleRingerMute={() => setRingerMuted((prev) => !prev)}
            onTestRinger={() => {
              playDoubleAlertRinger();
            }}
            onRegenerateSchedule={handleRegenerateSchedule}
            onSimulateAutoDraw={handleSimulateAutoDraw}
            onAddMatch={() => {
              if (!getCountdownParts().isComplete) return;
              setEditingMatch(null);
              setModalOpen(true);
            }}
            onEditMatch={(m) => {
              if (!getCountdownParts().isComplete) return;
              setEditingMatch(m);
              setModalOpen(true);
            }}
            onSaveMatch={handleSaveMatch}
            onDeleteMatch={handleDeleteMatch}
            onTogglePostFixture={handleTogglePostFixture}
            onPostMatchdayFixtures={handlePostMatchdayFixtures}
            openUploadSignal={uploadTabSignal}
            onSubmitAppeal={handleSubmitAppeal}
            onRemoveRegisteredTeam={handleRemoveRegisteredTeam}
            onGoToRegisterTeam={() => {
              setEditingTeam(null);
              setView('register');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onViewTeamPass={() => handleNavigate(userTeam ? 'complete' : 'register')}
            onResetLeague={handleResetLeague}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <Footer />

      {session?.role === 'user' && (view === 'user' || view === 'complete') && (
        <RulesModal
          isOpen={showRulesModal}
          onAcknowledge={() => setShowRulesModal(false)}
        />
      )}

      {session?.role === 'admin' && (
        <>
          <button
            type="button"
            onClick={handleOpenAdminUploader}
            title="Upload Match Results & Scorers"
            aria-label="Upload Match Results and Scorers"
            className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-40 inline-flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-[var(--color-accent)] text-white shadow-[0_10px_28px_-6px_rgba(29,78,216,0.55)] transition-transform hover:scale-105 hover:bg-[var(--color-accent-hover)]"
          >
            <Upload className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
          </button>

          <MatchModal
            isOpen={modalOpen}
            match={editingMatch}
            teams={teams}
            existingMatches={matches}
            fixturesUnlocked={countdownFinished}
            onClose={() => setModalOpen(false)}
            onSave={handleSaveMatch}
            onDelete={handleDeleteMatch}
          />
        </>
      )}
    </div>
  );
}
