export type MatchStatus = 'scheduled' | 'live' | 'final';

export type CrestPattern = 'stripe' | 'diagonal' | 'chevron' | 'halves' | 'diamond';

export type UserRole = 'admin' | 'user';

export interface RegisteredTeam {
  id: string;
  passNumber: string;
  ownerUsername: string;
  logoId: string;
  logoShape?: 'shield' | 'circle' | 'diamond' | 'badge';
  teamName: string;
  shortName: string;
  code: string;
  managerName: string;
  contact: string;
  captain: string;
  stadium: string;
  formation: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  crestPattern: CrestPattern;
  registeredAt: string;
}

export interface GoalEvent {
  id: string;
  teamId: string;
  player: string;
  assist?: string;
  minute: number;
}

export interface Match {
  id: string;
  round: 1 | 2;
  matchday: number; // 1 match per team daily: 1, 2, 3, ...
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  minute: number;
  date: string; // YYYY-MM-DD
  kickoff: string; // HH:MM
  venue: string;
  releasedAt: string; // ISO timestamp when fixture released
  deadlineAt: string; // ISO timestamp (+24 hours from releasedAt)
  autoDraw?: boolean;
  resultUploadedByAdmin?: boolean;
  postedByAdmin?: boolean;
  events: GoalEvent[];
}

export interface AppealRecord {
  id: string;
  teamId: string;
  matchId: string;
  reason: string;
  appealNumber: number; // 1, 2, or 3 (max 3 per team)
  reopenedMatch: boolean;
  createdAt: string;
}

export interface AuthSession {
  username: string;
  usernameKey: string;
  displayName: string;
  email: string;
  role: UserRole;
  authMethod?: 'password' | 'google' | 'admin-key';
  signedInAt: string;
}

export type FormResult = 'W' | 'D' | 'L';

export interface StandingRow {
  team: RegisteredTeam;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: FormResult[];
  hasLiveMatch: boolean;
  appealsUsed: number;
}
