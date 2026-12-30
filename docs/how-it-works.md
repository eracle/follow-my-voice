# How it works

Developer notes for [Follow My Voice](../README.md): the code layout, how speech becomes cursor movement, and what is left to do.

## Project layout

```
public/            the whole app (what Netlify serves)
  index.html       setup screen + prompter screen
  app.js           UI only: setup screen, rendering, scrolling, controls
  take.js          recording a take as text, and the history of takes (tested)
  take-audio.js    recording the sound of a take, kept in IndexedDB
  link.js          a script carried in the URL fragment (tested)
  library.js       the saved-scripts list read from scripts/index.json (tested)
  scripts/         an empty list; your own scripts are in personal/
  voice/           everything that turns your voice into cursor movement
    tinyasr-recognizer.js  on-device recognition: microphone + worker -> results
    tinyasr-worker.js      Web Worker: model download and cache, tinyasr's C API
    tinyasr-thread.js      its helper threads
    asr-events.js  tinyasr events -> results (tested)
    microphone.js  opens the microphone once and shares it
    mic-worklet.js AudioWorklet: microphone audio -> 16 kHz
    recognizer.js  the alternative: Web Speech API wrapper (auto-restart, retries, errors)
    tracker.js     SpeechTracker: recognition results -> cursor (tested)
    beam.js        the matching algorithm: beam search over script positions (tested)
    similarity.js  how much a heard word looks like a script word, by spelling (tested)
    phonetic.js    how much it sounds like it: phoneme edit distance (tested)
    phonetics.js   pronunciation lookup for the matcher, backed by the worker
    phonetics-worker.js  Web Worker running eSpeak NG on words
    text.js        tokenizing / normalizing script and transcripts (tested)
  vendor/tinyasr-<commit>/  tinyasr's WebAssembly builds
  vendor/phonemizer.js   eSpeak NG (English data only), from npm phonemizer 1.2.1
  styles.css
  sw.js, manifest.webmanifest, icons   (offline/PWA)
server.js          zero-dependency local server (HTTP or self-signed HTTPS)
link.js            npm run link: print a link that opens the app with a script loaded
add.js             npm run add: add a script to your saved scripts
build-personal.js  npm run build:personal: public/ + personal/ -> dist/
personal/          your own files, laid over public/ (not in git)
test/              node --test unit tests
netlify.toml
```

## How voice tracking works (for developers)

All voice code is in `public/voice/`. Only `asr-events.js`, `tracker.js`, `beam.js`, `similarity.js`, `phonetic.js` and `text.js` are free of browser APIs. They are tested with `node --test` (`test/voice.test.js`, `test/asr-events.test.js`). `app.js` only connects them to the UI.

```
microphone
  → microphone.js   opened once; its audio also goes to take-audio.js
  → tinyasr-recognizer.js -> tinyasr-worker.js: 16 kHz audio in, `partial` and
                    `commit` events out. A partial is revised about every 0.3 s,
                    less often on a slow device
  → asr-events.js   ResultFolder: events to results
                    {key: "session:index", transcript, alternatives, isFinal}
    (or recognizer.js, the browser's recognition, reporting the same results)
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

`TinyAsrRecognizer` and `Recognizer` are interchangeable and have no UI. They report through handlers (`config`, `onStatus`, `onListeningChange(listening, error)`, `onSession`, `onResults`), which `app.js` passes in.

When adding a file under `public/`, also add it to `SHELL` in `public/sw.js` and bump `CACHE`. Otherwise installed (PWA) copies won't pick it up offline. The exceptions are `vendor/tinyasr-<commit>/` and the models, which `tinyasr-worker.js` caches itself. The models are downloaded from [tinyasr's Hugging Face page](https://huggingface.co/TelegramMessenger/TinyASR) at a fixed revision and checked against a SHA-256. To update tinyasr, change the constants at the top of that file.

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

tinyasr gives one transcript per result. The browser's recognition is asked for up to 5 alternatives (`maxAlternatives`; some browsers return fewer). `stepBeamAny` extends the same beam once per alternative and merges the results, keeping the best score per position. Each hypothesis therefore follows whichever alternative fits *it* best, and different hypotheses may follow different alternatives: "turn left at the bank" / "turn left at the bakery" advances through "bakery" for the hypothesis that expects it. Alternatives may differ in length, which is why they are not aligned word by word. The alternative of rank `r` (0 = the recognizer's first choice) costs `r·altCost` (0.2), so extra guesses need a little more evidence. A lone 2-letter word from the 2nd alternative does not commit on its own (`0.5 + ignoreCost − altCost < margin`); a 3–4 letter one does.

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

- The beam search and sound matching are covered by unit tests (`npm test`, 33 tests in `test/voice.test.js`; they run the real eSpeak NG in Node). Take recording has its own (`test/take.test.js`). The worker was checked in headless Chrome under the production CSP. The next step is reading real scripts on a real device, especially ones that used to get stuck.
- tinyasr was checked in headless desktop Chrome with a recorded voice. Not tried on a phone yet: compare it there with the browser's recognition before removing `recognizer.js`.
- The app is English only. A saved non-English language falls back to English.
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
- **Tell the recognizer the script:** tinyasr can favor given words (`tinyasr_session_set_context`), which should help with names. Not used yet.
