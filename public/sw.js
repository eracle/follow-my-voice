// Offline app shell: network first (fresh deploys show up at once), cache as fallback.
const CACHE = 'vtp-v14';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'scroll.js', 'take.js', 'take-audio.js', 'link.js', 'library.js',
  'voice/text.js', 'voice/similarity.js', 'voice/phonetic.js', 'voice/beam.js', 'voice/tracker.js',
  'voice/recognizer.js', 'voice/tinyasr-recognizer.js', 'voice/asr-events.js', 'voice/microphone.js',
  'voice/mic-worklet.js', 'voice/tinyasr-worker.js', 'voice/tinyasr-thread.js',
  'voice/phonetics.js', 'voice/phonetics-worker.js', 'vendor/phonemizer.js',
  'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('vtp-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/vendor/tinyasr-')) return; // kept by voice/tinyasr-worker.js in its own cache, with the models
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })),
  );
});
