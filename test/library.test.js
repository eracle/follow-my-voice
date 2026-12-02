import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLibrary, scriptFileName, upsertEntry } from '../public/library.js';

// ── parseLibrary ──

test('parseLibrary: keeps well-formed entries in order', () => {
  const data = [{ title: 'Two', file: 'two.txt' }, { title: 'One', file: 'one.txt' }];
  assert.deepEqual(parseLibrary(data), data);
});

test('parseLibrary: drops malformed entries and unsafe file names', () => {
  const data = [
    { title: 'ok', file: 'ok.txt' },
    { title: '', file: 'empty-title.txt' },
    { title: 'up', file: '../secret.txt' },
    { title: 'html', file: 'page.html' },
    null,
    { file: 'no-title.txt' },
  ];
  assert.deepEqual(parseLibrary(data), [{ title: 'ok', file: 'ok.txt' }]);
});

test('parseLibrary: something other than a list gives no entries', () => {
  assert.deepEqual(parseLibrary({ title: 'x' }), []);
  assert.deepEqual(parseLibrary(null), []);
});

// ── scriptFileName ──

test('scriptFileName: a slug of the title', () => {
  assert.equal(scriptFileName('01 — How I find leads with AI'), '01-how-i-find-leads-with-ai.txt');
  assert.equal(scriptFileName('Café über'), 'cafe-uber.txt');
});

test('scriptFileName: a title with no letters or digits throws', () => {
  assert.throws(() => scriptFileName(' — '), /no file name/);
});

// ── upsertEntry ──

test('upsertEntry: a new entry goes first', () => {
  const out = upsertEntry([{ title: 'Old', file: 'old.txt' }], { title: 'New', file: 'new.txt' });
  assert.deepEqual(out.map((e) => e.file), ['new.txt', 'old.txt']);
});

test('upsertEntry: the same file replaces its entry and moves to the top', () => {
  const entries = [{ title: 'A', file: 'a.txt' }, { title: 'B', file: 'b.txt' }];
  const out = upsertEntry(entries, { title: 'B again', file: 'b.txt' });
  assert.deepEqual(out, [{ title: 'B again', file: 'b.txt' }, { title: 'A', file: 'a.txt' }]);
});
