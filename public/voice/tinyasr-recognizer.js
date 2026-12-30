// Speech recognition on this device with tinyasr. Same interface as Recognizer
// (recognizer.js), so the page can use either; the audio never leaves the page.
// No UI here: everything the page needs to show goes through the handlers.

import { Microphone } from './microphone.js';
import { ResultFolder } from './asr-events.js';

const MAX_THREADS = 4;

export const isTinyAsrSupported = () => !!(globalThis.WebAssembly && globalThis.AudioWorkletNode
  && globalThis.DecompressionStream && globalThis.navigator?.mediaDevices?.getUserMedia);

const MIC_ERRORS = {
  NotAllowedError: 'Microphone blocked: allow it in your browser settings',
  NotFoundError: 'No microphone found',
  NotReadableError: 'The microphone is in use by another app',
};

export class TinyAsrRecognizer {
  /**
   * @param {import('./recognizer.js').RecognizerHandlers & {onMic?: (source: AudioNode|null) => void}} handlers
   *   onMic: the microphone opened (its audio node) or is about to close (null)
   */
  constructor(handlers) {
    this.h = handlers;
    this.wanted = false;
    this.session = 0;
    this.mic = null;
    this.worker = null;
    this.engine = null; // promise of the loaded worker
    this.ready = false;
    this.folder = null;
    this.error = null; // why it last stopped on its own
  }

  get listening() { return this.wanted; }

  /** Download and load the model ahead of the first start(). */
  prepare() {
    if (!this.ready) this.h.onStatus?.('Loading speech model…');
    this.load().then(
      () => {
        // download progress may have covered why the last start() failed
        if (!this.wanted) this.h.onStatus?.(this.error || 'Tap 🎤 and start reading', !!this.error);
      },
      (err) => { if (!this.wanted) this.h.onStatus?.(`Speech model not loaded: ${err.message}`, true); },
    );
  }

  load() {
    this.engine ||= new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./tinyasr-worker.js', import.meta.url), { type: 'module' });
      this.worker = worker;
      const fail = (message) => {
        worker.terminate();
        this.worker = null;
        this.engine = null; // the next start() tries again
        this.ready = false;
        reject(new Error(message));
        if (this.wanted) this.stop(`Speech recognition failed: ${message}. Tap 🎤 to retry`);
      };
      worker.onerror = (e) => fail(e.message || 'worker error');
      worker.onmessage = ({ data }) => {
        if (data.type === 'error') fail(data.message);
        else if (data.type === 'progress') this.progress(data);
        else if (data.type === 'events') this.heard(data);
        else if (data.type === 'ready') { this.ready = true; resolve(); }
      };
      const threads = globalThis.crossOriginIsolated ? Math.min(MAX_THREADS, navigator.hardwareConcurrency || 1) : 1;
      worker.postMessage({ type: 'load', threads });
    });
    return this.engine;
  }

  progress({ done, total }) {
    const mb = (n) => Math.round(n / 1e6);
    this.h.onStatus?.(done === total ? 'Loading speech model…'
      : `Downloading speech model (once): ${mb(done)}${total ? ` of ${mb(total)}` : ''} MB`);
  }

  async start() {
    if (this.wanted) return;
    this.wanted = true;
    this.error = null;
    const session = ++this.session;
    const current = () => this.wanted && this.session === session;
    this.folder = new ResultFolder(session);
    this.h.onListeningChange?.(true);
    this.h.onStatus?.(this.ready ? 'Starting microphone…' : 'Loading speech model…');
    this.h.onSession?.();

    const engine = this.load();
    engine.catch(() => {}); // load() reports it
    let mic;
    try {
      mic = await Microphone.open({
        onAudio: (pcm) => {
          // speech from before the model was ready would only arrive late
          if (current() && this.ready) this.worker.postMessage({ type: 'audio', session, pcm }, [pcm.buffer]);
        },
        onLost: () => { if (current()) this.stop('The microphone was disconnected. Tap 🎤 to retry'); },
      });
    } catch (err) {
      if (current()) this.stop(MIC_ERRORS[err.name] || `Microphone error: ${err.message}`);
      return;
    }
    if (!current()) { mic.close(); return; }
    this.mic = mic;
    this.h.onMic?.(mic.source);
    try { await engine; } catch { return; }
    if (!current()) return;
    this.worker.postMessage({ type: 'start', session });
    this.h.onStatus?.('Listening');
  }

  heard({ session, events }) {
    if (!this.wanted || session !== this.session) return;
    const results = this.folder.apply(events, this.h.config().interim);
    if (results.length) this.h.onResults?.(results);
  }

  /** Stop listening. `error` is passed on to onListeningChange when stopping because of a failure. */
  stop(error) {
    this.wanted = false;
    this.error = error || null;
    if (this.ready) this.worker?.postMessage({ type: 'stop' });
    if (this.mic) {
      this.h.onMic?.(null);
      this.mic.close();
      this.mic = null;
    }
    this.h.onListeningChange?.(false, error);
  }

  toggle() { this.wanted ? this.stop() : this.start(); }
}
