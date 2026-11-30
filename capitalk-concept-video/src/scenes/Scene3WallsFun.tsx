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
import { HeartSvg, VinylDiscSvg } from "../PaperCutGraphics";
import { CAPITALK_COLORS, FONT_INTER } from "../theme";

export const Scene3WallsFun: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const leftCardSpring = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 14, stiffness: 160 },
  });

  const rightCardSpring = spring({
    frame: Math.max(0, frame - 22),
    fps,
    config: { damping: 14, stiffness: 160 },
  });

  const likesPop = spring({
    frame: Math.max(0, frame - 40),
    fps,
    config: { damping: 10, stiffness: 260 },
  });

  const likesCount = frame >= 42 ? 128 : 127;
  const vinylAngle = interpolate(frame, [0, 150], [0, 260]);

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
      {/* FUN SFX cues */}
      <Sequence from={6} durationInFrames={16} layout="none">
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.65} />
      </Sequence>
      <Sequence from={26} durationInFrames={46} layout="none">
        <Audio src={staticFile("sfx/wow.wav")} volume={0.75} />
      </Sequence>
      <Sequence from={78} durationInFrames={45} layout="none">
        <Audio src={staticFile("sfx/love.wav")} volume={0.7} />
      </Sequence>

      <div style={{ opacity: headerOpacity }}>
        <div
          style={{
            display: "inline-block",
            padding: "10px 24px",
            borderRadius: 999,
            backgroundColor: CAPITALK_COLORS.sun,
            border: "2.5px solid #2c2e2a",
            fontSize: 22,
            fontWeight: 700,
            color: CAPITALK_COLORS.ink,
            letterSpacing: "0.05em",
            marginBottom: 16,
          }}
        >
          CAMPUS WALLS · CONFESS & DEDICATE
        </div>

        <Interactive.Div
          name="Walls Headline"
          style={{
            fontSize: 72,
            fontWeight: 800,
            color: CAPITALK_COLORS.ink,
            lineHeight: 1.04,
            letterSpacing: -2.8,
          }}
        >
          Spill tea.{" "}
          <span style={{ color: CAPITALK_COLORS.maroon }}>Dedicate songs.</span>
        </Interactive.Div>
      </div>

      {/* 2 Side-by-Side Feature Showcase Cards */}
      <div style={{ display: "flex", gap: 32, height: 630 }}>
        {/* Left: Freedom Wall */}
        <div
          style={{
            flex: 1,
            backgroundColor: CAPITALK_COLORS.white,
            borderRadius: 48,
            border: "3px solid #2c2e2a",
            boxShadow: `10px 12px 0px ${CAPITALK_COLORS.sun}`,
            padding: "30px 28px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            transform: `translateY(${interpolate(leftCardSpring, [0, 1], [80, 0])}px)`,
            opacity: leftCardSpring,
          }}
        >
          <div
            style={{
              alignSelf: "flex-start",
              padding: "10px 22px",
              borderRadius: 999,
              backgroundColor: CAPITALK_COLORS.sun,
              border: "2.5px solid #2c2e2a",
              fontSize: 21,
              fontWeight: 800,
              color: CAPITALK_COLORS.ink,
            }}
          >
            FREEDOM WALL
          </div>

          <div
            style={{
              backgroundColor: CAPITALK_COLORS.cream,
              borderRadius: 32,
              border: "2.5px solid #2c2e2a",
              padding: "30px 26px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ fontSize: 32, fontWeight: 700, color: CAPITALK_COLORS.ink, lineHeight: 1.25 }}>
              &ldquo;To the cutie in Engineering wearing black hoodie...&rdquo;
            </div>
            <div style={{ fontSize: 22, fontWeight: 600, color: CAPITALK_COLORS.maroon }}>
              #CUConfessions · Engineering
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 24px",
                borderRadius: 999,
                backgroundColor: CAPITALK_COLORS.white,
                border: "2.5px solid #2c2e2a",
                fontSize: 26,
                fontWeight: 800,
                color: CAPITALK_COLORS.ink,
                transform: `scale(${frame >= 36 ? 1 + (likesPop - 1) * 0.25 : 1})`,
              }}
            >
              <HeartSvg size={28} />
              <span>{likesCount}</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 600, color: CAPITALK_COLORS.muted }}>
              870+ Notes
            </div>
          </div>
        </div>

        {/* Right: Music Wall */}
        <div
          style={{
            flex: 1,
            backgroundColor: CAPITALK_COLORS.white,
            borderRadius: 48,
            border: "3px solid #2c2e2a",
            boxShadow: `10px 12px 0px ${CAPITALK_COLORS.coral}`,
            padding: "30px 28px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "center",
            transform: `translateY(${interpolate(rightCardSpring, [0, 1], [80, 0])}px)`,
            opacity: rightCardSpring,
          }}
        >
          <div
            style={{
              alignSelf: "flex-start",
              padding: "10px 22px",
              borderRadius: 999,
              backgroundColor: CAPITALK_COLORS.coral,
              border: "2.5px solid #2c2e2a",
              fontSize: 21,
              fontWeight: 800,
              color: CAPITALK_COLORS.ink,
            }}
          >
            MUSIC WALL
          </div>

          <VinylDiscSvg size={220} angleDeg={vinylAngle} />

          <div
            style={{
              width: "100%",
              padding: "16px 20px",
              borderRadius: 999,
              backgroundColor: CAPITALK_COLORS.grass,
              border: "2.5px solid #2c2e2a",
              textAlign: "center",
              fontSize: 24,
              fontWeight: 700,
              color: CAPITALK_COLORS.ink,
            }}
          >
            For my crush in Nursing
          </div>

          <div style={{ fontSize: 22, fontWeight: 600, color: CAPITALK_COLORS.muted }}>
            Synced Previews &amp; Lyrics
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
