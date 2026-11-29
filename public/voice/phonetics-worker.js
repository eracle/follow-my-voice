// Web Worker: pronounces words with eSpeak NG (vendor/phonemizer.js), off the
// main thread so scrolling never stalls. Started by phonetics.js.
//
// in:  { words: string[], priority: boolean }   speakable words (phonetic.js)
// out: [word, phonemes | null][]                 phoneme lists (toSegments)
//
// Each word is pronounced on its own: eSpeak changes words by context
// ("a" is /ɐ/ inside a sentence, /eɪ/ alone), and heard words arrive alone.
// Priority words (just heard) go to the front of the queue.

import { phonemize } from '../vendor/phonemizer.js';
import { toSegments } from './phonetic.js';

const VOICE = 'en-us';
const SLICE_MS = 30; // work this long, then post results and check for messages

let queue = [];
const done = new Set();
let running = false;

self.onmessage = ({ data }) => {
  const words = data.words.filter((w) => !done.has(w));
  queue = data.priority ? [...words, ...queue] : [...queue, ...words];
  run();
};

async function run() {
  if (running) return;
  running = true;
  while (queue.length) {
    const out = [];
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < SLICE_MS) {
      const w = queue.shift();
      if (done.has(w)) continue;
      done.add(w);
      let segs = null;
      try {
        const segments = toSegments((await phonemize(w, VOICE)).join(' '));
        if (segments.length) segs = segments;
      } catch { /* unpronounceable: null */ }
      out.push([w, segs]);
    }
    if (out.length) self.postMessage(out);
    await new Promise((r) => setTimeout(r, 0));
  }
  running = false;
}
