// Web Worker running tinyasr (WebAssembly): downloads the model once, then
// turns 16 kHz audio into recognition events. tinyasr does the recognition
// itself (streaming, voice detection, end of sentence); this moves bytes.
//
// in:  {type: 'load', threads} | {type: 'start', session} | {type: 'audio', session, pcm} | {type: 'stop'}
// out: {type: 'progress', done, total} | {type: 'ready', threads} | {type: 'events', session, events}
//      | {type: 'error', message}

// The WebAssembly builds are part of the app. The folder name carries the tinyasr
// commit, so its files never change: a new version is a new folder.
const BUILDS = new URL('../vendor/tinyasr-c2e03f2/', import.meta.url);
// The models come from tinyasr's Hugging Face page, at a fixed revision, and are
// used only if their SHA-256 matches. Another host needs its address in the
// connect-src of the content security policy (netlify.toml, server.js).
const MODELS = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239/models/';
const SPEECH_MODEL = { name: 'en-ru-uk.tzf.gz', sha256: '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53' };
const VOICE_DETECTOR = { name: 'silero_vad.onnx.gz', sha256: '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13' };
const CACHE = 'tinyasr-c2e03f2-hf'; // change it with any of the above
const LANG = 'en';
const BEAM = 1; // greedy: wider beams answer later, and a late word is worse here than a wrong one
const SPIN = 2000; // checks before a thread sleeps; the next step usually comes within microseconds

let x = null; // the module's exports
let memory = null;
let helpers = 0;
let models = 0;
let session = 0; // pointer
let sessionId = null;

// ── Download ──

/** A file from the cache, else from the network (checked when `sha256` is given), then cached. */
async function download(url, { sha256, onProgress } = {}) {
  const cache = await caches.open(CACHE).catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  const host = new URL(url).host;
  const res = await fetch(url).catch(() => { throw new Error(`could not download from ${host}`); });
  if (!res.ok) throw new Error(`${host} answered ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const parts = [];
  let done = 0;
  for (const reader = res.body.getReader(); ;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    parts.push(value);
    done += value.length;
    onProgress?.(done, total);
  }
  const blob = new Blob(parts);
  const data = await blob.arrayBuffer();
  if (sha256 && await digest(data) !== sha256) throw new Error(`the file from ${host} is not the expected one`);
  await cache?.put(url, new Response(blob)).catch(() => {}); // no room: download again next time
  return new Uint8Array(data);
}

async function digest(data) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('');
}

const downloadModel = ({ name, sha256 }, onProgress) => download(MODELS + name, { sha256, onProgress }).then(gunzip);

/** Unpack gzip data; a server may already have done it (Content-Encoding). */
async function gunzip(bytes) {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function dropOldVersions() {
  for (const k of await caches.keys()) if (k.startsWith('tinyasr-') && k !== CACHE) await caches.delete(k);
}

/** The build using relaxed SIMD (faster) where the browser has it. */
async function compile(name) {
  const relaxed = await download(new URL(`${name}-relaxed.wasm`, BUILDS).href);
  if (WebAssembly.validate(relaxed)) return new WebAssembly.Module(relaxed);
  return new WebAssembly.Module(await download(new URL(`${name}.wasm`, BUILDS).href));
}

// ── Module and threads ──

const now = () => performance.now() / 1000;

async function instantiate(threads) {
  if (threads > 1 && self.crossOriginIsolated) {
    try {
      return await instantiateThreaded(threads);
    } catch (err) {
      console.warn('tinyasr: using one thread.', err);
      helpers = 0;
    }
  }
  const ex = new WebAssembly.Instance(await compile('tinyasr'), { env: { now } }).exports;
  memory = ex.memory;
  return ex;
}

async function instantiateThreaded(threads) {
  const module = await compile('tinyasr-mt');
  memory = new WebAssembly.Memory({ initial: 1024, maximum: 16384, shared: true });
  const ctl = new Int32Array(new SharedArrayBuffer(64)); // step, n, next task, helpers done, task, ctx
  let ex = null;
  // Runs task(ctx, i) for every i < n on this thread and the helpers. Every
  // helper reports once per step, so ctx is unused once this returns.
  const parallelFor = (n, task, ctx) => {
    ctl[1] = n; ctl[4] = task; ctl[5] = ctx;
    Atomics.store(ctl, 2, 0);
    Atomics.store(ctl, 3, 0);
    Atomics.add(ctl, 0, 1);
    Atomics.notify(ctl, 0);
    for (let i; (i = Atomics.add(ctl, 2, 1)) < n;) ex.tinyasr_web_task(task, ctx, i);
    for (let k = 0, done; (done = Atomics.load(ctl, 3)) < helpers; k++) if (k > SPIN) Atomics.wait(ctl, 3, done, 1);
  };
  ex = new WebAssembly.Instance(module, { env: { memory, now, parallel_for: parallelFor } }).exports;
  const STACK = 1 << 20;
  const workers = [];
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('helper threads did not start')), 10000);
      let up = 0;
      for (let k = 1; k < threads; k++) {
        const w = new Worker(new URL('./tinyasr-thread.js', import.meta.url), { type: 'module' });
        workers.push(w);
        w.onerror = (e) => { clearTimeout(timer); reject(new Error(e.message || 'helper thread failed')); };
        w.onmessage = () => { if (++up === threads - 1) { clearTimeout(timer); resolve(); } };
        w.postMessage({
          module, memory, ctl, spin: SPIN,
          stackTop: ex.tinyasr_alloc(STACK) + STACK,
          tls: ex.tinyasr_alloc(ex.__tls_size.value),
        });
      }
    });
  } catch (err) {
    workers.forEach((w) => w.terminate());
    throw err;
  }
  helpers = workers.length;
  return ex;
}

// ── Calling the C API ──

const bytes = () => new Uint8Array(memory.buffer); // the buffer changes when memory grows

function readString(p) {
  if (!p) return '';
  const m = bytes();
  return new TextDecoder().decode(m.slice(p, m.indexOf(0, p)));
}

function withBytes(data, fn) {
  const p = x.tinyasr_alloc(data.byteLength);
  bytes().set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), p);
  try { return fn(p); } finally { x.tinyasr_dealloc(p, data.byteLength); }
}

/** Calls make(err, size); throws with the reason tinyasr wrote when it returns NULL. */
function create(make) {
  const size = 512;
  return withBytes(new Uint8Array(size), (err) => {
    const p = make(err, size);
    if (!p) throw new Error(readString(err) || 'tinyasr failed');
    return p;
  });
}

async function load(threads) {
  dropOldVersions().catch(() => {});
  // Before the model: its download would hold up the helper threads' script.
  const ex = await instantiate(threads);
  const [asr, vad] = await Promise.all([
    downloadModel(SPEECH_MODEL, (done, total) => self.postMessage({ type: 'progress', done, total })),
    downloadModel(VOICE_DETECTOR),
  ]);
  x = ex;
  models = withBytes(asr, (a) => withBytes(vad, (v) => create(
    (err, n) => x.tinyasr_load(a, asr.length, v, vad.length, err, n),
  )));
  if (helpers) x.tinyasr_set_parallel_for(models, x.tinyasr_web_parallel_for(), 0, helpers + 1);
}

function stop() {
  if (session) x.tinyasr_session_free(session);
  session = 0;
  sessionId = null;
}

function start(id) {
  stop();
  session = withBytes(new TextEncoder().encode(`${LANG}\0`), (lang) => create(
    (err, n) => x.tinyasr_session_new(models, lang, x.tinyasr_clock(), BEAM, 0, err, n),
  ));
  sessionId = id;
}

self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'load') {
      await load(m.threads);
      self.postMessage({ type: 'ready', threads: helpers + 1 });
    } else if (m.type === 'start') {
      start(m.session);
    } else if (m.type === 'stop') {
      stop();
    } else if (m.type === 'audio' && session && m.session === sessionId) {
      const events = JSON.parse(withBytes(m.pcm, (p) => readString(x.tinyasr_session_push(session, p, m.pcm.length))));
      if (events.length) self.postMessage({ type: 'events', session: sessionId, events });
    }
  } catch (err) {
    self.postMessage({ type: 'error', message: err.message || String(err) });
  }
};
