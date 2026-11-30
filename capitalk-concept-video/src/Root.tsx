import { Composition, Folder } from "remotion";
import { z } from "zod";
import { CapiTalkConceptVideo } from "./CapiTalkConceptVideo";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2MatchConcept } from "./scenes/Scene2MatchConcept";
import { Scene3WallsFun } from "./scenes/Scene3WallsFun";
import { Scene4GamesAndLoudspeaker } from "./scenes/Scene4GamesAndLoudspeaker";
import { Scene5ConceptFinale } from "./scenes/Scene5ConceptFinale";
import { SCENE_DURATIONS, TOTAL_DURATION_FRAMES } from "./theme";

const conceptSchema = z.object({
  brandName: z.string(),
  tagline: z.string(),
  ctaText: z.string(),
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CapiTalkConceptFun"
        component={CapiTalkConceptVideo}
        durationInFrames={TOTAL_DURATION_FRAMES}
        fps={30}
        width={1080}
        height={1080}
        schema={conceptSchema}
        defaultProps={{
          brandName: "CapiTalk",
          tagline: "Your Anonymous Capitol University Playground",
          ctaText: "Start Matching Now",
        }}
      />

      <Folder name="Scenes">
        <Composition
          id="Scene1Hook"
          component={Scene1Hook}
          durationInFrames={SCENE_DURATIONS.hook}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="Scene2MatchConcept"
          component={Scene2MatchConcept}
          durationInFrames={SCENE_DURATIONS.match}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="Scene3WallsFun"
          component={Scene3WallsFun}
          durationInFrames={SCENE_DURATIONS.walls}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="Scene4GamesAndLoudspeaker"
          component={Scene4GamesAndLoudspeaker}
          durationInFrames={SCENE_DURATIONS.gamesAndLoudspeaker}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="Scene5ConceptFinale"
          component={Scene5ConceptFinale}
          durationInFrames={SCENE_DURATIONS.finale}
          fps={30}
          width={1080}
          height={1080}
          defaultProps={{
            brandName: "CapiTalk",
            tagline: "Your Anonymous Capitol University Playground",
            ctaText: "Start Matching Now",
          }}
        />
      </Folder>
    </>
  );
};
