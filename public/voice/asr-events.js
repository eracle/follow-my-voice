// Turning tinyasr's session events into the results SpeechTracker works with.
// Pure code, no browser APIs: unit-tested with `node --test`.

/** Words as text; a word with `join` sticks to the one before it. */
export function wordsToText(words) {
  return (words || []).map((w, i) => (i && !w.join ? ' ' : '') + w.text).join('').trim();
}

/**
 * tinyasr sends `commit` (words that are final, sent once) and `partial` (every
 * word not final yet, replacing the previous partial). Each stretch between two
 * commits becomes one result: revised under the same key, then final.
 */
export class ResultFolder {
  /** @param {number|string} session  prefix of the keys, so sessions never share one */
  constructor(session) {
    this.session = session;
    this.index = 0;
    this.open = '';
  }

  /** @returns {{key: string, transcript: string, alternatives: string[], isFinal: boolean}[]} */
  apply(events, interim = true) {
    const results = [];
    for (const e of events) {
      if (e.type === 'commit') {
        const text = wordsToText(e.words);
        if (!text) continue;
        results.push(this.result(text, true));
        this.index++;
        this.open = '';
      } else if (e.type === 'partial' && interim) {
        const text = wordsToText([...(e.open || []), ...(e.tail || [])]);
        if (text === this.open) continue;
        this.open = text;
        results.push(this.result(text, false)); // may be empty: the words were taken back
      }
    }
    return results;
  }

  result(transcript, isFinal) {
    return { key: `${this.session}:${this.index}`, transcript, alternatives: [transcript], isFinal };
  }
}
