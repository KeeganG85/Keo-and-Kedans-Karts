import { PowerUpType } from '../game/types';

export function TitleEmblem({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 510 156"
      className={className}
      role="img"
      aria-label="Kedan and Keos Karts"
    >
      {/* Toy badge backplate */}
      <g>
        <path
          d="M20 34 Q18 14 40 12 L468 6 Q490 6 488 28 L480 120 Q478 142 456 142 L32 148 Q10 148 12 126 Z"
          fill="#14213D"
          stroke="#FFD447"
          strokeWidth="6"
        />
        {/* Checkered racing corner accent */}
        <g transform="translate(414 20)">
          <rect x="0" y="0" width="14" height="14" fill="#F8FAFC" />
          <rect x="14" y="0" width="14" height="14" fill="#14213D" />
          <rect x="28" y="0" width="14" height="14" fill="#F8FAFC" />
          <rect x="0" y="14" width="14" height="14" fill="#14213D" />
          <rect x="14" y="14" width="14" height="14" fill="#F8FAFC" />
          <rect x="28" y="14" width="14" height="14" fill="#FF6B00" />
        </g>
        {/* Top wordmark line */}
        <text
          x="38"
          y="64"
          fill="#F8FAFC"
          fontFamily="Fredoka, system-ui, sans-serif"
          fontWeight="700"
          fontSize="42"
          letterSpacing="1"
        >
          KEDAN AND
        </text>
        {/* Bottom bold punch line */}
        <text
          x="38"
          y="120"
          fill="#FFD447"
          fontFamily="Fredoka, system-ui, sans-serif"
          fontWeight="700"
          fontSize="50"
          letterSpacing="1"
        >
          KEOS KARTS
        </text>
        {/* Speed wheel icon accent */}
        <g transform="translate(432 98)">
          <circle cx="0" cy="0" r="24" fill="#FF6B00" stroke="#F8FAFC" strokeWidth="4" />
          <circle cx="0" cy="0" r="10" fill="#14213D" stroke="#FFD447" strokeWidth="3" />
          <path d="M-32 -6 L-22 -6 M-36 4 L-24 4" stroke="#36D9A3" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

export function PowerUpIcon({
  type,
  size = 32,
}: {
  type: PowerUpType;
  size?: number;
}) {
  if (type === 'turbo_pop') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M13 2L4 14h6l-1 8 11-12h-6l-1-8z"
          fill="#FFD447"
          stroke="#14213D"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === 'bubble_guard') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="#38BDF8" stroke="#14213D" strokeWidth="2" />
        <path d="M8 9.5a4 4 0 0 1 4-3" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9"
        fill="#FF6B00"
        stroke="#14213D"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
