import { useEffect, useState } from 'react';
import { getCountdownParts, padTwo } from '../utils/countdown';

interface CountdownTimerProps {
  size?: 'lg' | 'md';
  label?: string;
}

export function CountdownTimer({ size = 'lg', label }: CountdownTimerProps) {
  const [parts, setParts] = useState(() => getCountdownParts());

  useEffect(() => {
    const id = window.setInterval(() => {
      setParts(getCountdownParts());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (parts.isComplete) {
    return (
      <div className="rounded-lg border border-[var(--color-gold-line)] bg-[var(--color-gold-soft)] px-6 py-4 text-center">
        <p className="font-display text-2xl font-bold tracking-tight text-[var(--color-gold)]">
          Kickoff Is Here — Season 2026 Has Begun
        </p>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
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
        <p className="mb-3 text-xs font-medium tracking-wide text-[var(--color-gold)]">
          {label}
        </p>
      )}
      <div
        role="timer"
        aria-live="off"
        aria-label={`Countdown to Sunday December 20: ${parts.days} days, ${parts.hours} hours, ${parts.minutes} minutes, ${parts.seconds} seconds`}
        className={`grid grid-cols-4 gap-1.5 sm:gap-3.5 ${isLarge ? 'max-w-[540px]' : 'max-w-[460px]'}`}
      >
        {units.map((unit) => (
          <div
            key={unit.name}
            className={`relative overflow-hidden rounded-lg border border-white/15 bg-[#0A110F]/85 backdrop-blur-md text-center ${
              isLarge ? 'px-1.5 py-3 sm:px-5 sm:py-5' : 'px-1.5 py-2.5 sm:px-4 sm:py-4'
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F5B942]/70 to-transparent"
            />
            <div
              className={`font-display font-mono-num leading-none font-bold tracking-tight text-white ${
                isLarge ? 'text-3xl sm:text-6xl' : 'text-2xl sm:text-5xl'
              }`}
            >
              {unit.value}
            </div>
            <div className="mt-1.5 text-[10px] font-medium tracking-wide text-[var(--color-ink-muted)] sm:mt-2 sm:text-xs">
              {unit.name}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
