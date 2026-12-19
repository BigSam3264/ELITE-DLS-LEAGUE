import { useEffect, useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { Footer } from './components/Footer';
import { Header, type AppView } from './components/Header';
import { MatchModal } from './components/MatchModal';
import { RegistrationCompletePage } from './components/RegistrationCompletePage';
import { SignUpPage } from './components/SignUpPage';
import { TeamRegistrationPage } from './components/TeamRegistrationPage';
import { UserDashboardPage } from './components/UserDashboardPage';
import type { AppealRecord, AuthSession, Match, RegisteredTeam } from './types/league';
import { getCountdownParts, LEAGUE_START_DATE } from './utils/countdown';
import { evaluateRingerStage, playDoubleAlertRinger } from './utils/ringer';
import { applyAutoDraws, generateLeagueSchedule } from './utils/scheduler';

// Fresh zero-bot storage keys
const TEAMS_KEY = 'edls-teams-fresh-v1';
const MATCHES_KEY = 'edls-matches-fresh-v1';
const APPEALS_KEY = 'edls-appeals-fresh-v1';
const RELEASED_KEY = 'edls-released-fresh-v1';
const RINGER_STAGES_KEY = 'edls-ringer-stages-v1';
const RINGER_MUTED_KEY = 'edls-ringer-muted-v1';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function cleanupLegacyBotKeys() {
  try {
    ['edls-teams-v2', 'edls-matches-v3', 'dream-league-matches-v1', 'dream-league-matches-v2'].forEach(
      (k) => window.localStorage.removeItem(k)
    );
  } catch {
    // Ignore storage errors
  }
}

function loadTeams(): RegisteredTeam[] {
  try {
    const saved = window.localStorage.getItem(TEAMS_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? (parsed as RegisteredTeam[]) : [];
  } catch {
    return [];
  }
}

function loadMatches(): Match[] {
  try {
    const saved = window.localStorage.getItem(MATCHES_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return applyAutoDraws(parsed as Match[]).matches;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function loadAppeals(): AppealRecord[] {
  try {
    const saved = window.localStorage.getItem(APPEALS_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? (parsed as AppealRecord[]) : [];
  } catch {
    return [];
  }
}

function loadReleased(): boolean {
  try {
    return window.localStorage.getItem(RELEASED_KEY) === 'true';
  } catch {
    return false;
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

export default function App() {
  useEffect(() => {
    cleanupLegacyBotKeys();
  }, []);

  const [teams, setTeams] = useState<RegisteredTeam[]>(loadTeams);
  const [matches, setMatches] = useState<Match[]>(loadMatches);
  const [appeals, setAppeals] = useState<AppealRecord[]>(loadAppeals);
  const [leagueReleasedManually, setLeagueReleasedManually] = useState<boolean>(loadReleased);
  const [alertedStagesByMatch, setAlertedStagesByMatch] = useState<Record<string, 0 | 1 | 2>>(
    loadRingerStages
  );
  const [ringerMuted, setRingerMuted] = useState<boolean>(loadRingerMuted);
  const [ringerNowMs, setRingerNowMs] = useState<number>(() => Date.now());

  const [session, setSession] = useState<AuthSession | null>(null);
  const [userTeamId, setUserTeamId] = useState<string | null>(null);
  const [editingTeam, setEditingTeam] = useState<RegisteredTeam | null>(null);

  // Strict wiring: Sign Up on launch
  const [view, setView] = useState<AppView>('auth');
  const [countdownFinished, setCountdownFinished] = useState<boolean>(
    () => getCountdownParts().isComplete
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [uploadTabSignal, setUploadTabSignal] = useState(0);

  const userTeam = useMemo(
    () => teams.find((t) => t.id === userTeamId) ?? null,
    [teams, userTeamId]
  );

  const appealsByTeam = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ap of appeals) {
      counts[ap.teamId] = (counts[ap.teamId] ?? 0) + 1;
    }
    return counts;
  }, [appeals]);

  const leagueStarted = countdownFinished || leagueReleasedManually;

  // Persist fresh state
  useEffect(() => {
    try {
      window.localStorage.setItem(TEAMS_KEY, JSON.stringify(teams));
    } catch {
      // Ignore quota errors
    }
  }, [teams]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MATCHES_KEY, JSON.stringify(matches));
    } catch {
      // Ignore quota errors
    }
  }, [matches]);

  useEffect(() => {
    try {
      window.localStorage.setItem(APPEALS_KEY, JSON.stringify(appeals));
    } catch {
      // Ignore quota errors
    }
  }, [appeals]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RELEASED_KEY, String(leagueReleasedManually));
    } catch {
      // Ignore quota errors
    }
  }, [leagueReleasedManually]);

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
      if (match.status === 'final' || match.resultUploadedByAdmin || match.autoDraw) continue;
      const stage = evaluateRingerStage(match.deadlineAt, ringerNowMs);
      if (stage === 1 || stage === 2) {
        alerts.push({ match, stage });
      }
    }
    return alerts.sort((a, b) => b.stage - a.stage || a.match.matchday - b.match.matchday);
  }, [matches, ringerNowMs]);

  // Monitor countdown reaching 12:00 AM Sunday Dec 20 and auto-draw 24h overdue matches
  useEffect(() => {
    const tick = () => {
      setRingerNowMs(Date.now());
      if (getCountdownParts().isComplete) {
        setCountdownFinished(true);
      }
      setMatches((prev) => {
        if (prev.length === 0) return prev;
        const res = applyAutoDraws(prev, Date.now());
        return res.changed ? res.matches : prev;
      });
    };

    const timer = window.setInterval(tick, 10000);
    return () => window.clearInterval(timer);
  }, []);

  // Trigger double-alert chime up to 2 times per pending match (Alert 1 at 12h left, Alert 2 at 1h left)
  useEffect(() => {
    if (session?.role !== 'admin' || matches.length === 0) return;

    const upgrades: Record<string, 0 | 1 | 2> = {};
    let shouldRing = false;

    for (const match of matches) {
      if (match.status === 'final' || match.resultUploadedByAdmin || match.autoDraw) continue;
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
    } else {
      // Normal user exact flow: Sign Up -> Team Registration -> My Team Pass -> post-countdown Matchday 1
      setEditingTeam(null);
      setView('register');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = () => {
    setSession(null);
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteRegistration = (team: RegisteredTeam, isEdit: boolean) => {
    // Defense-in-depth: never allow two different teams to share the same club logo
    const logoConflict = teams.some(
      (existing) => existing.id !== team.id && existing.logoId === team.logoId
    );
    if (logoConflict) return;

    const nextTeams = isEdit
      ? teams.map((t) => (t.id === team.id ? team : t))
      : [...teams, team];

    setTeams(nextTeams);

    // Auto-generate Round 1 & Round 2 rotating fixtures once >= 2 real teams have registered
    if (!isEdit && nextTeams.length >= 2 && !leagueStarted) {
      setMatches(generateLeagueSchedule(nextTeams, LEAGUE_START_DATE));
      setAlertedStagesByMatch({});
    }

    setUserTeamId(team.id);
    setEditingTeam(null);
    setView(session?.role === 'admin' ? 'admin' : 'complete');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRemoveRegisteredTeam = (id: string) => {
    if (session?.role !== 'admin') return;
    const nextTeams = teams.filter((t) => t.id !== id);
    setTeams(nextTeams);
    setAppeals((prev) => prev.filter((ap) => ap.teamId !== id));
    setAlertedStagesByMatch({});
    if (nextTeams.length >= 2) {
      setMatches(generateLeagueSchedule(nextTeams, LEAGUE_START_DATE));
    } else {
      setMatches([]);
    }
    if (userTeamId === id) {
      setUserTeamId(null);
    }
  };

  const handleRegenerateSchedule = () => {
    if (session?.role !== 'admin' || teams.length < 2) return;
    const baseDate = leagueReleasedManually ? new Date() : LEAGUE_START_DATE;
    setMatches(generateLeagueSchedule(teams, baseDate));
    setAlertedStagesByMatch({});
  };

  const handleReleaseNow = () => {
    if (session?.role !== 'admin' || teams.length < 2) return;
    setLeagueReleasedManually(true);
    setMatches(generateLeagueSchedule(teams, new Date()));
    setAlertedStagesByMatch({});
  };

  const handleSimulateAutoDraw = (matchId: string) => {
    if (session?.role !== 'admin') return;
    setMatches((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? {
              ...m,
              status: 'final',
              minute: 90,
              homeScore: 0,
              awayScore: 0,
              autoDraw: true,
              resultUploadedByAdmin: false,
              events: [],
            }
          : m
      )
    );
    setAlertedStagesByMatch((prev) => {
      if (!(matchId in prev)) return prev;
      const next = { ...prev };
      delete next[matchId];
      return next;
    });
  };

  const handleSubmitAppeal = (
    teamId: string,
    matchId: string,
    reason: string,
    reopen: boolean
  ) => {
    if (session?.role !== 'admin') return;
    const used = appealsByTeam[teamId] ?? 0;
    if (used >= 3) return;

    const record: AppealRecord = {
      id: `ap-${Date.now()}`,
      teamId,
      matchId,
      reason,
      appealNumber: used + 1,
      reopenedMatch: reopen,
      createdAt: new Date().toISOString(),
    };
    setAppeals((prev) => [record, ...prev]);

    if (reopen) {
      const newReleased = new Date();
      const newDeadline = new Date(newReleased.getTime() + ONE_DAY_MS);
      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                status: 'scheduled',
                minute: 0,
                homeScore: 0,
                awayScore: 0,
                autoDraw: false,
                resultUploadedByAdmin: false,
                releasedAt: newReleased.toISOString(),
                deadlineAt: newDeadline.toISOString(),
                events: [],
              }
            : m
        )
      );
      setAlertedStagesByMatch((prev) => {
        if (!(matchId in prev)) return prev;
        const next = { ...prev };
        delete next[matchId];
        return next;
      });
    }
  };

  const handleSaveMatch = (savedMatch: Match, isNew: boolean) => {
    if (session?.role !== 'admin') return;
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
  };

  const handleDeleteMatch = (matchId: string) => {
    if (session?.role !== 'admin') return;
    setMatches((prev) => prev.filter((m) => m.id !== matchId));
    setAlertedStagesByMatch((prev) => {
      if (!(matchId in prev)) return prev;
      const next = { ...prev };
      delete next[matchId];
      return next;
    });
  };

  const handleResetLeague = () => {
    if (session?.role !== 'admin') return;
    setTeams([]);
    setMatches([]);
    setAppeals([]);
    setAlertedStagesByMatch({});
    setLeagueReleasedManually(false);
    setUserTeamId(null);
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
        {view === 'auth' && <SignUpPage onAuthenticated={handleAuthenticated} />}

        {view === 'register' && session && (
          <TeamRegistrationPage
            editingTeam={editingTeam}
            existingTeams={teams}
            onBack={() =>
              handleNavigate(
                session.role === 'admin'
                  ? 'admin'
                  : userTeam
                    ? 'complete'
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
            leagueReleasedManually={leagueReleasedManually}
            countdownFinished={countdownFinished}
            ringerMuted={ringerMuted}
            alertedStagesByMatch={alertedStagesByMatch}
            activeRingerAlerts={activeRingerAlerts}
            onToggleRingerMute={() => setRingerMuted((prev) => !prev)}
            onTestRinger={() => {
              playDoubleAlertRinger();
            }}
            onReleaseNow={handleReleaseNow}
            onRegenerateSchedule={handleRegenerateSchedule}
            onSimulateAutoDraw={handleSimulateAutoDraw}
            onAddMatch={() => {
              setEditingMatch(null);
              setModalOpen(true);
            }}
            onEditMatch={(m) => {
              setEditingMatch(m);
              setModalOpen(true);
            }}
            onSaveMatch={handleSaveMatch}
            onDeleteMatch={handleDeleteMatch}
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

      {session?.role === 'admin' && (
        <>
          <button
            type="button"
            onClick={handleOpenAdminUploader}
            title="Upload Match Results & Scorers"
            aria-label="Upload Match Results and Scorers"
            className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-40 inline-flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-[var(--color-gold)] text-[#0A0E0C] shadow-lg shadow-black/50 transition-transform hover:scale-105 hover:bg-[var(--color-gold-hover)]"
          >
            <Upload className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
          </button>

          <MatchModal
            isOpen={modalOpen}
            match={editingMatch}
            teams={teams}
            onClose={() => setModalOpen(false)}
            onSave={handleSaveMatch}
            onDelete={handleDeleteMatch}
          />
        </>
      )}
    </div>
  );
}
