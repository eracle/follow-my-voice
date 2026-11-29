// Thin wrapper around the browser's Web Speech API.
// Keeps continuous recognition alive (browsers end it after silence), retries
// with backoff on failures, and reports each result with a stable key
// ("session:index") so SpeechTracker can re-match revised interim text.
// No UI here: everything the page needs to show goes through the handlers.

const Impl = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export const isSpeechSupported = () => !!Impl;
export const isOnDeviceSupported = () => !!Impl && 'available' in Impl;

const MAX_FAILURES = 6;

/**
 * @typedef {object} RecognizerHandlers
 * @property {() => {lang: string, interim: boolean, onDevice: boolean}} config  read on every (re)start
 * @property {(listening: boolean, error?: string) => void} [onListeningChange]  error is set when it stopped on its own
 * @property {(msg: string, isError?: boolean) => void} [onStatus]
 * @property {() => void} [onSession]  a new recognition session started: old result keys are void
 * @property {(results: {key: string, transcript: string, alternatives: string[], isFinal: boolean}[]) => void} [onResults]
 *   transcript is the best alternative; alternatives are all of them, best first
 */

export class Recognizer {
  /** @param {RecognizerHandlers} handlers */
  constructor(handlers) {
    this.h = handlers;
    this.wanted = false;
    this.rec = null;
    this.session = 0;
    this.finished = new Set();
    this.restartTimer = null;
    this.failures = 0;
  }

  get listening() { return this.wanted; }

  start() {
    if (!Impl) return;
    this.wanted = true;
    this.failures = 0;
    this.h.onListeningChange?.(true);
    this.h.onStatus?.('Starting microphone…');
    this.spawn();
  }

  /** Stop listening. `error` is passed on to onListeningChange when stopping because of a failure. */
  stop(error) {
    this.wanted = false;
    clearTimeout(this.restartTimer);
    if (this.rec) {
      const r = this.rec;
      this.rec = null;
      try { r.abort(); } catch { /* ignore */ }
    }
    this.h.onListeningChange?.(false, error);
  }

  toggle() { this.wanted ? this.stop() : this.start(); }

  spawn() {
    if (!this.wanted) return;
    const cfg = this.h.config();
    const rec = new Impl();
    rec.lang = cfg.lang;
    rec.continuous = true;
    rec.interimResults = !!cfg.interim;
    rec.maxAlternatives = 5; // the tracker tries all of them (beam.js stepBeamAny)
    if (cfg.onDevice && 'processLocally' in rec) rec.processLocally = true;
    const session = ++this.session;
    this.finished.clear();
    this.h.onSession?.();

    rec.onstart = () => {
      if (this.rec !== rec) return;
      this.h.onStatus?.('Listening');
    };

    rec.onresult = (e) => {
      if (this.rec !== rec) return;
      this.failures = 0;
      const batch = [];
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const key = `${session}:${i}`;
        if (this.finished.has(key)) continue;
        const res = e.results[i];
        const alternatives = Array.from({ length: res.length }, (_, j) => res[j].transcript);
        batch.push({ key, transcript: alternatives[0] || '', alternatives, isFinal: res.isFinal });
        if (res.isFinal) this.finished.add(key);
      }
      if (batch.length) this.h.onResults?.(batch);
    };

    rec.onerror = (e) => {
      if (this.rec !== rec) return;
      switch (e.error) {
        case 'no-speech':
        case 'aborted':
          break; // onend will restart
        case 'not-allowed':
        case 'service-not-allowed':
          this.stop('Microphone blocked: allow it in your browser settings');
          break;
        case 'audio-capture':
          this.stop('No microphone found');
          break;
        case 'language-not-supported':
          this.stop(`Language ${cfg.lang} is not supported here`);
          break;
        case 'network':
          this.failures++;
          this.h.onStatus?.('Network problem: speech service unreachable, retrying…', true);
          break;
        default:
          this.failures++;
          this.h.onStatus?.(`Speech error: ${e.error}`, true);
      }
    };

    rec.onend = () => {
      if (this.rec !== rec) return;
      this.rec = null;
      if (!this.wanted) return;
      if (this.failures > MAX_FAILURES) {
        this.stop('Speech recognition keeps failing. Tap 🎤 to retry');
        return;
      }
      // browsers end continuous recognition after silence: restart seamlessly
      const delay = this.failures ? Math.min(4000, 400 * 2 ** this.failures) : 120;
      this.restartTimer = setTimeout(() => this.spawn(), delay);
    };

    this.rec = rec;
    try {
      rec.start();
    } catch {
      this.rec = null;
      this.failures++;
      this.restartTimer = setTimeout(() => this.spawn(), 500);
    }
  }
}

/**
 * Make sure the on-device model for `lang` is installed (downloads it if needed).
 * @returns {Promise<{ok: true} | {ok: false, message?: string}>}
 */
export async function prepareOnDevice(lang) {
  if (!isOnDeviceSupported()) return { ok: false };
  const opts = { langs: [lang], processLocally: true };
  try {
    const status = await Impl.available(opts);
    if (status === 'available') return { ok: true };
    if (status === 'unavailable') {
      return { ok: false, message: `On-device recognition is not available for ${lang} in this browser. Cloud recognition will be used.` };
    }
    // downloadable / downloading
    const ok = await Impl.install(opts);
    if (!ok) throw new Error('install failed');
    return { ok: true };
  } catch (err) {
    return { ok: false, message: `Could not enable on-device recognition (${err.message}). Cloud recognition will be used.` };
  }
}
