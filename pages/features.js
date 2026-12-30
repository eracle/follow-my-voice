// The pages that describe the teleprompter itself, published at /<slug>/.
// `body` is HTML. Say only what the app does today (README.md is the reference),
// then set `updated` and run `npm run build:pages`.
export const FEATURES = [
  {
    slug: 'voice-activated-teleprompter',
    name: 'Voice-activated teleprompter',
    title: 'Voice-activated teleprompter: free, in your browser',
    updated: '2026-12-30',
    description: 'How Follow My Voice scrolls your script word by word as you speak, waits when you pause and copes with ad-libs, skipped lines and misheard words.',
    intro: 'Follow My Voice listens while you read and moves the script one word at a time. There is no scroll speed to set.',
    body: `
    <img class="demo" src="/demo.gif" width="720" height="405" alt="The teleprompter highlighting each word of a script as a recorded voice reads it">
    <p class="hint">Recorded from the app, following JFK's 1961 inaugural address.</p>
    <h2>What happens while you read</h2>
    <ul>
      <li><strong>You pause.</strong> The text stops and waits for the next word.</li>
      <li><strong>You go off script.</strong> Extra words and "um" are ignored. The text stays where you left it.</li>
      <li><strong>You skip ahead.</strong> After a few words it finds the new place, as long as that passage contains a less common word.</li>
      <li><strong>You stumble on a name.</strong> It moves past the word once you have read the next few.</li>
    </ul>
    <h2>Why it doesn't get stuck on misheard words</h2>
    <p>Speech recognition makes mistakes, so the teleprompter compares words by sound as well as by spelling. "There" counts for "their", and "twenty one" counts for "21". It also follows several guesses of where you are, and moves only when they agree, so one stray word doesn't make it jump.</p>
    <h2>Compared with automatic scrolling</h2>
    <p>A teleprompter with a fixed speed sets the pace, and you have to keep up. This one takes the pace from you. Your pauses can be as long as you like, and you can slow down for a difficult sentence.</p>
    <h2>What it can't do yet</h2>
    <ul>
      <li>It understands English only.</li>
      <li>Years are read as plain numbers, so "1990" spoken as "nineteen ninety" is skipped over instead of matched.</li>
      <li>It has been tested in desktop Chrome. Edge, Firefox and Safari 16.4 or later should work too. If something fails on your phone, <a href="https://github.com/eracle/follow-my-voice/issues">tell us</a>.</li>
    </ul>`,
  },
  {
    slug: 'private-offline-teleprompter',
    name: 'Private, offline teleprompter',
    title: 'Offline teleprompter that keeps your script private',
    updated: '2026-12-30',
    description: 'Follow My Voice recognizes speech on your own device. Your script and voice are not uploaded, there is no account, and it works offline after the first use.',
    intro: 'Voice control often means sending your voice to a server. Here the speech recognition runs inside the page, on your device.',
    body: `
    <h2>What stays on your device</h2>
    <ul>
      <li><strong>Your script.</strong> It is kept in the browser, so it is still there when you come back.</li>
      <li><strong>Your voice.</strong> The microphone audio is processed in the page and is not sent anywhere.</li>
      <li><strong>Your recordings.</strong> If you record a take, the text and the sound are kept in the browser until you delete them or newer takes replace them.</li>
    </ul>
    <p>There is no account to create.</p>
    <h2>What does use the network</h2>
    <p>The first time you turn on the microphone, the app downloads a speech model (35 MB) from Hugging Face. Hugging Face sees your IP address, as any website does. The model is then kept in the browser.</p>
    <p>There is one setting to know about. <strong>Settings → Speech recognition</strong> can switch to the browser's own recognition, and in most browsers that sends audio to Google or Apple. It is off unless you choose it or your browser can't run the on-device model.</p>
    <h2>Get it ready to use offline</h2>
    <ol>
      <li>Open <a href="/">the teleprompter</a> while you have a connection.</li>
      <li>Load a script, start the teleprompter and turn on the microphone once, so the model downloads.</li>
      <li>On a phone, choose <em>Add to Home screen</em> to open it like an app.</li>
      <li>Turn on airplane mode and try it before you travel.</li>
    </ol>
    <h2>Check it yourself</h2>
    <p>The <a href="https://github.com/eracle/follow-my-voice">source code</a> is public, and you can run your own copy.</p>`,
  },
  {
    slug: 'teleprompter-mirror-mode',
    name: 'Mirror mode for teleprompter glass',
    title: 'Mirrored teleprompter for beam-splitter glass, free',
    updated: '2026-12-30',
    description: 'Use a phone, tablet or laptop with beam-splitter glass: flip the text horizontally or vertically while the controls stay readable. Free, in the browser.',
    intro: 'Teleprompter glass reflects the screen, so the text comes out backwards. Mirror mode flips it, and you read it the right way round while looking into the lens.',
    body: `
    <h2>Set it up</h2>
    <ol>
      <li>Lay the phone, tablet or laptop screen flat under the glass, with the camera behind the glass.</li>
      <li>In <a href="/">the teleprompter</a>, turn on <strong>Mirror horizontally</strong> under Settings. You can also press <kbd>M</kbd> or the ⇋ button while prompting.</li>
      <li>If the text is upside down in the reflection, turn the device round or turn on <strong>Flip vertically</strong>.</li>
      <li>Move <strong>Reading line position</strong> until the current line sits in front of the lens.</li>
    </ol>
    <p>Only the script is flipped. The buttons stay the normal way round, so you can still use them on the device itself.</p>
    <h2>Settings that help behind glass</h2>
    <ul>
      <li><strong>Theme:</strong> white or yellow text on black. The black background reflects less light than a white one.</li>
      <li><strong>Text size:</strong> up to 140 pixels. Stand where you will film and increase it until you can read without squinting.</li>
      <li><strong>Side margins:</strong> wider margins make shorter lines, so your eyes move less from side to side.</li>
    </ul>
    <h2>Without glass</h2>
    <p>Leave mirror mode off. Put the screen as close to the camera as you can and set the reading line near the edge next to the lens.</p>
    <h2>The microphone</h2>
    <p>The text follows your voice, so the device under the glass has to hear you. Film with a different device: a phone usually lets only one app use the microphone at a time.</p>`,
  },
  {
    slug: 'teleprompter-with-recording',
    name: 'Teleprompter that records your take',
    title: 'Teleprompter with audio recording and a transcript',
    updated: '2026-12-30',
    description: 'Record what you say while you prompt, as sound and as text. Edit the transcript, download both, or load it as the script for a cleaner second take.',
    intro: 'Turn on one setting and the teleprompter keeps what you said, including the parts that were not in the script.',
    body: `
    <h2>Talk first, then read it back</h2>
    <ol>
      <li>Write a few points instead of a full script, and turn on <strong>Record the take</strong> in Settings.</li>
      <li>Start <a href="/">the teleprompter</a> and talk through the points. A red REC shows while it records.</li>
      <li>Leave the prompter. The transcript opens in the <strong>Takes</strong> card, one line per sentence.</li>
      <li>Fix misheard words and cut the parts that didn't work.</li>
      <li>Press <strong>Use as script</strong> and read the edited version. You now have a script in your own words.</li>
    </ol>
    <h2>What you can keep</h2>
    <ul>
      <li><strong>The text,</strong> as a .txt file. It is a first draft for captions, show notes or a blog post.</li>
      <li><strong>The sound,</strong> as an audio file with the time the microphone was off left out. This needs the on-device recognition, which is the default.</li>
      <li><strong>The last 10 takes,</strong> stored in your browser. Download the ones you want to keep for longer.</li>
    </ul>
    <h2>It does not record video</h2>
    <p>Film with your camera or another phone. The sound from the take can then serve as a backup track.</p>`,
  },
  {
    slug: 'how-to-use-the-teleprompter',
    name: 'How to use the teleprompter',
    title: 'How to use Follow My Voice: setup, controls and remotes',
    updated: '2026-12-30',
    description: 'Set up Follow My Voice in a few steps, then control it by touch, keyboard or Bluetooth remote. Includes every shortcut and what to do if it stops following.',
    intro: 'You need a script, a microphone and a recent browser. There is nothing to install.',
    body: `
    <h2>Start reading</h2>
    <ol>
      <li>Open <a href="/">the teleprompter</a> and paste your script, or open a text file. The <a href="/teleprompter-scripts/">script templates</a> are a quick way to try it.</li>
      <li>Choose the text size and where on the screen you want to read.</li>
      <li>Press <strong>Start teleprompter</strong>, then the microphone button, and allow the microphone. The first time, it downloads a speech model (35 MB).</li>
      <li>Read. The highlighted word is the one it expects next.</li>
    </ol>
    <h2>Controls</h2>
    <div class="table-wrap">
      <table>
        <thead><tr><th scope="col">Action</th><th scope="col">Touch</th><th scope="col">Keyboard or remote</th></tr></thead>
        <tbody>
          <tr><td>Show or hide the controls</td><td>Tap</td><td></td></tr>
          <tr><td>Jump to a word</td><td>Double-tap the word</td><td></td></tr>
          <tr><td>Microphone on or off</td><td>🎤</td><td><kbd>Space</kbd> <kbd>Enter</kbd></td></tr>
          <tr><td>Next or previous word</td><td>→ ←</td><td><kbd>→</kbd> <kbd>←</kbd> <kbd>PageDown</kbd> <kbd>PageUp</kbd></td></tr>
          <tr><td>Next or previous line</td><td>⇓ ⇑</td><td><kbd>↓</kbd> <kbd>↑</kbd></td></tr>
          <tr><td>Back to the start</td><td>⏮</td><td><kbd>Home</kbd></td></tr>
          <tr><td>Mirror the text</td><td>⇋</td><td><kbd>M</kbd></td></tr>
          <tr><td>Text size</td><td>A+ A−</td><td><kbd>+</kbd> <kbd>-</kbd></td></tr>
          <tr><td>Exit</td><td>✕</td><td><kbd>Esc</kbd></td></tr>
        </tbody>
      </table>
    </div>
    <p>A Bluetooth remote or page turner works if it sends one of these keys.</p>
    <h2>If the text stops following you</h2>
    <ul>
      <li>Check that the microphone button is on, and that no other app on the device is using the microphone.</li>
      <li>Turn on <strong>Show what the microphone hears</strong>. If nothing appears, the browser may be using the wrong microphone.</li>
      <li>Keep reading for a few words. It catches up after a name it didn't recognize.</li>
      <li>Set <strong>Pronunciation</strong> to Forgiving, which accepts words that sound close.</li>
      <li>Double-tap the word you want to continue from.</li>
    </ul>`,
  },
];
