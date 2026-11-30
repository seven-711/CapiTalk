import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isColorDark(hexColor?: string | null): boolean {
  if (!hexColor) return false;
  const normalized = hexColor.trim().toLowerCase();
  if (normalized === 'var(--surface-card)' || normalized === 'var(--surface-canvas)') {
    return false;
  }
  const hex = normalized.replace('#', '');
  if (hex.length !== 6 && hex.length !== 3) return false;
  const fullHex = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  const r = parseInt(fullHex.substring(0, 2), 16);
  const g = parseInt(fullHex.substring(2, 4), 16);
  const b = parseInt(fullHex.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}
