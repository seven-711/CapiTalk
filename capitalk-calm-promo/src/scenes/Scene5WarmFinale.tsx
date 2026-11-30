import type React from 'react';
import {
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  ArrowCircleBadge,
  CapiCoinEmblem,
  PaperStudentCoral,
  PaperStudentGreen,
  PaperStudentSky,
} from '../components/PaperCutMotifs';
import { INTER_FONT } from '../fonts';

const PaperCutTrio: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="PaperCut student trio"
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 28,
        marginBottom: -30,
        zIndex: 1,
        opacity: interpolate(frame, [0, 0.8 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [0, 0.9 * fps],
          ['0px 44px', '0px 0px'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
        ),
      }}
    >
      <PaperStudentGreen scale={0.95} calmWave={false} />
      <PaperStudentSky scale={1.06} />
      <PaperStudentCoral scale={0.95} />
    </Interactive.Div>
  );
};

const FinaleCtaPill: React.FC<{ readonly ctaText: string }> = ({ ctaText }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="CTA button"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 22,
        backgroundColor: '#ffffff',
        border: '3px solid #2c2e2a',
        borderRadius: 50,
        padding: '12px 14px 12px 36px',
        fontSize: 32,
        fontWeight: 600,
        color: '#2c2e2a',
        opacity: interpolate(frame, [0.55 * fps, 1.2 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        scale: interpolate(frame, [0.55 * fps, 1.25 * fps], [0.94, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          output: 'perceptual-scale',
        }),
      }}
    >
      <span>{ctaText}</span>
      <ArrowCircleBadge size={54} />
    </Interactive.Div>
  );
};

const FinaleCard: React.FC<{
  readonly brandName: string;
  readonly tagline: string;
  readonly ctaText: string;
}> = ({ brandName, tagline, ctaText }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <Interactive.Div
      name="Finale card"
      style={{
        position: 'relative',
        width: '100%',
        zIndex: 2,
        opacity: interpolate(frame, [0.15 * fps, 0.9 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [0.15 * fps, 0.9 * fps],
          ['0px 28px', '0px 0px'],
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
          translate: '12px 12px',
          backgroundColor: '#f5e211',
          border: '3px solid #2c2e2a',
          borderRadius: 56,
        }}
      />
      <div
        style={{
          position: 'relative',
          width: '100%',
          backgroundColor: '#ffffff',
          border: '3px solid #2c2e2a',
          borderRadius: 56,
          padding: '44px 48px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 20,
        }}
      >
        <CapiCoinEmblem size={96} />

        <Interactive.Div
          name="Brand wordmark"
          style={{
            fontSize: 94,
            fontWeight: 600,
            lineHeight: 0.98,
            letterSpacing: '-3.8px',
            color: '#2c2e2a',
          }}
        >
          {brandName}
        </Interactive.Div>

        <Interactive.Div
          name="Brand tagline"
          style={{
            fontSize: 42,
            fontWeight: 400,
            lineHeight: 1.24,
            color: '#80827f',
            maxWidth: 560,
          }}
        >
          {tagline}
        </Interactive.Div>

        <div style={{ paddingTop: 10 }}>
          <FinaleCtaPill ctaText={ctaText} />
        </div>
      </div>
    </Interactive.Div>
  );
};

const Scene5WarmFinaleInner: React.FC<{
  readonly brandName: string;
  readonly tagline: string;
  readonly ctaText: string;
}> = ({ brandName, tagline, ctaText }) => {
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
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <PaperCutTrio />
        <FinaleCard brandName={brandName} tagline={tagline} ctaText={ctaText} />
      </div>
    </>
  );
};

export const Scene5WarmFinale = Interactive.create({
  Component: Scene5WarmFinaleInner,
  layout: 'absolute-fill',
  schema: {
    ...Interactive.backgroundSchema,
    brandName: {
      type: 'string',
      default: 'CapiTalk',
      description: 'Brand name',
    },
    tagline: {
      type: 'string',
      default: "Capitol University's Anonymous Space",
      description: 'Tagline',
    },
    ctaText: {
      type: 'string',
      default: 'Start Matching',
      description: 'Button label',
    },
  },
});
