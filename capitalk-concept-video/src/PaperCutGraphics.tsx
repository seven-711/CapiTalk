import React from "react";
import { CAPITALK_COLORS, FONT_INTER } from "./theme";

export const CapiCoinSvg: React.FC<{
  readonly size?: number;
  readonly tiltDeg?: number;
}> = ({ size = 120, tiltDeg = 12 }) => (
  <svg
    width={size}
    height={size * 0.9}
    viewBox="0 0 140 126"
    style={{ transform: `rotate(${tiltDeg}deg)`, overflow: "visible" }}
  >
    <ellipse cx={74} cy={69} rx={60} ry={51} fill={CAPITALK_COLORS.ink} />
    <ellipse
      cx={68}
      cy={62}
      rx={60}
      ry={51}
      fill={CAPITALK_COLORS.maroon}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4}
    />
    <text
      x={68}
      y={66}
      textAnchor="middle"
      dominantBaseline="middle"
      fill={CAPITALK_COLORS.white}
      fontSize={58}
      fontWeight={800}
      fontFamily={FONT_INTER}
    >
      C
    </text>
  </svg>
);

export const PaperStudentGreen: React.FC<{
  readonly size?: number;
  readonly waveDeg?: number;
}> = ({ size = 210, waveDeg = 0 }) => (
  <svg
    width={size}
    height={size * 0.9}
    viewBox="0 0 210 185"
    style={{ overflow: "visible" }}
  >
    <path
      d="M28 175C28 118 62 90 100 90C138 90 172 118 172 175H28Z"
      fill={CAPITALK_COLORS.grass}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
      strokeLinejoin="round"
    />
    <g
      style={{
        transformOrigin: "152px 115px",
        transform: `rotate(${waveDeg}deg)`,
      }}
    >
      <path
        d="M152 115C174 98 186 80 182 58"
        fill="none"
        stroke={CAPITALK_COLORS.ink}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <circle
        cx={182}
        cy={55}
        r={11}
        fill={CAPITALK_COLORS.white}
        stroke={CAPITALK_COLORS.ink}
        strokeWidth={4}
      />
    </g>
    <circle
      cx={100}
      cy={58}
      r={32}
      fill={CAPITALK_COLORS.sun}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
    />
    <circle cx={90} cy={55} r={4} fill={CAPITALK_COLORS.ink} />
    <circle cx={110} cy={55} r={4} fill={CAPITALK_COLORS.ink} />
    <path
      d="M89 67C95 74 105 74 111 67"
      fill="none"
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3.5}
      strokeLinecap="round"
    />
  </svg>
);

export const PaperStudentSky: React.FC<{
  readonly size?: number;
  readonly blink?: boolean;
}> = ({ size = 240, blink = false }) => (
  <svg
    width={size}
    height={size * 0.88}
    viewBox="0 0 260 220"
    style={{ overflow: "visible" }}
  >
    <line
      x1={194}
      y1={36}
      x2={194}
      y2={156}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
      strokeLinecap="round"
    />
    <path
      d="M196 38L252 56L196 74Z"
      fill={CAPITALK_COLORS.maroon}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4}
      strokeLinejoin="round"
    />
    <path
      d="M32 208C32 136 70 104 114 104C158 104 196 136 196 208H32Z"
      fill={CAPITALK_COLORS.sky}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
      strokeLinejoin="round"
    />
    <circle
      cx={114}
      cy={68}
      r={36}
      fill={CAPITALK_COLORS.white}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
    />
    {blink ? (
      <>
        <line
          x1={98}
          y1={65}
          x2={108}
          y2={65}
          stroke={CAPITALK_COLORS.ink}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <line
          x1={120}
          y1={65}
          x2={130}
          y2={65}
          stroke={CAPITALK_COLORS.ink}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      </>
    ) : (
      <>
        <circle cx={103} cy={65} r={4.2} fill={CAPITALK_COLORS.ink} />
        <circle cx={125} cy={65} r={4.2} fill={CAPITALK_COLORS.ink} />
      </>
    )}
    <path
      d="M101 79C108 87 120 87 127 79"
      fill="none"
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3.8}
      strokeLinecap="round"
    />
  </svg>
);

export const PaperStudentCoral: React.FC<{
  readonly size?: number;
}> = ({ size = 210 }) => (
  <svg
    width={size}
    height={size * 0.9}
    viewBox="0 0 210 185"
    style={{ overflow: "visible" }}
  >
    <path
      d="M28 175C28 118 62 90 100 90C138 90 172 118 172 175H28Z"
      fill={CAPITALK_COLORS.coral}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
      strokeLinejoin="round"
    />
    <circle
      cx={100}
      cy={58}
      r={32}
      fill={CAPITALK_COLORS.grass}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
    />
    <path
      d="M64 56C64 32 82 18 100 18C118 18 136 32 136 56"
      fill="none"
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={4.5}
      strokeLinecap="round"
    />
    <rect
      x={58}
      y={44}
      width={14}
      height={26}
      rx={7}
      fill={CAPITALK_COLORS.white}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3.5}
    />
    <rect
      x={128}
      y={44}
      width={14}
      height={26}
      rx={7}
      fill={CAPITALK_COLORS.white}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3.5}
    />
    <circle cx={90} cy={56} r={4} fill={CAPITALK_COLORS.ink} />
    <circle cx={110} cy={56} r={4} fill={CAPITALK_COLORS.ink} />
    <path
      d="M89 67C95 74 105 74 111 67"
      fill="none"
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3.5}
      strokeLinecap="round"
    />
  </svg>
);

export const VinylDiscSvg: React.FC<{
  readonly size?: number;
  readonly angleDeg?: number;
}> = ({ size = 210, angleDeg = 0 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 220 220"
    style={{ transform: `rotate(${angleDeg}deg)` }}
  >
    <circle cx={110} cy={110} r={104} fill={CAPITALK_COLORS.ink} />
    <circle
      cx={110}
      cy={110}
      r={82}
      fill="none"
      stroke={CAPITALK_COLORS.muted}
      strokeWidth={2}
      strokeDasharray="28 16"
    />
    <circle
      cx={110}
      cy={110}
      r={62}
      fill="none"
      stroke={CAPITALK_COLORS.muted}
      strokeWidth={2}
      strokeDasharray="18 14"
    />
    <circle
      cx={110}
      cy={110}
      r={40}
      fill={CAPITALK_COLORS.sun}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3.5}
    />
    <circle
      cx={110}
      cy={110}
      r={12}
      fill={CAPITALK_COLORS.maroon}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3}
    />
  </svg>
);

export const HeartSvg: React.FC<{
  readonly size?: number;
  readonly fill?: string;
}> = ({ size = 34, fill = CAPITALK_COLORS.coral }) => (
  <svg width={size} height={size} viewBox="0 0 36 36">
    <path
      d="M18 31C18 31 4 21.5 4 12.2C4 7.7 7.6 4.5 11.7 4.5C14.4 4.5 16.8 6 18 8.3C19.2 6 21.6 4.5 24.3 4.5C28.4 4.5 32 7.7 32 12.2C32 21.5 18 31 18 31Z"
      fill={fill}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={2.5}
      strokeLinejoin="round"
    />
  </svg>
);

export const FlameSvg: React.FC<{ readonly size?: number }> = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36">
    <path
      d="M19 3C24 9 28 14 27 21C26 28 21 32 18 32C14 32 9 28 9 21C9 15 13 12 15 15C15 10 17 6 19 3Z"
      fill={CAPITALK_COLORS.coral}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={2.5}
      strokeLinejoin="round"
    />
    <circle cx={18} cy={23} r={4.5} fill={CAPITALK_COLORS.sun} />
  </svg>
);

export const ShieldSvg: React.FC<{ readonly size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    <path
      d="M20 4L33 9.5C33 21.5 27.5 31 20 36C12.5 31 7 21.5 7 9.5L20 4Z"
      fill={CAPITALK_COLORS.grass}
      stroke={CAPITALK_COLORS.ink}
      strokeWidth={3}
      strokeLinejoin="round"
    />
    <path
      d="M14.5 20L18.5 24L26 16"
      fill="none"
      stroke={CAPITALK_COLORS.maroon}
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
