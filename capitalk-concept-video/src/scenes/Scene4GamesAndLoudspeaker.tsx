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
import { FlameSvg, HeartSvg } from "../PaperCutGraphics";
import { CAPITALK_COLORS, FONT_INTER } from "../theme";

// 4x4 Connect-4 grid where dropping (row 0, col 3) Coral completes a diagonal 4-in-a-row!
const BASE_GRID: readonly (readonly (0 | 1 | 2)[])[] = [
  [0, 0, 0, 0],
  [0, 2, 1, 2],
  [2, 1, 2, 1],
  [1, 2, 1, 2],
];

export const Scene4GamesAndLoudspeaker: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerOpacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const gameCardSpring = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 14, stiffness: 160 },
  });

  const chipDropY = interpolate(frame, [20, 36], [-90, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const won = frame >= 38;
  const winBadgeScale = spring({
    frame: Math.max(0, frame - 38),
    fps,
    config: { damping: 11, stiffness: 210 },
  });

  const loudspeakerSpring = spring({
    frame: Math.max(0, frame - 56),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const fireCount = 86 + (frame >= 82 ? 1 : 0) + (frame >= 102 ? 1 : 0);
  const heartCount = 63 + (frame >= 92 ? 1 : 0);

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
      <Sequence from={18} durationInFrames={14} layout="none">
        <Audio src={staticFile("sfx/pop.wav")} volume={0.75} />
      </Sequence>
      <Sequence from={38} durationInFrames={58} layout="none">
        <Audio src={staticFile("sfx/fanfare.wav")} volume={0.75} />
      </Sequence>
      <Sequence from={58} durationInFrames={32} layout="none">
        <Audio src={staticFile("sfx/boom.wav")} volume={0.7} />
      </Sequence>
      <Sequence from={70} durationInFrames={72} layout="none">
        <Audio src={staticFile("sfx/cheer.wav")} volume={0.62} />
      </Sequence>

      <div style={{ opacity: headerOpacity }}>
        <div
          style={{
            display: "inline-block",
            padding: "10px 24px",
            borderRadius: 999,
            backgroundColor: CAPITALK_COLORS.sky,
            border: "2.5px solid #2c2e2a",
            fontSize: 22,
            fontWeight: 700,
            color: CAPITALK_COLORS.ink,
            letterSpacing: "0.05em",
            marginBottom: 16,
          }}
        >
          THE FUN · GAMES &amp; LOUDSPEAKER
        </div>

        <Interactive.Div
          name="Games & Broadcast Headline"
          style={{
            fontSize: 64,
            fontWeight: 800,
            color: CAPITALK_COLORS.ink,
            lineHeight: 1.06,
            letterSpacing: -2.4,
          }}
        >
          Play mid-chat.{" "}
          <span style={{ color: CAPITALK_COLORS.maroon, whiteSpace: "nowrap" }}>Go campus-wide.</span>
        </Interactive.Div>
      </div>

      {/* Top Interactive Games Strip */}
      <div
        style={{
          backgroundColor: CAPITALK_COLORS.white,
          borderRadius: 46,
          border: "3px solid #2c2e2a",
          boxShadow: `10px 10px 0px ${CAPITALK_COLORS.sky}`,
          padding: "28px 34px",
          display: "flex",
          alignItems: "center",
          gap: 36,
          transform: `translateY(${interpolate(gameCardSpring, [0, 1], [60, 0])}px)`,
          opacity: gameCardSpring,
        }}
      >
        {/* 4x4 Connect 4 Board */}
        <div
          style={{
            backgroundColor: CAPITALK_COLORS.maroon,
            borderRadius: 28,
            border: "3px solid #2c2e2a",
            padding: 14,
            display: "grid",
            gridTemplateColumns: "repeat(4, 46px)",
            gap: 10,
          }}
        >
          {BASE_GRID.map((row, r) =>
            row.map((val, c) => {
              const isDropTarget = r === 0 && c === 3;
              const isWinCell = r + c === 3 && won;
              const bg =
                isDropTarget && frame >= 20
                  ? CAPITALK_COLORS.coral
                  : val === 1
                    ? CAPITALK_COLORS.coral
                    : val === 2
                      ? CAPITALK_COLORS.sun
                      : CAPITALK_COLORS.cream;
              return (
                <div
                  key={`${r}-${c}`}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: "50%",
                    backgroundColor: bg,
                    border: `${isWinCell ? 4 : 2.5}px solid ${isWinCell ? CAPITALK_COLORS.white : CAPITALK_COLORS.ink}`,
                    transform: isDropTarget && frame >= 20 ? `translateY(${chipDropY}px)` : undefined,
                  }}
                />
              );
            }),
          )}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 38, fontWeight: 800, color: CAPITALK_COLORS.ink, lineHeight: 1.1 }}>
            2-Player Campus Games
          </div>
          <div style={{ fontSize: 26, fontWeight: 500, color: CAPITALK_COLORS.muted }}>
            Connect 4 · Tic-Tac-Toe · Rock Paper Scissors
          </div>
          <div
            style={{
              alignSelf: "flex-start",
              padding: "10px 26px",
              borderRadius: 999,
              backgroundColor: won ? CAPITALK_COLORS.grass : CAPITALK_COLORS.sandstone,
              border: "2.5px solid #2c2e2a",
              fontSize: 22,
              fontWeight: 800,
              color: CAPITALK_COLORS.ink,
              transform: `scale(${won ? winBadgeScale : 1})`,
            }}
          >
            {won ? "4 IN A ROW! YOU WIN!" : "YOUR TURN TO DROP..."}
          </div>
        </div>
      </div>

      {/* Bottom Maroon Campus Loudspeaker Card */}
      <div
        style={{
          backgroundColor: CAPITALK_COLORS.maroon,
          borderRadius: 46,
          border: "3px solid #2c2e2a",
          boxShadow: `10px 12px 0px ${CAPITALK_COLORS.sun}`,
          padding: "32px 38px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          transform: `translateY(${interpolate(loudspeakerSpring, [0, 1], [80, 0])}px)`,
          opacity: loudspeakerSpring,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.16)",
              fontSize: 19,
              fontWeight: 800,
              color: CAPITALK_COLORS.white,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                backgroundColor: CAPITALK_COLORS.coral,
              }}
            />
            LIVE
          </div>
          <div style={{ fontSize: 22, fontWeight: 500, color: "rgba(255,255,255,0.86)" }}>
            College of Computer Studies · @CapiOwl
          </div>
        </div>

        <Interactive.Div
          name="Loudspeaker Shoutout"
          style={{
            fontSize: 42,
            fontWeight: 800,
            color: CAPITALK_COLORS.white,
            lineHeight: 1.15,
            letterSpacing: -1,
          }}
        >
          &ldquo;GOOD LUCK SA MIDTERMS, STALLIONS! PADAYON!&rdquo;
        </Interactive.Div>

        {/* Clean borderless reaction strip */}
        <div
          style={{
            alignSelf: "flex-start",
            display: "inline-flex",
            alignItems: "center",
            gap: 24,
            padding: "10px 24px",
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.14)",
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, color: CAPITALK_COLORS.white, fontSize: 24, fontWeight: 700 }}>
            <FlameSvg size={26} />
            <span>{fireCount}</span>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, color: CAPITALK_COLORS.white, fontSize: 24, fontWeight: 700 }}>
            <HeartSvg size={24} />
            <span>{heartCount}</span>
          </div>
          <div
            style={{
              padding: "4px 16px",
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.2)",
              color: CAPITALK_COLORS.white,
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            00:29
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
