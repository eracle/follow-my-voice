import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '../public/voice/text.js';
import {
  partIndex, TakeRecorder, formatTake, TakeHistory, TAKES_KEY, takeFileName,
} from '../public/take.js';

const SCRIPT = 'star chart · ten years\nThat is the chart.\n\nwho I am · Python\nThat was the project.';
const tokens = tokenize(SCRIPT);
const parts = partIndex(tokens);
const indexOf = (text) => tokens.findIndex((t) => t.text === text);

class MemoryStorage {
  constructor() { this.items = new Map(); }
  getItem(k) { return this.items.has(k) ? this.items.get(k) : null; }
  setItem(k, v) { this.items.set(k, v); }
}

// ── partIndex ──

test('partIndex: a blank line starts a new part, a single newline does not', () => {
  assert.equal(parts[indexOf('star')], 0);
  assert.equal(parts[indexOf('That')], 0);
  assert.equal(parts[indexOf('who')], 1);
  assert.equal(parts[tokens.length], 1);
});

test('partIndex: a script without blank lines is one part', () => {
  const t = tokenize('one\ntwo\nthree');
  assert.ok(partIndex(t).every((p) => p === 0));
});

// ── TakeRecorder ──

test('TakeRecorder: one line per result, a paragraph ends where the cursor changed part', () => {
  const take = new TakeRecorder(parts, 0);
  take.add(' so this is the chart of my project ', indexOf('That'));
  take.add('that is the chart', indexOf('who'));
  take.add('I started it in 2016', indexOf('who'));
  assert.equal(take.text(), 'So this is the chart of my project\nThat is the chart\n\nI started it in 2016');
});

test('TakeRecorder: empty and punctuation-only results are dropped', () => {
  const take = new TakeRecorder(parts, 0);
  take.add('   ', 0);
  take.add('…', 0);
  assert.ok(take.isEmpty);
  assert.equal(take.text(), '');
});

test('TakeRecorder: a jump by hand closes the part on the last line said', () => {
  const take = new TakeRecorder(parts, indexOf('who'));
  take.add('a first try at this part', indexOf('who'));
  take.jumped(0); // back to redo the first part
  take.add('second try', 0);
  take.jumped(indexOf('star')); // same part: no break
  assert.equal(take.text(), 'A first try at this part\n\nSecond try');
});

test('TakeRecorder: a cursor past the end counts as the last part', () => {
  const take = new TakeRecorder(parts, indexOf('who'));
  take.add('the end', tokens.length + 5);
  assert.equal(take.lines[0].partEnd, false);
});

test('formatTake: trailing part break is trimmed', () => {
  assert.equal(formatTake([{ text: 'done', partEnd: true }]), 'Done');
});

// ── TakeHistory ──

test('TakeHistory: newest first, kept across instances, capped at the limit', () => {
  const storage = new MemoryStorage();
  const history = new TakeHistory(storage, 2);
  history.add('one', 'points', 1);
  history.add('two', 'points', 2);
  history.add('three', 'points', 3);
  assert.deepEqual(new TakeHistory(storage).takes.map((t) => t.id), [3, 2]);
});

test('TakeHistory: update and remove', () => {
  const storage = new MemoryStorage();
  const history = new TakeHistory(storage);
  history.add('raw', 'points', 1);
  history.update(1, 'edited');
  assert.equal(new TakeHistory(storage).get(1).text, 'edited');
  history.remove(1);
  assert.deepEqual(new TakeHistory(storage).takes, []);
  history.update(99, 'nothing'); // unknown id: no error
});

test('TakeHistory: corrupt or missing storage starts empty', () => {
  const storage = new MemoryStorage();
  assert.deepEqual(new TakeHistory(storage).takes, []);
  storage.setItem(TAKES_KEY, '{not json');
  assert.deepEqual(new TakeHistory(storage).takes, []);
  storage.setItem(TAKES_KEY, '{"a":1}');
  assert.deepEqual(new TakeHistory(storage).takes, []);
});

test('takeFileName: date and time of the take', () => {
  assert.equal(takeFileName(new Date(2026, 11, 2, 18, 4).getTime()), 'take-2026-12-02-1804.txt');
});
