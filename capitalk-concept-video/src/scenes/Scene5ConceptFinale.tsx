import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Interactive,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";
import {
  CapiCoinSvg,
  PaperStudentCoral,
  PaperStudentGreen,
  PaperStudentSky,
  ShieldSvg,
} from "../PaperCutGraphics";
import { CAPITALK_COLORS, FONT_INTER } from "../theme";

export type FinaleProps = {
  readonly brandName?: string;
  readonly tagline?: string;
  readonly ctaText?: string;
};

export const Scene5ConceptFinale: React.FC<FinaleProps> = ({
  brandName = "CapiTalk",
  tagline = "Your Anonymous Capitol University Playground",
  ctaText = "Start Matching Now",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Settle cleanly by frame 52 so last ~2.7s (83 frames) hold still for crisp CTA
  const settled = frame >= 52;
  const breathY = settled ? 0 : Math.sin(frame * 0.18) * 3;

  const trioSpring = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const cardSpring = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 16, stiffness: 140 },
  });

  const ctaSpring = spring({
    frame: Math.max(0, frame - 28),
    fps,
    config: { damping: 12, stiffness: 180 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: CAPITALK_COLORS.cream,
        fontFamily: FONT_INTER,
        padding: "88px 80px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Sequence from={12} durationInFrames={30} layout="none">
        <Audio src={staticFile("sfx/ding.wav")} volume={0.75} />
      </Sequence>

      {/* Top Student Privacy Pill */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 12,
          padding: "10px 26px",
          borderRadius: 999,
          backgroundColor: CAPITALK_COLORS.white,
          border: "2.5px solid #2c2e2a",
          fontSize: 22,
          fontWeight: 700,
          color: CAPITALK_COLORS.ink,
          marginBottom: 24,
          opacity: cardSpring,
        }}
      >
        <ShieldSvg size={28} />
        <span>NO STUDENT IDS · NO PORTAL LOGINS</span>
      </div>

      {/* Paper-Cut Character Trio peeking behind card */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 18,
          marginBottom: -36,
          zIndex: 1,
          transform: `translateY(${interpolate(trioSpring, [0, 1], [65, 0]) + breathY}px)`,
          opacity: trioSpring,
        }}
      >
        <PaperStudentGreen size={185} waveDeg={settled ? 6 : Math.sin(frame * 0.25) * 10} />
        <PaperStudentSky size={215} />
        <PaperStudentCoral size={185} />
      </div>

      {/* Main White End Card */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          width: "100%",
          backgroundColor: CAPITALK_COLORS.white,
          borderRadius: 56,
          border: "3px solid #2c2e2a",
          boxShadow: `12px 14px 0px ${CAPITALK_COLORS.sun}`,
          padding: "46px 48px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 20,
          transform: `translateY(${interpolate(cardSpring, [0, 1], [50, 0])}px)`,
          opacity: cardSpring,
        }}
      >
        <CapiCoinSvg size={102} tiltDeg={10} />

        <Interactive.Div
          name="Finale Brand Wordmark"
          style={{
            fontSize: 102,
            fontWeight: 800,
            color: CAPITALK_COLORS.ink,
            lineHeight: 0.95,
            letterSpacing: -4,
          }}
        >
          {brandName}
        </Interactive.Div>

        <div
          style={{
            fontSize: 32,
            fontWeight: 500,
            color: CAPITALK_COLORS.muted,
            maxWidth: 740,
          }}
        >
          {tagline}
        </div>

        {/* Ghost CTA Pill with Embedded Sky Pop Arrow */}
        <div
          style={{
            marginTop: 10,
            display: "inline-flex",
            alignItems: "center",
            gap: 22,
            padding: "14px 16px 14px 36px",
            borderRadius: 999,
            backgroundColor: CAPITALK_COLORS.white,
            border: "3px solid #2c2e2a",
            fontSize: 32,
            fontWeight: 700,
            color: CAPITALK_COLORS.ink,
            transform: `scale(${ctaSpring})`,
          }}
        >
          <span>{ctaText}</span>
          <span
            style={{
              width: 58,
              height: 58,
              borderRadius: "50%",
              backgroundColor: CAPITALK_COLORS.sky,
              border: "2.5px solid #2c2e2a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none">
              <path
                d="M5 12H19M19 12L13 6M19 12L13 18"
                stroke={CAPITALK_COLORS.ink}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>

        <div
          style={{
            marginTop: 8,
            fontSize: 22,
            fontWeight: 600,
            color: CAPITALK_COLORS.maroon,
          }}
        >
          1-on-1 Chat · Freedom Wall · Music Wall · Campus Games
        </div>
      </div>
    </AbsoluteFill>
  );
};
