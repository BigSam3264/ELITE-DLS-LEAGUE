import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { AppealRecord, AuthSession, Match, RegisteredTeam } from '../types/league';
import {
  generateSaltHex,
  hashPasswordPBKDF2,
  hashRecoveryAnswer,
  isValidUsernameKey,
  normalizeRecoveryFormation,
  normalizeRecoveryHandle,
  normalizeUsername,
  PASSWORD_ALGO,
  verifyPasswordPBKDF2,
} from '../utils/cryptoAuth';

const ACCOUNTS_COL = 'accounts';
const ACCOUNT_RECOVERY_COL = 'accountRecovery';
const TEAMS_COL = 'teams';
const LOGO_CLAIMS_COL = 'logoClaims';
const MATCHES_COL = 'matches';
const APPEALS_COL = 'appeals';
const SETTINGS_COL = 'settings';
const LEAGUE_SETTINGS_ID = 'league';

export interface AccountAuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
}

export interface RecoveryVerifyResult {
  ok: boolean;
  usernameKey?: string;
  proofHash?: string;
  verifiedVia?: 'handle' | 'formation';
  reason?: 'not_found' | 'mismatch' | 'no_team' | 'invalid';
  hasTeam?: boolean;
  error?: string;
}

function cleanTeamPayload(team: RegisteredTeam): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: team.id,
    passNumber: team.passNumber.slice(0, 40),
    ownerUsername: team.ownerUsername,
    logoId: team.logoId.slice(0, 60),
    teamName: team.teamName.trim().slice(0, 40),
    shortName: (team.shortName || team.teamName).trim().slice(0, 20),
    code: team.code.trim().toUpperCase().slice(0, 5),
    managerName: team.managerName.trim().slice(0, 40),
    contact: team.contact.trim().slice(0, 60),
    captain: (team.captain || team.managerName).trim().slice(0, 40),
    stadium: team.stadium.trim().slice(0, 45),
    formation: team.formation.trim().slice(0, 12),
    primaryColor: team.primaryColor.slice(0, 16),
    secondaryColor: team.secondaryColor.slice(0, 16),
    crestPattern: team.crestPattern,
    registeredAt: team.registeredAt.slice(0, 40),
  };
  if (team.logoShape) payload.logoShape = team.logoShape;
  if (team.accentColor) payload.accentColor = team.accentColor.slice(0, 16);
  return payload;
}

function cleanMatchPayload(match: Match): Record<string, unknown> {
  const cleanEvents = (match.events ?? []).slice(0, 60).map((ev) => {
    const out: Record<string, unknown> = {
      id: ev.id,
      teamId: ev.teamId,
      player: ev.player.trim().slice(0, 40),
      minute: Math.max(1, Math.min(130, Math.round(Number(ev.minute) || 1))),
    };
    if (ev.assist && ev.assist.trim()) {
      out.assist = ev.assist.trim().slice(0, 40);
    }
    return out;
  });

  return {
    id: match.id,
    round: match.round === 2 ? 2 : 1,
    matchday: Math.max(1, Math.min(99, Math.round(Number(match.matchday) || 1))),
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
    homeScore: Math.max(0, Math.min(50, Math.round(Number(match.homeScore) || 0))),
    awayScore: Math.max(0, Math.min(50, Math.round(Number(match.awayScore) || 0))),
    status: match.status,
    minute: Math.max(0, Math.min(130, Math.round(Number(match.minute) || 0))),
    date: match.date.slice(0, 16),
    kickoff: match.kickoff.slice(0, 10),
    venue: match.venue.trim().slice(0, 60) || 'Main Stadium',
    releasedAt: match.releasedAt.slice(0, 40),
    deadlineAt: match.deadlineAt.slice(0, 40),
    autoDraw: Boolean(match.autoDraw),
    resultUploadedByAdmin: Boolean(match.resultUploadedByAdmin),
    postedByAdmin: Boolean(match.postedByAdmin),
    events: cleanEvents,
  };
}

export async function signUpWithUsername(
  rawUsername: string,
  password: string,
  displayNameInput: string,
  recoveryHandleInput?: string
): Promise<AccountAuthResult> {
  const usernameKey = normalizeUsername(rawUsername);
  if (!isValidUsernameKey(usernameKey)) {
    return {
      ok: false,
      error:
        'Username must be 3–24 characters using only letters, numbers, underscores, or hyphens.',
    };
  }
  if (usernameKey === 'league_admin') {
    return {
      ok: false,
      error: 'That username is reserved. Please pick another username.',
    };
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: 'Password must be at least 6 characters long.',
    };
  }

  const displayName = (displayNameInput.trim() || rawUsername.trim()).slice(0, 45);
  const normalizedHandle = normalizeRecoveryHandle(recoveryHandleInput ?? '');
  const hasRecoveryHandle = normalizedHandle.length >= 3;
  const saltHex = generateSaltHex();
  const passwordHash = await hashPasswordPBKDF2(password, saltHex);
  const handleHash = hasRecoveryHandle
    ? await hashRecoveryAnswer(usernameKey, 'handle', recoveryHandleInput ?? '')
    : null;
  const accountRef = doc(db, ACCOUNTS_COL, usernameKey);
  const recoveryRef = doc(db, ACCOUNT_RECOVERY_COL, usernameKey);

  try {
    await runTransaction(db, async (tx) => {
      const existing = await tx.get(accountRef);
      if (existing.exists()) {
        throw new Error('USERNAME_TAKEN');
      }
      tx.set(accountRef, {
        usernameKey,
        displayName,
        passwordHash,
        passwordSalt: saltHex,
        passwordAlgo: PASSWORD_ALGO,
        role: 'user',
        hasRecoverySetup: hasRecoveryHandle,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
      if (handleHash) {
        tx.set(recoveryRef, {
          usernameKey,
          handleHash,
          updatedAt: serverTimestamp(),
        });
      }
    });

    return {
      ok: true,
      session: {
        username: rawUsername.trim(),
        usernameKey,
        displayName,
        email: '',
        role: 'user',
        authMethod: 'password',
        signedInAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
      return {
        ok: false,
        error: `Username "@${usernameKey}" is already taken. Choose a different username or switch to Log In.`,
      };
    }
    handleFirestoreError(err, OperationType.CREATE, `${ACCOUNTS_COL}/${usernameKey}`);
  }
}

export async function logInWithUsername(
  rawUsername: string,
  password: string
): Promise<AccountAuthResult> {
  const usernameKey = normalizeUsername(rawUsername);
  if (!isValidUsernameKey(usernameKey)) {
    return {
      ok: false,
      error: 'Enter a valid username (3–24 letters, numbers, underscores, or hyphens).',
    };
  }
  if (!password) {
    return { ok: false, error: 'Enter your password to log in.' };
  }

  const accountRef = doc(db, ACCOUNTS_COL, usernameKey);
  try {
    const snap = await getDoc(accountRef);
    if (!snap.exists()) {
      return {
        ok: false,
        error: `No account found for "@${usernameKey}". Switch to Sign Up to register.`,
      };
    }

    const data = snap.data() as {
      usernameKey: string;
      displayName: string;
      passwordHash: string;
      passwordSalt: string;
    };

    const match = await verifyPasswordPBKDF2(password, data.passwordSalt, data.passwordHash);
    if (!match) {
      return {
        ok: false,
        error: 'Incorrect password for that username. Please try again.',
      };
    }

    // Best-effort update lastLoginAt
    void updateDoc(accountRef, { lastLoginAt: serverTimestamp() }).catch(() => {});

    return {
      ok: true,
      session: {
        username: data.usernameKey,
        usernameKey: data.usernameKey,
        displayName: data.displayName || data.usernameKey,
        email: '',
        role: 'user',
        authMethod: 'password',
        signedInAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${ACCOUNTS_COL}/${usernameKey}`);
  }
}

async function syncTeamRecoveryHashes(team: RegisteredTeam): Promise<void> {
  if (!team.ownerUsername || team.ownerUsername === 'league_admin') return;
  if (!isValidUsernameKey(team.ownerUsername)) return;

  const accountRef = doc(db, ACCOUNTS_COL, team.ownerUsername);
  const recoveryRef = doc(db, ACCOUNT_RECOVERY_COL, team.ownerUsername);
  const handleNormalized = normalizeRecoveryHandle(team.contact);
  const formationNormalized = normalizeRecoveryFormation(team.formation);
  if (!handleNormalized && !formationNormalized) return;

  const handleHash = handleNormalized
    ? await hashRecoveryAnswer(team.ownerUsername, 'handle', team.contact)
    : null;
  const formationHash = formationNormalized
    ? await hashRecoveryAnswer(team.ownerUsername, 'formation', team.formation)
    : null;

  try {
    const accountSnap = await getDoc(accountRef);
    if (!accountSnap.exists()) return;
    const accountData = accountSnap.data() as { hasRecoverySetup?: boolean };

    if (!accountData.hasRecoverySetup) {
      const payload: Record<string, unknown> = {
        usernameKey: team.ownerUsername,
        teamId: team.id,
        updatedAt: serverTimestamp(),
      };
      if (handleHash) payload.handleHash = handleHash;
      if (formationHash) payload.formationHash = formationHash;
      await setDoc(recoveryRef, payload);
      await updateDoc(accountRef, {
        hasRecoverySetup: true,
        lastLoginAt: serverTimestamp(),
      }).catch(() => {});
    } else if (formationHash) {
      // Fill in formationHash if missing (existing handleHash remains locked)
      await updateDoc(recoveryRef, {
        teamId: team.id,
        formationHash,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch {
    // Best-effort sync; never block team registration
  }
}

export async function verifyPasswordResetAnswer(
  rawUsername: string,
  kind: 'handle' | 'formation',
  rawAnswer: string
): Promise<RecoveryVerifyResult> {
  const usernameKey = normalizeUsername(rawUsername);
  if (!isValidUsernameKey(usernameKey)) {
    return {
      ok: false,
      reason: 'invalid',
      error: 'Enter a valid username (3–24 letters, numbers, underscores, or hyphens).',
    };
  }
  if (usernameKey === 'league_admin') {
    return {
      ok: false,
      reason: 'invalid',
      error: 'League Admin signs in with Google Admin Sign-In and cannot reset here.',
    };
  }

  const normalizedAnswer =
    kind === 'handle'
      ? normalizeRecoveryHandle(rawAnswer)
      : normalizeRecoveryFormation(rawAnswer);

  if (normalizedAnswer.length < 2) {
    return {
      ok: false,
      reason: 'invalid',
      error:
        kind === 'handle'
          ? 'Enter the email address or WhatsApp handle linked to your account.'
          : 'Select or enter your preferred team formation.',
    };
  }

  const accountRef = doc(db, ACCOUNTS_COL, usernameKey);
  const accountSnap = await getDoc(accountRef);
  if (!accountSnap.exists()) {
    return {
      ok: false,
      reason: 'not_found',
      error: `No account found for "@${usernameKey}". Switch to Sign Up to create one.`,
    };
  }

  const teamsSnap = await getDocs(
    query(collection(db, TEAMS_COL), where('ownerUsername', '==', usernameKey), limit(1))
  );
  const teamDoc = teamsSnap.empty ? null : (teamsSnap.docs[0].data() as RegisteredTeam);
  const hasTeam = Boolean(teamDoc);

  if (kind === 'formation' && !hasTeam) {
    return {
      ok: false,
      reason: 'no_team',
      hasTeam: false,
      error:
        'No registered team was found for this username yet, so no preferred formation is on file. Try your sign-up email/WhatsApp handle or contact the league admin.',
    };
  }

  const proofHash = await hashRecoveryAnswer(usernameKey, kind, rawAnswer);

  // First try validating directly against the non-readable /accountRecovery doc via Firestore rules
  try {
    await updateDoc(accountRef, {
      resetProof: proofHash,
      lastLoginAt: serverTimestamp(),
    });
    return {
      ok: true,
      usernameKey,
      proofHash,
      verifiedVia: kind,
      hasTeam,
    };
  } catch {
    // Either answer did not match or legacy team predates /accountRecovery
  }

  // Legacy team fallback: seed /accountRecovery once if team matches, then re-verify in rules
  if (teamDoc) {
    const teamMatches =
      kind === 'handle'
        ? normalizeRecoveryHandle(teamDoc.contact) === normalizedAnswer
        : normalizeRecoveryFormation(teamDoc.formation) === normalizedAnswer;

    if (teamMatches) {
      try {
        const handleHash = await hashRecoveryAnswer(usernameKey, 'handle', teamDoc.contact);
        const formationHash = await hashRecoveryAnswer(
          usernameKey,
          'formation',
          teamDoc.formation
        );
        await setDoc(doc(db, ACCOUNT_RECOVERY_COL, usernameKey), {
          usernameKey,
          teamId: teamDoc.id,
          handleHash,
          formationHash,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(accountRef, {
          hasRecoverySetup: true,
          resetProof: proofHash,
          lastLoginAt: serverTimestamp(),
        });
        return {
          ok: true,
          usernameKey,
          proofHash,
          verifiedVia: kind,
          hasTeam: true,
        };
      } catch {
        // Recovery doc already existed with a different locked value
      }
    }
  }

  return {
    ok: false,
    reason: 'mismatch',
    hasTeam,
    error:
      kind === 'handle'
        ? `That email or WhatsApp handle does not match our record for "@${usernameKey}". Answer your backup security question below.`
        : `That preferred formation does not match our record for "@${usernameKey}". Please double-check and try again, or contact the league admin.`,
  };
}

export async function resetPasswordWithVerifiedProof(
  usernameKey: string,
  proofHash: string,
  newPassword: string
): Promise<AccountAuthResult> {
  if (!isValidUsernameKey(usernameKey) || !/^[a-f0-9]{64}$/.test(proofHash)) {
    return {
      ok: false,
      error: 'Verification expired. Please verify your security question again.',
    };
  }
  if (newPassword.length < 6) {
    return {
      ok: false,
      error: 'New password must be at least 6 characters long.',
    };
  }

  const saltHex = generateSaltHex();
  const passwordHash = await hashPasswordPBKDF2(newPassword, saltHex);
  const accountRef = doc(db, ACCOUNTS_COL, usernameKey);

  try {
    await updateDoc(accountRef, {
      passwordHash,
      passwordSalt: saltHex,
      passwordAlgo: PASSWORD_ALGO,
      resetProof: proofHash,
      lastLoginAt: serverTimestamp(),
    });

    const snap = await getDoc(accountRef);
    const data = snap.exists()
      ? (snap.data() as { usernameKey: string; displayName?: string })
      : { usernameKey, displayName: usernameKey };

    return {
      ok: true,
      session: {
        username: data.usernameKey,
        usernameKey: data.usernameKey,
        displayName: data.displayName || data.usernameKey,
        email: '',
        role: 'user',
        authMethod: 'password',
        signedInAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    console.error('Password reset failed:', err);
    return {
      ok: false,
      error: 'Could not update your password. Please re-verify your security question and try again.',
    };
  }
}

export async function signInAdminWithGoogle(): Promise<AccountAuthResult> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    const email = (user.email ?? '').toLowerCase();
    const isAdmin = email === ADMIN_EMAIL && user.emailVerified;

    if (!isAdmin) {
      await firebaseSignOut(auth);
      return {
        ok: false,
        error: `Google Admin access is restricted to the league administrator account. Please sign up or log in with your username & password instead.`,
      };
    }

    return {
      ok: true,
      session: {
        username: 'League Admin',
        usernameKey: 'league_admin',
        displayName: user.displayName || 'League Administrator',
        email,
        role: 'admin',
        authMethod: 'google',
        signedInAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google Sign-In failed.';
    if (message.includes('popup-closed-by-user')) {
      return { ok: false, error: 'Sign-in popup was closed before completing.' };
    }
    if (message.includes('popup-blocked')) {
      return {
        ok: false,
        error: 'Your browser blocked the sign-in popup. Please allow popups and try again.',
      };
    }
    if (message.includes('unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return {
        ok: false,
        error: `Google Admin Sign-In needs "${host}" added to Authorized Domains in Firebase Console (Authentication → Settings → Authorized domains).`,
      };
    }
    return { ok: false, error: 'Could not complete Google Sign-In. Please try again.' };
  }
}

export async function signOutFirebaseIfActive(): Promise<void> {
  if (auth.currentUser) {
    await firebaseSignOut(auth).catch(() => {});
  }
}

export async function saveTeamWithLogoLock(
  team: RegisteredTeam,
  previousLogoId?: string | null
): Promise<{ ok: boolean; error?: string }> {
  const teamRef = doc(db, TEAMS_COL, team.id);
  const newClaimRef = doc(db, LOGO_CLAIMS_COL, team.logoId);
  const oldClaimRef =
    previousLogoId && previousLogoId !== team.logoId
      ? doc(db, LOGO_CLAIMS_COL, previousLogoId)
      : null;

  try {
    await runTransaction(db, async (tx) => {
      const claimSnap = await tx.get(newClaimRef);
      if (claimSnap.exists()) {
        const claimData = claimSnap.data() as { teamId?: string };
        if (claimData.teamId !== team.id) {
          throw new Error('LOGO_TAKEN');
        }
      }

      if (oldClaimRef) {
        tx.delete(oldClaimRef);
      }

      if (!claimSnap.exists()) {
        tx.set(newClaimRef, {
          logoId: team.logoId,
          teamId: team.id,
          ownerUsername: team.ownerUsername,
          claimedAt: serverTimestamp(),
        });
      }

      tx.set(teamRef, cleanTeamPayload(team));
    });
    void syncTeamRecoveryHashes(team);
    return { ok: true };
  } catch (err) {
    if (err instanceof Error && err.message === 'LOGO_TAKEN') {
      return {
        ok: false,
        error: 'That club logo was just claimed by another player. Please choose a different logo.',
      };
    }
    handleFirestoreError(err, OperationType.WRITE, `${TEAMS_COL}/${team.id}`);
  }
}

export async function removeTeamAndReleaseLogo(
  team: RegisteredTeam,
  appealsToDelete: AppealRecord[]
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, TEAMS_COL, team.id));
  if (team.logoId) {
    batch.delete(doc(db, LOGO_CLAIMS_COL, team.logoId));
  }
  for (const ap of appealsToDelete) {
    batch.delete(doc(db, APPEALS_COL, ap.id));
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${TEAMS_COL}/${team.id}`);
  }
}

async function commitOperationsInChunks(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  path: string
): Promise<void> {
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const slice = ops.slice(i, i + CHUNK_SIZE);
      for (const apply of slice) {
        apply(batch);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function replaceScheduleMatches(
  existingMatchIds: string[],
  nextMatches: Match[]
): Promise<void> {
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const nextIds = new Set(nextMatches.map((m) => m.id));
  for (const oldId of existingMatchIds) {
    if (!nextIds.has(oldId)) {
      ops.push((batch) => batch.delete(doc(db, MATCHES_COL, oldId)));
    }
  }
  for (const match of nextMatches) {
    ops.push((batch) => batch.set(doc(db, MATCHES_COL, match.id), cleanMatchPayload(match)));
  }
  if (ops.length === 0) return;
  await commitOperationsInChunks(ops, MATCHES_COL);
}

export async function saveMatchDoc(match: Match): Promise<void> {
  const ref = doc(db, MATCHES_COL, match.id);
  try {
    await setDoc(ref, cleanMatchPayload(match));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${MATCHES_COL}/${match.id}`);
  }
}

export async function saveMatchesBatch(matches: Match[]): Promise<void> {
  if (matches.length === 0) return;
  const ops = matches.map(
    (match) => (batch: ReturnType<typeof writeBatch>) =>
      batch.set(doc(db, MATCHES_COL, match.id), cleanMatchPayload(match))
  );
  await commitOperationsInChunks(ops, MATCHES_COL);
}

export async function deleteMatchDoc(matchId: string): Promise<void> {
  const ref = doc(db, MATCHES_COL, matchId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${MATCHES_COL}/${matchId}`);
  }
}

export async function saveAppealDoc(appeal: AppealRecord): Promise<void> {
  const ref = doc(db, APPEALS_COL, appeal.id);
  try {
    await setDoc(ref, {
      id: appeal.id,
      teamId: appeal.teamId,
      matchId: appeal.matchId,
      reason: appeal.reason.trim().slice(0, 240),
      appealNumber: Math.max(1, Math.min(3, Math.round(appeal.appealNumber))),
      reopenedMatch: Boolean(appeal.reopenedMatch),
      createdAtIso: appeal.createdAt.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${APPEALS_COL}/${appeal.id}`);
  }
}

export async function setLeagueReleasedDoc(releasedManually: boolean): Promise<void> {
  const ref = doc(db, SETTINGS_COL, LEAGUE_SETTINGS_ID);
  try {
    await setDoc(ref, {
      releasedManually: Boolean(releasedManually),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${SETTINGS_COL}/${LEAGUE_SETTINGS_ID}`);
  }
}

export async function clearAllLeagueDataDocs(
  teams: RegisteredTeam[],
  matches: Match[],
  appeals: AppealRecord[]
): Promise<void> {
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  for (const t of teams) {
    ops.push((batch) => batch.delete(doc(db, TEAMS_COL, t.id)));
    if (t.logoId) {
      ops.push((batch) => batch.delete(doc(db, LOGO_CLAIMS_COL, t.logoId)));
    }
  }
  for (const m of matches) {
    ops.push((batch) => batch.delete(doc(db, MATCHES_COL, m.id)));
  }
  for (const a of appeals) {
    ops.push((batch) => batch.delete(doc(db, APPEALS_COL, a.id)));
  }
  ops.push((batch) =>
    batch.set(doc(db, SETTINGS_COL, LEAGUE_SETTINGS_ID), {
      releasedManually: false,
      updatedAt: serverTimestamp(),
    })
  );
  await commitOperationsInChunks(ops, 'league-reset');
}

export interface LeagueSubscriptionCallbacks {
  onTeams: (teams: RegisteredTeam[]) => void;
  onMatches: (matches: Match[]) => void;
  onAppeals: (appeals: AppealRecord[]) => void;
  onReleased: (released: boolean) => void;
  onSyncError?: (message: string) => void;
}

export function subscribeLeagueData(callbacks: LeagueSubscriptionCallbacks): () => void {
  const reportSnapshotError = (label: string, err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Firestore sync error (${label}):`, message);
    callbacks.onSyncError?.(
      'Live league sync had a brief connection issue. Changes will retry automatically.'
    );
  };

  const unsubTeams = onSnapshot(
    query(collection(db, TEAMS_COL), limit(100)),
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as RegisteredTeam)
        .sort((a, b) => a.registeredAt.localeCompare(b.registeredAt));
      callbacks.onTeams(rows);
    },
    (err) => reportSnapshotError(TEAMS_COL, err)
  );

  const unsubMatches = onSnapshot(
    query(collection(db, MATCHES_COL), limit(600)),
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as Match)
        .sort((a, b) => a.matchday - b.matchday);
      callbacks.onMatches(rows);
    },
    (err) => reportSnapshotError(MATCHES_COL, err)
  );

  const unsubAppeals = onSnapshot(
    query(collection(db, APPEALS_COL), limit(100)),
    (snap) => {
      const rows = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id ?? d.id),
            teamId: String(data.teamId ?? ''),
            matchId: String(data.matchId ?? ''),
            reason: String(data.reason ?? ''),
            appealNumber: Number(data.appealNumber ?? 1),
            reopenedMatch: Boolean(data.reopenedMatch),
            createdAt: String(data.createdAtIso ?? new Date().toISOString()),
          } as AppealRecord;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      callbacks.onAppeals(rows);
    },
    (err) => reportSnapshotError(APPEALS_COL, err)
  );

  const unsubSettings = onSnapshot(
    doc(db, SETTINGS_COL, LEAGUE_SETTINGS_ID),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as { releasedManually?: boolean };
        callbacks.onReleased(Boolean(data.releasedManually));
      } else {
        callbacks.onReleased(false);
      }
    },
    (err) => reportSnapshotError(`${SETTINGS_COL}/${LEAGUE_SETTINGS_ID}`, err)
  );

  return () => {
    unsubTeams();
    unsubMatches();
    unsubAppeals();
    unsubSettings();
  };
}
