# Follow My Voice

**A free teleprompter that listens as you read and scrolls word by word with your voice.** Pause and it waits. Go off script and it waits until you come back.

**[Try it in your browser](https://follow-my-voice.netlify.app)**: nothing to install, no account.

![The prompter highlighting each word of a script as a recorded voice reads it](public/demo.gif)

*Recorded from the app, following JFK's 1961 inaugural address.*

- **Private.** Speech is recognized on your device. Your script is never uploaded, and neither is your voice, unless you choose the browser's own recognition.
- **Works offline** after the first use.
- **Forgiving.** Words match by how they sound, so a misheard "their" or an unusual name doesn't leave you stuck.
- **Records your take** as text and audio, to edit, download or read back.
- **Made for filming.** Mirror mode for teleprompter glass, big touch controls, Bluetooth remotes, and it installs to the home screen.
- **Easy to change.** Plain JavaScript, no framework, no build step, no dependencies to install.

English only for now. Tested in desktop Chrome; reports from phones are very welcome in the [issues](https://github.com/eracle/follow-my-voice/issues).

## Run it yourself

You need [Node.js](https://nodejs.org) 18 or later.

```bash
git clone https://github.com/eracle/follow-my-voice.git
cd follow-my-voice
npm start            # http://localhost:8080
```

There is nothing to `npm install`. The first time you use the prompter, it downloads the speech model (35 MB) from [Hugging Face](https://huggingface.co/TelegramMessenger/TinyASR) and keeps it in the browser.

To use it from a phone on the same Wi-Fi, browsers require HTTPS for the microphone:

```bash
npm run start:https  # https://<your-computer-IP>:8443 (self-signed certificate, accept the warning once)
```

## How to use

1. Open a text file (or press **Sample**), and adjust the text size and reading line.
2. Turn on **Mirror horizontally** if you read through a beam-splitter glass.
3. Press **Start teleprompter**, then tap 🎤. The first time, it downloads the speech model (35 MB). The highlighted word is the one it expects next.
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

- One line per sentence, with punctuation. (With the browser's own recognition: one line per pause, usually without punctuation.) A blank line marks each place where the cursor moved to the next part (blank-line-separated paragraph) of the script.
- Edit it in place to fix misheard words or cut a bad attempt; edits are kept.
- **Use as script** loads it into the script box for a read-back run. **Back to its points** loads the script the take was recorded over. **Download .txt** saves it as `take-YYYY-MM-DD-HHMM.txt`.
- **Download audio** saves the sound of the take, with the time the mic was off left out. It is recorded from the same microphone the recognizer listens to, so it needs the on-device recognition.
- The last 10 takes are kept in the browser (text in `localStorage`, audio in IndexedDB); pick one from the list. Turn recording off for the read-back run unless you want that run kept too.

### How matching behaves

The prompter follows several guesses of where you are in the script at once and moves only when they agree. Words count when they **sound** like the script word, so "there" heard for "their", "right" for "write", "twenty one" for "21" and "second" for "2nd" match at once. If the recognizer garbles a word beyond that (an unusual name), the prompter moves past it as soon as you have read the next few words. A single stray word never makes it jump. Ad-libs and filler ("um", "so") are ignored. If you skip ahead to another passage, it finds you again after a few words, as long as that passage contains a less common word.

- **Pronunciation: Forgiving** also accepts words that sound close: "telepromter", "cooper netties" for "Kubernetes". Very short words must sound the same. **Exact** only accepts words spelled or sounding exactly the same.

Numbers work both ways ("21" in the script matches "twenty one", and the reverse). Years are read as plain numbers ("1990" as "nineteen hundred ninety"), so a year spoken as "nineteen ninety" is skipped over instead of matched. Hyphenated words ("well-known") are matched part by part. Punctuation-only tokens (—, &) are skipped automatically.

## Browser support and privacy

Speech is recognized by [tinyasr](https://github.com/dkaraush/tinyasr), running in the page. It needs WebAssembly SIMD, AudioWorklet and `DecompressionStream`: Chrome, Edge, Firefox and Safari 16.4 or later should all do. Only desktop Chrome has been tested so far.

There's no server. With this recognition, your script and your voice never leave the device. The model is downloaded once (35 MB) from Hugging Face, which sees your IP address as any website does, and kept in the browser's cache, so it works offline afterwards.

**Settings → Speech recognition** can switch to the browser's own (Web Speech API; not in Firefox). In most browsers that sends audio to Google or Apple and needs a connection. It is also the fallback when a browser can't run tinyasr.

Only one app can use a phone's microphone at a time. Filming with the camera app on the *same* phone that runs the prompter will usually silence one of them; film with another device.

## Your scripts

### Saved scripts (`personal/`)

```bash
npm run add -- script.txt "01 — My first video"
```

copies the script into `personal/scripts/` and lists it in `personal/scripts/index.json`, newest first. The **Saved scripts…** list on the setup screen then offers it: pick one and it fills the script box. That's the easy way on a phone. Adding the same title again replaces that script. When there are no saved scripts, the list stays hidden.

`personal/` is ignored by git. Its files are laid over `public/`, so anything in it adds to or replaces a file of the app. `npm start` includes it; `npm start -- --public` leaves it out.

### Open a script from a link

```bash
npm run link -- script.txt                          # http://localhost:8080/#script=…
npm run link -- script.txt https://<site>.netlify.app/
```

prints a link that opens the app with the script already in the script box. The script travels in the URL fragment (`#script=…`), which the browser never sends to the server, so it stays on your device. A tab that is already open takes a new link pasted into its address bar. Once loaded, the fragment is cleared, so a reload keeps your edits.

## Deploy to Netlify

The repo includes `netlify.toml` (it publishes the `public/` folder, with no build command). Pick one:

- **CLI:** `netlify deploy --prod --dir=public` (asks to create or link a site the first time).
- **Drag & drop:** drop the `public/` folder on https://app.netlify.com/drop. This leaves out the headers in `netlify.toml`, so recognition is slower.
- **Git:** push this folder to GitHub/GitLab and "Import from Git" in Netlify. No settings needed.

`public/` never contains your own scripts. For a copy that does, use a second site:

```bash
npm run build:personal                                  # public/ + personal/ -> dist/
netlify deploy --prod --dir=dist --site=<your site>
```

Anyone with that site's address can read the scripts on it. The build asks search engines not to list it.

`public/index.html`, `public/robots.txt` and `build-pages.js` name https://follow-my-voice.netlify.app/; change it there if you deploy your own, then run `npm run build:pages`.

### Pages and sitemap

The pages that describe the teleprompter, the ones under `/teleprompter-scripts/`, `/words-to-minutes/` and `sitemap.xml` are generated. Edit or add an entry in `pages/features.js` or `pages/templates.js`, then:

```bash
npm run build:pages
```

Commit the result: the site itself has no build step. `npm test` fails if the generated files are out of date.

On another host, send the headers in `netlify.toml` too: the content security policy must allow `'wasm-unsafe-eval'` and connections to Hugging Face, and the two `Cross-Origin-*` headers let the recognizer use several threads (without them it runs on one, and answers later).

Then open the `https://….netlify.app` URL on your phone. Use *Add to Home screen* for a full-screen app.

## How it works

The microphone feeds [tinyasr](https://github.com/dkaraush/tinyasr), a small speech recognition model running in WebAssembly. A beam search then works out where in the script you are, comparing words by spelling and by sound (with [eSpeak NG](https://github.com/espeak-ng/espeak-ng) pronunciations).

[docs/how-it-works.md](docs/how-it-works.md) has the code layout, the algorithm and the known issues. Run the tests with `npm test`.

## License

The code in this repository is under the [Apache License 2.0](LICENSE). It includes or downloads:

| Component | License |
|---|---|
| [tinyasr](https://github.com/dkaraush/tinyasr) and its models | Apache-2.0 |
| [Silero VAD](https://github.com/snakers4/silero-vad), voice detection | MIT |
| [phonemizer.js](https://github.com/xenova/phonemizer.js), pronunciations | Apache-2.0 |
| [eSpeak NG](https://github.com/espeak-ng/espeak-ng), inside phonemizer.js | **GPL-3.0-or-later** |

If you redistribute the app with `public/vendor/phonemizer.js`, the GPL's terms likely apply to what you distribute. The app also works without that file (take it out of the list in `public/sw.js` too), matching words by spelling only.
