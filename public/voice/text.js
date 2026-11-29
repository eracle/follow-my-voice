// Turning script text and recognizer transcripts into comparable words.
// Pure functions, no DOM: unit-tested with `node --test`.

/** Lowercase, strip accents, drop everything that is not a letter or digit. */
export function normalize(word) {
  return String(word)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

/**
 * Split a script into display tokens. Each token keeps its original text
 * (with punctuation) for display, plus a normalized form used for matching.
 * Hyphenated / slashed compounds are split so each part must be spoken.
 * Tokens with no letters/digits (e.g. "—", "&") are marked isWord=false and skipped.
 */
export function tokenize(text) {
  const tokens = [];
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((line, lineIdx) => {
    const parts = line.split(/\s+/).filter(Boolean);
    for (const part of parts) {
      // split "well-known" -> "well-", "known" ; "and/or" -> "and/", "or"
      const pieces = part.match(/[^\-–—/]+[\-–—/]*|[\-–—/]+/g) || [part];
      for (const piece of pieces) {
        const norm = normalize(piece);
        tokens.push({ text: piece, norm, isWord: norm.length > 0, joinNext: /[\-–—/]$/.test(piece) });
      }
    }
    if (lineIdx < lines.length - 1) {
      tokens.push({ text: '\n', norm: '', isWord: false, newline: true });
    }
  });
  return tokens;
}

/** Split a recognizer transcript into words. */
export function splitTranscript(transcript) {
  return String(transcript).split(/[\s\-–—/]+/).filter(Boolean);
}

/** Index of the first word token at or after `i` (or tokens.length). */
export function nextWordIndex(tokens, i) {
  while (i < tokens.length && !tokens[i].isWord) i++;
  return i;
}

/** Index of the last word token strictly before `i` (or -1). */
export function prevWordIndex(tokens, i) {
  i--;
  while (i >= 0 && !tokens[i].isWord) i--;
  return i;
}
