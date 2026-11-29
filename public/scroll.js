// Moving the script under the reading line.
// The text only moves when the reader enters a new phrase (after punctuation
// or a line break): the phrase's first word is pinned to the reading line and
// the highlight walks through the phrase while the words hold still. If a long
// phrase runs toward the bottom of the screen, the current line is pinned instead.
import { nextWordIndex } from './voice/text.js';

const PHRASE_BOTTOM = 0.85; // fraction of the viewport the highlight may reach

/**
 * For each token, the index of the first word of the phrase it belongs to.
 * A phrase ends after punctuation (. , ; : ! ? …, optionally followed by a
 * closing quote/bracket) or at a line break. Pure: unit-tested with `node --test`.
 */
export function phraseStarts(tokens) {
  const out = new Array(tokens.length);
  let start = nextWordIndex(tokens, 0);
  for (let i = 0; i < tokens.length; i++) {
    out[i] = Math.min(start, i);
    const t = tokens[i];
    if (t.newline || /[.,;:!?…]["'”’»)\]]*$/.test(t.text)) start = nextWordIndex(tokens, i + 1);
  }
  return out;
}

export class PhraseScroller {
  /**
   * @param {HTMLElement} textEl     element holding the rendered script; moved with translateY
   * @param {HTMLElement} viewportEl visible area the reading line is measured against
   * @param {object[]} tokens        tokens from tokenize()
   * @param {(HTMLElement|undefined)[]} spans one span per token (none for line breaks)
   */
  constructor(textEl, viewportEl, tokens, spans) {
    this.textEl = textEl;
    this.viewportEl = viewportEl;
    this.tokens = tokens;
    this.spans = spans;
    this.phraseStart = phraseStarts(tokens);
    this.anchor = -1; // token currently pinned to the reading line
  }

  /** Scroll for cursor `c`, with the reading line at `readingLine` percent of the viewport. */
  scrollTo(c, readingLine, instant = false) {
    const { spans, phraseStart } = this;
    const viewH = this.viewportEl.clientHeight;
    const readingY = viewH * (readingLine / 100);
    const centerY = (el) => el.offsetTop + el.offsetHeight / 2;
    let target;
    if (c >= this.tokens.length || !spans[c]) {
      target = spans[c] || this.textEl.querySelector('.end-mark');
    } else {
      const start = phraseStart[c];
      // Keep an earlier mid-phrase re-pin as long as we are still in that phrase.
      if (!(this.anchor >= start && this.anchor <= c && phraseStart[this.anchor] === start)) {
        this.anchor = start;
      }
      if (!spans[this.anchor]) this.anchor = c;
      if (centerY(spans[c]) - centerY(spans[this.anchor]) > viewH * PHRASE_BOTTOM - readingY) {
        this.anchor = c;
      }
      target = spans[this.anchor];
    }
    if (!target) return;
    const offset = `translateY(${readingY - centerY(target)}px)`;
    if (instant) {
      this.textEl.style.transition = 'none';
      this.textEl.style.transform = offset;
      void this.textEl.offsetHeight; // flush
      this.textEl.style.transition = '';
    } else {
      this.textEl.style.transform = offset;
    }
  }
}
