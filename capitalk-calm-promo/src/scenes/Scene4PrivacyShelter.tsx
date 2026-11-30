import type React from 'react';
import {
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { ShieldCheckEmblem } from '../components/PaperCutMotifs';
import { INTER_FONT } from '../fonts';

const SanctuaryShield: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Shield icon"
      style={{
        opacity: interpolate(frame, [0.15 * fps, 0.85 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        scale: interpolate(frame, [0.15 * fps, 0.85 * fps], [0.88, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          output: 'perceptual-scale',
        }),
      }}
    >
      <ShieldCheckEmblem size={108} />
    </Interactive.Div>
  );
};

const PrivacyCardBody: React.FC<{
  readonly kicker: string;
  readonly lineOne: string;
  readonly lineTwo: string;
  readonly description: string;
}> = ({ kicker, lineOne, lineTwo, description }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Privacy shelter card"
      style={{
        position: 'relative',
        width: '100%',
        opacity: interpolate(frame, [0, 0.75 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(frame, [0, 0.75 * fps], ['0px 26px', '0px 0px'], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          translate: '12px 12px',
          backgroundColor: '#701a31',
          border: '3px solid #2c2e2a',
          borderRadius: 56,
        }}
      />
      <div
        style={{
          position: 'relative',
          width: '100%',
          backgroundColor: '#e0dbce',
          border: '3px solid #2c2e2a',
          borderRadius: 56,
          padding: '64px 52px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 24,
        }}
      >
        <SanctuaryShield />

        <Interactive.Div
          name="Privacy kicker"
          style={{
            fontSize: 24,
            fontWeight: 600,
            letterSpacing: '0.1em',
            color: '#701a31',
          }}
        >
          {kicker}
        </Interactive.Div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Interactive.Div
            name="Privacy headline 1"
            style={{
              fontSize: 86,
              fontWeight: 600,
              lineHeight: 1.04,
              letterSpacing: '-3.4px',
              color: '#2c2e2a',
            }}
          >
            {lineOne}
          </Interactive.Div>
          <Interactive.Div
            name="Privacy headline 2"
            style={{
              fontSize: 86,
              fontWeight: 600,
              lineHeight: 1.04,
              letterSpacing: '-3.4px',
              color: '#2c2e2a',
            }}
          >
            {lineTwo}
          </Interactive.Div>
        </div>

        <Interactive.Div
          name="Privacy description"
          style={{
            fontSize: 44,
            fontWeight: 400,
            lineHeight: 1.28,
            color: '#2c2e2a',
            maxWidth: 740,
            opacity: interpolate(frame, [0.4 * fps, 1.1 * fps], [0, 0.86], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
          }}
        >
          {description}
        </Interactive.Div>
      </div>
    </Interactive.Div>
  );
};

const Scene4PrivacyShelterInner: React.FC<{
  readonly kicker: string;
  readonly lineOne: string;
  readonly lineTwo: string;
  readonly description: string;
}> = ({ kicker, lineOne, lineTwo, description }) => {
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
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <PrivacyCardBody
          kicker={kicker}
          lineOne={lineOne}
          lineTwo={lineTwo}
          description={description}
        />
      </div>
    </>
  );
};

export const Scene4PrivacyShelter = Interactive.create({
  Component: Scene4PrivacyShelterInner,
  layout: 'absolute-fill',
  schema: {
    ...Interactive.backgroundSchema,
    kicker: {
      type: 'string',
      default: 'PRIVACY BY DESIGN',
      description: 'Kicker text',
    },
    lineOne: {
      type: 'string',
      default: 'No Student IDs.',
      description: 'Headline line 1',
    },
    lineTwo: {
      type: 'string',
      default: 'No Logins.',
      description: 'Headline line 2',
    },
    description: {
      type: 'string',
      default: 'Keep connections only when you both choose to.',
      description: 'Privacy supporting copy',
    },
  },
});
