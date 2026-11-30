import { Composition, Folder } from 'remotion';
import { z } from 'zod';
import { CapiTalkCalmPromo } from './CapiTalkCalmPromo';
import { Scene1QuietPause } from './scenes/Scene1QuietPause';
import { Scene2SafeTalk } from './scenes/Scene2SafeTalk';
import { Scene3WallsHarmony } from './scenes/Scene3WallsHarmony';
import { Scene4PrivacyShelter } from './scenes/Scene4PrivacyShelter';
import { Scene5WarmFinale } from './scenes/Scene5WarmFinale';

const calmPromoSchema = z.object({
  brandName: z.string(),
  tagline: z.string(),
  ctaText: z.string(),
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CapiTalkCalmPromo"
        component={CapiTalkCalmPromo}
        durationInFrames={720}
        fps={30}
        width={1080}
        height={1080}
        schema={calmPromoSchema}
        defaultProps={{
          brandName: 'CapiTalk',
          tagline: "Capitol University's Anonymous Space",
          ctaText: 'Start Matching',
        }}
      />

      <Folder name="Scenes">
        <Composition
          id="Scene1QuietPause"
          component={Scene1QuietPause}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1080}
          defaultProps={{
            badgeLabel: 'CAPITOL UNIVERSITY · SAFE SPACE',
            lineOne: 'A quieter corner',
            lineTwo: 'of campus.',
            subtitle: 'No logins. Just real students listening.',
            style: { backgroundColor: '#f5f1e4' },
          }}
        />
        <Composition
          id="Scene2SafeTalk"
          component={Scene2SafeTalk}
          durationInFrames={195}
          fps={30}
          width={1080}
          height={1080}
          defaultProps={{
            title: 'Talk openly.',
            subtitle: 'Anonymous 1-on-1 match across CU colleges.',
            promptBubble: 'Long study night?',
            replyBubble: 'Take a breather. We got this.',
            style: { backgroundColor: '#f5f1e4' },
          }}
        />
        <Composition
          id="Scene3WallsHarmony"
          component={Scene3WallsHarmony}
          durationInFrames={195}
          fps={30}
          width={1080}
          height={1080}
          defaultProps={{
            title: 'Notes & late tracks.',
            confessionQuote:
              '"To anyone stressed tonight: breathe. You got this."',
            trackLabel: 'Dedicate a Song',
            subtitle: 'Vent gently or share a comfort song.',
            style: { backgroundColor: '#f5f1e4' },
          }}
        />
        <Composition
          id="Scene4PrivacyShelter"
          component={Scene4PrivacyShelter}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1080}
          defaultProps={{
            kicker: 'PRIVACY BY DESIGN',
            lineOne: 'No Student IDs.',
            lineTwo: 'No Logins.',
            description: 'Keep connections only when you both choose to.',
            style: { backgroundColor: '#f5f1e4' },
          }}
        />
        <Composition
          id="Scene5WarmFinale"
          component={Scene5WarmFinale}
          durationInFrames={120}
          fps={30}
          width={1080}
          height={1080}
          defaultProps={{
            brandName: 'CapiTalk',
            tagline: "Capitol University's Anonymous Space",
            ctaText: 'Start Matching',
            style: { backgroundColor: '#f5f1e4' },
          }}
        />
      </Folder>
    </>
  );
};
