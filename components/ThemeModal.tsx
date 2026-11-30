'use client';

import React, { useState, useEffect } from 'react';
import { X, Check, Palette } from 'lucide-react';
import { ModalShell } from './ModalShell';

export interface ChatThemeConfig {
  id: string;
  name: string;
  dotColor: string;
  bubbleBg: string;
  bubbleText: string;
  bubbleBorder: string;
  headerBg: string;
  headerText: string;
  headerBorder: string;
  headerButtonBg?: string;
  headerButtonText?: string;
  chatFeedBg?: string;
  badgeAccent?: string;
  btnBg?: string;
}

export const CHAT_THEMES: ChatThemeConfig[] = [
  {
    id: 'maroon',
    name: 'Default Chat Theme',
    dotColor: '#701a31',
    bubbleBg: '#701a31',
    bubbleText: '#ffffff',
    bubbleBorder: '#501323',
    headerBg: '#701a31',
    headerText: '#ffffff',
    headerBorder: '#531123',
    headerButtonBg: 'rgba(255, 255, 255, 0.15)',
    headerButtonText: '#ffffff',
    chatFeedBg: '#f5f1e4',
    badgeAccent: '#f5e211',
    btnBg: '#701a31',
  },
  {
    id: 'yellow',
    name: 'Yellow Chat Theme',
    dotColor: '#f5e211',
    bubbleBg: '#f5e211',
    bubbleText: '#2c2e2a',
    bubbleBorder: '#d4be0e',
    headerBg: '#f5e211',
    headerText: '#2c2e2a',
    headerBorder: '#d4be0e',
    headerButtonBg: 'rgba(44, 46, 42, 0.1)',
    headerButtonText: '#2c2e2a',
    chatFeedBg: '#fcfaf3',
    badgeAccent: '#701a31',
    btnBg: '#f5e211',
  },
  {
    id: 'pink',
    name: 'Pink Chat Theme',
    dotColor: '#ff4b91',
    bubbleBg: '#ff4b91',
    bubbleText: '#ffffff',
    bubbleBorder: '#c8346f',
    headerBg: '#ff4b91',
    headerText: '#ffffff',
    headerBorder: '#e11d48',
    headerButtonBg: 'rgba(255, 255, 255, 0.18)',
    headerButtonText: '#ffffff',
    chatFeedBg: '#fff5f8',
    badgeAccent: '#ffffff',
    btnBg: '#ff4b91',
  },
  {
    id: 'blue',
    name: 'Blue Chat Theme',
    dotColor: '#2ba0ff',
    bubbleBg: '#2ba0ff',
    bubbleText: '#2c2e2a',
    bubbleBorder: '#1d7ed1',
    headerBg: '#2ba0ff',
    headerText: '#2c2e2a',
    headerBorder: '#1d7ed1',
    headerButtonBg: 'rgba(44, 46, 42, 0.1)',
    headerButtonText: '#2c2e2a',
    chatFeedBg: '#f4f9fe',
    badgeAccent: '#2c2e2a',
    btnBg: '#2ba0ff',
  },
  {
    id: 'black',
    name: 'Black Theme',
    dotColor: '#171815',
    bubbleBg: '#171815',
    bubbleText: '#f7f8f6',
    bubbleBorder: '#3a3c37',
    headerBg: '#171815',
    headerText: '#f7f8f6',
    headerBorder: '#3a3c37',
    headerButtonBg: 'rgba(255, 255, 255, 0.12)',
    headerButtonText: '#f7f8f6',
    chatFeedBg: '#171815',
    badgeAccent: '#f5e211',
    btnBg: '#2c2e2a',
  },
  {
    id: 'green',
    name: 'Green Chat Theme',
    dotColor: '#8ed462',
    bubbleBg: '#8ed462',
    bubbleText: '#2c2e2a',
    bubbleBorder: '#69ad42',
    headerBg: '#8ed462',
    headerText: '#2c2e2a',
    headerBorder: '#69ad42',
    headerButtonBg: 'rgba(44, 46, 42, 0.1)',
    headerButtonText: '#2c2e2a',
    chatFeedBg: '#f3f7ef',
    badgeAccent: '#2c2e2a',
    btnBg: '#8ed462',
  },
  {
    id: 'tyron',
    name: "Tyron's Chat Theme",
    dotColor: '#e06d87',
    bubbleBg: '#e06d87',
    bubbleText: '#ffffff',
    bubbleBorder: '#b64b64',
    headerBg: '#e06d87',
    headerText: '#ffffff',
    headerBorder: '#c85670',
    headerButtonBg: 'rgba(255, 255, 255, 0.18)',
    headerButtonText: '#ffffff',
    chatFeedBg: '#fff4f6',
    badgeAccent: '#ffffff',
    btnBg: '#e06d87',
  },
];

export const getThemeConfig = (themeId?: string): ChatThemeConfig => {
  return CHAT_THEMES.find((t) => t.id === themeId) || CHAT_THEMES[0];
};

interface ThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: string;
  onApplyTheme: (themeId: string) => void;
  isDarkMode?: boolean;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onApplyTheme,
  isDarkMode = false,
}) => {
  const [selectedThemeId, setSelectedThemeId] = useState<string>(currentTheme || 'maroon');

  useEffect(() => {
    if (isOpen) {
      setSelectedThemeId(currentTheme || 'maroon');
    }
  }, [isOpen, currentTheme]);

  const previewTheme = getThemeConfig(selectedThemeId);

  const handleApply = () => {
    onApplyTheme(selectedThemeId);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Choose Your Theme"
      variant="center"
      className={`${isDarkMode ? 'dark' : ''} w-full max-w-md rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-ink)] flex flex-col max-h-[92vh] overflow-hidden`}
    >
      {/* Header */}
      <div className="p-4 sm:p-5 flex items-start justify-between border-b border-[var(--border-hairline)]">
        <div>
          <h2 className="text-lg sm:text-xl font-medium tracking-tight flex items-center gap-2 text-[var(--text-ink)]">
            <Palette className="w-5 h-5 text-[var(--accent-maroon-ink)]" />
            Choose Your Theme
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] font-normal mt-0.5">
            Select a color theme for your chat experience
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-[var(--surface-sandstone)] transition-colors text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
          aria-label="Close theme modal"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Theme List */}
      <div className="p-3 sm:p-4 overflow-y-auto max-h-[220px] space-y-1.5 custom-scrollbar">
        {CHAT_THEMES.map((theme) => {
          const isSelected = selectedThemeId === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => setSelectedThemeId(theme.id)}
              className={`w-full flex items-center justify-between p-3 rounded-[14px] border transition-colors text-left cursor-pointer ${
                isSelected
                  ? 'border-[#8ed462] bg-[#8ed462]/15 text-[var(--text-ink)]'
                  : 'border-transparent hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className="w-5 h-5 rounded-full border border-[var(--border-hairline)] shrink-0"
                  style={{ backgroundColor: theme.dotColor }}
                />
                <span className="font-medium text-xs sm:text-sm">{theme.name}</span>
              </div>
              {isSelected && (
                <Check className="w-5 h-5 stroke-[2.5] text-[#8ed462]" />
              )}
            </button>
          );
        })}
      </div>

        {/* Preview Box */}
        <div className="px-4 pb-4">
          <h4 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Preview
          </h4>
          <div
            className="rounded-[16px] border overflow-hidden flex flex-col transition-colors duration-300"
            style={{
              borderColor: previewTheme.headerBorder,
              backgroundColor: previewTheme.chatFeedBg || 'var(--surface-canvas)',
            }}
          >
            {/* Themed Header Preview */}
            <div
              className="px-3.5 py-2.5 flex items-center justify-between border-b transition-colors duration-300"
              style={{
                backgroundColor: previewTheme.headerBg,
                color: previewTheme.headerText,
                borderColor: previewTheme.headerBorder,
              }}
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-white/20 border border-current/20 flex items-center justify-center font-medium text-xs">
                  A
                </div>
                <div>
                  <div className="font-medium text-xs leading-none">Anon Student</div>
                  <div className="text-[9.5px] font-normal opacity-85 mt-0.5">ONLINE • Computer Science</div>
                </div>
              </div>
              <div
                className="text-[10px] px-2.5 py-0.5 rounded-full border border-current/20 font-medium"
                style={{
                  backgroundColor: previewTheme.headerButtonBg,
                  color: previewTheme.headerButtonText,
                }}
              >
                CapiTalk
              </div>
            </div>

            {/* Themed Chat Feed Preview */}
            <div className="p-3.5 space-y-2 flex flex-col justify-end min-h-[110px]">
              {/* Partner message bubble */}
              <div className="flex items-center">
                <div
                  className={`px-3.5 py-1.5 rounded-[20px] rounded-tl-none border text-xs font-normal max-w-[75%] ${
                    selectedThemeId === 'black' ? 'bg-[#1e1f1c] text-[#f5f3ec] border-[#3a3c37]' : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)]'
                  }`}
                >
                  Hello World!
                </div>
              </div>

              {/* User message bubble in preview theme */}
              <div className="flex items-center justify-end">
                <div
                  className="px-3.5 py-1.5 rounded-[20px] rounded-tr-none border text-xs font-medium max-w-[75%] transition-colors duration-300"
                  style={{
                    backgroundColor: previewTheme.bubbleBg,
                    color: previewTheme.bubbleText,
                    borderColor: previewTheme.bubbleBorder || 'var(--border-hairline)',
                  }}
                >
                  LOL!
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2.5 bg-[var(--surface-sandstone)]">
          <button
            type="button"
            onClick={onClose}
            className="btn-pill-ghost px-4 py-2 text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2 rounded-full text-xs font-medium border border-[var(--border-hairline)] transition-opacity hover:opacity-90 active:scale-95 cursor-pointer"
            style={{
              backgroundColor: previewTheme.btnBg || '#701a31',
              color:
                previewTheme.id === 'yellow' || previewTheme.id === 'blue' || previewTheme.id === 'green'
                  ? '#2c2e2a'
                  : '#ffffff',
            }}
          >
            Apply Theme
          </button>
        </div>
    </ModalShell>
  );
};
