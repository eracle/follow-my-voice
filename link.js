// Print a link that opens Follow My Voice with a script already loaded.
//
//   npm run link -- script.txt                   -> http://localhost:8080/#script=…
//   npm run link -- script.txt https://x.app/    -> the same link on another deployment
//   FMV_URL=https://x.app/ npm run link -- script.txt
import fs from 'node:fs';
import { scriptLink } from './public/link.js';

const [file, baseArg] = process.argv.slice(2);
if (!file) {
  console.error('usage: npm run link -- <script file> [app url]');
  process.exit(1);
}
const base = baseArg || process.env.FMV_URL || 'http://localhost:8080/';
const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
console.log(scriptLink(base, text));
