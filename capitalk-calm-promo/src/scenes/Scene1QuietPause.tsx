import type React from 'react';
import {
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { CapiCoinEmblem } from '../components/PaperCutMotifs';
import { INTER_FONT } from '../fonts';

const SoftOrbitRing: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <Interactive.Div
      name="Warm orbit halo"
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: 840,
        height: 840,
        marginLeft: -420,
        marginTop: -420,
        borderRadius: '50%',
        border: '3px dashed #e0dbce',
        rotate: interpolate(frame, [0, durationInFrames], ['0deg', '14deg'], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
        opacity: interpolate(frame, [0, 24], [0, 0.9], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    />
  );
};

const CoinHero: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="CapiCoin hero badge"
      style={{
        opacity: interpolate(frame, [0, 0.65 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [0, 0.75 * fps],
          ['0px -28px', '0px 0px'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
        ),
        scale: interpolate(frame, [0, 0.75 * fps], [0.88, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          output: 'perceptual-scale',
        }),
      }}
    >
      <CapiCoinEmblem size={152} />
    </Interactive.Div>
  );
};

const QuietBadge: React.FC<{ readonly label: string }> = ({ label }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Campus badge"
      style={{
        backgroundColor: '#8ed462',
        border: '3px solid #2c2e2a',
        borderRadius: 50,
        padding: '12px 32px',
        fontSize: 24,
        fontWeight: 600,
        letterSpacing: '0.06em',
        color: '#2c2e2a',
        opacity: interpolate(frame, [0.35 * fps, 0.95 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [0.35 * fps, 0.95 * fps],
          ['0px 18px', '0px 0px'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
        ),
      }}
    >
      {label}
    </Interactive.Div>
  );
};

const QuietHeadline: React.FC<{
  readonly lineOne: string;
  readonly lineTwo: string;
}> = ({ lineOne, lineTwo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      <Interactive.Div
        name="Headline line 1"
        style={{
          fontSize: 88,
          fontWeight: 600,
          lineHeight: 1.04,
          letterSpacing: '-3.4px',
          color: '#2c2e2a',
          opacity: interpolate(frame, [0.55 * fps, 1.2 * fps], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          }),
          translate: interpolate(
            frame,
            [0.55 * fps, 1.2 * fps],
            ['0px 26px', '0px 0px'],
            {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            },
          ),
        }}
      >
        {lineOne}
      </Interactive.Div>
      <Interactive.Div
        name="Headline line 2"
        style={{
          fontSize: 88,
          fontWeight: 600,
          lineHeight: 1.04,
          letterSpacing: '-3.4px',
          color: '#701a31',
          opacity: interpolate(frame, [0.75 * fps, 1.45 * fps], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          }),
          translate: interpolate(
            frame,
            [0.75 * fps, 1.45 * fps],
            ['0px 26px', '0px 0px'],
            {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            },
          ),
        }}
      >
        {lineTwo}
      </Interactive.Div>
    </div>
  );
};

const QuietSubtext: React.FC<{ readonly subtitle: string }> = ({ subtitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Opening subtext"
      style={{
        fontSize: 44,
        fontWeight: 400,
        lineHeight: 1.32,
        color: '#80827f',
        textAlign: 'center',
        maxWidth: 780,
        opacity: interpolate(frame, [1.15 * fps, 1.85 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [1.15 * fps, 1.85 * fps],
          ['0px 20px', '0px 0px'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
        ),
      }}
    >
      {subtitle}
    </Interactive.Div>
  );
};

const Scene1QuietPauseInner: React.FC<{
  readonly badgeLabel: string;
  readonly lineOne: string;
  readonly lineTwo: string;
  readonly subtitle: string;
}> = ({ badgeLabel, lineOne, lineTwo, subtitle }) => {
  return (
    <>
      <div
        style={{
          fontFamily: INTER_FONT,
          position: 'relative',
          width: '100%',
          height: '100%',
          padding: '104px 88px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 32,
        }}
      >
        <SoftOrbitRing />
        <CoinHero />
        <QuietBadge label={badgeLabel} />
        <QuietHeadline lineOne={lineOne} lineTwo={lineTwo} />
        <QuietSubtext subtitle={subtitle} />
      </div>
    </>
  );
};

export const Scene1QuietPause = Interactive.create({
  Component: Scene1QuietPauseInner,
  layout: 'absolute-fill',
  schema: {
    ...Interactive.backgroundSchema,
    badgeLabel: {
      type: 'string',
      default: 'CAPITOL UNIVERSITY · SAFE SPACE',
      description: 'Top badge',
    },
    lineOne: {
      type: 'string',
      default: 'A quieter corner',
      description: 'Headline line 1',
    },
    lineTwo: {
      type: 'string',
      default: 'of campus.',
      description: 'Headline line 2',
    },
    subtitle: {
      type: 'string',
      default: 'No logins. Just real students listening.',
      description: 'Subheadline',
    },
  },
});
