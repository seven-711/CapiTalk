import React from 'react';

interface PaperCutProps {
  className?: string;
}

export const FacebookIcon: React.FC<PaperCutProps> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z"
      clipRule="evenodd"
    />
  </svg>
);

/** Flat paper-cut storybook character group sitting directly on canvas without frames. */
export const HeroPaperCutScene: React.FC<PaperCutProps> = ({ className = '' }) => (
  <svg
    viewBox="0 0 760 230"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`w-full max-w-[760px] max-h-[190px] sm:max-h-[240px] mx-auto text-[var(--text-ink)] select-none overflow-visible ${className}`}
  >
    {/* Background organic paper-cut clouds / leaves */}
    <path
      d="M32 195C62 145 140 132 182 178C208 122 288 118 326 172C368 134 432 146 462 192C504 128 594 128 634 176C672 142 720 158 738 195"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="6 9"
      opacity="0.32"
    />

    {/* Left figure — Green Fresh Grass paper-cut student with floating speech card */}
    <g transform="translate(88, 44)">
      {/* Speech bubble */}
      <rect x="6" y="4" width="96" height="46" rx="23" fill="#ffffff" stroke="currentColor" strokeWidth="3" />
      <circle cx="34" cy="27" r="4.5" fill="#2ba0ff" />
      <circle cx="54" cy="27" r="4.5" fill="#8ed462" />
      <circle cx="74" cy="27" r="4.5" fill="#ff705d" />
      {/* Body */}
      <path
        d="M22 174C22 122 52 96 86 96C120 96 148 122 148 174H22Z"
        fill="#8ed462"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Head */}
      <circle cx="85" cy="70" r="24" fill="#f5e211" stroke="currentColor" strokeWidth="3" />
      <circle cx="78" cy="68" r="2.8" fill="#2c2e2a" />
      <circle cx="93" cy="68" r="2.8" fill="#2c2e2a" />
      <path d="M79 77C83 82 90 82 94 77" stroke="#2c2e2a" strokeWidth="2.5" strokeLinecap="round" />
      {/* Waving arm */}
      <path d="M138 118C156 106 168 92 166 74" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="166" cy="72" r="8" fill="#ffffff" stroke="currentColor" strokeWidth="3" />
    </g>

    {/* Center tall mascot & CU pennant character — Sky Blue & Capitol Maroon */}
    <g transform="translate(292, 16)">
      {/* Raised CU coin pennant */}
      <line x1="160" y1="54" x2="160" y2="146" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M162 56L212 72L162 88Z" fill="#701a31" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      {/* Body */}
      <path
        d="M28 202C28 134 62 104 102 104C142 104 176 134 176 202H28Z"
        fill="#2ba0ff"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* White paper collar note */}
      <rect x="74" y="132" width="56" height="36" rx="14" fill="#ffffff" stroke="currentColor" strokeWidth="3" transform="rotate(-6 102 150)" />
      <circle cx="102" cy="150" r="7" fill="#701a31" />
      {/* Head */}
      <circle cx="102" cy="72" r="28" fill="#ffffff" stroke="currentColor" strokeWidth="3" />
      <circle cx="93" cy="70" r="3" fill="#2c2e2a" />
      <circle cx="112" cy="70" r="3" fill="#2c2e2a" />
      <path d="M94 81C99 87 107 87 112 81" stroke="#2c2e2a" strokeWidth="2.8" strokeLinecap="round" />
    </g>

    {/* Right figure — Coral music & headphones character */}
    <g transform="translate(520, 48)">
      {/* Floating music note pill */}
      <rect x="96" y="4" width="66" height="44" rx="22" fill="#f5e211" stroke="currentColor" strokeWidth="3" transform="rotate(8 129 26)" />
      <circle cx="121" cy="30" r="5" fill="#2c2e2a" />
      <path d="M126 30V15L140 12V27" stroke="#2c2e2a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="135" cy="27" r="5" fill="#2c2e2a" />
      {/* Body */}
      <path
        d="M12 170C12 118 42 94 76 94C110 94 138 118 138 170H12Z"
        fill="#ff705d"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Head + ear cups */}
      <circle cx="75" cy="68" r="23" fill="#8ed462" stroke="currentColor" strokeWidth="3" />
      <rect x="46" y="58" width="10" height="20" rx="5" fill="#ffffff" stroke="currentColor" strokeWidth="2.5" />
      <rect x="94" y="58" width="10" height="20" rx="5" fill="#ffffff" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="69" cy="67" r="2.8" fill="#2c2e2a" />
      <circle cx="82" cy="67" r="2.8" fill="#2c2e2a" />
      <path d="M69 75C73 80 79 80 83 75" stroke="#2c2e2a" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  </svg>
);

/** Paper-cut campus community vignette replacing landing Facebook screenshot cards. */
export const CommunityPaperCutScene: React.FC<PaperCutProps> = ({ className = '' }) => (
  <svg
    viewBox="0 0 360 220"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`w-full max-w-[340px] max-h-[210px] mx-auto text-[var(--text-ink)] select-none overflow-visible ${className}`}
  >
    {/* Yellow backdrop card cutout */}
    <rect x="34" y="28" width="230" height="148" rx="44" fill="#f5e211" stroke="currentColor" strokeWidth="3" transform="rotate(-4 149 102)" />
    {/* White layered message card cutout */}
    <rect x="64" y="42" width="248" height="148" rx="44" fill="#ffffff" stroke="currentColor" strokeWidth="3" />

    {/* Top left CU circle badge inside cutout */}
    <circle cx="104" cy="84" r="20" fill="#701a31" stroke="currentColor" strokeWidth="2.5" />
    <text
      x="104"
      y="90"
      textAnchor="middle"
      fill="#ffffff"
      fontSize="16"
      fontWeight="500"
      fontFamily="Inter, system-ui, sans-serif"
    >
      C
    </text>

    {/* Paper-cut text bars */}
    <rect x="138" y="72" width="128" height="11" rx="5.5" fill="#2c2e2a" />
    <rect x="138" y="92" width="84" height="9" rx="4.5" fill="#8ed462" />

    {/* Overlapping reaction pills */}
    <rect x="86" y="122" width="84" height="36" rx="18" fill="#8ed462" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="110" cy="140" r="6" fill="#2c2e2a" />
    <rect x="122" y="136" width="32" height="8" rx="4" fill="#2c2e2a" />

    <rect x="182" y="122" width="96" height="36" rx="18" fill="#ff705d" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="206" cy="140" r="6" fill="#ffffff" stroke="currentColor" strokeWidth="2" />
    <rect x="220" y="136" width="40" height="8" rx="4" fill="#2c2e2a" />

    {/* Playful Sky Blue star dot */}
    <circle cx="304" cy="48" r="16" fill="#2ba0ff" stroke="currentColor" strokeWidth="2.5" />
  </svg>
);

/** Flat paper-cut vinyl disc & music note stickers for the Music Wall hero. */
export const MusicVinylPaperCut: React.FC<PaperCutProps> = ({ className = '' }) => (
  <svg
    viewBox="0 0 260 220"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`text-[var(--text-ink)] select-none overflow-visible ${className}`}
  >
    {/* Dashed soundwave / staff arc */}
    <path
      d="M14 186C52 146 108 150 144 176C178 200 220 194 248 158"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="6 8"
      opacity="0.28"
    />

    {/* Vinyl disc peeking out */}
    <g transform="translate(88, 22)">
      <circle cx="76" cy="76" r="72" fill="#2c2e2a" stroke="currentColor" strokeWidth="3" />
      <circle cx="76" cy="76" r="56" stroke="#80827f" strokeWidth="1.5" strokeDasharray="18 10" opacity="0.55" />
      <circle cx="76" cy="76" r="42" stroke="#80827f" strokeWidth="1.5" strokeDasharray="12 14" opacity="0.45" />
      <circle cx="76" cy="76" r="26" fill="#f5e211" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="76" cy="76" r="9" fill="#701a31" stroke="currentColor" strokeWidth="2" />
    </g>

    {/* Floating Fresh Grass music note sticker */}
    <g transform="translate(18, 28) rotate(-8 34 26)">
      <rect x="0" y="0" width="68" height="46" rx="23" fill="#8ed462" stroke="currentColor" strokeWidth="3" />
      <circle cx="24" cy="30" r="5" fill="#2c2e2a" />
      <path d="M29 30V14L45 11V27" stroke="#2c2e2a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="40" cy="27" r="5" fill="#2c2e2a" />
    </g>

    {/* Sky Pop & Coral Pop playful accent dots */}
    <circle cx="222" cy="182" r="14" fill="#2ba0ff" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="46" cy="148" r="10" fill="#ff705d" stroke="currentColor" strokeWidth="2.5" />
  </svg>
);
