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
import { CapiCoinSvg } from "../PaperCutGraphics";
import { CAPITALK_COLORS, FONT_INTER } from "../theme";

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const flipFrame = 42;
  const burstScale = interpolate(frame, [flipFrame, flipFrame + 14], [0, 1.85], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const nightOpacity = interpolate(frame, [0, 10, flipFrame - 2, flipFrame + 6], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const coinSpring = spring({
    frame: Math.max(0, frame - (flipFrame + 4)),
    fps,
    config: { damping: 12, stiffness: 180 },
  });

  const headlineOpacity = interpolate(frame, [flipFrame + 10, flipFrame + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const headlineY = interpolate(frame, [flipFrame + 10, flipFrame + 24], [38, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const subOpacity = interpolate(frame, [flipFrame + 22, flipFrame + 36], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const pulseScale = 1 + 0.08 * Math.sin(frame * 0.25);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: CAPITALK_COLORS.ink,
        fontFamily: FONT_INTER,
        overflow: "hidden",
      }}
    >
      {/* FUN SFX cues */}
      <Sequence from={2} durationInFrames={42} layout="none">
        <Audio src={staticFile("sfx/cricket.wav")} volume={0.6} />
      </Sequence>
      <Sequence from={39} durationInFrames={16} layout="none">
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.75} />
      </Sequence>
      <Sequence from={46} durationInFrames={32} layout="none">
        <Audio src={staticFile("sfx/ding.wav")} volume={0.85} />
      </Sequence>

      {/* Part A: Quiet late-night boring scroll hook */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: "100px 84px",
          opacity: nightOpacity,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 28,
            textAlign: "center",
          }}
        >
          <div
            style={{
              padding: "12px 28px",
              borderRadius: 999,
              backgroundColor: "#3a3d38",
              border: "2px solid #52554f",
              color: CAPITALK_COLORS.sandstone,
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: "0.06em",
            }}
          >
            11:42 PM · CAPITOL CAMPUS
          </div>
          <Interactive.Div
            name="Night Hook Title"
            style={{
              fontSize: 88,
              fontWeight: 800,
              color: CAPITALK_COLORS.cream,
              lineHeight: 1.05,
              letterSpacing: -3,
              maxWidth: 820,
            }}
          >
            Bored scrolling alone at night?
          </Interactive.Div>
          <div
            style={{
              fontSize: 38,
              fontWeight: 500,
              color: CAPITALK_COLORS.muted,
            }}
          >
            *crickets chirping*
          </div>
        </div>
      </AbsoluteFill>

      {/* Part B: Circular Cream Paper Burst Reveal */}
      {frame >= flipFrame && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 1100,
            height: 1100,
            borderRadius: "50%",
            backgroundColor: CAPITALK_COLORS.cream,
            transform: `translate(-50%, -50%) scale(${burstScale})`,
          }}
        />
      )}

      {frame >= flipFrame + 4 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            padding: "100px 84px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              gap: 26,
            }}
          >
            <div style={{ transform: `scale(${coinSpring})` }}>
              <CapiCoinSvg size={160} tiltDeg={10} />
            </div>

            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 30px",
                borderRadius: 999,
                backgroundColor: CAPITALK_COLORS.grass,
                border: "3px solid #2c2e2a",
                fontSize: 24,
                fontWeight: 700,
                color: CAPITALK_COLORS.ink,
                letterSpacing: "0.05em",
                opacity: headlineOpacity,
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: CAPITALK_COLORS.maroon,
                  transform: `scale(${pulseScale})`,
                }}
              />
              CAPITOL UNIVERSITY
            </div>

            <Interactive.Div
              name="Meet CapiTalk Headline"
              style={{
                fontSize: 108,
                fontWeight: 800,
                color: CAPITALK_COLORS.ink,
                lineHeight: 0.98,
                letterSpacing: -4.2,
                opacity: headlineOpacity,
                translate: `0px ${headlineY}px`,
              }}
            >
              Meet{" "}
              <span style={{ color: CAPITALK_COLORS.maroon }}>CapiTalk.</span>
            </Interactive.Div>

            <div
              style={{
                fontSize: 40,
                fontWeight: 500,
                color: CAPITALK_COLORS.muted,
                maxWidth: 820,
                lineHeight: 1.3,
                opacity: subOpacity,
              }}
            >
              Anonymous chat, confessions, music & games for CU Stallions.
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
