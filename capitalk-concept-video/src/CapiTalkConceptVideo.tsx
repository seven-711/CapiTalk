import React from "react";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { AbsoluteFill, Loop, Sequence, staticFile, Track, useVideoConfig } from "remotion";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2MatchConcept } from "./scenes/Scene2MatchConcept";
import { Scene3WallsFun } from "./scenes/Scene3WallsFun";
import { Scene4GamesAndLoudspeaker } from "./scenes/Scene4GamesAndLoudspeaker";
import { Scene5ConceptFinale } from "./scenes/Scene5ConceptFinale";
import { CAPITALK_COLORS, SCENE_DURATIONS } from "./theme";

export type CapiTalkConceptProps = {
  readonly brandName: string;
  readonly tagline: string;
  readonly ctaText: string;
};

export const CapiTalkConceptVideo: React.FC<CapiTalkConceptProps> = ({
  brandName,
  tagline,
  ctaText,
}) => {
  const { fps } = useVideoConfig();
  const transitionTiming = linearTiming({ durationInFrames: SCENE_DURATIONS.transitionFrames });

  // Bed runs under the concept & fun body (Scene 2..4), fading before the finale settle
  const bedStartFrame = SCENE_DURATIONS.hook - SCENE_DURATIONS.transitionFrames;
  const bedDurationFrames =
    SCENE_DURATIONS.match +
    SCENE_DURATIONS.walls +
    SCENE_DURATIONS.gamesAndLoudspeaker -
    SCENE_DURATIONS.transitionFrames * 2;

  return (
    <AbsoluteFill style={{ backgroundColor: CAPITALK_COLORS.cream }}>
      <Track name="Background Groove">
        <Sequence from={bedStartFrame} durationInFrames={bedDurationFrames} layout="none">
          <Loop durationInFrames={Math.round(4.9 * fps)}>
            <Audio src={staticFile("sfx/music-bed.wav")} volume={0.28} />
          </Loop>
        </Sequence>
      </Track>

      <Track name="Transition Whooshes">
        <Sequence
          from={SCENE_DURATIONS.hook + SCENE_DURATIONS.match - SCENE_DURATIONS.transitionFrames * 2 - 4}
          durationInFrames={16}
          layout="none"
        >
          <Audio src={staticFile("sfx/whoosh.wav")} volume={0.45} />
        </Sequence>
        <Sequence
          from={
            SCENE_DURATIONS.hook +
            SCENE_DURATIONS.match +
            SCENE_DURATIONS.walls -
            SCENE_DURATIONS.transitionFrames * 3 -
            4
          }
          durationInFrames={16}
          layout="none"
        >
          <Audio src={staticFile("sfx/whoosh.wav")} volume={0.45} />
        </Sequence>
      </Track>

      <TransitionSeries>
        <TransitionSeries.Sequence name="Hook" durationInFrames={SCENE_DURATIONS.hook}>
          <Scene1Hook />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence name="Match Concept" durationInFrames={SCENE_DURATIONS.match}>
          <Scene2MatchConcept />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-bottom" })}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence name="Walls Fun" durationInFrames={SCENE_DURATIONS.walls}>
          <Scene3WallsFun />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-left" })}
          timing={transitionTiming}
        />

        <TransitionSeries.Sequence
          name="Games & Loudspeaker"
          durationInFrames={SCENE_DURATIONS.gamesAndLoudspeaker}
        >
          <Scene4GamesAndLoudspeaker />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition presentation={fade()} timing={transitionTiming} />

        <TransitionSeries.Sequence name="Finale" durationInFrames={SCENE_DURATIONS.finale}>
          <Scene5ConceptFinale brandName={brandName} tagline={tagline} ctaText={ctaText} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
