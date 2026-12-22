import { useEffect, useState } from 'react';
import { getCountdownParts, padTwo } from '../utils/countdown';

interface CountdownTimerProps {
  size?: 'lg' | 'md';
  label?: string;
  tone?: 'dark' | 'light';
}

export function CountdownTimer({
  size = 'lg',
  label,
  tone = 'light',
}: CountdownTimerProps) {
  const [parts, setParts] = useState(() => getCountdownParts());

  useEffect(() => {
    const id = window.setInterval(() => {
      setParts(getCountdownParts());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const isDark = tone === 'dark';

  if (parts.isComplete) {
    return (
      <div
        className={`rounded-xl border px-5 py-4 text-center ${
          isDark
            ? 'border-white/25 bg-white/12 text-white backdrop-blur-md'
            : 'border-[var(--color-accent-line)] bg-[var(--color-accent-soft)] text-[var(--color-navy)]'
        }`}
      >
        <p
          className={`font-display text-xl sm:text-2xl font-extrabold tracking-tight ${
            isDark ? 'text-white' : 'text-[var(--color-accent)]'
          }`}
        >
          Kickoff Is Here — Season 2026 Has Begun
        </p>
        <p
          className={`mt-1 text-xs sm:text-sm ${
            isDark ? 'text-white/80' : 'text-[var(--color-ink-muted)]'
          }`}
        >
          The countdown has ended. Head to the League Hub to follow live matches and standings.
        </p>
      </div>
    );
  }

  const units = [
    { value: padTwo(parts.days), name: 'Days' },
    { value: padTwo(parts.hours), name: 'Hours' },
    { value: padTwo(parts.minutes), name: 'Minutes' },
    { value: padTwo(parts.seconds), name: 'Seconds' },
  ];

  const isLarge = size === 'lg';

  return (
    <div className="w-full">
      {label && (
        <p
          className={`mb-2.5 text-xs font-semibold tracking-wide ${
            isDark ? 'text-blue-200' : 'text-[var(--color-accent)]'
          }`}
        >
          {label}
        </p>
      )}
      <div
        role="timer"
        aria-live="off"
        aria-label={`Countdown to Sunday December 20: ${parts.days} days, ${parts.hours} hours, ${parts.minutes} minutes, ${parts.seconds} seconds`}
        className={`grid grid-cols-4 gap-2 sm:gap-3 ${isLarge ? 'max-w-[540px]' : 'max-w-[460px]'}`}
      >
        {units.map((unit) => (
          <div
            key={unit.name}
            className={`relative overflow-hidden rounded-xl border text-center ${
              isDark
                ? 'border-white/20 bg-[#0B1324]/80 backdrop-blur-md shadow-lg'
                : 'border-[var(--color-line)] bg-white shadow-sm'
            } ${isLarge ? 'px-1.5 py-3 sm:px-5 sm:py-5' : 'px-1.5 py-2.5 sm:px-4 sm:py-3.5'}`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
                isDark
                  ? 'bg-gradient-to-r from-transparent via-blue-400 to-transparent'
                  : 'bg-gradient-to-r from-transparent via-[#1D4ED8] to-transparent'
              }`}
            />
            <div
              className={`font-display font-mono-num leading-none font-extrabold tracking-tight ${
                isDark ? 'text-white' : 'text-[var(--color-navy)]'
              } ${isLarge ? 'text-3xl sm:text-5xl' : 'text-2xl sm:text-4xl'}`}
            >
              {unit.value}
            </div>
            <div
              className={`mt-1.5 text-[10px] font-semibold uppercase tracking-wider sm:text-[11px] ${
                isDark ? 'text-blue-100/75' : 'text-[var(--color-ink-subtle)]'
              }`}
            >
              {unit.name}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
