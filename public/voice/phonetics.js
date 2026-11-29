// Pronunciation lookup for the matcher, backed by phonetics-worker.js.
// Browser-only (Web Worker); beam.js and tracker.js only see `lookup`.

const ANSWER_WITHIN_MS = 3000; // a heard word not pronounced by then counts as unpronounceable

export class Phonetics {
  /** @param {{onUpdate: () => void}} handlers  called (coalesced) when new pronunciations arrive */
  constructor({ onUpdate }) {
    this.onUpdate = onUpdate;
    this.cache = new Map(); // speakable word -> phoneme list | null
    this.asked = new Set();      // sent to the worker
    this.rushed = new Set();     // sent with priority (once is enough)
    this.pending = { normal: [], priority: [] };
    this.worker = null;
    this.failed = false;
    this.updateTimer = null;
    /** For beam.js: phoneme list, null (none), or undefined (still working on it). */
    this.lookup = (word) => {
      if (!word) return null;
      const v = this.cache.get(word);
      if (v !== undefined || this.failed) return v ?? null;
      this.request([word], true);
      return undefined;
    };
  }

  start() {
    if (this.worker || this.failed) return;
    try {
      this.worker = new Worker(new URL('./phonetics-worker.js', import.meta.url), { type: 'module' });
    } catch (err) {
      this.fail(err);
      return;
    }
    this.worker.onmessage = ({ data }) => {
      for (const [w, segs] of data) this.cache.set(w, segs);
      this.changed();
    };
    this.worker.onerror = (e) => this.fail(e);
  }

  /** Ask for pronunciations; heard words should be `priority`. */
  request(words, priority = false) {
    this.start();
    if (this.failed) return;
    const list = priority ? this.pending.priority : this.pending.normal;
    for (const w of words) {
      if (!w || this.cache.has(w)) continue;
      if (priority ? this.rushed.has(w) : this.asked.has(w)) continue;
      this.asked.add(w);
      if (priority) this.rushed.add(w);
      list.push(w);
      if (priority) setTimeout(() => this.giveUp(w), ANSWER_WITHIN_MS);
    }
    if (this.pending.normal.length + this.pending.priority.length) queueMicrotask(() => this.flush());
  }

  flush() {
    if (!this.worker) return;
    const { normal, priority } = this.pending;
    this.pending = { normal: [], priority: [] };
    if (priority.length) this.worker.postMessage({ words: priority, priority: true });
    if (normal.length) this.worker.postMessage({ words: normal, priority: false });
  }

  giveUp(word) {
    if (this.cache.has(word)) return;
    this.cache.set(word, null); // a late answer still overwrites this
    this.changed();
  }

  fail(err) {
    console.warn('Pronunciation lookup unavailable, matching by spelling only.', err);
    this.failed = true;
    if (this.worker) this.worker.terminate();
    this.worker = null;
    this.changed();
  }

  changed() {
    if (this.updateTimer) return;
    this.updateTimer = setTimeout(() => { this.updateTimer = null; this.onUpdate(); }, 50);
  }
}
