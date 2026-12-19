// Target kickoff: Sunday, December 20, 2026 at 00:00 local time
export const LEAGUE_START_DATE = new Date(2026, 11, 20, 0, 0, 0);

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isComplete: boolean;
}

export function getCountdownParts(targetDate: Date = LEAGUE_START_DATE): CountdownParts {
  const now = Date.now();
  const diff = targetDate.getTime() - now;

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
      isComplete: true,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    totalMs: diff,
    isComplete: false,
  };
}

export function padTwo(num: number): string {
  return String(Math.max(0, num)).padStart(2, '0');
}
