'use client';

import React, { useState } from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { CoinMascot } from './CoinMascot';
import {
  ShieldCheck,
  Lock,
  EyeOff,
  Users,
  CheckCircle2,
  ExternalLink,
  Heart,
  Scale,
  Ban,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';

interface TermsOfConductProps {
  onAccept?: () => void;
  isStandaloneView?: boolean;
}

export const TermsOfConduct: React.FC<TermsOfConductProps> = ({
  onAccept,
  isStandaloneView = false,
}) => {
  const { setViewState, goBack } = useChatStore();
  const [hasAgreedCheck, setHasAgreedCheck] = useState(false);

  const handleAgreeClick = () => {
    if (onAccept) {
      onAccept();
    } else {
      goBack();
    }
  };

  const conductPillars = [
    {
      icon: <Users className="w-5 h-5 text-white" />,
      iconBg: 'bg-[#701a31]',
      title: '1. Safe, Inclusive & Respectful Space',
      points: [
        'Treat every student with kindness, empathy, and dignity regardless of college or department.',
        'Cyberbullying, hate speech, threats, harassment, discrimination, and targeted hostility are strictly forbidden.',
        'Respect diverse opinions, viewpoints, and backgrounds across our university community.',
      ],
    },
    {
      icon: <Lock className="w-5 h-5 text-[#2c2e2a]" />,
      iconBg: 'bg-[#f5e211]',
      title: '2. Ephemeral Chat & Data Privacy',
      points: [
        'Chats are temporary in-memory sessions — messages automatically disappear forever when conversations end.',
        'Never share real personal identifiers: real full names, student ID numbers, physical home addresses, phone numbers, or passwords.',
        'CapiTalk does NOT require student portal credentials or official university login data.',
      ],
    },
    {
      icon: <Ban className="w-5 h-5 text-[#2c2e2a]" />,
      iconBg: 'bg-[#ff705d]',
      title: '3. Prohibited Content & Media',
      points: [
        'Sharing explicit, pornographic, lewd, or NSFW media is strictly prohibited.',
        'No distribution of non-consensual imagery, doxxing materials, malware, phishing links, or unauthorized commercial spam.',
        'Automatic profanity filters and real-time report triggers are actively maintained to safeguard students.',
      ],
    },
    {
      icon: <Scale className="w-5 h-5 text-[#2c2e2a]" />,
      iconBg: 'bg-[#8ed462]',
      title: '4. Student-Led Project & Non-Affiliation',
      points: [
        'CapiTalk is an independent, student-led community project built exclusively for Capitol University students.',
        'CapiTalk is NOT officially operated, endorsed, or affiliated with Capitol University administration or faculty.',
        'Students participate voluntarily and are responsible for their own individual interactions.',
      ],
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-[#2c2e2a]" />,
      iconBg: 'bg-[#2ba0ff]',
      title: '5. Moderation & Platform Enforcement',
      points: [
        'Users can instantly report inappropriate behavior or block partners during any live chat.',
        'Administrators review flagged reports and enforce permanent IP & device restrictions against severe rule violators.',
        'Disciplinary actions and bans are binding across all platform sub-services.',
      ],
    },
  ];

  return (
    <div className="w-full min-h-screen bg-[var(--surface-canvas)] text-[var(--text-ink)] py-6 sm:py-12 px-3 sm:px-6 transition-colors duration-200 font-sans">
      <div className="max-w-3xl mx-auto space-y-6 sm:space-y-8">
        
        {/* TOP BAR / NAVIGATION */}
        <div className="flex items-center justify-between">
          {isStandaloneView ? (
            <button
              type="button"
              onClick={() => goBack()}
              className="btn-pill-ghost px-4 py-2 flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}
        </div>

        {/* TOP HERO BANNER */}
        <div className="p-6 sm:p-10 relative overflow-hidden text-center sm:text-left rounded-[24px] bg-[var(--surface-card)] border border-[var(--border-hairline)]">
          {/* Decorative Background Coin Mascot */}
          <div className="absolute top-4 right-4 pointer-events-none opacity-20 sm:opacity-90 hidden sm:block">
            <CoinMascot size={88} tiltAngle={15} symbol="TOC" />
          </div>

          <div className="relative z-10 max-w-2xl">
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-normal tracking-tight text-[var(--text-ink)] leading-[1.1]">
              CapiTalk Terms &amp; Conditions
            </h1>

            <p className="mt-3 text-xs sm:text-base text-[var(--text-muted)] font-normal leading-relaxed">
              Welcome to CapiTalk! To keep our campus community safe, respectful, and enjoyable for all students, you must review and confirm our Terms and Conditions before participating.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)] font-medium">
              <span className="flex items-center gap-1.5 bg-[#8ed462]/15 text-[var(--text-ink)] px-3 py-1 rounded-full border border-[#8ed462]/40">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#8ed462]" />
                <span>Peer-to-Peer Safe</span>
              </span>
              <span className="text-[var(--border-hairline)] hidden sm:inline">•</span>
              <span className="flex items-center gap-1.5 bg-[#701a31]/10 dark:bg-[#701a31]/25 text-[var(--accent-maroon-ink)] px-3 py-1 rounded-full border border-[#701a31]/25">
                <EyeOff className="w-3.5 h-3.5" />
                <span>Zero Logging</span>
              </span>
              <span className="text-[var(--border-hairline)] hidden sm:inline">•</span>
              <span className="flex items-center gap-1.5 bg-[#ff705d]/15 text-[var(--text-ink)] px-3 py-1 rounded-full border border-[#ff705d]/30">
                <Heart className="w-3.5 h-3.5 text-[#ff705d] fill-[#ff705d]" />
                <span>For Capitolians</span>
              </span>
            </div>
          </div>
        </div>

        {/* TOP CONFIRMATION & AGREEMENT CARD */}
        <div className="bg-[var(--surface-sandstone)] rounded-[24px] p-5 sm:p-7 border border-[var(--border-hairline)] space-y-4">
          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              id="agree-checkbox"
              checked={hasAgreedCheck}
              onChange={(e) => setHasAgreedCheck(e.target.checked)}
              className="w-5 h-5 mt-0.5 rounded-[6px] border border-[var(--border-hairline)] cursor-pointer shrink-0 accent-[#8ed462]"
            />
            <label htmlFor="agree-checkbox" className="text-xs sm:text-sm text-[var(--text-ink)] font-medium cursor-pointer leading-snug select-none">
              I confirm that I have read, understood, and agree to uphold the <span className="text-[var(--accent-maroon-ink)]">CapiTalk Terms and Conditions</span> and treat my peers with respect.
            </label>
          </div>

          <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setViewState('privacy')}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] flex items-center gap-1 transition-colors order-2 sm:order-1 cursor-pointer"
            >
              <span>Read Full Privacy &amp; Data Transparency Policy</span>
              <ExternalLink className="w-3 h-3" />
            </button>

            <button
              type="button"
              onClick={handleAgreeClick}
              disabled={!hasAgreedCheck}
              className={`w-full sm:w-auto text-xs sm:text-sm px-7 py-3.5 rounded-full font-medium flex items-center justify-center gap-2 transition-colors order-1 sm:order-2 ${
                hasAgreedCheck
                  ? 'btn-pill-grass cursor-pointer'
                  : 'bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] cursor-not-allowed opacity-60'
              }`}
            >
              <span>I Understand &amp; Agree</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CONDUCT PILLARS CARDS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm sm:text-base font-medium text-[var(--text-ink)] uppercase tracking-wider flex items-center gap-2">
              <span>Community Standards &amp; Policies</span>
            </h2>
          </div>

          <div className="space-y-3.5">
            {conductPillars.map((pillar, idx) => (
              <div
                key={idx}
                className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] p-4 sm:p-5 transition-colors"
              >
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-[12px] ${pillar.iconBg} border border-[var(--border-hairline)] flex items-center justify-center shrink-0`}>
                      {pillar.icon}
                    </div>
                    <h3 className="text-sm sm:text-base font-medium text-[var(--text-ink)] tracking-tight">
                      {pillar.title}
                    </h3>
                  </div>
                </div>

                <ul className="space-y-1.5 pl-3 sm:pl-4 border-l border-[var(--border-hairline)] ml-4 sm:ml-5 text-xs sm:text-sm text-[var(--text-muted)] font-normal leading-relaxed">
                  {pillar.points.map((pt, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-2">
                      <span className="text-[var(--accent-maroon-ink)] font-medium text-xs mt-0.5">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* FOOTER MICRO NOTE */}
        <div className="text-center text-xs text-[var(--text-muted)] font-normal space-y-1 pt-2">
          <p>CapiTalk @2026</p>
        </div>

      </div>
    </div>
  );
};
