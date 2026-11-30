import type React from 'react';
import { Audio } from '@remotion/media';
import { springTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { staticFile, Track } from 'remotion';
import { Scene1QuietPause } from './scenes/Scene1QuietPause';
import { Scene2SafeTalk } from './scenes/Scene2SafeTalk';
import { Scene3WallsHarmony } from './scenes/Scene3WallsHarmony';
import { Scene4PrivacyShelter } from './scenes/Scene4PrivacyShelter';
import { Scene5WarmFinale } from './scenes/Scene5WarmFinale';

export type CapiTalkCalmPromoProps = {
  readonly brandName: string;
  readonly tagline: string;
  readonly ctaText: string;
};

export const CapiTalkCalmPromo: React.FC<CapiTalkCalmPromoProps> = ({
  brandName,
  tagline,
  ctaText,
}) => {
  return (
    <>
      <Track name="Calm Theme">
        <Audio
          name="Calm Campus Theme"
          src={staticFile('music/capitalk-calm-theme.wav')}
          durationInFrames={720}
          volume={1.15}
        />
      </Track>

      <TransitionSeries>
        <TransitionSeries.Sequence name="Quiet Pause" durationInFrames={135}>
          <Scene1QuietPause
            name="Opening quiet space"
            badgeLabel="CAPITOL UNIVERSITY · SAFE SPACE"
            lineOne="A quieter corner"
            lineTwo="of campus."
            subtitle="No logins. Just real students listening."
            style={{ backgroundColor: '#f5f1e4' }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={springTiming({
            config: { damping: 200 },
            durationInFrames: 15,
          })}
        />

        <TransitionSeries.Sequence name="Talk Openly" durationInFrames={195}>
          <Scene2SafeTalk
            name="Anonymous 1-on-1 match"
            title="Talk openly."
            subtitle="Anonymous 1-on-1 match across CU colleges."
            promptBubble="Long study night?"
            replyBubble="Take a breather. We got this."
            style={{ backgroundColor: '#f5f1e4' }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: 'from-right' })}
          timing={springTiming({
            config: { damping: 200 },
            durationInFrames: 15,
          })}
        />

        <TransitionSeries.Sequence
          name="Notes and Songs"
          durationInFrames={195}
        >
          <Scene3WallsHarmony
            name="Freedom and Music Walls"
            title="Notes & late tracks."
            confessionQuote='"To anyone stressed tonight: breathe. You got this."'
            trackLabel="Dedicate a Song"
            subtitle="Vent gently or share a comfort song."
            style={{ backgroundColor: '#f5f1e4' }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={springTiming({
            config: { damping: 200 },
            durationInFrames: 15,
          })}
        />

        <TransitionSeries.Sequence name="Privacy Shelter" durationInFrames={135}>
          <Scene4PrivacyShelter
            name="Privacy guarantee"
            kicker="PRIVACY BY DESIGN"
            lineOne="No Student IDs."
            lineTwo="No Logins."
            description="Keep connections only when you both choose to."
            style={{ backgroundColor: '#f5f1e4' }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={springTiming({
            config: { damping: 200 },
            durationInFrames: 15,
          })}
        />

        <TransitionSeries.Sequence name="Warm Finale" durationInFrames={120}>
          <Scene5WarmFinale
            name="Finale CTA card"
            brandName={brandName}
            tagline={tagline}
            ctaText={ctaText}
            style={{ backgroundColor: '#f5f1e4' }}
          />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </>
  );
};
