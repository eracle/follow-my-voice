// Comparing words by how they sound.
// Pure functions, no DOM: unit-tested with `node --test`.
//
// Pronunciations come from eSpeak NG (vendor/phonemizer.js, run in a worker by
// phonetics.js) as IPA strings such as "twˈɛnti wˌʌn". toSegments() turns them
// into phoneme lists, and phoneDistance() is an edit distance over those lists
// where similar sounds are cheap to swap: /t/ for /d/ (voicing only) costs
// less than /t/ for /m/, and close vowels cost less than distant ones.

/**
 * The form of a script or heard word that we ask eSpeak to pronounce:
 * lowercase, letters/digits/apostrophes only ("Don't," -> "don't"), digit
 * groups kept together ("1,000" stays "1,000" so it reads as one thousand).
 */
export function speakable(word) {
  return String(word)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/(\d)[.,](?=\d)/g, '$1\u0000')
    .replace(/[^\p{L}\p{N}'\u0000]+/gu, '')
    .replace(/\u0000/g, ',')
    .replace(/^'+|'+$/g, '');
}

const MERGE = new Set(['tʃ', 'dʒ', 'aɪ', 'eɪ', 'ɔɪ', 'aʊ', 'oʊ', 'əʊ', 'eə', 'ɪə', 'ʊə']);

/**
 * IPA string -> phoneme list. Stress, length, spaces and syllable marks are
 * dropped (they vary with context more than with the word), diacritics stay
 * attached to their phoneme, affricates and diphthongs are one phoneme.
 */
export function toSegments(ipa) {
  const plain = String(ipa).replace(/[ˈˌːˑ\s‿.|-]/g, '');
  const segs = [];
  for (const ch of plain) {
    if (/[\p{M}ʰʲʷˠˤ̃]/u.test(ch) && segs.length) segs[segs.length - 1] += ch;
    else if (segs.length && MERGE.has(segs[segs.length - 1] + ch)) segs[segs.length - 1] += ch;
    else segs.push(ch);
  }
  return segs;
}

// ---------------------------------------------------------------- sound classes

// Vowels that are easy to confuse share a group. A vowel may be in several.
const VOWEL_GROUPS = [
  ['i', 'ɪ', 'ᵻ', 'ɪə'],
  ['e', 'ɛ', 'eɪ', 'eə'],
  ['æ', 'a', 'ɐ'],
  ['ʌ', 'ə', 'ɐ', 'ɜ'],
  ['ɑ', 'ɒ', 'ɔ', 'a'],
  ['o', 'oʊ', 'əʊ', 'ɔ'],
  ['u', 'ʊ', 'ʊə'],
  ['ɜ', 'ɚ', 'ɝ', 'ə'],
  ['aɪ', 'a'], ['aʊ', 'a'], ['ɔɪ', 'ɔ'],
];
const VOWELS = new Set(VOWEL_GROUPS.flat());
const groupsOf = new Map();
VOWEL_GROUPS.forEach((g, i) => g.forEach((v) => {
  if (!groupsOf.has(v)) groupsOf.set(v, new Set());
  groupsOf.get(v).add(i);
}));

// consonant -> [place, manner, voiced]
const CONSONANTS = {
  p: ['lab', 'stop', 0], b: ['lab', 'stop', 1], m: ['lab', 'nasal', 1], w: ['lab', 'approx', 1],
  f: ['labdent', 'fric', 0], v: ['labdent', 'fric', 1],
  θ: ['dent', 'fric', 0], ð: ['dent', 'fric', 1],
  t: ['alv', 'stop', 0], d: ['alv', 'stop', 1], s: ['alv', 'fric', 0], z: ['alv', 'fric', 1],
  n: ['alv', 'nasal', 1], l: ['alv', 'approx', 1], ɹ: ['alv', 'approx', 1], r: ['alv', 'approx', 1],
  ɾ: ['alv', 'tap', 1],
  ʃ: ['post', 'fric', 0], ʒ: ['post', 'fric', 1], tʃ: ['post', 'affr', 0], dʒ: ['post', 'affr', 1],
  j: ['pal', 'approx', 1],
  k: ['vel', 'stop', 0], ɡ: ['vel', 'stop', 1], g: ['vel', 'stop', 1], ŋ: ['vel', 'nasal', 1], x: ['vel', 'fric', 0],
  h: ['glot', 'fric', 0], ʔ: ['glot', 'stop', 0],
};
// pairs closer than their features suggest
const SPECIAL = new Map([
  ['ɾ|t', 0.2], ['ɾ|d', 0.2], // American flap: "water", "better"
  ['ɚ|ɹ', 0.5], ['ɝ|ɹ', 0.5],
]);
// sounds that come and go between pronunciations: cheap to insert or delete
const WEAK = new Set(['ə', 'ɐ', 'ᵻ', 'h', 'ʔ']);

const base = (s) => s.replace(/[\p{M}ʰʲʷˠˤ]/gu, '');

const costCache = new Map();

/** Cost of hearing phoneme `b` where `a` was expected (0..1). */
export function substitutionCost(a, b) {
  if (a === b) return 0;
  const key = `${a}|${b}`;
  let c = costCache.get(key);
  if (c === undefined) costCache.set(key, c = computeCost(a, b));
  return c;
}

function computeCost(a, b) {
  const x = base(a);
  const y = base(b);
  if (x === y) return 0.1; // differs only by a diacritic
  const special = SPECIAL.get(x < y ? `${x}|${y}` : `${y}|${x}`);
  if (special !== undefined) return special;
  const vx = VOWELS.has(x);
  const vy = VOWELS.has(y);
  if (vx && vy) {
    for (const g of groupsOf.get(x)) if (groupsOf.get(y).has(g)) return 0.25;
    return 0.5;
  }
  const cx = CONSONANTS[x];
  const cy = CONSONANTS[y];
  if (!cx || !cy) return 1;
  const diffs = (cx[0] !== cy[0]) + (cx[1] !== cy[1]) + (cx[2] !== cy[2]);
  if (diffs === 1) return cx[2] !== cy[2] ? 0.3 : 0.5;
  if (diffs === 2) return 0.8;
  return 1;
}

const indelCost = (s) => (WEAK.has(base(s)) ? 0.5 : 1);

/**
 * Weighted edit distance between two phoneme lists, with early exit:
 * returns Infinity as soon as the distance must exceed `max`.
 */
export function phoneDistance(a, b, max = Infinity) {
  let prev = new Array(b.length + 1);
  let cur = new Array(b.length + 1);
  prev[0] = 0;
  for (let j = 1; j <= b.length; j++) prev[j] = prev[j - 1] + indelCost(b[j - 1]);
  for (let i = 1; i <= a.length; i++) {
    const del = indelCost(a[i - 1]);
    cur[0] = prev[0] + del;
    let rowMin = cur[0];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + del,
        cur[j - 1] + indelCost(b[j - 1]),
        prev[j - 1] + substitutionCost(a[i - 1], b[j - 1]),
      );
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return Infinity;
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

/**
 * How much the heard pronunciation sounds like the expected one, 0..1.
 * Same sounds (homophones: "there"/"their", "two"/"2") give 1. With
 * `fuzziness` > 0, near-misses score 1 - distance/length, within limits:
 * up to 2 phonemes must sound the same, 3-4 phonemes allow one close swap
 * (a voicing or vowel-neighbour difference), longer words ~1 edit per
 * 1/fuzziness phonemes. Anything further apart scores 0. `maxDistance`
 * caps the distance further (see spellingSimilarity's maxEdits).
 */
export function soundSimilarity(a, b, fuzziness = 0.25, maxDistance = Infinity) {
  if (!a || !b || !a.length || !b.length) return 0;
  const n = Math.max(a.length, b.length);
  const lengthGap = Math.abs(a.length - b.length) * 0.5; // the cheapest insertions
  let allowed;
  if (fuzziness <= 0 || n <= 2) allowed = 0;
  else if (n <= 4) allowed = 0.3;
  else allowed = n * fuzziness;
  allowed = Math.min(allowed, maxDistance);
  if (lengthGap > allowed + 1e-9) return 0;
  const d = phoneDistance(a, b, allowed);
  return d <= allowed + 1e-9 ? 1 - d / n : 0;
}
