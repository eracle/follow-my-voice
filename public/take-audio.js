// The sound of a take: recorded from the microphone the recognizer has open, and
// kept in IndexedDB (too big for localStorage) under the take's id. Browser-only.

import { audioContext } from './voice/microphone.js';

// ── Recording ──

/** Records one take into one file, paused while the microphone is off. */
export class TakeAudio {
  constructor() {
    this.recorder = null;
    this.chunks = [];
    this.out = null;
  }

  /** The microphone opened (its audio node) or is closing (null). */
  mic(source) {
    if (!source) {
      if (this.recorder?.state === 'recording') this.recorder.pause();
      return;
    }
    if (!globalThis.MediaRecorder) return;
    if (!this.recorder) {
      this.out = audioContext().createMediaStreamDestination();
      this.recorder = new MediaRecorder(this.out.stream);
      this.recorder.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    }
    source.connect(this.out);
    if (this.recorder.state === 'paused') this.recorder.resume();
    else if (this.recorder.state === 'inactive') this.recorder.start(1000);
  }

  /** @returns {Promise<Blob|null>} the recording, or null when there is none */
  finish() {
    const r = this.recorder;
    if (!r) return Promise.resolve(null);
    return new Promise((resolve) => {
      const done = () => resolve(this.chunks.length ? new Blob(this.chunks, { type: r.mimeType }) : null);
      if (r.state === 'inactive') { done(); return; }
      r.onstop = done;
      r.stop();
    });
  }
}

/** File extension for a recording: Safari records MP4, the others WebM or Ogg. */
export function audioExtension(type) {
  if (/mp4/.test(type)) return 'm4a';
  return /ogg/.test(type) ? 'ogg' : 'webm';
}

// ── Storage ──

const STORE = 'audio';
let db = null;

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(mode) {
  db ||= new Promise((resolve, reject) => {
    const open = indexedDB.open('vtp.takes', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => { db = null; reject(open.error); };
  });
  return (await db).transaction(STORE, mode).objectStore(STORE);
}

export const loadAudio = async (id) => request((await store('readonly')).get(id));

export const saveAudio = async (id, blob) => request((await store('readwrite')).put(blob, id));

/** Delete the audio of every take not in `ids`. */
export async function pruneAudio(ids) {
  const s = await store('readwrite');
  for (const key of await request(s.getAllKeys())) if (!ids.includes(key)) s.delete(key);
}
