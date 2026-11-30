'use client';

import React from 'react';
import { useChatStore } from '../lib/store/useChatStore';
import { FacebookIcon } from './PaperCutArt';
import {
  EyeOff,
  Database,
  Server,
  Trash2,
  ArrowLeft,
  Users,
  CheckCircle2,
  HelpCircle,
  ExternalLink,
  ChevronDown,
  Info,
} from 'lucide-react';

export const PrivacyPolicy: React.FC = () => {
  const { goBack, currentUser } = useChatStore();

  const handleClearLocalData = () => {
    if (typeof window !== 'undefined') {
      const confirmClear = window.confirm(
        'Are you sure you want to clear your local CapiTalk data (saved username, avatar, and preferences)?'
      );
      if (confirmClear) {
        localStorage.clear();
        window.location.reload();
      }
    }
  };

  const faqs = [
    {
      q: 'Can professors, university staff, or anyone trace my real identity?',
      a: 'No. CapiTalk does not collect your student ID number, university portal login, official school email, or physical location. Everything on CapiTalk is linked only to your chosen pseudonym and avatar, which you can reset anytime.',
    },
    {
      q: 'Is CapiTalk an official service of Capitol University?',
      a: 'No. CapiTalk is an independent, student-led community platform created exclusively for Capitol University students. It is NOT officially operated by, maintained by, or endorsed by Capitol University administration or faculty.',
    },
    {
      q: 'Are private chat messages saved on a server or recorded permanently?',
      a: 'No. Chat sessions are strictly ephemeral in-memory streams. As soon as a chat ends, is skipped, or either partner disconnects, the conversation memory is immediately discarded. No chat history database is kept.',
    },
    {
      q: 'What information is stored on my personal device?',
      a: 'Only your self-selected pseudonym, chosen avatar, theme settings, and locally blocked user IDs are stored inside your browser’s localStorage. You can clear this anytime.',
    },
    {
      q: 'What happens to notes I post on the Freedom Wall or Music Wall?',
      a: 'Wall notes and music embeds are public community messages. They contain only the note text, selected department category, and creation time. No IP addresses or student profiles are attached.',
    },
  ];

  return (
    <div className="w-full min-h-screen bg-[var(--surface-canvas)] py-4 sm:py-8 px-3 sm:px-6 font-sans text-[var(--text-ink)] transition-colors duration-200">
      <div className="max-w-3xl mx-auto space-y-4">
        
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => goBack()}
            className="btn-pill-ghost px-4 py-2 flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>

        {/* ── UNIFIED SINGLE CONTAINER ────────────────────────────────────────── */}
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[24px] p-6 sm:p-10 space-y-8 text-left transition-colors">
          
          {/* 1. Header Section */}
          <div className="space-y-3 pb-6 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-medium text-[var(--text-ink)] tracking-tight">
                  Privacy &amp; Data Transparency
                </h1>
                <p className="text-xs text-[var(--text-muted)] font-normal">Clear breakdown of how data is handled on CapiTalk</p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[var(--text-muted)] font-normal leading-relaxed">
              CapiTalk operates on a strict <span className="font-medium text-[var(--text-ink)]">privacy-first, zero-harvesting architecture</span>. We do not collect student IDs, log IP addresses, or store conversation histories.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="bg-[#8ed462]/15 text-[var(--text-ink)] border border-[#8ed462]/40 px-3 py-1 rounded-full text-[11px] font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#8ed462]" />
                <span>Zero ID Collection</span>
              </span>
              <span className="bg-[#f5e211]/20 text-[var(--text-ink)] border border-[#d4be0e]/40 px-3 py-1 rounded-full text-[11px] font-medium flex items-center gap-1">
                <Server className="w-3.5 h-3.5 text-[#d4be0e]" />
                <span>Ephemeral In-Memory Chats</span>
              </span>
              <span className="bg-[#701a31]/10 dark:bg-[#701a31]/25 text-[var(--accent-maroon-ink)] border border-[#701a31]/25 px-3 py-1 rounded-full text-[11px] font-medium flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[var(--accent-maroon-ink)]" />
                <span>Student-Led Community</span>
              </span>
            </div>
          </div>

          {/* 2. Non-Affiliation Notice */}
          <div className="p-4 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] space-y-2">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[var(--accent-maroon-ink)] shrink-0" />
              <h2 className="text-xs sm:text-sm font-medium text-[var(--text-ink)] tracking-tight">
                Capitol University (CU) Non-Affiliation Notice
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
              CapiTalk is an independent student project created for the Capitol University student body. It is <span className="font-medium text-[var(--text-ink)]">NOT</span> an official platform of, operated by, or endorsed by Capitol University administration or faculty.
            </p>
            <div className="pt-2 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] text-xs">
              <span className="text-[11px] text-[var(--text-muted)] font-normal">Questions or feedback?</span>
              <a
                href="https://www.facebook.com/share/17PF9MvuSC/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2ba0ff] font-medium hover:underline inline-flex items-center gap-1"
              >
                <FacebookIcon className="w-3 h-3" />
                <span>CapiTalk</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* 3. Core Trust Pillars */}
          <div className="space-y-3">
            <h2 className="text-sm font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Core Principles
            </h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="p-4 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-1.5">
                <div className="w-8 h-8 rounded-[10px] bg-[#701a31]/10 dark:bg-[#701a31]/25 text-[var(--accent-maroon-ink)] flex items-center justify-center">
                  <EyeOff className="w-4 h-4" />
                </div>
                <h3 className="text-xs sm:text-sm font-medium text-[var(--text-ink)]">1. Zero ID Collection</h3>
                <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                  We never ask for or store student IDs, school emails, portal credentials, or phone numbers.
                </p>
              </div>

              <div className="p-4 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-1.5">
                <div className="w-8 h-8 rounded-[10px] bg-[#f5e211]/20 text-[var(--text-ink)] flex items-center justify-center">
                  <Server className="w-4 h-4" />
                </div>
                <h3 className="text-xs sm:text-sm font-medium text-[var(--text-ink)]">2. Ephemeral Chats</h3>
                <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                  Messages travel in live RAM streams only. When a chat ends, the session is purged immediately.
                </p>
              </div>

              <div className="p-4 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-1.5">
                <div className="w-8 h-8 rounded-[10px] bg-[#8ed462]/20 text-[var(--text-ink)] flex items-center justify-center">
                  <Database className="w-4 h-4" />
                </div>
                <h3 className="text-xs sm:text-sm font-medium text-[var(--text-ink)]">3. On-Device Storage</h3>
                <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                  Your pseudonym, avatar, and blocked users live only in your browser’s local storage on your device.
                </p>
              </div>
            </div>
          </div>

          {/* 4. Data Flow Timeline */}
          <div className="space-y-3 pt-2">
            <div>
              <h2 className="text-sm sm:text-base font-medium text-[var(--text-ink)] tracking-tight">
                How Data Flows in CapiTalk
              </h2>
              <p className="text-xs text-[var(--text-muted)] font-normal">Message transport without persistent server storage</p>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="p-3.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#701a31] text-white font-medium text-[10px] flex items-center justify-center">1</span>
                  <h4 className="font-medium text-xs text-[var(--text-ink)]">Browser Setup</h4>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] font-normal leading-relaxed">
                  Pseudonym &amp; avatar stay stored locally. No central account required.
                </p>
              </div>

              <div className="p-3.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#f5e211] text-[#2c2e2a] font-medium text-[10px] flex items-center justify-center">2</span>
                  <h4 className="font-medium text-xs text-[var(--text-ink)]">Live WebSocket</h4>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] font-normal leading-relaxed">
                  Messages stream directly between matched peers in active RAM during chat.
                </p>
              </div>

              <div className="p-3.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#ff705d] text-[#2c2e2a] font-medium text-[10px] flex items-center justify-center">3</span>
                  <h4 className="font-medium text-xs text-[var(--text-ink)]">Instant Wipe</h4>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] font-normal leading-relaxed">
                  Skipping or disconnecting deletes all active conversation buffers forever.
                </p>
              </div>
            </div>
          </div>

          {/* 5. Local Storage Controls */}
          <div className="p-4 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-1 max-w-md">
              <h3 className="text-xs sm:text-sm font-medium text-[var(--text-ink)]">
                On-Device Storage Control
              </h3>
              <p className="text-xs text-[var(--text-muted)] font-normal">
                Want a fresh start? Clear saved usernames, avatars, and local preferences from this browser.
              </p>
              {currentUser && (
                <p className="text-[11px] text-[var(--accent-maroon-ink)] font-medium">
                  Active profile: @{currentUser.username} ({currentUser.department.replace('College of ', '')})
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleClearLocalData}
              className="btn-pill-coral px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Local Data</span>
            </button>
          </div>

          {/* 6. FAQs Accordion (Native <details>) */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-medium text-[var(--text-ink)] tracking-tight flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[var(--accent-maroon-ink)]" />
                <span>Frequently Asked Questions</span>
              </h2>
            </div>

            <div className="space-y-2">
              {faqs.map((faq, index) => (
                <details
                  key={faq.q}
                  open={index === 0}
                  className="group bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[16px] overflow-hidden transition-colors"
                >
                  <summary className="w-full p-3.5 text-left flex items-center justify-between gap-2 font-medium text-xs sm:text-sm text-[var(--text-ink)] hover:bg-[var(--surface-card)] cursor-pointer transition-colors list-none">
                    <span>{faq.q}</span>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] group-open:rotate-180 group-open:text-[var(--accent-maroon-ink)] transition-transform shrink-0" />
                  </summary>
                  <div className="px-3.5 pb-3.5 text-xs text-[var(--text-muted)] font-normal leading-relaxed border-t border-[var(--border-hairline)] pt-2.5 bg-[var(--surface-card)]">
                    {faq.a}
                  </div>
                </details>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
