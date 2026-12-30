import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildFiles, duration, SITE } from '../build-pages.js';
import { scriptFromHash } from '../public/link.js';
import { TEMPLATES } from '../pages/templates.js';

const PUBLIC = new URL('../public/', import.meta.url);
const files = buildFiles();
const pages = [...files].filter(([name]) => name.endsWith('.html'));

test('the committed pages and sitemap are up to date (npm run build:pages)', () => {
  for (const [name, content] of files) {
    assert.equal(fs.readFileSync(new URL(name, PUBLIC), 'utf8'), content, name);
  }
});

test('the sitemap lists the home page and every page once', () => {
  const locs = [...files.get('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs.sort(), ['', ...pages.map(([name]) => name.replace('index.html', ''))].map((u) => SITE + u).sort());
});

test('every page has its own title and description', () => {
  for (const re of [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/]) {
    assert.equal(new Set(pages.map(([, html]) => html.match(re)[1])).size, pages.length);
  }
});

test('internal links and files exist', () => {
  for (const [name, html] of pages) {
    for (const [, href] of html.matchAll(/(?:href|src)="\/([^"#]*)/g)) {
      const target = href === '' || href.endsWith('/') ? `${href}index.html` : href;
      assert.ok(fs.existsSync(new URL(target, PUBLIC)), `${name} -> /${href}`);
    }
  }
});

test('the button of a template carries its script', () => {
  for (const t of TEMPLATES) {
    const href = files.get(`teleprompter-scripts/${t.slug}/index.html`).match(/href="\/(#script=[^"]*)"/)[1];
    assert.equal(scriptFromHash(href), t.script);
  }
});

test('duration', () => {
  assert.equal(duration(140, 140), '1 min');
  assert.equal(duration(175, 140), '1 min 15 s');
  assert.equal(duration(70, 140), '30 s');
});
