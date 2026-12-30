// Build your own copy of the app: public/ with the files of personal/ over it,
// into dist/, to deploy to a site of its own.
//
//   npm run build:personal
//   netlify deploy --prod --dir=dist --site=<your site>
//
// public/ alone is the app for everyone; nothing in personal/ is committed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.dirname(fileURLToPath(import.meta.url));
const at = (dir) => path.join(REPO, dir);

if (!fs.existsSync(at('personal'))) {
  console.error('nothing in personal/ yet: add a script with npm run add');
  process.exit(1);
}
fs.rmSync(at('dist'), { recursive: true, force: true });
fs.cpSync(at('public'), at('dist'), { recursive: true });
fs.cpSync(at('personal'), at('dist'), { recursive: true });
// Keep the personal copy out of search engines. (robots.txt must let them in to
// see this header, so it only loses its sitemap line.)
fs.rmSync(at('dist/sitemap.xml'), { force: true });
fs.writeFileSync(at('dist/robots.txt'), 'User-agent: *\nAllow: /\n');
fs.writeFileSync(at('dist/_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n');
console.log('built dist/');
