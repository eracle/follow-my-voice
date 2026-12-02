// Add a script to the app's library (public/scripts/), so it can be picked from
// the list on the setup screen, then deploy for it to show on the phone.
//
//   npm run add -- <script file> "<title>"
//
// Adding the same title again replaces that script and moves it to the top.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIBRARY_DIR, LIBRARY_INDEX, parseLibrary, scriptFileName, upsertEntry } from './public/library.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');

const [source, title] = process.argv.slice(2);
if (!source || !title) {
  console.error('usage: npm run add -- <script file> "<title>"');
  process.exit(1);
}

const file = scriptFileName(title);
const text = fs.readFileSync(source, 'utf8').replace(/^﻿/, '');
fs.mkdirSync(path.join(PUBLIC, LIBRARY_DIR), { recursive: true });
writeAtomic(path.join(PUBLIC, LIBRARY_DIR, file), text);

const indexPath = path.join(PUBLIC, LIBRARY_INDEX);
const entries = fs.existsSync(indexPath) ? parseLibrary(JSON.parse(fs.readFileSync(indexPath, 'utf8'))) : [];
writeAtomic(indexPath, `${JSON.stringify(upsertEntry(entries, { title, file }), null, 2)}\n`);
console.log(`added ${LIBRARY_DIR}/${file} as "${title}"`);

// Write to a temporary file, then rename over the target, so a crash never
// leaves half a file behind.
function writeAtomic(target, content) {
  const tmp = `${target}.bak`;
  try {
    fs.writeFileSync(tmp, content);
    fs.renameSync(tmp, target);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
