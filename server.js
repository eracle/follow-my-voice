// Zero-dependency static server for running Follow My Voice locally.
//
//   npm start                 -> http://localhost:8080 (mic works on localhost)
//   npm run start:https       -> https://<your-LAN-IP>:8443 so a phone on the same
//                                Wi-Fi can use the microphone (self-signed cert,
//                                accept the browser warning once).
//
// Files in personal/ (see README) are served over the ones in public/; add
// --public to leave them out and see what a public deployment shows.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.dirname(fileURLToPath(import.meta.url));
const ROOTS = (process.argv.includes('--public') ? ['public'] : ['personal', 'public']).map((d) => path.join(REPO, d));
const useHttps = process.argv.includes('--https');
const port = Number(process.env.PORT) || (useHttps ? 8443 : 8080);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

function handler(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (urlPath.endsWith('/')) urlPath += 'index.html';
  const files = ROOTS.map((root) => path.normalize(path.join(root, urlPath)));
  if (!files.every((file, i) => file.startsWith(ROOTS[i] + path.sep))) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  const file = files.find((f) => fs.existsSync(f)) || files[0];
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Permissions-Policy': 'microphone=(self)',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://huggingface.co https://*.hf.co; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Frame-Options': 'DENY',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    });
    res.end(data);
  });
}

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

function loadOrCreateCert() {
  const dir = path.join(REPO, '.cert');
  const key = path.join(dir, 'key.pem');
  const cert = path.join(dir, 'cert.pem');
  if (!fs.existsSync(key) || !fs.existsSync(cert)) {
    fs.mkdirSync(dir, { recursive: true });
    const san = ['DNS:localhost', 'IP:127.0.0.1', ...lanAddresses().map((ip) => `IP:${ip}`)].join(',');
    try {
      execFileSync('openssl', [
        'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '825',
        '-keyout', key, '-out', cert, '-subj', '/CN=Follow My Voice (local)',
        '-addext', `subjectAltName=${san}`,
      ], { stdio: 'ignore' });
    } catch {
      console.error('Could not create a certificate: install openssl or put key.pem/cert.pem in .cert/');
      process.exit(1);
    }
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

const server = useHttps ? https.createServer(loadOrCreateCert(), handler) : http.createServer(handler);
server.listen(port, () => {
  const proto = useHttps ? 'https' : 'http';
  console.log(`\nFollow My Voice running:\n  ${proto}://localhost:${port}`);
  for (const ip of lanAddresses()) console.log(`  ${proto}://${ip}:${port}`);
  if (!useHttps) {
    console.log('\nOn your phone, the microphone needs HTTPS: run "npm run start:https" or deploy to Netlify.');
  } else {
    console.log('\nThe certificate is self-signed: accept the warning on your phone once.');
  }
  console.log('');
});
