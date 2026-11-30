import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";
import { PaperStudentGreen, PaperStudentSky } from "../PaperCutGraphics";
import { CAPITALK_COLORS, FONT_INTER } from "../theme";

const COLLEGES = ["CCS", "Engineering", "Nursing", "CAS"] as const;

export const Scene2MatchConcept: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Slot spin before locking onto CCS at frame 38
  const locked = frame >= 38;
  const activeColIdx = locked
    ? 0
    : Math.floor(interpolate(frame, [6, 38], [0, 7], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })) %
      COLLEGES.length;

  const cardSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 16, stiffness: 140 },
  });

  const matchPillSpring = spring({
    frame: Math.max(0, frame - 38),
    fps,
    config: { damping: 12, stiffness: 200 },
  });

  const bubble1Scale = spring({
    frame: Math.max(0, frame - 68),
    fps,
    config: { damping: 13, stiffness: 190 },
  });

  const bubble2Scale = spring({
    frame: Math.max(0, frame - 98),
    fps,
    config: { damping: 13, stiffness: 190 },
  });

  const typingVisible = frame >= 48 && frame < 68;
  const dotOffset = (idx: number) => Math.sin(frame * 0.45 + idx * 1.1) * 5;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: CAPITALK_COLORS.cream,
        fontFamily: FONT_INTER,
        padding: "88px 80px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* FUN SFX for college slot ticks, match ding, typing & bubble pops */}
      <Sequence from={12} durationInFrames={12} layout="none">
        <Audio src={staticFile("sfx/pop.wav")} volume={0.45} />
      </Sequence>
      <Sequence from={24} durationInFrames={12} layout="none">
        <Audio src={staticFile("sfx/pop.wav")} volume={0.45} />
      </Sequence>
      <Sequence from={38} durationInFrames={28} layout="none">
        <Audio src={staticFile("sfx/ding.wav")} volume={0.8} />
      </Sequence>
      <Sequence from={46} durationInFrames={30} layout="none">
        <Audio src={staticFile("sfx/typing.wav")} volume={0.65} />
      </Sequence>
      <Sequence from={68} durationInFrames={14} layout="none">
        <Audio src={staticFile("sfx/pop.wav")} volume={0.75} />
      </Sequence>
      <Sequence from={98} durationInFrames={14} layout="none">
        <Audio src={staticFile("sfx/pop.wav")} volume={0.8} />
      </Sequence>

      {/* Top Concept Header */}
      <div style={{ opacity: headerOpacity }}>
        <div
          style={{
            display: "inline-block",
            padding: "10px 24px",
            borderRadius: 999,
            backgroundColor: CAPITALK_COLORS.grass,
            border: "2.5px solid #2c2e2a",
            fontSize: 22,
            fontWeight: 700,
            color: CAPITALK_COLORS.ink,
            letterSpacing: "0.05em",
            marginBottom: 16,
          }}
        >
          THE CONCEPT · 1-ON-1 CHAT
        </div>

        <Interactive.Div
          name="Match Headline"
          style={{
            fontSize: 72,
            fontWeight: 800,
            color: CAPITALK_COLORS.ink,
            lineHeight: 1.04,
            letterSpacing: -2.8,
          }}
        >
          Pick a college.{" "}
          <span style={{ color: CAPITALK_COLORS.maroon }}>Match live.</span>
        </Interactive.Div>
      </div>

      {/* Department Roulette Chips */}
      <div style={{ display: "flex", gap: 16, justifyContent: "space-between" }}>
        {COLLEGES.map((dept, idx) => {
          const isActive = idx === activeColIdx;
          return (
            <div
              key={dept}
              style={{
                flex: 1,
                height: 62,
                borderRadius: 999,
                backgroundColor: isActive ? CAPITALK_COLORS.sun : CAPITALK_COLORS.white,
                border: `${isActive ? 3.5 : 2.5}px solid #2c2e2a`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 24,
                fontWeight: isActive ? 800 : 600,
                color: CAPITALK_COLORS.ink,
                transform: `scale(${isActive && locked ? 1.05 : 1})`,
              }}
            >
              {dept}
            </div>
          );
        })}
      </div>

      {/* Main Match Card */}
      <div
        style={{
          position: "relative",
          backgroundColor: CAPITALK_COLORS.white,
          borderRadius: 50,
          border: "3px solid #2c2e2a",
          boxShadow: "12px 12px 0px #e0dbce",
          height: 550,
          padding: "36px 42px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          transform: `translateY(${interpolate(cardSpring, [0, 1], [60, 0], {
            easing: Easing.out(Easing.cubic),
          })}px)`,
          opacity: cardSpring,
        }}
      >
        {/* Top Matched Status Pill */}
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div
            style={{
              padding: "12px 32px",
              borderRadius: 999,
              backgroundColor: locked ? CAPITALK_COLORS.grass : CAPITALK_COLORS.sandstone,
              border: "2.5px solid #2c2e2a",
              fontSize: 23,
              fontWeight: 700,
              color: CAPITALK_COLORS.ink,
              transform: `scale(${locked ? matchPillSpring : 1})`,
            }}
          >
            {locked ? "MATCHED WITH CCS · 1.2s" : "FINDING A CAMPUS PARTNER..."}
          </div>
        </div>

        {/* Characters + Chat Bubbles */}
        <div
          style={{
            position: "relative",
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 18px",
          }}
        >
          {/* Left Student */}
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
            {frame >= 68 && (
              <div
                style={{
                  position: "absolute",
                  top: -78,
                  left: 10,
                  whiteSpace: "nowrap",
                  padding: "16px 28px",
                  borderRadius: 999,
                  backgroundColor: CAPITALK_COLORS.cream,
                  border: "2.5px solid #2c2e2a",
                  fontSize: 28,
                  fontWeight: 700,
                  color: CAPITALK_COLORS.ink,
                  transform: `scale(${bubble1Scale})`,
                }}
              >
                Who&apos;s awake for midterms?
              </div>
            )}
            <PaperStudentGreen size={205} waveDeg={Math.sin(frame * 0.22) * 8} />
          </div>

          {/* Center Typing Indicator */}
          {typingVisible && (
            <div
              style={{
                padding: "14px 24px",
                borderRadius: 999,
                backgroundColor: CAPITALK_COLORS.sandstone,
                border: "2px solid #2c2e2a",
                display: "flex",
                gap: 8,
              }}
            >
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    backgroundColor: CAPITALK_COLORS.ink,
                    transform: `translateY(${dotOffset(i)}px)`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Right Student */}
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
            <PaperStudentSky size={235} blink={frame % 60 > 55} />
            {frame >= 98 && (
              <div
                style={{
                  position: "absolute",
                  bottom: -24,
                  right: 8,
                  whiteSpace: "nowrap",
                  padding: "16px 28px",
                  borderRadius: 999,
                  backgroundColor: CAPITALK_COLORS.maroon,
                  border: "2.5px solid #2c2e2a",
                  fontSize: 27,
                  fontWeight: 700,
                  color: CAPITALK_COLORS.white,
                  transform: `scale(${bubble2Scale})`,
                }}
              >
                CCS here! Need coffee lol
              </div>
            )}
          </div>
        </div>

        {/* Bottom Guarantee Strip */}
        <div
          style={{
            textAlign: "center",
            fontSize: 26,
            fontWeight: 600,
            color: CAPITALK_COLORS.muted,
          }}
        >
          Ephemeral memory only · Zero transcripts saved
        </div>
      </div>
    </AbsoluteFill>
  );
};
