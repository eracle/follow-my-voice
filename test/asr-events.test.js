import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ResultFolder, wordsToText } from '../public/voice/asr-events.js';
import { SpeechTracker } from '../public/voice/tracker.js';
import { tokenize } from '../public/voice/text.js';

const words = (text) => text.split(' ').filter(Boolean).map((t) => ({ text: t }));
const partial = (open, tail = '') => ({ type: 'partial', open: words(open), tail: words(tail) });
const commit = (text) => ({ type: 'commit', words: words(text) });
const brief = (results) => results.map((r) => [r.key, r.transcript, r.isFinal]);

test('wordsToText: a joined word sticks to the one before it', () => {
  assert.equal(wordsToText([{ text: 'ice' }, { text: '-cold', join: true }, { text: 'tea' }]), 'ice-cold tea');
  assert.equal(wordsToText(undefined), '');
});

test('ResultFolder: partials revise one result until it is committed', () => {
  const f = new ResultFolder(3);
  assert.deepEqual(brief(f.apply([partial('And so', 'my')])), [['3:0', 'And so my', false]]);
  assert.deepEqual(brief(f.apply([{ type: 'eou', p: 0.9 }, commit('And so my friends.'), partial('Ask')])),
    [['3:0', 'And so my friends.', true], ['3:1', 'Ask', false]]);
});

test('ResultFolder: an unchanged partial is not repeated, a withdrawn one is emptied', () => {
  const f = new ResultFolder(1);
  f.apply([partial('uh')]);
  assert.deepEqual(f.apply([partial('uh')]), []);
  assert.deepEqual(brief(f.apply([partial('')])), [['1:0', '', false]]);
  assert.deepEqual(f.apply([partial('')]), []);
});

test('ResultFolder: without interim results only commits come out', () => {
  const f = new ResultFolder(1);
  assert.deepEqual(brief(f.apply([partial('One'), commit('One two.')], false)), [['1:0', 'One two.', true]]);
});

test('tinyasr events move the tracker, and a wrong partial does not stop it', () => {
  // events recorded from tinyasr on the JFK sample
  const tokens = tokenize('And so, my fellow Americans, ask not what your country can do for you. Ask what you can do for your country.');
  const tracker = new SpeechTracker(tokens);
  const f = new ResultFolder(1);
  const feed = (...events) => {
    for (const r of f.apply(events)) { tracker.update(r.key, r.alternatives); if (r.isFinal) tracker.finish(r.key); }
    return tokens[tracker.cursor]?.text;
  };
  feed(partial('And so my name is.'));
  assert.equal(feed(commit('And so my fellow Americans.'), partial('')), 'ask');
  feed(partial('Ask not what your conscience.'));
  assert.equal(feed(partial('Ask not what your country can do for you...')), 'Ask');
  feed(commit('Ask not what your country can do for you.'), partial('Ask what you can do for yourself.'));
  feed(commit('Ask what you can do for your country.'));
  assert.equal(tracker.cursor, tokens.length);
});
