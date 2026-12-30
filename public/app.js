import { tokenize, nextWordIndex, prevWordIndex } from './voice/text.js';
import { PhraseScroller } from './scroll.js';
import {
  partIndex, TakeRecorder, TakeHistory, takeFileName,
} from './take.js';
import { scriptFromHash } from './link.js';
import { LIBRARY_DIR, LIBRARY_INDEX, parseLibrary } from './library.js';
import { SpeechTracker } from './voice/tracker.js';
import { Phonetics } from './voice/phonetics.js';
import {
  Recognizer, isSpeechSupported, isOnDeviceSupported, prepareOnDevice,
} from './voice/recognizer.js';
import { TinyAsrRecognizer, isTinyAsrSupported } from './voice/tinyasr-recognizer.js';
import {
  TakeAudio, audioExtension, loadAudio, saveAudio, pruneAudio,
} from './take-audio.js';

const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ settings
// English only: matching by sound uses eSpeak NG's English pronunciations
// (vendor/phonemizer.js ships no other language).
const LANGS = [
  ['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['en-AU', 'English (Australia)'], ['en-IN', 'English (India)'],
];
const isSupportedLang = (code) => LANGS.some(([c]) => c === code);

function guessLang() {
  const nav = navigator.language || 'en-US';
  return isSupportedLang(nav) ? nav : 'en-US';
}

const DEFAULTS = {
  engine: 'tinyasr',
  lang: guessLang(),
  fuzziness: '0.25',
  theme: 'dark',
  fontSize: window.innerWidth < 600 ? 40 : 64,
  lineHeight: 1.4,
  margin: 1,
  readingLine: 33,
  mirrorH: false,
  mirrorV: false,
  interim: true,
  showTranscript: true,
  dimRead: true,
  onDevice: false,
  recordTake: false,
};
const STORAGE_KEY = 'vtp.settings.v1';
const SCRIPT_KEY = 'vtp.script.v1';

const settings = { ...DEFAULTS, ...safeJSON(localStorage.getItem(STORAGE_KEY)) };
if (!isSupportedLang(settings.lang)) settings.lang = guessLang(); // saved before English-only
if (!isTinyAsrSupported() && isSpeechSupported()) settings.engine = 'browser';
if (settings.margin === 6) settings.margin = DEFAULTS.margin; // old default: too much side space on phones

function safeJSON(s) { try { return JSON.parse(s) || {}; } catch { return {}; } }
function saveSettings() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* quota */ } }

// ------------------------------------------------------------------ setup UI
const scriptEl = $('script');
const SAMPLE = `Welcome to Follow My Voice, the teleprompter that follows your voice.

This prompter listens to your voice and moves forward only when it hears the next word of your script. If you stop talking, it waits for you. If you go off script, it simply waits until you come back.

Load any plain text file, choose your language, and press start. Turn on mirror mode when you read through teleprompter glass.

Double-tap any word to jump there. Good luck with your recording!`;

function initSetup() {
  // language list
  const langSel = $('lang');
  for (const [code, name] of LANGS) langSel.add(new Option(`${name} — ${code}`, code));

  // bind every setting control
  for (const key of Object.keys(DEFAULTS)) {
    const el = $(key);
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = !!settings[key];
    else el.value = settings[key];
    const out = $(`${key}-out`);
    const render = () => { if (out) out.textContent = formatSetting(key, settings[key]); };
    render();
    el.addEventListener('input', () => {
      settings[key] = el.type === 'checkbox' ? el.checked : (el.type === 'range' ? Number(el.value) : el.value);
      render();
      saveSettings();
      if (key === 'onDevice' && el.checked) enableOnDevice();
      if (key === 'engine') showEngineSettings();
    });
  }

  // script text
  scriptEl.value = localStorage.getItem(SCRIPT_KEY) || '';
  const onScriptChange = () => {
    updateStats();
    try { localStorage.setItem(SCRIPT_KEY, scriptEl.value); } catch { /* quota */ }
  };
  scriptEl.addEventListener('input', onScriptChange);
  updateStats();
  loadScriptFromHash();
  window.addEventListener('hashchange', loadScriptFromHash);
  initLibrary();

  $('file-input').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) loadFile(f);
    e.target.value = '';
  });
  $('sample-btn').addEventListener('click', () => { scriptEl.value = SAMPLE; onScriptChange(); });
  $('clear-btn').addEventListener('click', () => { scriptEl.value = ''; onScriptChange(); scriptEl.focus(); });
  $('start-btn').addEventListener('click', startPrompter);

  // drag & drop a file anywhere on the setup page
  const overlay = $('drop-overlay');
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { dragDepth++; overlay.hidden = false; e.preventDefault(); } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; overlay.hidden = true; } });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0; overlay.hidden = true;
    const f = e.dataTransfer.files[0];
    if (f) loadFile(f);
  });

  // capability warnings
  const warn = $('support-warning');
  if (!window.isSecureContext) {
    warn.hidden = false;
    warn.textContent = 'The microphone only works over HTTPS or on localhost. Open this page through its https:// address or http://localhost.';
  } else if (!isTinyAsrSupported() && !isSpeechSupported()) {
    warn.hidden = false;
    warn.textContent = 'This browser is too old for voice control. Update it, or scroll by hand with the on-screen buttons or the arrow keys.';
  }
  $('engine').querySelector('[value="tinyasr"]').disabled = !isTinyAsrSupported();
  $('engine').querySelector('[value="browser"]').disabled = !isSpeechSupported();
  if (!isOnDeviceSupported()) settings.onDevice = false;
  showEngineSettings();
}

/** The accent and on-device options only exist for the browser's recognition. */
function showEngineSettings() {
  const browser = settings.engine === 'browser';
  $('lang-wrap').hidden = !browser;
  $('onDevice-wrap').hidden = !browser || !isOnDeviceSupported();
}

function hasFiles(e) { return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'); }

function formatSetting(key, v) {
  switch (key) {
    case 'fontSize': return `${v}px`;
    case 'lineHeight': return Number(v).toFixed(2);
    case 'margin': return `${v}%`;
    case 'readingLine': return `${v}% from top`;
    default: return String(v);
  }
}

function updateStats() {
  const n = tokenize(scriptEl.value).filter((t) => t.isWord).length;
  const mins = n / 140; // average speaking pace
  $('script-stats').textContent = `${n} word${n === 1 ? '' : 's'}${n ? ` · about ${mins < 1 ? '<1' : Math.round(mins)} min at a normal pace` : ''}`;
}

async function loadFile(file) {
  try {
    let text = await file.text();
    if (/\.srt$/i.test(file.name)) text = stripSrt(text);
    // strip common markdown syntax so it is not read aloud
    if (/\.(md|markdown)$/i.test(file.name)) text = stripMarkdown(text);
    scriptEl.value = text.replace(/^﻿/, '');
    scriptEl.dispatchEvent(new Event('input'));
  } catch (err) {
    alert(`Could not read the file: ${err.message}`);
  }
}

// Opened from a link made by `npm run link`: take its script, then drop it
// from the address bar so a reload keeps later edits instead of the link's.
function loadScriptFromHash() {
  const text = scriptFromHash(location.hash);
  if (text === null) return;
  scriptEl.value = text;
  scriptEl.dispatchEvent(new Event('input'));
  history.replaceState(null, '', location.pathname + location.search);
}

// ── Script library ──

// Offer the scripts listed in scripts/index.json; the list stays hidden when
// there is none (a fresh deployment, or offline with nothing cached).
async function initLibrary() {
  const select = $('library');
  let entries;
  try {
    const res = await fetch(LIBRARY_INDEX, { cache: 'no-cache' });
    if (!res.ok) return;
    entries = parseLibrary(await res.json());
  } catch {
    return;
  }
  if (!entries.length) return;
  select.add(new Option('Saved scripts…', ''));
  for (const { title, file } of entries) select.add(new Option(title, file));
  select.hidden = false;
  select.addEventListener('change', () => loadLibraryScript(select));
}

async function loadLibraryScript(select) {
  const file = select.value;
  if (!file) return;
  try {
    const res = await fetch(`${LIBRARY_DIR}/${file}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    scriptEl.value = (await res.text()).replace(/^﻿/, '');
    scriptEl.dispatchEvent(new Event('input'));
  } catch (err) {
    alert(`Could not load the script: ${err.message}`);
  }
  select.value = '';
}

function stripSrt(t) {
  return t.split(/\r?\n/).filter((l) => !/^\d+$/.test(l.trim()) && !/-->/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n');
}
function stripMarkdown(t) {
  return t
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]+/g, '')
    .replace(/^\s*[-+>]\s+/gm, '');
}

// ------------------------------------------------------------------ takes
// A recorded take is kept on leaving the prompter and shown here, to fix,
// download, or load as the script for a read-back run.
const takes = new TakeHistory(localStorage);
const takeSelect = $('take-select');
const takeText = $('take-text');

function initTakes() {
  takeSelect.addEventListener('change', () => showTake(Number(takeSelect.value)));
  takeText.addEventListener('input', () => takes.update(selectedTakeId(), takeText.value));
  $('take-use').addEventListener('click', () => setScript(takeText.value));
  $('take-points').addEventListener('click', () => {
    const t = takes.get(selectedTakeId());
    if (t) setScript(t.script);
  });
  $('take-download').addEventListener('click', downloadTake);
  $('take-audio').addEventListener('click', downloadTakeAudio);
  $('take-delete').addEventListener('click', () => {
    if (!confirm('Delete this take?')) return;
    takes.remove(selectedTakeId());
    pruneTakeAudio();
    renderTakes();
  });
  renderTakes();
}

function selectedTakeId() { return Number(takeSelect.value); }

/** Fill the take list and show `id` (default: the newest). Hidden when there are none. */
function renderTakes(id) {
  $('takes-card').hidden = takes.takes.length === 0;
  takeSelect.textContent = '';
  for (const t of takes.takes) {
    const n = tokenize(t.text).filter((tok) => tok.isWord).length;
    const when = new Date(t.id).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    takeSelect.add(new Option(`${when} · ${n} words`, t.id));
  }
  if (takes.takes.length) showTake(id ?? takes.takes[0].id);
}

function showTake(id) {
  const t = takes.get(id);
  if (!t) return;
  takeSelect.value = String(id);
  takeText.value = t.text;
  showTakeAudio(id);
}

/** Offer the audio of a take when it has one. */
async function showTakeAudio(id) {
  $('take-audio').hidden = true;
  const audio = await loadAudio(id).catch(() => null);
  if (selectedTakeId() === id) $('take-audio').hidden = !audio;
}

function pruneTakeAudio() {
  pruneAudio(takes.takes.map((t) => t.id)).catch(() => {});
}

/** Save the take just recorded, if anything was said, and open it. */
function keepTake() {
  if (!take) return;
  const recorded = take;
  const audio = takeAudio.finish();
  take = null;
  takeAudio = null;
  if (recorded.isEmpty) return;
  const saved = takes.add(recorded.text(), takeScript);
  renderTakes(saved.id);
  keepTakeAudio(saved.id, audio);
  $('takes-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function keepTakeAudio(id, recording) {
  const blob = await recording;
  if (!blob) return;
  try {
    await saveAudio(id, blob);
  } catch (err) {
    alert(`Could not keep the audio of this take: ${err.message}`);
    return;
  }
  pruneTakeAudio();
  if (selectedTakeId() === id) showTakeAudio(id);
}

function downloadTake() {
  download(new Blob([takeText.value], { type: 'text/plain' }), takeFileName(selectedTakeId()));
}

async function downloadTakeAudio() {
  const id = selectedTakeId();
  const audio = await loadAudio(id).catch(() => null);
  if (audio) download(audio, takeFileName(id, audioExtension(audio.type)));
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setScript(text) {
  scriptEl.value = text;
  scriptEl.dispatchEvent(new Event('input'));
  scriptEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ------------------------------------------------------------------ prompter
const prompterEl = $('prompter');
const stageEl = $('stage');
const viewportEl = $('viewport');
const textEl = $('text');
const statusEl = $('status');
const micBtn = $('mic-btn');
const micDot = $('mic-dot');
const transcriptEl = $('transcript');
const controlsEl = $('controls');

let tokens = [];
let spans = [];
let tracker = null;
let shownCursor = -1;
let totalWords = 0;
let wordOrdinal = []; // token index -> number of words before it
let scroller = null;
let take = null; // TakeRecorder while a take is recorded
let takeAudio = null; // TakeAudio of that take
let takeScript = ''; // the script on the prompter during that take

function startPrompter() {
  const text = scriptEl.value.trim();
  if (!text) {
    scriptEl.focus();
    scriptEl.placeholder = 'Add some text first: open a file or paste your script here.';
    return;
  }
  tokens = tokenize(text);
  tracker = new SpeechTracker(tokens, matchOptions());
  take = settings.recordTake ? new TakeRecorder(partIndex(tokens), tracker.cursor) : null;
  takeAudio = take ? new TakeAudio() : null;
  takeScript = text;
  speech = recognizers[settings.engine] || recognizers.tinyasr;
  $('rec-badge').hidden = !take;
  phonetics.request(tracker.model.says); // pronounce the script in the background
  renderText();
  scroller = new PhraseScroller(textEl, viewportEl, tokens, spans);
  applyLook();

  $('setup').hidden = true;
  prompterEl.hidden = false;
  shownCursor = -1;
  setCursor(tracker.cursor, true);
  showControls();
  requestWakeLock();
  history.pushState({ prompter: true }, '');

  const supported = speech === recognizers.tinyasr ? isTinyAsrSupported() : isSpeechSupported();
  micBtn.disabled = !supported || !window.isSecureContext;
  if (!window.isSecureContext) setStatus('Microphone needs HTTPS', true);
  else if (!supported) setStatus('No speech recognition: use the arrows', true);
  else {
    setStatus('Tap 🎤 and start reading');
    speech.prepare?.();
  }
}

function exitPrompter() {
  speech.stop();
  releaseWakeLock();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  prompterEl.hidden = true;
  $('setup').hidden = false;
  keepTake();
}

function matchOptions() {
  return { fuzziness: Number(settings.fuzziness), phones: phonetics.lookup };
}

// Pronunciations arrive from a worker; each batch can confirm words already heard.
const phonetics = new Phonetics({
  onUpdate() {
    if (!tracker) return;
    const before = tracker.cursor;
    const after = tracker.phonesChanged();
    if (after !== before) setCursor(after);
  },
});

function renderText() {
  textEl.textContent = '';
  spans = new Array(tokens.length);
  wordOrdinal = new Array(tokens.length + 1);
  const frag = document.createDocumentFragment();
  let count = 0;
  let pendingNewlines = 0;
  tokens.forEach((tok, i) => {
    wordOrdinal[i] = count;
    if (tok.newline) { pendingNewlines++; return; }
    if (pendingNewlines) {
      frag.appendChild(document.createElement('br'));
      if (pendingNewlines > 1) {
        const p = document.createElement('span');
        p.className = 'para';
        frag.appendChild(p);
      }
      pendingNewlines = 0;
    } else if (i > 0 && frag.lastChild && !tokens[i - 1].joinNext) {
      frag.appendChild(document.createTextNode(' '));
    }
    const s = document.createElement('span');
    s.className = tok.isWord ? 'w' : 'w p';
    s.textContent = tok.text;
    s.dataset.i = i;
    spans[i] = s;
    frag.appendChild(s);
    if (tok.isWord) count++;
  });
  wordOrdinal[tokens.length] = count;
  totalWords = count;
  const end = document.createElement('span');
  end.className = 'end-mark';
  end.textContent = '• • •  END  • • •';
  frag.appendChild(end);
  textEl.appendChild(frag);
}

function applyLook() {
  const r = document.documentElement.style;
  r.setProperty('--p-font', `${settings.fontSize}px`);
  r.setProperty('--p-lh', settings.lineHeight);
  r.setProperty('--p-margin', `${settings.margin}vw`);
  r.setProperty('--p-reading', `${settings.readingLine}%`);
  const themes = {
    dark: ['#000', '#fff', 'rgba(255,255,255,.32)', '#ffcc33'],
    yellow: ['#000', '#ffd84d', 'rgba(255,216,77,.3)', '#ffffff'],
    light: ['#fff', '#111', 'rgba(0,0,0,.3)', '#c2410c'],
  };
  const [bg, ink, read, cur] = themes[settings.theme] || themes.dark;
  r.setProperty('--p-bg', bg);
  r.setProperty('--p-ink', ink);
  r.setProperty('--p-read', read);
  r.setProperty('--p-current', cur);
  prompterEl.classList.toggle('theme-light', settings.theme === 'light');
  prompterEl.classList.toggle('no-dim', !settings.dimRead);
  stageEl.classList.toggle('mirror-h', !!settings.mirrorH);
  stageEl.classList.toggle('mirror-v', !!settings.mirrorV);
  $('mirror-btn').classList.toggle('active', !!settings.mirrorH);
  transcriptEl.hidden = !settings.showTranscript;
  if (tracker) tracker.setOptions(matchOptions());
}

/** Update highlight classes and scroll so the cursor sits on the reading line. */
function setCursor(c, instant = false) {
  const prev = shownCursor;
  shownCursor = c;
  if (prev === -1) {
    spans.forEach((s, i) => { if (s) { s.classList.toggle('read', i < c); s.classList.remove('current'); } });
  } else {
    const lo = Math.min(prev, c);
    const hi = Math.max(prev, c);
    for (let i = lo; i <= hi && i < spans.length; i++) {
      const s = spans[i];
      if (!s) continue;
      s.classList.toggle('read', i < c);
      s.classList.remove('current');
    }
  }
  if (spans[c]) spans[c].classList.add('current');
  scrollToCursor(instant);
  const done = wordOrdinal[Math.min(c, tokens.length)] || 0;
  $('progress-bar').style.width = `${totalWords ? (done / totalWords) * 100 : 0}%`;
  if (c >= tokens.length) {
    setStatus('Finished: end of script');
  } else if (statusEl.textContent.startsWith('Finished')) {
    setStatus(speech.listening ? 'Listening' : 'Paused');
  }
}

function scrollToCursor(instant = false) {
  if (scroller) scroller.scrollTo(shownCursor, settings.readingLine, instant);
}

function jumpTo(i) {
  if (!tracker) return;
  const c = tracker.jumpTo(Math.max(0, Math.min(i, tokens.length)));
  take?.jumped(c);
  setCursor(c);
}

function wordStep(dir) {
  if (!tracker) return;
  const c = tracker.cursor;
  if (dir > 0) jumpTo(nextWordIndex(tokens, c + 1));
  else {
    const p = prevWordIndex(tokens, c);
    jumpTo(p < 0 ? 0 : p);
  }
}

/** Move to the first word of the next/previous visual line. */
function lineStep(dir) {
  if (!tracker) return;
  const c = Math.min(tracker.cursor, tokens.length - 1);
  const cur = spans[c] || spans[prevWordIndex(tokens, tokens.length)];
  if (!cur) return;
  const top = cur.offsetTop;
  if (dir > 0) {
    for (let i = c + 1; i < spans.length; i++) {
      if (spans[i] && tokens[i].isWord && spans[i].offsetTop > top + 2) return jumpTo(i);
    }
    return jumpTo(tokens.length);
  }
  // find start of previous line
  let prevTop = null;
  for (let i = c - 1; i >= 0; i--) {
    const s = spans[i];
    if (!s || !tokens[i].isWord) continue;
    if (prevTop === null) {
      if (s.offsetTop < top - 2) prevTop = s.offsetTop;
    } else if (s.offsetTop < prevTop - 2) {
      return jumpTo(nextWordIndex(tokens, i + 1));
    }
  }
  return jumpTo(0);
}

function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle('error', isError);
}

// ------------------------------------------------------------------ speech
// The recognition itself lives in voice/tinyasr-recognizer.js and
// voice/recognizer.js; this only connects it to the tracker and the prompter UI.
const speechHandlers = {
  config: () => ({ lang: settings.lang, interim: !!settings.interim, onDevice: !!settings.onDevice }),
  onStatus: (msg, isError) => setStatus(msg, isError),
  onMic: (source) => takeAudio?.mic(source),
  onListeningChange(listening, error) {
    micBtn.classList.toggle('on', listening);
    micDot.classList.toggle('on', listening);
    if (!listening) {
      micDot.classList.remove('heard');
      flushOpenSpeech();
    }
    micBtn.setAttribute('aria-label', listening ? 'Stop listening' : 'Start listening');
    if (error) setStatus(error, true);
    else if (!listening && tracker && tracker.cursor < tokens.length) setStatus('Paused');
  },
  onSession: () => {
    flushOpenSpeech();
    if (tracker) tracker.resetSession();
  },
  onResults(results) {
    if (!tracker) return;
    for (const { key, transcript, alternatives, isFinal } of results) {
      const before = tracker.cursor;
      const after = tracker.update(key, alternatives);
      if (after !== before) {
        setCursor(after);
        flashHeard();
      }
      if (isFinal) {
        tracker.finish(key);
        openSpeech.delete(key);
        take?.add(transcript, tracker.cursor);
      } else openSpeech.set(key, transcript);
    }
    const latest = results[results.length - 1].transcript;
    if (latest && settings.showTranscript) transcriptEl.textContent = latest.trim();
    if (tracker.cursor >= tokens.length) setStatus('Finished: end of script');
  },
};
const recognizers = {
  tinyasr: new TinyAsrRecognizer(speechHandlers),
  browser: new Recognizer(speechHandlers),
};
let speech = recognizers.tinyasr; // chosen when the prompter starts

// Interim results not yet final. Stopping the mic aborts recognition, which
// drops them, so the take keeps what they said so far.
const openSpeech = new Map();
function flushOpenSpeech() {
  if (take && tracker) for (const transcript of openSpeech.values()) take.add(transcript, tracker.cursor);
  openSpeech.clear();
}

let heardTimer = null;
function flashHeard() {
  micDot.classList.add('heard');
  clearTimeout(heardTimer);
  heardTimer = setTimeout(() => micDot.classList.remove('heard'), 250);
}

async function enableOnDevice() {
  const res = await prepareOnDevice(settings.lang);
  if (res.ok) return;
  if (res.message) alert(res.message);
  $('onDevice').checked = false;
  settings.onDevice = false;
  saveSettings();
}

// ------------------------------------------------------------------ controls
let hideTimer = null;
function showControls() {
  controlsEl.classList.add('visible');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { if (speech.listening) controlsEl.classList.remove('visible'); }, 4000);
}
function toggleControls() {
  if (controlsEl.classList.contains('visible')) {
    controlsEl.classList.remove('visible');
    clearTimeout(hideTimer);
  } else showControls();
}

function initPrompterControls() {
  micBtn.addEventListener('click', () => { speech.toggle(); showControls(); });
  $('exit-btn').addEventListener('click', () => history.back());
  $('restart-btn').addEventListener('click', () => { jumpTo(0); showControls(); });
  $('word-prev').addEventListener('click', () => { wordStep(-1); showControls(); });
  $('word-next').addEventListener('click', () => { wordStep(1); showControls(); });
  $('line-prev').addEventListener('click', () => { lineStep(-1); showControls(); });
  $('line-next').addEventListener('click', () => { lineStep(1); showControls(); });
  $('font-up').addEventListener('click', () => changeFont(4));
  $('font-down').addEventListener('click', () => changeFont(-4));
  $('mirror-btn').addEventListener('click', () => {
    settings.mirrorH = !settings.mirrorH;
    $('mirrorH').checked = settings.mirrorH;
    saveSettings();
    applyLook();
    showControls();
  });
  const fsBtn = $('fullscreen-btn');
  if (!document.documentElement.requestFullscreen) fsBtn.hidden = true;
  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else prompterEl.requestFullscreen?.().catch(() => {});
    showControls();
  });

  // tap = toggle controls; double-tap on a word = jump there
  let lastTap = 0;
  let lastX = 0;
  let lastY = 0;
  let singleTimer = null;
  viewportEl.addEventListener('pointerup', (e) => {
    const now = performance.now();
    const near = Math.hypot(e.clientX - lastX, e.clientY - lastY) < 40;
    if (now - lastTap < 320 && near) {
      clearTimeout(singleTimer);
      lastTap = 0;
      const w = e.target.closest && e.target.closest('.w');
      if (w) jumpTo(Number(w.dataset.i));
      return;
    }
    lastTap = now; lastX = e.clientX; lastY = e.clientY;
    clearTimeout(singleTimer);
    singleTimer = setTimeout(toggleControls, 330);
  });
  viewportEl.addEventListener('dblclick', (e) => e.preventDefault());

  // keyboard / bluetooth presentation remotes
  window.addEventListener('keydown', (e) => {
    if (prompterEl.hidden) return;
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key;
    let handled = true;
    if (k === ' ' || k === 'Enter') speech.toggle();
    else if (k === 'ArrowRight' || k === 'PageDown') wordStep(1);
    else if (k === 'ArrowLeft' || k === 'PageUp') wordStep(-1);
    else if (k === 'ArrowDown') lineStep(1);
    else if (k === 'ArrowUp') lineStep(-1);
    else if (k === 'Home') jumpTo(0);
    else if (k === 'm' || k === 'M') $('mirror-btn').click();
    else if (k === '+' || k === '=') changeFont(4);
    else if (k === '-') changeFont(-4);
    else if (k === 'Escape') history.back();
    else handled = false;
    if (handled) e.preventDefault();
  });

  window.addEventListener('popstate', () => { if (!prompterEl.hidden) exitPrompter(); });
  window.addEventListener('resize', () => { if (!prompterEl.hidden) scrollToCursor(true); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !prompterEl.hidden) requestWakeLock();
  });
}

function changeFont(delta) {
  settings.fontSize = Math.max(20, Math.min(140, settings.fontSize + delta));
  $('fontSize').value = settings.fontSize;
  $('fontSize-out').textContent = formatSetting('fontSize', settings.fontSize);
  saveSettings();
  applyLook();
  scrollToCursor(true);
  showControls();
}

// ------------------------------------------------------------------ wake lock
let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* not allowed: fine */ }
}
function releaseWakeLock() {
  if (wakeLock) wakeLock.release().catch(() => {});
  wakeLock = null;
}

// ------------------------------------------------------------------ boot
initSetup();
initTakes();
initPrompterControls();

if ('serviceWorker' in navigator && window.isSecureContext && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
