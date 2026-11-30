import type React from 'react';
import {
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { HeartIcon, SpinningVinyl } from '../components/PaperCutMotifs';
import { INTER_FONT } from '../fonts';

const Scene3Heading: React.FC<{ readonly title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Walls heading"
      style={{
        fontSize: 86,
        fontWeight: 600,
        lineHeight: 1.05,
        letterSpacing: '-3.4px',
        color: '#2c2e2a',
        opacity: interpolate(frame, [0, 0.7 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(frame, [0, 0.7 * fps], ['0px 24px', '0px 0px'], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
      }}
    >
      {title}
    </Interactive.Div>
  );
};

const FreedomWallCard: React.FC<{ readonly confessionQuote: string }> = ({
  confessionQuote,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const likeCount = frame >= 2.6 * fps ? 49 : 48;

  return (
    <Interactive.Div
      name="Freedom Wall card"
      style={{
        position: 'relative',
        flex: 1,
        height: 530,
        opacity: interpolate(frame, [0.2 * fps, 0.9 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [0.2 * fps, 0.9 * fps],
          ['0px 34px', '0px 0px'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
        ),
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          translate: '8px 10px',
          backgroundColor: '#f5e211',
          border: '3px solid #2c2e2a',
          borderRadius: 50,
        }}
      />
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          backgroundColor: '#ffffff',
          border: '3px solid #2c2e2a',
          borderRadius: 50,
          padding: '28px 26px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            width: '100%',
            padding: '12px 0',
            textAlign: 'center',
            borderRadius: 50,
            backgroundColor: '#f5e211',
            border: '2.5px solid #2c2e2a',
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.04em',
            color: '#2c2e2a',
          }}
        >
          FREEDOM WALL
        </div>

        <div
          style={{
            width: '100%',
            backgroundColor: '#f5f1e4',
            border: '2.5px solid #2c2e2a',
            borderRadius: 34,
            padding: '28px 24px',
            boxSizing: 'border-box',
            fontSize: 32,
            fontWeight: 500,
            lineHeight: 1.32,
            color: '#2c2e2a',
            textAlign: 'center',
          }}
        >
          {confessionQuote}
        </div>

        <Interactive.Div
          name="Like counter pill"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            backgroundColor: '#ffffff',
            border: '2.5px solid #2c2e2a',
            borderRadius: 50,
            padding: '12px 26px',
            fontSize: 26,
            fontWeight: 600,
            color: '#2c2e2a',
            scale: interpolate(
              frame,
              [2.4 * fps, 2.65 * fps, 3.1 * fps],
              [1, 1.08, 1],
              {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.bezier(0.22, 1, 0.36, 1),
                output: 'perceptual-scale',
              },
            ),
          }}
        >
          <HeartIcon size={28} fill="#ff705d" />
          <span>{likeCount} Likes</span>
        </Interactive.Div>
      </div>
    </Interactive.Div>
  );
};

const MusicWallCard: React.FC<{ readonly trackLabel: string }> = ({
  trackLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Music Wall card"
      style={{
        position: 'relative',
        flex: 1,
        height: 530,
        opacity: interpolate(frame, [0.45 * fps, 1.15 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [0.45 * fps, 1.15 * fps],
          ['0px 34px', '0px 0px'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
        ),
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          translate: '8px 10px',
          backgroundColor: '#ff705d',
          border: '3px solid #2c2e2a',
          borderRadius: 50,
        }}
      />
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          backgroundColor: '#ffffff',
          border: '3px solid #2c2e2a',
          borderRadius: 50,
          padding: '28px 26px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            width: '100%',
            padding: '12px 0',
            textAlign: 'center',
            borderRadius: 50,
            backgroundColor: '#ff705d',
            border: '2.5px solid #2c2e2a',
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.04em',
            color: '#2c2e2a',
          }}
        >
          MUSIC WALL
        </div>

        <SpinningVinyl size={210} />

        <div
          style={{
            backgroundColor: '#8ed462',
            border: '2.5px solid #2c2e2a',
            borderRadius: 50,
            padding: '12px 28px',
            fontSize: 26,
            fontWeight: 600,
            color: '#2c2e2a',
          }}
        >
          {trackLabel}
        </div>
      </div>
    </Interactive.Div>
  );
};

const Scene3WallsHarmonyInner: React.FC<{
  readonly title: string;
  readonly confessionQuote: string;
  readonly trackLabel: string;
  readonly subtitle: string;
}> = ({ title, confessionQuote, trackLabel, subtitle }) => {
  return (
    <>
      <div
        style={{
          fontFamily: INTER_FONT,
          width: '100%',
          height: '100%',
          padding: '104px 88px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 32,
        }}
      >
        <Scene3Heading title={title} />
        <div style={{ display: 'flex', gap: 32, width: '100%' }}>
          <FreedomWallCard confessionQuote={confessionQuote} />
          <MusicWallCard trackLabel={trackLabel} />
        </div>
        <Interactive.Div
          name="Walls caption"
          style={{
            fontSize: 44,
            fontWeight: 400,
            color: '#80827f',
            textAlign: 'center',
          }}
        >
          {subtitle}
        </Interactive.Div>
      </div>
    </>
  );
};

export const Scene3WallsHarmony = Interactive.create({
  Component: Scene3WallsHarmonyInner,
  layout: 'absolute-fill',
  schema: {
    ...Interactive.backgroundSchema,
    title: {
      type: 'string',
      default: 'Notes & late tracks.',
      description: 'Walls headline',
    },
    confessionQuote: {
      type: 'string',
      default: '"To anyone stressed tonight: breathe. You got this."',
      description: 'Freedom wall quote',
    },
    trackLabel: {
      type: 'string',
      default: 'Dedicate a Song',
      description: 'Music badge label',
    },
    subtitle: {
      type: 'string',
      default: 'Vent gently or share a comfort song.',
      description: 'Bottom supporting text',
    },
  },
});
