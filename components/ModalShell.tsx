'use client';

import React, { useEffect, useRef } from 'react';
import { cn } from '../lib/utils';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel: string;
  variant?: 'center' | 'drawer' | 'popover' | 'sheet';
  className?: string;
  backdropClassName?: string;
  children: React.ReactNode;
}

/** Accessible paper-surface overlay supporting Escape close, backdrop dismiss, and focus restoration. */
export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  ariaLabel,
  variant = 'center',
  className,
  backdropClassName,
  children,
}) => {
  const onCloseRef = useRef(onClose);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const containerPosition =
    variant === 'drawer'
      ? 'justify-end items-stretch p-0'
      : variant === 'popover'
      ? 'items-end sm:items-start sm:justify-end p-0 sm:p-4 sm:pt-20'
      : variant === 'sheet'
      ? 'items-end sm:items-center justify-center p-0 sm:p-4'
      : 'items-center justify-center p-3 sm:p-4';

  const panelBase =
    variant === 'drawer'
      ? 'bg-[var(--surface-canvas)] text-[var(--text-ink)] border-l border-[var(--border-hairline)] w-full max-w-sm h-full overflow-y-auto'
      : variant === 'popover'
      ? 'surface-sheet w-full sm:max-w-md rounded-t-[20px] sm:rounded-[20px] max-h-[85vh] overflow-hidden'
      : variant === 'sheet'
      ? 'surface-sheet w-full max-w-lg rounded-t-[20px] sm:rounded-[20px] max-h-[90dvh] overflow-hidden'
      : 'surface-sheet w-full max-w-md max-h-[90vh] overflow-y-auto';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={() => onCloseRef.current()}
      className={cn(
        'fixed inset-0 z-50 bg-[#2c2e2a]/45 dark:bg-black/70 backdrop-blur-[2px] flex animate-in fade-in duration-150',
        containerPosition,
        backdropClassName
      )}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'outline-none relative flex flex-col font-sans',
          panelBase,
          className
        )}
      >
        {children}
      </div>
    </div>
  );
};
