export const MAX_POST_TITLE_WORDS = 20;
export const MAX_POST_TITLE_CHARS = 240;

export const MAX_POST_BODY_WORDS = 1000;
export const MAX_POST_BODY_CHARS = 12000;

export function countWords(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function validatePostTitle(title?: string | null): { valid: boolean; wordCount: number; error?: string } {
  const trimmed = (title || '').trim();
  if (!trimmed) {
    return { valid: true, wordCount: 0 };
  }
  const wordCount = countWords(trimmed);
  if (wordCount > MAX_POST_TITLE_WORDS) {
    return {
      valid: false,
      wordCount,
      error: `Title cannot exceed ${MAX_POST_TITLE_WORDS} words (currently ${wordCount} words).`,
    };
  }
  if (trimmed.length > MAX_POST_TITLE_CHARS) {
    return {
      valid: false,
      wordCount,
      error: `Title cannot exceed ${MAX_POST_TITLE_CHARS} characters.`,
    };
  }
  return { valid: true, wordCount };
}

export function validatePostBody(
  body?: string | null,
  options?: { allowEmpty?: boolean }
): { valid: boolean; wordCount: number; error?: string } {
  const trimmed = (body || '').trim();
  const wordCount = countWords(trimmed);

  if (!trimmed) {
    if (options?.allowEmpty) {
      return { valid: true, wordCount: 0 };
    }
    return {
      valid: false,
      wordCount: 0,
      error: 'Message is required.',
    };
  }

  if (wordCount > MAX_POST_BODY_WORDS) {
    return {
      valid: false,
      wordCount,
      error: `Message cannot exceed ${MAX_POST_BODY_WORDS} words (currently ${wordCount} words).`,
    };
  }

  if (trimmed.length > MAX_POST_BODY_CHARS) {
    return {
      valid: false,
      wordCount,
      error: `Message cannot exceed ${MAX_POST_BODY_CHARS} characters.`,
    };
  }

  return { valid: true, wordCount };
}
