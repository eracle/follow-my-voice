// Recording a take: what was said on the prompter, kept as text to read back
// in a later run. Pure code, no DOM: unit-tested with `node --test`.

import { normalize } from './voice/text.js';

// ── Parts ──

/**
 * The part (blank-line separated paragraph) each token belongs to.
 * Returns an array of tokens.length + 1 entries, so the end of the script
 * (cursor === tokens.length) has a part too.
 */
export function partIndex(tokens) {
  const parts = new Array(tokens.length + 1);
  let part = 0;
  let newlines = 0;
  tokens.forEach((tok, i) => {
    if (tok.newline) newlines++;
    else {
      if (newlines > 1) part++;
      newlines = 0;
    }
    parts[i] = part;
  });
  parts[tokens.length] = part;
  return parts;
}

// ── Recorder ──

/**
 * Collects the recognizer's final results of one take as lines. tinyasr ends a
 * result at the end of a sentence, the browser's recognition at a pause.
 * A line during which the cursor moved into another part (the move-on phrase
 * was said, or a jump) closes a paragraph in the transcript.
 */
export class TakeRecorder {
  /**
   * @param {number[]} parts  partIndex() of the script
   * @param {number} cursor   where the take starts
   */
  constructor(parts, cursor) {
    this.parts = parts;
    this.part = this.partAt(cursor);
    this.lines = [];
  }

  partAt(cursor) {
    return this.parts[Math.max(0, Math.min(cursor, this.parts.length - 1))];
  }

  /** A final result was heard; `cursor` is where the prompter is after it. */
  add(transcript, cursor) {
    const text = String(transcript).trim().replace(/\s+/g, ' ');
    if (!normalize(text)) return;
    const part = this.partAt(cursor);
    this.lines.push({ text, partEnd: part !== this.part });
    this.part = part;
  }

  /** The cursor was moved by hand: what was said before belongs to the part left. */
  jumped(cursor) {
    const part = this.partAt(cursor);
    if (part === this.part) return;
    if (this.lines.length) this.lines[this.lines.length - 1].partEnd = true;
    this.part = part;
  }

  get isEmpty() { return this.lines.length === 0; }

  text() { return formatTake(this.lines); }
}

/** One line per result, first letter capitalized, a blank line after each part. */
export function formatTake(lines) {
  return lines
    .map((l) => l.text.charAt(0).toUpperCase() + l.text.slice(1) + (l.partEnd ? '\n' : ''))
    .join('\n')
    .trim();
}

// ── History ──

export const TAKES_KEY = 'vtp.takes.v1';
export const MAX_TAKES = 10;

/**
 * Past takes, newest first, kept in a Storage (localStorage in the browser).
 * Each take: {id (ms timestamp), text (editable transcript), script (what was
 * on the prompter while it was recorded)}.
 */
export class TakeHistory {
  /** @param {{getItem(k: string): string|null, setItem(k: string, v: string): void}} storage */
  constructor(storage, limit = MAX_TAKES) {
    this.storage = storage;
    this.limit = limit;
    this.takes = this.load();
  }

  load() {
    try {
      const takes = JSON.parse(this.storage.getItem(TAKES_KEY));
      return Array.isArray(takes) ? takes : [];
    } catch {
      return [];
    }
  }

  save() {
    try { this.storage.setItem(TAKES_KEY, JSON.stringify(this.takes)); } catch { /* quota */ }
  }

  get(id) { return this.takes.find((t) => t.id === id); }

  /** Keep a new take; the oldest is dropped past the limit. Returns it. */
  add(text, script, id = Date.now()) {
    const take = { id, text, script };
    this.takes = [take, ...this.takes].slice(0, this.limit);
    this.save();
    return take;
  }

  update(id, text) {
    const take = this.get(id);
    if (!take) return;
    take.text = text;
    this.save();
  }

  remove(id) {
    this.takes = this.takes.filter((t) => t.id !== id);
    this.save();
  }
}

/** File name for a downloaded take: take-2026-12-02-1843.txt (local time). */
export function takeFileName(id, extension = 'txt') {
  const d = new Date(id);
  const p = (n) => String(n).padStart(2, '0');
  return `take-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${extension}`;
}
