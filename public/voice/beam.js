// Following the speaker through the script with a beam search.
// Pure functions, no DOM: unit-tested with `node --test`.
//
// Instead of one cursor that either moves or doesn't on each heard word, we
// keep several hypotheses about where the speaker is (a "beam"), each with a
// score. Every heard word extends each hypothesis in a few ways (match the
// next word, skip some script words, ignore the heard word, ...) and only the
// best ones are kept. A word the recognizer never gets right no longer blocks
// the prompter: the "skip it" hypothesis wins as soon as the following words
// match. The displayed cursor only moves to positions that every plausible
// hypothesis agrees on (see committedPosition).
//
// Positions are word ordinals: 0 = before the first script word,
// model.words.length = end of script. A hypothesis at position p means
// "the next word the speaker will say is words[p]".
//
// A match is worth weight × similarity, where similarity (0..1) is the better
// of spelling (similarity.js) and sound (phonetic.js). Pronunciations come
// from `opts.phones`, a lookup speakable word -> phoneme list, which returns
// null when there is none and undefined while it is still being computed.
// Without it (or before it answers) matching falls back to spelling alone.

import { normalize } from './text.js';
import { spellingSimilarity } from './similarity.js';
import { speakable, soundSimilarity } from './phonetic.js';

export const DEFAULTS = {
  fuzziness: 0.25,
  ignoreCost: 0.3,   // heard word that matches nothing (filler, ad-lib, misrecognition)
  skipCost: 1.0,     // per script word skipped before a match
  maxSkip: 3,        // longest local skip; longer jumps go through anchors
  jumpCost: 2.5,     // re-locating on a rare word anywhere in the script
  beamWidth: 16,
  altCost: 0.2,      // per rank, for the recognizer's 2nd, 3rd... alternative transcript
  pruneBelow: 5,     // drop hypotheses this far below the best
  margin: 0.75,      // hypotheses within this of the best are "plausible"
};

/** How much a match on this word is worth: short words are weak evidence. */
function weightOf(word) {
  if (word.length <= 2) return 0.5;
  if (word.length <= 4) return 0.75;
  return 1;
}

/**
 * Precompute what the search needs from the tokenized script.
 * Anchors are rare, long words (>= 5 letters, at most 3 occurrences): hearing
 * one lets a hypothesis start there, which handles skipped or restarted passages.
 * They can be found by spelling or by sound (phoneAnchors).
 * `phonesOf` is the pronunciation lookup (see top of file); when it learns
 * new words, refresh the model with withPhones().
 */
export function buildModel(tokens, phonesOf = () => null) {
  const words = [];
  const says = [];         // ordinal -> speakable form, for pronunciation lookups
  const tokenOf = [];      // ordinal -> token index
  const ordinalAt = [];    // token index -> ordinal of the first word at/after it
  tokens.forEach((t, i) => {
    ordinalAt[i] = words.length;
    if (t.isWord) { words.push(t.norm); says.push(speakable(t.text) || t.norm); tokenOf.push(i); }
  });
  ordinalAt[tokens.length] = words.length;

  const occurrences = new Map();
  words.forEach((w, o) => {
    if (w.length < 5) return;
    if (!occurrences.has(w)) occurrences.set(w, []);
    occurrences.get(w).push(o);
  });
  const anchors = new Map();
  for (const [w, list] of occurrences) if (list.length <= 3) anchors.set(w, list);

  return withPhones({
    words,
    says,
    weights: words.map(weightOf),
    anchors,
    tokenCount: tokens.length,
    /** ordinal -> token index (tokens.length for the end of script) */
    tokenIndex: (o) => (o < tokenOf.length ? tokenOf[o] : tokens.length),
    /** token index -> ordinal */
    ordinal: (i) => ordinalAt[Math.max(0, Math.min(i, tokens.length))],
  }, phonesOf);
}

/** The model with pronunciations from `phonesOf`, and anchors found by sound. */
export function withPhones(model, phonesOf = () => null) {
  const phones = model.says.map((w) => phonesOf(w) || null);
  const phoneAnchors = new Map();
  for (const list of model.anchors.values()) {
    const ph = phones[list[0]];
    if (!ph) continue;
    const key = ph.join('');
    phoneAnchors.set(key, [...(phoneAnchors.get(key) || []), ...list]);
  }
  return { ...model, phones, phoneAnchors };
}

/** A beam with a single, certain hypothesis. */
export function initialBeam(pos) {
  return [{ pos, score: 0 }];
}

function relax(map, pos, score) {
  const old = map.get(pos);
  if (old === undefined || score > old) map.set(pos, score);
}

function prune(map, o) {
  const list = [...map].map(([pos, score]) => ({ pos, score }));
  list.sort((a, b) => b.score - a.score || a.pos - b.pos);
  if (!list.length) return list;
  const floor = list[0].score - o.pruneBelow;
  return list.filter((h) => h.score >= floor).slice(0, o.beamWidth);
}

/**
 * Extend `beam` with the heard words and return the new beam
 * (sorted best first, best score normalized to 0).
 * For several alternative transcripts of the same speech, use stepBeamAny.
 * @param {ReturnType<typeof buildModel>} model
 * @param {{pos: number, score: number}[]} beam
 * @param {string[]} heardRaw  heard words (raw or normalized)
 * @param {Partial<typeof DEFAULTS>} opts
 */
export function stepBeam(model, beam, heardRaw, opts = {}) {
  const out = extend(model, beam, heardRaw, { ...DEFAULTS, ...opts });
  return out ? normalized(out) : beam;
}

/**
 * Like stepBeam, for the recognizer's alternative transcripts of the same
 * speech (best first). Every alternative extends the same beam and the results
 * are merged, keeping each position's best score: each hypothesis follows
 * whichever alternative fits it best, so a word that is only right in the 2nd
 * alternative still counts. Alternative `r` costs `r·altCost`, so the extra
 * guesses need a little more evidence than the recognizer's first choice.
 * @param {string[][]} alternatives  heard words of each alternative
 */
export function stepBeamAny(model, beam, alternatives, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const merged = new Map();
  alternatives.forEach((heardRaw, rank) => {
    const out = extend(model, beam, heardRaw, o);
    if (out) for (const h of out) relax(merged, h.pos, h.score - rank * o.altCost);
  });
  const out = prune(merged, o);
  return out.length ? normalized(out) : beam;
}

function normalized(list) {
  const best = list[0].score;
  return list.map((x) => ({ pos: x.pos, score: x.score - best }));
}

/** One stepBeam without normalizing; null when every hypothesis died. */
function extend(model, beam, heardRaw, o) {
  const { words, phones, weights, anchors, phoneAnchors } = model;
  const W = words.length;
  const phonesOf = o.phones || (() => null);
  const heard = [];
  for (const raw of heardRaw) {
    const norm = normalize(raw);
    if (norm) heard.push({ norm, ph: phonesOf(speakable(raw)) || null });
  }
  const cat = (a, b) => (a && b ? a.concat(b) : null);
  // similarity of heard word(s) to script word(s), 0..1
  const sim = (tNorm, tPh, hNorm, hPh) => Math.max(
    spellingSimilarity(tNorm, hNorm, o.fuzziness),
    tPh && hPh ? soundSimilarity(tPh, hPh, o.fuzziness) : 0,
  );
  // the same for a merged/split word made of parts a and b: fewer edits than
  // half the shorter part, so "market" cannot pass for "the market"
  const simParts = (tNorm, tPh, hNorm, hPh, a, b, aPh, bPh) => Math.max(
    spellingSimilarity(tNorm, hNorm, o.fuzziness, Math.min(a.length, b.length) / 2),
    tPh && hPh ? soundSimilarity(tPh, hPh, o.fuzziness, Math.min(aPh.length, bPh.length) / 2) : 0,
  );

  // layers[i] = hypotheses after consuming i heard words (a split consumes two)
  const layers = [new Map(beam.map((h) => [h.pos, h.score]))];
  for (let i = 0; i < heard.length; i++) {
    const cur = prune(layers[i], o);
    layers[i] = null;
    const next = layers[i + 1] ??= new Map();
    const h = heard[i];
    if (!cur.length) continue;

    const h2 = i + 1 < heard.length ? heard[i + 1] : null;
    const hh = h2 && { norm: h.norm + h2.norm, ph: cat(h.ph, h2.ph) };
    // per script position: [match, merge, split] similarity, shared by all
    // hypotheses that reach that position for this heard word
    const memo = new Map();
    const sims = (p) => {
      let m = memo.get(p);
      if (m) return m;
      const s1 = sim(words[p], phones[p], h.norm, h.ph);
      const s2 = p + 1 < W
        ? simParts(words[p] + words[p + 1], cat(phones[p], phones[p + 1]), h.norm, h.ph,
          words[p], words[p + 1], phones[p], phones[p + 1])
        : 0;
      const s3 = hh && (words[p].length > 4 || phones[p]?.length > 4)
        ? simParts(words[p], phones[p], hh.norm, hh.ph, h.norm, h2.norm, h.ph, h2.ph)
        : 0;
      memo.set(p, m = [s1, s2, s3]);
      return m;
    };
    for (const { pos, score } of cur) {
      relax(next, pos, score - o.ignoreCost);
      for (let k = 0; k <= o.maxSkip && pos + k < W; k++) {
        const p = pos + k;
        const base = score - k * o.skipCost;
        const [s1, s2, s3] = sims(p);
        // the next word (possibly after skipping k words)
        if (s1 > 0) relax(next, p + 1, base + weights[p] * s1);
        // recognizer merged two script words: "everyday" for "every day"
        if (s2 > 0) relax(next, p + 2, base + (weights[p] + weights[p + 1]) * s2);
        // recognizer split one script word: "some thing" for "something"
        if (s3 > 0) relax(layers[i + 2] ??= new Map(), p + 1, base + weights[p] * s3);
      }
    }
    // a rare word heard anywhere in the script: maybe the speaker jumped there
    const at = anchors.get(h.norm) || (h.ph && phoneAnchors.get(h.ph.join('')));
    if (at) for (const p of at) relax(next, p + 1, cur[0].score - o.jumpCost + weights[p]);
  }

  const out = prune(layers[heard.length], o);
  return out.length ? out : null;
}

/**
 * The furthest position every plausible hypothesis has reached: the minimum
 * position among hypotheses scoring within `margin` of the best. Moving the
 * cursor there is safe whichever of them turns out to be right.
 */
export function committedPosition(beam, opts = {}) {
  const margin = opts.margin ?? DEFAULTS.margin;
  if (!beam.length) return 0;
  const floor = beam[0].score - margin;
  let min = Infinity;
  for (const h of beam) if (h.score >= floor && h.pos < min) min = h.pos;
  return min;
}
