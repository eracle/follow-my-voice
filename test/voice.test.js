import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, tokenize, nextWordIndex } from '../public/voice/text.js';
import { phraseStarts } from '../public/scroll.js';
import { spellingSimilarity } from '../public/voice/similarity.js';
import {
  speakable, toSegments, substitutionCost, soundSimilarity,
} from '../public/voice/phonetic.js';
import { SpeechTracker } from '../public/voice/tracker.js';
import { phonemize } from '../public/vendor/phonemizer.js';

// The same pronunciations the browser worker produces (phonetics-worker.js).
const pronounced = new Map();
async function pronounce(word) {
  const w = speakable(word);
  if (w && !pronounced.has(w)) {
    const segs = toSegments((await phonemize(w, 'en-us')).join(' '));
    pronounced.set(w, segs.length ? segs : null);
  }
  return pronounced.get(w) ?? null;
}
/** A synchronous lookup (as beam.js needs) knowing every word of `texts`. */
async function phonesFor(...texts) {
  for (const t of texts) for (const w of String(t).split(/[\s\-–—/]+/)) await pronounce(w);
  return (w) => (w ? pronounced.get(w) ?? null : null);
}
const sounds = async (a, b, f) => soundSimilarity(await pronounce(a), await pronounce(b), f);

const words = (tokens, i) => tokens.slice(0, i).filter((t) => t.isWord).map((t) => t.norm);

test('normalize strips punctuation, case and accents', () => {
  assert.equal(normalize('Hello,'), 'hello');
  assert.equal(normalize("Don't"), 'dont');
  assert.equal(normalize('Perché?'), 'perche');
  assert.equal(normalize('—'), '');
});

test('tokenize keeps display text, splits hyphens, marks non-words and newlines', () => {
  const t = tokenize('A well-known fact — really.\nNext line');
  assert.deepEqual(t.map((x) => x.text), ['A', 'well-', 'known', 'fact', '—', 'really.', '\n', 'Next', 'line']);
  assert.equal(t[4].isWord, false);
  assert.equal(t[6].newline, true);
});

test('spellingSimilarity: exact, graded for long words, strict for short words, numbers', () => {
  assert.equal(spellingSimilarity('teleprompter', 'teleprompter'), 1);
  const typo = spellingSimilarity('teleprompter', 'telepromter');
  assert.ok(typo > 0.9 && typo < 1);
  assert.equal(spellingSimilarity('the', 'a'), 0);
  assert.equal(spellingSimilarity('cat', 'cap'), 0);
  assert.equal(spellingSimilarity('3', 'three'), 1);
  assert.equal(spellingSimilarity('house', 'mouse', 0), 0);
  assert.equal(spellingSimilarity('hello', 'world'), 0);
});

test('speakable keeps what eSpeak needs to pronounce a word', () => {
  assert.equal(speakable("“Don’t,”"), "don't");
  assert.equal(speakable('well-'), 'well');
  assert.equal(speakable('1,000.'), '1,000');
  assert.equal(speakable('$5'), '5');
  assert.equal(speakable('—'), '');
});

test('toSegments drops stress and length, keeps affricates and diphthongs whole', () => {
  assert.deepEqual(toSegments('twˈɛnti wˌʌn'), ['t', 'w', 'ɛ', 'n', 't', 'i', 'w', 'ʌ', 'n']);
  assert.deepEqual(toSegments('dʒˈʌdʒ'), ['dʒ', 'ʌ', 'dʒ']);
  assert.deepEqual(toSegments('nˈaɪt fˈoːɹ'), ['n', 'aɪ', 't', 'f', 'o', 'ɹ']);
});

test('substitutionCost: close sounds are cheap, distant ones are not', () => {
  assert.equal(substitutionCost('t', 't'), 0);
  assert.ok(substitutionCost('t', 'd') < substitutionCost('t', 'k'));
  assert.ok(substitutionCost('t', 'k') < substitutionCost('t', 'm'));
  assert.ok(substitutionCost('ɪ', 'i') < substitutionCost('ɪ', 'ɑ'));
  assert.equal(substitutionCost('a', 't'), 1);
});

test('soundSimilarity: homophones and numbers sound the same, near-misses score less', async () => {
  assert.equal(await sounds('their', 'there'), 1);
  assert.equal(await sounds('write', 'right'), 1);
  assert.equal(await sounds('knight', 'night'), 1);
  assert.equal(await sounds('2', 'two'), 1);
  assert.equal(await sounds('2nd', 'second'), 1);
  assert.equal(await sounds('colour', 'color'), 1);
  const typo = await sounds('teleprompter', 'telepromter');
  assert.ok(typo > 0.8 && typo < 1);
  assert.equal(await sounds('hello', 'world'), 0);
  assert.equal(await sounds('cat', 'hat'), 0); // short words: no different consonants
  assert.equal(await sounds('the', 'a'), 0);
  assert.equal(await sounds('their', 'there', 0), 1); // Exact still accepts same sound
  assert.equal(await sounds('teleprompter', 'telepromter', 0), 0);
});

/**
 * Feed each string as one finished recognition result; return the words read
 * so far. Matches by spelling and sound, as in the app.
 */
async function follow(text, ...results) {
  const t = tokenize(text);
  const tr = new SpeechTracker(t, { phones: await phonesFor(text, ...results) });
  results.forEach((r, i) => { tr.update(`s0:${i}`, r); tr.finish(`s0:${i}`); });
  return words(t, tr.cursor);
}
/** The same, by spelling only (before pronunciations are available). */
function followBySpelling(text, ...results) {
  const t = tokenize(text);
  const tr = new SpeechTracker(t);
  results.forEach((r, i) => { tr.update(`s0:${i}`, r); tr.finish(`s0:${i}`); });
  return words(t, tr.cursor);
}
const all = (text) => tokenize(text).filter((x) => x.isWord).map((x) => x.norm);

test('advances on the next words, short words included', async () => {
  assert.deepEqual(await follow('The quick brown fox jumps', 'the quick'), ['the', 'quick']);
  assert.deepEqual(await follow('a cat and a dog', 'a'), ['a']);
  assert.deepEqual(await follow('a cat and a dog', 'a cat and'), ['a', 'cat', 'and']);
});

test('random speech does not move the prompter', async () => {
  assert.deepEqual(await follow('Ladies and gentlemen welcome', 'hello everybody testing one two'), []);
});

test('fillers and ad-libs between script words are ignored', async () => {
  const s = 'The quick brown fox jumps';
  assert.deepEqual(await follow(s, 'um the uh quick so yeah brown fox'), ['the', 'quick', 'brown', 'fox']);
});

test('skips punctuation-only tokens and newlines automatically', () => {
  const t = tokenize('Wait — what?\nYes');
  const tr = new SpeechTracker(t);
  tr.update('s0:0', 'wait what yes');
  assert.equal(tr.cursor, t.length);
});

test('merged and split words are handled', async () => {
  assert.deepEqual(await follow('every day something new', 'everyday'), ['every', 'day']);
  assert.deepEqual(await follow('every day something new', 'everyday', 'some thing new'), all('every day something new'));
  // a merge must account for both words: "market" is not "the market" or "a market"
  assert.deepEqual(await follow('to the market', 'to market'), ['to']);
  assert.deepEqual(await follow('to a market', 'to market'), ['to']);
  assert.deepEqual(followBySpelling('to a market', 'to market'), ['to']);
});

test('repeated script words advance one at a time', async () => {
  assert.deepEqual(await follow('very very good', 'very'), ['very']);
  assert.deepEqual(await follow('very very good', 'very', 'very'), ['very', 'very']);
});

test('a dropped word is skipped once the following words confirm it', async () => {
  const s = 'I went to the market today';
  assert.deepEqual(await follow(s, 'i went to market today'), all(s));
  // a single stray match ahead is not enough to jump
  assert.deepEqual(await follow(s, 'i went to market'), ['i', 'went', 'to']);
});

test('confirmation can come from the next recognition result', async () => {
  const s = 'I went to the market today and bought apples';
  assert.deepEqual(await follow(s, 'i went to market', 'today and'), ['i', 'went', 'to', 'the', 'market', 'today', 'and']);
});

test('a word the recognizer never gets right does not block the prompter', async () => {
  const s = 'We spent $5 on the 2nd day with Kubernetes and then we left';
  assert.deepEqual(await follow(s, 'we spent five dollars on the second day with cooper netties and then we left'), all(s));
  // homophones on short words
  const h = 'They left their bags over there';
  assert.deepEqual(await follow(h, 'they left there bags over there'), all(h));
});

test('several missed words in a row are recovered with enough confirmation', async () => {
  const s = 'one two three four five six seven eight nine ten';
  assert.deepEqual(await follow(s, 'one two six seven eight nine'), all(s).slice(0, 9));
});

test('jumping ahead a whole passage relocates on rare words', async () => {
  const s = 'First we talk about cooking. It takes a lot of patience and practice. '
    + 'Then we discuss gardening tomatoes in summer weather.';
  assert.deepEqual(
    await follow(s, 'first we talk about cooking', 'then we discuss gardening tomatoes'),
    all('First we talk about cooking. It takes a lot of patience and practice. Then we discuss gardening tomatoes'),
  );
});

test('restarting a sentence does not push the cursor forward, reading on does', () => {
  const s = 'Remember to breathe slowly before the important presentation starts today';
  const t = tokenize(s);
  const tr = new SpeechTracker(t);
  tr.update('s0:0', 'remember to breathe slowly before the');
  tr.finish('s0:0');
  const at = tr.cursor;
  tr.update('s0:1', 'remember to breathe slowly before the');
  assert.equal(tr.cursor, at);
  tr.update('s0:1', 'remember to breathe slowly before the important presentation');
  assert.deepEqual(words(t, tr.cursor), all('Remember to breathe slowly before the important presentation'));
});

test('SpeechTracker: interim revisions do not double count', () => {
  const t = tokenize('one small step for man');
  const tr = new SpeechTracker(t);
  tr.update('s0:0', 'one');
  tr.update('s0:0', 'one small');
  tr.update('s0:0', 'one small stop'); // misheard interim
  assert.deepEqual(words(t, tr.cursor), ['one', 'small']);
  tr.update('s0:0', 'one small step'); // revised
  assert.deepEqual(words(t, tr.cursor), ['one', 'small', 'step']);
  tr.finish('s0:0');
  tr.update('s0:1', 'for');
  tr.update('s0:1', 'for man');
  assert.equal(tr.cursor, t.length);
});

test('SpeechTracker: repeated (duplicated) results are ignored', () => {
  const t = tokenize('alpha beta gamma delta');
  const tr = new SpeechTracker(t);
  tr.update('s0:0', 'alpha beta');
  // Android sometimes re-sends earlier text in a new result
  tr.update('s0:1', 'alpha beta');
  assert.deepEqual(words(t, tr.cursor), ['alpha', 'beta']);
  tr.update('s0:1', 'alpha beta gamma');
  assert.deepEqual(words(t, tr.cursor), ['alpha', 'beta', 'gamma']);
});

test('SpeechTracker: jumpTo ignores words already heard in open results', () => {
  const t = tokenize('red green blue red green blue');
  const tr = new SpeechTracker(t);
  tr.update('s0:0', 'red green');
  tr.jumpTo(nextWordIndex(t, 3)); // jump to the second "red"
  tr.update('s0:0', 'red green'); // same interim again: must not move
  assert.equal(tr.cursor, 3);
  tr.update('s0:0', 'red green red');
  assert.equal(tr.cursor, 4);
});

test('by sound: homophones count at once, without waiting for confirmation', async () => {
  assert.deepEqual(await follow('Please write it down', 'please right'), ['please', 'write']);
  assert.deepEqual(followBySpelling('Please write it down', 'please right'), ['please']);
  assert.deepEqual(await follow('I knew the new rules', 'i new the knew'), ['i', 'knew', 'the', 'new']);
});

test('by sound: numbers of any size match their spoken form', async () => {
  assert.deepEqual(await follow('We sold 21 cars and 35 vans', 'we sold twenty one cars and thirty five vans'),
    all('We sold 21 cars and 35 vans'));
  assert.deepEqual(await follow('Meet on the 2nd floor', 'meet on the second floor'), all('Meet on the 2nd floor'));
});

test('by sound: a misheard name or near-miss still matches', async () => {
  assert.deepEqual(await follow('Deploy it on Kubernetes today', 'deploy it on cooper netties'),
    ['deploy', 'it', 'on', 'kubernetes']);
  assert.deepEqual(await follow('Our new teleprompter app', 'our new telepromter'), ['our', 'new', 'teleprompter']);
});

test('by sound: a jump can relocate on a rare word spelled differently', async () => {
  const s = 'First we talk about cooking. It takes a lot of patience and practice. '
    + 'Then our neighbour paints the colourful theatre.';
  const heard = ['first we talk about cooking', 'our neighbor paints the colorful theater'];
  assert.deepEqual(await follow(s, ...heard), all(s));
});

test('SpeechTracker: a final result waits for its pronunciations before it is folded', () => {
  const t = tokenize('Please write it down');
  let ready = false;
  const known = { please: ['p', 'l', 'i', 'z'], write: ['ɹ', 'aɪ', 't'], right: ['ɹ', 'aɪ', 't'], it: ['ɪ', 't'], down: ['d', 'aʊ', 'n'] };
  const phones = (w) => (w === 'right' && !ready ? undefined : known[w] ?? null);
  const tr = new SpeechTracker(t, { phones });
  tr.update('s0:0', 'please right');
  tr.finish('s0:0');
  assert.deepEqual(words(t, tr.cursor), ['please']);
  ready = true;
  tr.phonesChanged();
  assert.deepEqual(words(t, tr.cursor), ['please', 'write']);
  tr.update('s0:1', 'it down');
  assert.equal(tr.cursor, t.length);
});

/** Like follow(), each result given as its alternative transcripts (best first). */
async function followAlts(text, ...results) {
  const t = tokenize(text);
  const tr = new SpeechTracker(t, { phones: await phonesFor(text, ...results.flat()) });
  results.forEach((alts, i) => { tr.update(`s0:${i}`, alts); tr.finish(`s0:${i}`); });
  return words(t, tr.cursor);
}

test('alternatives: a word only the 2nd alternative got right still counts', async () => {
  const s = 'Turn left at the bakery';
  assert.deepEqual(await followAlts(s, ['turn left at the bank']), all('Turn left at the'));
  assert.deepEqual(await followAlts(s, ['turn left at the bank', 'turn left at the bakery']), all(s));
  // alternatives may differ in length
  assert.deepEqual(await followAlts('Meet me at the lighthouse',
    ['meet me at the light house', 'meet me at the lighthouse']), all('Meet me at the lighthouse'));
});

test('alternatives: each hypothesis can follow a different alternative across results', async () => {
  const s = 'Turn left at the bakery and wait for me';
  assert.deepEqual(
    await followAlts(s, ['turn left at the bank', 'turn left at the bakery'], ['and wait']),
    all('Turn left at the bakery and wait'),
  );
});

test('alternatives: extra guesses do not make random speech move the prompter', async () => {
  assert.deepEqual(await followAlts('Ladies and gentlemen welcome',
    ['hello everybody testing', 'hello every body testing', 'yellow everybody testing']), []);
});

test('alternatives: a lower-ranked guess needs more evidence than the first choice', async () => {
  // a lone 2-letter word from the 2nd alternative is not enough on its own...
  assert.deepEqual(await followAlts('So we begin', ['hello', 'so']), []);
  // ...but it is from the first
  assert.deepEqual(await followAlts('So we begin', ['so', 'hello']), ['so']);
});

test('SpeechTracker: jumpTo ignores words already heard in every alternative', () => {
  const t = tokenize('red green blue red green blue');
  const tr = new SpeechTracker(t);
  tr.update('s0:0', ['red green', 'red grin']);
  tr.jumpTo(nextWordIndex(t, 3));
  tr.update('s0:0', ['red green', 'red grin']);
  assert.equal(tr.cursor, 3);
  tr.update('s0:0', ['red green red', 'red grin red']);
  assert.equal(tr.cursor, 4);
});

test('phraseStarts breaks after punctuation and line breaks', () => {
  const toks = tokenize('Hello there, my friend. How "are" you?\nFine');
  const starts = phraseStarts(toks);
  const at = (word) => toks[starts[toks.findIndex((t) => t.norm === word)]].norm;
  assert.equal(at('hello'), 'hello');
  assert.equal(at('there'), 'hello');
  assert.equal(at('my'), 'my');
  assert.equal(at('friend'), 'my');
  assert.equal(at('are'), 'how');
  assert.equal(at('you'), 'how');
  assert.equal(at('fine'), 'fine');
});
