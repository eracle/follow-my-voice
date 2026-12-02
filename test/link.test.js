import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scriptFromHash, scriptLink } from '../public/link.js';

const SCRIPT = "star chart · ten years\nHere's how I find leads with AI.\n\nwho I am · 50% & more #1";

test('scriptLink: the hash of the link it makes gives the script back', () => {
  const link = scriptLink('http://localhost:8080/', SCRIPT);
  assert.equal(scriptFromHash(new URL(link).hash), SCRIPT);
});

test('scriptLink: an existing fragment on the base is replaced', () => {
  const link = scriptLink('https://x.app/#old', 'hi');
  assert.equal(link, 'https://x.app/#script=hi');
});

test('scriptFromHash: no hash or another fragment carries no script', () => {
  assert.equal(scriptFromHash(''), null);
  assert.equal(scriptFromHash('#settings'), null);
});

test('scriptFromHash: malformed percent-encoding gives null instead of throwing', () => {
  assert.equal(scriptFromHash('#script=%E0%A4%A'), null);
});
