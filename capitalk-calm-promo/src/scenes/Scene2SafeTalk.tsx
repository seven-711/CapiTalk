import type React from 'react';
import {
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  PaperStudentGreen,
  PaperStudentSky,
} from '../components/PaperCutMotifs';
import { INTER_FONT } from '../fonts';

const Scene2Heading: React.FC<{
  readonly title: string;
  readonly subtitle: string;
}> = ({ title, subtitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Interactive.Div
        name="Matchmaking headline"
        style={{
          fontSize: 88,
          fontWeight: 600,
          lineHeight: 1.04,
          letterSpacing: '-3.5px',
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
      <Interactive.Div
        name="Matchmaking subtitle"
        style={{
          fontSize: 44,
          fontWeight: 400,
          lineHeight: 1.25,
          color: '#80827f',
          opacity: interpolate(frame, [0.25 * fps, 0.95 * fps], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          }),
        }}
      >
        {subtitle}
      </Interactive.Div>
    </div>
  );
};

const SanctuaryChatCard: React.FC<{
  readonly promptBubble: string;
  readonly replyBubble: string;
}> = ({ promptBubble, replyBubble }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const deptChips = ['CCS', 'Engineering', 'Nursing', 'CAS'];
  const activeDeptIndex =
    frame < 1.0 * fps
      ? Math.floor(
          interpolate(frame, [0, 1.0 * fps], [0, 4], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        ) % 4
      : 0;

  return (
    <Interactive.Div
      name="Matchmaking stage card"
      style={{
        position: 'relative',
        width: '100%',
        height: 490,
        opacity: interpolate(frame, [0.2 * fps, 0.9 * fps], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.bezier(0.22, 1, 0.36, 1),
        }),
        translate: interpolate(
          frame,
          [0.2 * fps, 0.9 * fps],
          ['0px 30px', '0px 0px'],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
        ),
      }}
    >
      {/* Flat Sandstone paper-cut backing */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          translate: '10px 10px',
          backgroundColor: '#e0dbce',
          border: '3px solid #2c2e2a',
          borderRadius: 52,
        }}
      />
      {/* Main white surface card */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          backgroundColor: '#ffffff',
          border: '3px solid #2c2e2a',
          borderRadius: 52,
          padding: '32px 36px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Top row: calm college filter chips */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 10 }}>
            {deptChips.map((dept, i) => {
              const selected = i === activeDeptIndex;
              return (
                <div
                  key={dept}
                  style={{
                    padding: '8px 20px',
                    borderRadius: 50,
                    border: '2.5px solid #2c2e2a',
                    backgroundColor: selected ? '#f5e211' : '#f5f1e4',
                    fontSize: 21,
                    fontWeight: selected ? 600 : 500,
                    color: '#2c2e2a',
                  }}
                >
                  {dept}
                </div>
              );
            })}
          </div>
          <div
            style={{
              padding: '8px 20px',
              borderRadius: 50,
              border: '2.5px solid #2c2e2a',
              backgroundColor: '#8ed462',
              fontSize: 20,
              fontWeight: 600,
              color: '#2c2e2a',
            }}
          >
            LIVE MATCH
          </div>
        </div>

        {/* Middle visual: two paper-cut students connected gently */}
        <div
          style={{
            position: 'relative',
            flex: 1,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            padding: '12px 16px 6px 16px',
          }}
        >
          {/* Dashed calm arc connecting both students cleanly in center */}
          <svg
            width={440}
            height={110}
            viewBox="0 0 440 110"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 34,
              marginLeft: -220,
              overflow: 'visible',
              pointerEvents: 'none',
            }}
          >
            <path
              d="M 40 86 Q 220 -8 400 86"
              fill="none"
              stroke="#8ed462"
              strokeWidth={4}
              strokeDasharray="10 12"
              strokeLinecap="round"
            />
          </svg>

          <Interactive.Div
            name="Left paper student"
            style={{
              translate: interpolate(
                frame,
                [0.45 * fps, 1.2 * fps],
                ['-40px 0px', '0px 0px'],
                {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.bezier(0.22, 1, 0.36, 1),
                },
              ),
              opacity: interpolate(frame, [0.45 * fps, 1.15 * fps], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
            }}
          >
            <PaperStudentGreen scale={0.92} calmWave />
          </Interactive.Div>

          <Interactive.Div
            name="Right paper student"
            style={{
              translate: interpolate(
                frame,
                [0.55 * fps, 1.3 * fps],
                ['40px 0px', '0px 0px'],
                {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.bezier(0.22, 1, 0.36, 1),
                },
              ),
              opacity: interpolate(frame, [0.55 * fps, 1.25 * fps], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
            }}
          >
            <PaperStudentSky scale={0.9} />
          </Interactive.Div>

          {/* Calm chat bubble 1 */}
          <Interactive.Div
            name="First chat bubble"
            style={{
              position: 'absolute',
              left: 16,
              top: 6,
              backgroundColor: '#f5f1e4',
              border: '2.5px solid #2c2e2a',
              borderRadius: 36,
              padding: '13px 28px',
              fontSize: 27,
              fontWeight: 600,
              color: '#2c2e2a',
              opacity: interpolate(frame, [1.5 * fps, 2.2 * fps], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              }),
              translate: interpolate(
                frame,
                [1.5 * fps, 2.2 * fps],
                ['0px 18px', '0px 0px'],
                {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.bezier(0.22, 1, 0.36, 1),
                },
              ),
            }}
          >
            {promptBubble}
          </Interactive.Div>

          {/* Calm chat bubble 2 */}
          <Interactive.Div
            name="Reply chat bubble"
            style={{
              position: 'absolute',
              right: 16,
              top: 76,
              backgroundColor: '#701a31',
              border: '2.5px solid #2c2e2a',
              borderRadius: 36,
              padding: '13px 28px',
              fontSize: 27,
              fontWeight: 600,
              color: '#ffffff',
              opacity: interpolate(frame, [2.75 * fps, 3.5 * fps], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              }),
              translate: interpolate(
                frame,
                [2.75 * fps, 3.5 * fps],
                ['0px 18px', '0px 0px'],
                {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.bezier(0.22, 1, 0.36, 1),
                },
              ),
            }}
          >
            {replyBubble}
          </Interactive.Div>
        </div>

        {/* Ephemeral footer line */}
        <div
          style={{
            textAlign: 'center',
            fontSize: 22,
            fontWeight: 500,
            color: '#80827f',
            paddingTop: 6,
          }}
        >
          Temporary memory only · Chats clear when you leave
        </div>
      </div>
    </Interactive.Div>
  );
};

const Scene2SafeTalkInner: React.FC<{
  readonly title: string;
  readonly subtitle: string;
  readonly promptBubble: string;
  readonly replyBubble: string;
}> = ({ title, subtitle, promptBubble, replyBubble }) => {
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
          gap: 36,
        }}
      >
        <Scene2Heading title={title} subtitle={subtitle} />
        <SanctuaryChatCard
          promptBubble={promptBubble}
          replyBubble={replyBubble}
        />
      </div>
    </>
  );
};

export const Scene2SafeTalk = Interactive.create({
  Component: Scene2SafeTalkInner,
  layout: 'absolute-fill',
  schema: {
    ...Interactive.backgroundSchema,
    title: {
      type: 'string',
      default: 'Talk openly.',
      description: 'Main heading',
    },
    subtitle: {
      type: 'string',
      default: 'Anonymous 1-on-1 match across CU colleges.',
      description: 'Supporting text',
    },
    promptBubble: {
      type: 'string',
      default: 'Long study night?',
      description: 'First bubble copy',
    },
    replyBubble: {
      type: 'string',
      default: 'Take a breather. We got this.',
      description: 'Reply bubble copy',
    },
  },
});
