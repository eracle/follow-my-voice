// Turning a stream of (revisable) recognition results into cursor movement.
// Pure class, no DOM: unit-tested with `node --test`.

import { splitTranscript, nextWordIndex } from './text.js';
import {
  buildModel, withPhones, initialBeam, stepBeamAny, committedPosition,
} from './beam.js';
import { speakable } from './phonetic.js';

/**
 * The tracker keeps a beam of hypotheses about where the speaker is (beam.js).
 *
 * Results (identified by session + index) are kept in arrival order. `base` is
 * the beam after every result that is already final and folded in; on each
 * update the open results are replayed from `base`, so revised interim text
 * replaces its earlier version instead of being counted twice, and evidence
 * carries over from one result to the next.
 *
 * The cursor never moves backwards because of recognition, only by jumpTo().
 *
 * Pronunciations (`opts.phones`, see beam.js) may arrive after the words were
 * heard. Call phonesChanged() when they do: the model is rebuilt and the open
 * results are replayed with them. A final result is only folded into `base`
 * once the pronunciation of every word in it is known (or known missing).
 */
export class SpeechTracker {
  constructor(tokens, opts = {}) {
    this.tokens = tokens;
    this.opts = opts;
    this.model = buildModel(tokens, opts.phones);
    this.cursor = nextWordIndex(tokens, 0);
    this.base = initialBeam(this.model.ordinal(this.cursor));
    this.beam = this.base;
    this.results = new Map(); // key -> {alts: words per alternative, skip: per alternative, final, out}
  }

  setOptions(opts) { this.opts = { ...this.opts, ...opts }; }

  /** New pronunciations are available: use them. Returns the cursor. */
  phonesChanged() {
    this.model = withPhones(this.model, this.opts.phones);
    this.replay();
    this.fold();
    return this.cursor;
  }

  /**
   * Feed one result: its transcript, or its alternative transcripts (best
   * first; see stepBeamAny). Returns the (possibly new) cursor.
   */
  update(key, transcripts) {
    let r = this.results.get(key);
    if (!r) {
      r = { alts: [], skip: [], final: false, out: null };
      this.results.set(key, r);
    }
    const seen = new Set();
    r.alts = [];
    for (const t of [].concat(transcripts)) {
      const words = splitTranscript(t);
      const id = words.join(' ').toLowerCase();
      if (words.length && !seen.has(id)) { seen.add(id); r.alts.push(words); }
    }
    this.replay();
    return this.cursor;
  }

  /** The words of each alternative not consumed by a jumpTo(). */
  unread(r) {
    return r.alts.map((w, j) => w.slice(r.skip[j] ?? r.skip[0] ?? 0));
  }

  replay() {
    let beam = this.base;
    for (const r of this.results.values()) {
      beam = stepBeamAny(this.model, beam, this.unread(r), this.opts);
      r.out = beam;
    }
    this.beam = beam;
    const next = this.model.tokenIndex(committedPosition(beam, this.opts));
    if (next > this.cursor) this.cursor = next;
  }

  /** A result is final: fold it (and any final results before it) into `base`. */
  finish(key) {
    const r = this.results.get(key);
    if (!r) return;
    r.final = true;
    this.fold();
  }

  fold() {
    for (const [k, x] of this.results) {
      if (!x.final || !this.pronounced(x)) break;
      if (x.out) this.base = x.out;
      this.results.delete(k);
    }
  }

  pronounced(r) {
    const phones = this.opts.phones;
    if (!phones) return true;
    return this.unread(r).flat().every((w) => phones(speakable(w)) !== undefined);
  }

  /** Start a fresh recognition session: old result keys are void. */
  resetSession() {
    this.base = this.beam;
    this.results.clear();
  }

  /**
   * Manually move the cursor. Words already heard in ongoing results are
   * ignored from now on so they cannot push the cursor again.
   */
  jumpTo(index) {
    this.cursor = Math.max(0, Math.min(nextWordIndex(this.tokens, index), this.tokens.length));
    this.base = initialBeam(this.model.ordinal(this.cursor));
    this.beam = this.base;
    for (const r of this.results.values()) {
      r.skip = r.alts.map((w) => w.length);
      r.out = this.base;
    }
    return this.cursor;
  }
}
