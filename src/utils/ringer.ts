// Web Audio API double-alert chime for admin match-result reminders.
// Synthesized locally so it works offline with zero external audio files.

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playSingleBell(ctx: AudioContext, startTime: number, frequency: number) {
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(frequency, startTime);

  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(frequency * 2, startTime);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(0.22, startTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.42);

  osc.connect(gain);
  harmonic.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  harmonic.start(startTime);
  osc.stop(startTime + 0.45);
  harmonic.stop(startTime + 0.45);
}

/**
 * Rings a crisp double alert chime (ding-ding) twice to remind the admin
 * that a match result is still awaiting upload.
 */
export function playDoubleAlertRinger(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  const now = ctx.currentTime + 0.02;
  // Alert chime 1
  playSingleBell(ctx, now, 784); // G5
  playSingleBell(ctx, now + 0.16, 1046.5); // C6
  // Alert chime 2
  playSingleBell(ctx, now + 0.65, 784); // G5
  playSingleBell(ctx, now + 0.81, 1046.5); // C6

  return true;
}

export interface PendingAlert {
  matchId: string;
  stage: 1 | 2;
  label: string;
  urgent: boolean;
}

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * Computes which unposted match warrants Alert 1 (12h left) or Alert 2 (1h left),
 * ensuring each match alerts at most TWICE total.
 */
export function evaluateRingerStage(
  deadlineIso: string,
  nowMs: number = Date.now()
): 0 | 1 | 2 {
  const deadlineMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(deadlineMs)) return 0;
  const remaining = deadlineMs - nowMs;
  if (remaining <= 0) return 0;
  if (remaining <= ONE_HOUR_MS) return 2;
  if (remaining <= TWELVE_HOURS_MS) return 1;
  return 0;
}
