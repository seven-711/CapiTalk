import type React from 'react';
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export const CapiCoinEmblem: React.FC<{
  readonly size?: number;
}> = ({ size = 140 }) => {
  return (
    <Interactive.Svg
      name="CapiTalk Coin"
      width={size}
      height={size * 0.88}
      viewBox="0 0 160 140"
      style={{ overflow: 'visible' }}
    >
      <Interactive.Path
        name="Coin shadow"
        d="M 22 72 A 64 52 0 1 0 150 72 A 64 52 0 1 0 22 72 Z"
        fill="#2c2e2a"
      />
      <Interactive.Path
        name="Coin face"
        d="M 16 66 A 64 52 0 1 0 144 66 A 64 52 0 1 0 16 66 Z"
        fill="#701a31"
        stroke="#2c2e2a"
        strokeWidth={5}
      />
      <Interactive.Path
        name="Coin C emblem"
        d="M 97 49 C 89 41 72 41 64 51 C 57 60 57 74 64 82 C 72 91 89 91 97 83"
        fill="none"
        stroke="#ffffff"
        strokeWidth={11}
        strokeLinecap="round"
      />
    </Interactive.Svg>
  );
};

export const WavingHandOverlay: React.FC<{
  readonly cycleFrames?: number;
}> = ({ cycleFrames = 60 }) => {
  const frame = useCurrentFrame();

  return (
    <Interactive.Div
      name="Waving hand"
      style={{
        position: 'absolute',
        right: -12,
        top: 64,
        width: 44,
        height: 44,
        transformOrigin: '8px 34px',
        rotate: interpolate(
          frame % cycleFrames,
          [0, cycleFrames / 2, cycleFrames],
          ['-8deg', '10deg', '-8deg'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.inOut(Easing.sin),
          },
        ),
      }}
    >
      <svg width={44} height={44} viewBox="0 0 44 44" style={{ overflow: 'visible' }}>
        <path
          d="M 6 36 C 20 26 30 16 32 6"
          fill="none"
          stroke="#2c2e2a"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <circle cx={32} cy={7} r={9} fill="#ffffff" stroke="#2c2e2a" strokeWidth={3.5} />
      </svg>
    </Interactive.Div>
  );
};

export const PaperStudentGreen: React.FC<{
  readonly scale?: number;
  readonly calmWave?: boolean;
}> = ({ scale = 1, calmWave = true }) => {
  return (
    <div
      style={{
        position: 'relative',
        width: 170 * scale,
        height: 185 * scale,
      }}
    >
      <div
        style={{
          width: 170,
          height: 185,
          transformOrigin: '0 0',
          scale: String(scale),
        }}
      >
        <svg width={170} height={185} viewBox="0 0 170 185" style={{ overflow: 'visible' }}>
          <path
            d="M 18 175 C 18 118 48 92 85 92 C 122 92 152 118 152 175 Z"
            fill="#8ed462"
            stroke="#2c2e2a"
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <circle cx={85} cy={58} r={28} fill="#f5e211" stroke="#2c2e2a" strokeWidth={4} />
          <circle cx={75} cy={55} r={3.5} fill="#2c2e2a" />
          <circle cx={95} cy={55} r={3.5} fill="#2c2e2a" />
          <path
            d="M 76 66 C 81 72 89 72 94 66"
            fill="none"
            stroke="#2c2e2a"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        </svg>
        {calmWave ? <WavingHandOverlay /> : null}
      </div>
    </div>
  );
};

export const PaperStudentSky: React.FC<{
  readonly scale?: number;
}> = ({ scale = 1 }) => {
  return (
    <div
      style={{
        position: 'relative',
        width: 220 * scale,
        height: 205 * scale,
      }}
    >
      <div
        style={{
          width: 220,
          height: 205,
          transformOrigin: '0 0',
          scale: String(scale),
        }}
      >
        <svg width={220} height={205} viewBox="0 0 220 205" style={{ overflow: 'visible' }}>
          {/* CU Maroon Pennant */}
          <line
            x1={164}
            y1={28}
            x2={164}
            y2={132}
            stroke="#2c2e2a"
            strokeWidth={4}
            strokeLinecap="round"
          />
          <path
            d="M 166 30 L 216 48 L 166 66 Z"
            fill="#701a31"
            stroke="#2c2e2a"
            strokeWidth={4}
            strokeLinejoin="round"
          />
          {/* Body */}
          <path
            d="M 24 195 C 24 126 58 96 96 96 C 134 96 168 126 168 195 Z"
            fill="#2ba0ff"
            stroke="#2c2e2a"
            strokeWidth={4}
            strokeLinejoin="round"
          />
          {/* Small collar note */}
          <rect
            x={72}
            y={128}
            width={48}
            height={30}
            rx={12}
            fill="#ffffff"
            stroke="#2c2e2a"
            strokeWidth={3.2}
          />
          <circle cx={96} cy={143} r={6} fill="#701a31" />
          {/* Head */}
          <circle cx={96} cy={62} r={30} fill="#ffffff" stroke="#2c2e2a" strokeWidth={4} />
          <circle cx={86} cy={59} r={3.5} fill="#2c2e2a" />
          <circle cx={106} cy={59} r={3.5} fill="#2c2e2a" />
          <path
            d="M 87 71 C 92 77 100 77 105 71"
            fill="none"
            stroke="#2c2e2a"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
};

export const PaperStudentCoral: React.FC<{
  readonly scale?: number;
}> = ({ scale = 1 }) => {
  return (
    <div
      style={{
        position: 'relative',
        width: 170 * scale,
        height: 185 * scale,
      }}
    >
      <div
        style={{
          width: 170,
          height: 185,
          transformOrigin: '0 0',
          scale: String(scale),
        }}
      >
        <svg width={170} height={185} viewBox="0 0 170 185" style={{ overflow: 'visible' }}>
          {/* Body */}
          <path
            d="M 18 175 C 18 118 48 92 85 92 C 122 92 152 118 152 175 Z"
            fill="#ff705d"
            stroke="#2c2e2a"
            strokeWidth={4}
            strokeLinejoin="round"
          />
          {/* Headphone arc */}
          <path
            d="M 52 56 A 33 33 0 0 1 118 56"
            fill="none"
            stroke="#2c2e2a"
            strokeWidth={4}
            strokeLinecap="round"
          />
          {/* Head */}
          <circle cx={85} cy={58} r={28} fill="#8ed462" stroke="#2c2e2a" strokeWidth={4} />
          {/* Headphone cups */}
          <rect x={49} y={46} width={12} height={24} rx={6} fill="#ffffff" stroke="#2c2e2a" strokeWidth={3} />
          <rect x={109} y={46} width={12} height={24} rx={6} fill="#ffffff" stroke="#2c2e2a" strokeWidth={3} />
          {/* Smile */}
          <circle cx={75} cy={56} r={3.5} fill="#2c2e2a" />
          <circle cx={95} cy={56} r={3.5} fill="#2c2e2a" />
          <path
            d="M 76 67 C 81 73 89 73 94 67"
            fill="none"
            stroke="#2c2e2a"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
};

export const SpinningVinyl: React.FC<{
  readonly size?: number;
}> = ({ size = 210 }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <Interactive.Div
      name="Spinning vinyl record"
      style={{
        width: size,
        height: size,
        rotate: interpolate(frame, [0, durationInFrames], ['0deg', '180deg'], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    >
      <svg width={size} height={size} viewBox="0 0 210 210" style={{ overflow: 'visible' }}>
        <circle cx={105} cy={105} r={100} fill="#2c2e2a" stroke="#2c2e2a" strokeWidth={4} />
        <circle
          cx={105}
          cy={105}
          r={78}
          fill="none"
          stroke="#80827f"
          strokeWidth={2}
          strokeDasharray="28 18"
        />
        <circle
          cx={105}
          cy={105}
          r={56}
          fill="none"
          stroke="#80827f"
          strokeWidth={2}
          strokeDasharray="18 14"
        />
        <circle cx={105} cy={105} r={34} fill="#f5e211" stroke="#2c2e2a" strokeWidth={3.5} />
        <circle cx={105} cy={105} r={11} fill="#701a31" stroke="#2c2e2a" strokeWidth={3} />
      </svg>
    </Interactive.Div>
  );
};

export const ShieldCheckEmblem: React.FC<{
  readonly size?: number;
}> = ({ size = 104 }) => {
  return (
    <Interactive.Svg
      name="Privacy shield"
      width={size}
      height={size * 1.1}
      viewBox="0 0 100 110"
      style={{ overflow: 'visible' }}
    >
      <Interactive.Path
        name="Shield body"
        d="M 50 8 L 88 24 C 88 60 70 86 50 102 C 30 86 12 60 12 24 Z"
        fill="#8ed462"
        stroke="#2c2e2a"
        strokeWidth={4.5}
        strokeLinejoin="round"
      />
      <Interactive.Path
        name="Shield check"
        d="M 33 55 L 45 67 L 68 42"
        fill="none"
        stroke="#701a31"
        strokeWidth={6.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Interactive.Svg>
  );
};

export const HeartIcon: React.FC<{
  readonly size?: number;
  readonly fill?: string;
}> = ({ size = 32, fill = '#ff705d' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" style={{ overflow: 'visible' }}>
    <path
      d="M 18 31 C 5 22 4 10 11 7 C 15 5 18 10 18 12 C 18 10 21 5 25 7 C 32 10 31 22 18 31 Z"
      fill={fill}
      stroke="#2c2e2a"
      strokeWidth={2.5}
      strokeLinejoin="round"
    />
  </svg>
);

export const ArrowCircleBadge: React.FC<{
  readonly size?: number;
}> = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="0 0 56 56" style={{ overflow: 'visible' }}>
    <circle cx={28} cy={28} r={25} fill="#2ba0ff" stroke="#2c2e2a" strokeWidth={3} />
    <path
      d="M 18 28 L 38 28 M 30 20 L 38 28 L 30 36"
      fill="none"
      stroke="#2c2e2a"
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
