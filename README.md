# Follow My Voice

*The teleprompter that follows your voice.*

A teleprompter that listens through the microphone and **follows your voice word by word through the script**. If you pause, it waits for you. If you go off script, it waits until you come back. If the recognizer misses a word, it moves past it once you have read on.

- Loads a plain text file (`.txt`, `.md`, `.srt`). You can also paste text, drag a file onto the page, or open a link that carries the script (`npm run link`, below).
- Mirror mode (horizontal and/or vertical) for teleprompter glass.
- Works on phones: big touch controls, keeps the screen awake, and can be installed to the home screen (PWA).
- English only (US, UK, Australian, Indian accents for the recognizer). Words are matched by how they sound, so other languages would need their own pronunciation data.
- Static site with no build step. Its one library ([phonemizer](https://github.com/xenova/phonemizer.js), eSpeak NG compiled to JavaScript) is vendored in `public/vendor/`. Runs locally or on Netlify.

## Run it locally

```bash
npm start            # http://localhost:8080 (the mic works on localhost)
npm test             # unit tests for the voice-matching modules (public/voice), take recording and script links
```

To use it **from your phone on the same Wi‑Fi**, browsers require HTTPS for the microphone:

```bash
npm run start:https  # https://<your-computer-IP>:8443 (self-signed cert, accept the warning once)
```

### Saved scripts

```bash
npm run add -- script.txt "01 — My first video"
```

copies the script into `public/scripts/` and lists it in `public/scripts/index.json`, newest first. After the next deploy, the **Saved scripts…** list on the setup screen offers it: pick one and it fills the script box. That's the easy way on a phone. Adding the same title again replaces that script. When `index.json` is missing or empty, the list stays hidden.

### Open a script from a link

```bash
npm run link -- script.txt                          # http://localhost:8080/#script=…
npm run link -- script.txt https://<site>.netlify.app/
```

prints a link that opens the app with the script already in the script box. The script travels in the URL fragment (`#script=…`), which the browser never sends to the server, so it stays on your device. A tab that is already open takes a new link pasted into its address bar. Once loaded, the fragment is cleared, so a reload keeps your edits.

## Deploy to Netlify

The repo includes `netlify.toml` (it publishes the `public/` folder, with no build command). Pick one:

- **CLI:** `netlify deploy --prod` (asks to create or link a site the first time).
- **Drag & drop:** drop the `public/` folder on https://app.netlify.com/drop.
- **Git:** push this folder to GitHub/GitLab and "Import from Git" in Netlify. No settings needed.

Then open the `https://….netlify.app` URL on your phone. Use *Add to Home screen* for a full-screen app.

## How to use

1. Open a text file (or press **Sample**), pick your **English accent**, and adjust the text size and reading line.
2. Turn on **Mirror horizontally** if you read through a beam-splitter glass.
3. Press **Start teleprompter**, then tap 🎤. The highlighted word is the one it expects next.
4. Read. The text scrolls word by word as you say each word.

Prompter controls:

| Action | Touch | Keyboard / Bluetooth remote |
|---|---|---|
| Show/hide controls | tap | |
| Jump to a word | double-tap the word | |
| Mic on/off | 🎤 | `Space` / `Enter` |
| Next / previous word | → / ← | `→` `←` `PageDown` `PageUp` |
| Next / previous line | ⇓ / ⇑ | `↓` `↑` |
| Back to start | ⏮ | `Home` |
| Mirror | ⇋ | `M` |
| Text size | A+ / A− | `+` `-` |
| Exit | ✕ / back button | `Esc` |

### Record a take, then read it back

For a freestyle take over a few points: turn on **Record the take** in Settings and run the prompter as usual. A red **REC** shows in the top bar. Everything the recognizer hears is kept as text, including ad-libs that never move the cursor, from the moment you start the prompter until you leave it. Pausing the mic or jumping around keeps recording, in order.

When you leave the prompter, the transcript opens in the **Takes** card on the setup screen:

- One line per pause (the recognizer ends a result where you stop to breathe), first letter capitalized, no other punctuation. A blank line marks each place where the cursor moved to the next part (blank-line-separated paragraph) of the script, which with a `prompter.txt` means after each move-on phrase.
- Edit it in place to fix misheard words or cut a bad attempt; edits are kept.
- **Use as script** loads it into the script box for a read-back run. **Back to its points** loads the script the take was recorded over. **Download .txt** saves it as `take-YYYY-MM-DD-HHMM.txt`.
- The last 10 takes are kept in the browser (`localStorage`); pick one from the list. Turn recording off for the read-back run unless you want that run kept too.

### How matching behaves

The prompter follows several guesses of where you are in the script at once and moves only when they agree. Words count when they **sound** like the script word, so "there" heard for "their", "right" for "write", "twenty one" for "21" and "second" for "2nd" match at once. If the recognizer garbles a word beyond that (an unusual name), the prompter moves past it as soon as you have read the next few words. A single stray word never makes it jump. Ad-libs and filler ("um", "so") are ignored. If you skip ahead to another passage, it finds you again after a few words, as long as that passage contains a less common word.

- **Pronunciation: Forgiving** also accepts words that sound close: "telepromter", "cooper netties" for "Kubernetes". Very short words must sound the same. **Exact** only accepts words spelled or sounding exactly the same.

Numbers work both ways ("21" in the script matches "twenty one", and the reverse). Years are read as plain numbers ("1990" as "nineteen hundred ninety"), so a year spoken as "nineteen ninety" is skipped over instead of matched. Hyphenated words ("well-known") are matched part by part. Punctuation-only tokens (—, &) are skipped automatically.

## Browser support and privacy

Voice tracking uses the browser's built-in Web Speech API:

| Platform | Browser | Works |
|---|---|---|
| Android | Chrome, Edge, Samsung Internet | ✅ |
| iPhone / iPad | Safari (iOS 14.5+), Chrome | ✅ |
| Desktop | Chrome, Edge, Safari | ✅ |
| Any | Firefox | ❌ no speech API (manual controls only) |

The app itself runs entirely in your browser. There's no server, and your script never leaves the device. Note that in most browsers, the *speech recognition* sends audio to the browser vendor's speech service (Google or Apple), so it needs an internet connection. Recent Chrome versions can recognize **on-device**: when the browser supports it, the setup screen shows an *On-device recognition* option that downloads the language model once and then works offline.

## Project layout

```
public/            the whole app (what Netlify serves)
  index.html       setup screen + prompter screen
  app.js           UI only: setup screen, rendering, scrolling, controls
  take.js          recording a take as text, and the history of takes (tested)
  link.js          a script carried in the URL fragment (tested)
  library.js       the saved-scripts list read from scripts/index.json (tested)
  scripts/         saved scripts and their index.json, added with npm run add
  voice/           everything that turns your voice into cursor movement
    recognizer.js  Web Speech API wrapper (auto-restart, retries, errors)
    tracker.js     SpeechTracker: recognition results -> cursor (tested)
    beam.js        the matching algorithm: beam search over script positions (tested)
    similarity.js  how much a heard word looks like a script word, by spelling (tested)
    phonetic.js    how much it sounds like it: phoneme edit distance (tested)
    phonetics.js   pronunciation lookup for the matcher, backed by the worker
    phonetics-worker.js  Web Worker running eSpeak NG on words
    text.js        tokenizing / normalizing script and transcripts (tested)
  vendor/phonemizer.js   eSpeak NG (English data only), from npm phonemizer 1.2.1
  styles.css
  sw.js, manifest.webmanifest, icons   (offline/PWA)
server.js          zero-dependency local server (HTTP or self-signed HTTPS)
link.js            npm run link: print a link that opens the app with a script loaded
add.js             npm run add: add a script to the saved-scripts list
test/              node --test unit tests
netlify.toml
```

## How voice tracking works (for developers)

All voice code is in `public/voice/`. Only `recognizer.js`, `phonetics.js` and `phonetics-worker.js` touch browser APIs. The other modules are pure functions with no DOM access, tested with `node --test` (`test/voice.test.js`). `app.js` only connects them to the UI.

```
microphone
  → recognizer.js   Recognizer: runs SpeechRecognition in continuous mode, restarts it
                    after silence, retries with backoff, reports results as
                    {key: "session:index", transcript, alternatives, isFinal} via
                    onResults(); asks for up to 5 alternative transcripts
  → tracker.js      SpeechTracker.update(key, transcript): keeps a beam of hypotheses.
                    Final results are folded into a base beam; open (interim) results
                    are replayed from it on every update, so revisions never
                    double-count and evidence carries across results. The cursor never
                    moves backwards from recognition, only from jumpTo().
  → beam.js         stepBeamAny(model, beam, alternatives, opts): stepBeam() for each
                    alternative transcript, merged.
                    stepBeam(model, beam, heardWords, opts): extends every hypothesis
                    (match / skip script words / ignore heard word / merge / split /
                    jump to a rare word) and keeps the best ones.
                    committedPosition(beam): the furthest position all plausible
                    hypotheses agree on; this is where the cursor goes.
  → similarity.js   spellingSimilarity(): 0..1, exact, numbers ("3" = "three"), Levenshtein
  → phonetic.js     soundSimilarity(): 0..1, weighted edit distance over phonemes
                    (pronunciations from phonetics.js -> worker -> eSpeak NG)
  → text.js         tokenize() the script, normalize() words, splitTranscript()
```

`Recognizer` has no UI. It reports through handlers (`config`, `onStatus`, `onListeningChange(listening, error)`, `onSession`, `onResults`), which `app.js` passes in.

When adding a file under `public/`, also add it to `SHELL` in `public/sw.js` and bump `CACHE`. Otherwise installed (PWA) copies won't pick it up offline.

## Matching algorithm (beam search)

`public/voice/beam.js` replaced a greedy matcher (`advance.js`, removed). The greedy version had a single cursor and accepted or rejected each heard word immediately. In its default Strict mode, one word the recognizer never produced (a name, "2nd" heard as "second", "their" heard as "there") stopped the prompter for the rest of the script.

The beam keeps up to `beamWidth` (16) hypotheses. Each one is a script position (a word ordinal: "the next word to say is `words[pos]`") with a score. Every heard word extends every hypothesis:

| move | score change | why |
|---|---|---|
| match the word at `pos` | `+weight·sim` (weight 0.5 for ≤2 letters, 0.75 for 3–4, 1 for 5+) | short words are weak evidence; near-misses less |
| skip `k` (1–`maxSkip`=3) script words, then match | `−k·skipCost` (1.0) `+weight·sim` | the recognizer dropped words |
| ignore the heard word | `−ignoreCost` (0.3) | filler, ad-lib, misrecognition |
| merged ("everyday" for "every day") / split ("some thing", "twenty one" for "21") word | like a match | the recognizer split or joined words |
| jump to a rare word anywhere in the script | `best − jumpCost` (2.5) `+weight` | skipped or restarted passages |

Hypotheses at the same position are merged, keeping the best score. Anything more than `pruneBelow` (5) below the best is dropped. Scores are normalized so that the best is 0. "Rare" means 5+ letters and at most 3 occurrences in the script (`buildModel().anchors`). A heard word finds an anchor by spelling or by sound (`phoneAnchors`), so "neighbor" finds "neighbour".

### Alternative transcripts

The recognizer is asked for up to 5 alternative transcripts per result (`maxAlternatives`; some browsers return fewer). `stepBeamAny` extends the same beam once per alternative and merges the results, keeping the best score per position. Each hypothesis therefore follows whichever alternative fits *it* best, and different hypotheses may follow different alternatives: "turn left at the bank" / "turn left at the bakery" advances through "bakery" for the hypothesis that expects it. Alternatives may differ in length, which is why they are not aligned word by word. The alternative of rank `r` (0 = the recognizer's first choice) costs `r·altCost` (0.2), so extra guesses need a little more evidence. A lone 2-letter word from the 2nd alternative does not commit on its own (`0.5 + ignoreCost − altCost < margin`); a 3–4 letter one does.

### Word similarity

`sim` (0..1) is the better of two scores:

- **Spelling** (`similarity.js`): 1 for equal words and equal numbers. With Forgiving, long words (5+ letters) within ~1 typo per 4 letters score `1 − edits/length`.
- **Sound** (`phonetic.js`): eSpeak NG pronounces each word on its own (context changes words: "a" is /ɐ/ in a sentence, /eɪ/ alone). The IPA becomes a phoneme list without stress or length marks, with affricates and diphthongs kept as single phonemes. Two lists are compared with an edit distance whose substitution cost depends on how alike the sounds are. Voicing only (/t/–/d/) costs 0.3, and the American flap /ɾ/ against /t/ or /d/ costs 0.2. A different place *or* manner of articulation costs 0.5, two of the three 0.8, neighbouring vowels 0.25, other vowels 0.5. Inserting or deleting a weak sound (/ə ɐ ᵻ h ʔ/) costs 0.5, anything else 1. The similarity is `1 − distance/length`, accepted up to 0 for ≤2 phonemes, 0.3 for 3–4 (one close swap), and `length·0.25` beyond. Exact mode allows distance 0 only.
- For merged and split words, the allowed distance is also capped at half the shorter part, so "market" cannot pass for "the market" with the "the" dropped.

Pronunciations arrive asynchronously. `app.js` sends every script word to the worker when the prompter starts (about 3 ms a word on a desktop, slower on phones). Heard words jump the queue. Until a word is pronounced, it is matched by spelling only. Each batch of new pronunciations calls `SpeechTracker.phonesChanged()`, which replays the open results with them. A final result is folded into the base beam only once all its words are pronounced (or after 3 s), so a word heard before its pronunciation was ready still gets matched by sound. If the worker cannot start, matching falls back to spelling only.

**Commit rule** (`committedPosition`): the cursor moves to the *lowest* position among hypotheses scoring within `margin` (0.75) of the best. All plausible hypotheses agree it has at least been reached. Combined with the tracker's forward-only rule, a restart (best hypothesis behind the cursor) holds the cursor instead of pulling it back.

The defaults were chosen to satisfy these constraints, each covered by a test:
- A direct match must commit on its own, even for a 2-letter word: `0.5 + ignoreCost ≥ margin`. This also holds for the weakest accepted near-miss (`sim` ≥ 0.75 on long words, ≥ 0.9 on 3–4 phonemes).
- A single match after skipping a word must *not* commit: `1 − skipCost + ignoreCost < margin`.
- A repeated script word ("very very") must advance one at a time: `skipCost ≥ margin`.
- Skipping `k` words needs roughly `k` confirming words. A jump needs about 3 matching words in a row.

`SpeechTracker` (`tracker.js`) owns the beam. Results are kept in arrival order. Final results at the front are folded into `base`, and every update replays the open results from `base`. Interim revisions therefore replace their earlier text, and a skip can be confirmed by the *next* result. `jumpTo()` resets the beam to one hypothesis and marks words already heard in open results as consumed. One update costs about 0.45 ms on a 5,000-word script with pronunciations (0.1 ms without), and about 1.9 ms with 5 alternatives. `phonesChanged()` costs about 1 ms. Similarities are memoized per script position within a step.

Prior art looked at while designing this: [Textream](https://github.com/f/textream) (`PromptMatcher.swift`: greedy word and character matchers with ±5-word skips and a commit gate) and [autocue](https://github.com/EdNutting/autocue) (`tracker.py`: greedy matching plus window-based jump detection and number/symbol expansions). The beam is a pruned Viterbi search over script positions, the approach used in score following and transcript alignment.

## Status

- The beam search and sound matching are covered by unit tests (`npm test`, 33 tests in `test/voice.test.js`; they run the real eSpeak NG in Node). Take recording has its own (`test/take.test.js`). The worker was checked in headless Chrome under the production CSP. Neither **has been tried with real speech on a device yet**. The first step is testing with real speech, especially scripts that used to get stuck.
- The app is English only. A saved non-English language falls back to English.
- **License:** `vendor/phonemizer.js` is published under Apache-2.0 (`vendor/phonemizer.LICENSE`), but it contains eSpeak NG, which is GPL-3.0-or-later. Distributing the app with it likely brings GPL obligations.
- The Strict/Tolerant setting was removed. An old `strictness` value saved in `localStorage` is ignored.

## Known issues / next steps

- **Paraphrasing can move the cursor.** If you say part of the script in your own words and some script words survive ("the weather is nice and the" for "about the weather and the"), the cursor follows. This is usually what you want, but it is a trade-off.
- **Long jumps need a rare word.** To find you after you skip more than 3 words, the passage you jump to must contain a word of 5+ letters that appears at most 3 times in the script.
- **Tuning.** Scores and penalties are in `DEFAULTS` in `public/voice/beam.js`. `margin` controls how sure the prompter must be before it moves, and `skipCost` how much evidence it needs to skip a word. Add a test in `test/voice.test.js` for any case you tune against.
- **Possible improvements to word similarity:**
  - Numbers that are spoken as 3+ words ("one hundred fifty") and years: splits only join two heard words, and eSpeak doesn't read years as years.
  - Symbols: "$5" is pronounced "five"; the spoken "dollars" is treated as an ad-lib.
  - Keep pronunciations between visits (IndexedDB), so long scripts don't need pronouncing again.
  - Other languages would need an eSpeak NG build with their data (the `espeak-ng` npm package has every language but is 18.5 MB).
- **Bigger options if recognition itself is the bottleneck:** Web Speech phrase hints (`SpeechRecognitionPhrase`; browser support not yet checked), or Vosk in the browser with a grammar restricted to the script's words.

## License

[Apache License 2.0](LICENSE).

The vendored [phonemizer.js](https://github.com/xenova/phonemizer.js) in `public/vendor/` is Apache-2.0 too (see `public/vendor/phonemizer.LICENSE`). It bundles [eSpeak NG](https://github.com/espeak-ng/espeak-ng), which is GPL-3.0.
