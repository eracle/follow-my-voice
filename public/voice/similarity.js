// How much a heard word looks like a script word, by spelling.
// Pure functions, no DOM: unit-tested with `node --test`.
// Sound-based similarity is in phonetic.js; beam.js uses the better of the two.

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty'];
const WORD_TO_DIGIT = new Map(NUMBER_WORDS.map((w, i) => [w, String(i)]));

/** Levenshtein distance with early exit when above `max`. */
export function levenshtein(a, b, max = Infinity) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = new Array(b.length + 1);
  let cur = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

function numericForm(w) {
  if (/^\d+$/.test(w)) return String(Number(w));
  return WORD_TO_DIGIT.get(w);
}

/**
 * How much the heard (normalized) word looks like the target (normalized)
 * word, 0..1. Equal words and equal numbers ("3" / "three") give 1.
 * `fuzziness` 0..1: 0 = exact only. Default 0.25 allows ~1 typo per 4 letters
 * on longer words, scored 1 - edits/length; short words (<=4 letters) must
 * be equal. Anything further apart scores 0. `maxEdits` caps the edits further
 * (beam.js uses it for merged/split words, so no part can go missing).
 */
export function spellingSimilarity(target, heard, fuzziness = 0.25, maxEdits = Infinity) {
  if (!target || !heard) return 0;
  if (target === heard) return 1;
  const nt = numericForm(target);
  if (nt !== undefined && nt === numericForm(heard)) return 1;
  if (fuzziness <= 0) return 0;
  if (Math.min(target.length, heard.length) <= 4) return 0;
  const len = Math.max(target.length, heard.length);
  const allowed = Math.floor(Math.min(len * fuzziness, maxEdits));
  if (allowed < 1) return 0;
  const d = levenshtein(target, heard, allowed);
  return d <= allowed ? 1 - d / len : 0;
}
