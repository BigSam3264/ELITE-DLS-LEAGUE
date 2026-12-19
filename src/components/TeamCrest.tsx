import { useId } from 'react';
import type { CrestPattern } from '../types/league';

interface CrestSubject {
  id: string;
  code: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  crestPattern: CrestPattern;
  logoShape?: 'shield' | 'circle' | 'diamond' | 'badge';
}

interface TeamCrestProps {
  team: CrestSubject;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

function getLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.2;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getShapePath(shape: 'shield' | 'circle' | 'diamond' | 'badge'): string {
  switch (shape) {
    case 'circle':
      return 'M22 2A20 20 0 1 1 21.99 2Z';
    case 'diamond':
      return 'M22 2L42 22L22 42L2 22Z';
    case 'badge':
      return 'M6 4H38V24C38 33.5 30.8 39.2 22 42C13.2 39.2 6 33.5 6 24V4Z';
    case 'shield':
    default:
      return 'M22 2L38.5 7.5V21C38.5 31.4 31.4 38.6 22 42C12.6 38.6 5.5 31.4 5.5 21V7.5L22 2Z';
  }
}

export function TeamCrest({ team, size = 'md' }: TeamCrestProps) {
  const px = size === 'sm' ? 30 : size === 'lg' ? 52 : size === 'xl' ? 84 : 38;
  const shape = team.logoShape ?? 'shield';
  const reactId = useId().replace(/:/g, '');
  const clipId = `crest-${team.id}-${size}-${reactId}`;
  const path = getShapePath(shape);
  const label = (team.code || 'EDL').toUpperCase().slice(0, 3);
  const rim = team.accentColor ?? '#F5B942';
  const isLightPrimary = getLuminance(team.primaryColor) > 0.62;
  const textColor = isLightPrimary ? '#0F172A' : '#FFFFFF';
  const textStroke = isLightPrimary ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.55)';

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={path} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="44" height="44" fill={team.primaryColor} />

        {team.crestPattern === 'stripe' && (
          <>
            <rect x="11" y="0" width="6" height="44" fill={team.secondaryColor} fillOpacity="0.82" />
            <rect x="27" y="0" width="6" height="44" fill={team.secondaryColor} fillOpacity="0.82" />
          </>
        )}

        {team.crestPattern === 'halves' && (
          <rect x="22" y="0" width="22" height="44" fill={team.secondaryColor} fillOpacity="0.6" />
        )}

        {team.crestPattern === 'diagonal' && (
          <polygon points="0,35 44,4 44,18 0,46" fill={team.secondaryColor} fillOpacity="0.72" />
        )}

        {team.crestPattern === 'chevron' && (
          <path
            d="M0 19L22 33L44 19L44 28L22 42L0 28Z"
            fill={team.secondaryColor}
            fillOpacity="0.78"
          />
        )}

        {team.crestPattern === 'diamond' && (
          <>
            <polygon points="22,3 37,22 22,41 7,22" fill={team.secondaryColor} fillOpacity="0.58" />
            <circle cx="22" cy="22" r="10.5" fill={team.primaryColor} fillOpacity="0.88" />
          </>
        )}

        <rect x="0" y="0" width="44" height="17" fill="#FFFFFF" fillOpacity="0.09" />
      </g>

      <path d={path} stroke={rim} strokeWidth="2" />

      {/* Inner subtle badge ring for circle crests */}
      {shape === 'circle' && (
        <circle
          cx="22"
          cy="22"
          r="15.5"
          stroke={rim}
          strokeOpacity="0.5"
          strokeWidth="0.9"
        />
      )}

      {/* High-contrast monogram pill strip so 3-letter club code always pops */}
      <rect
        x="7"
        y="15.5"
        width="30"
        height="13"
        rx="2"
        fill={isLightPrimary ? 'rgba(255,255,255,0.88)' : 'rgba(6,10,9,0.72)'}
      />
      <text
        x="22"
        y="25.5"
        textAnchor="middle"
        fill={textColor}
        stroke={textStroke}
        strokeWidth="0.25"
        fontSize="10.5"
        fontWeight="700"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="0.08em"
      >
        {label}
      </text>
    </svg>
  );
}
