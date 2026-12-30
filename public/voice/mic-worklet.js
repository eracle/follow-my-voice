// AudioWorklet: microphone audio at the device's rate -> 16 kHz mono, posted in
// 40 ms pieces. Asking the AudioContext for 16 kHz directly gives silence on
// some devices. Resampling (3-tap average, then linear interpolation) follows
// tinyasr's demo page (Apache-2.0).
const RATE = 16000;
const PIECE = 640;

class MicTo16k extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / RATE;
    this.at = 0;       // position of the next output sample in the current block
    this.lastRaw = 0;  // last input sample of the previous block
    this.last = 0;     // the same, averaged
    this.out = [];
  }

  process(inputs) {
    const c = inputs[0][0];
    if (!c) return true;
    const n = c.length;
    const x = new Float32Array(n);
    for (let j = 0; j < n; j++) {
      const before = j > 0 ? c[j - 1] : this.lastRaw;
      const after = j + 1 < n ? c[j + 1] : c[j];
      x[j] = this.step >= 2 ? (before + c[j] + after) / 3 : c[j];
    }
    let t = this.at;
    while (t < n - 1) {
      const k = Math.floor(t);
      const a = k < 0 ? this.last : x[k];
      this.out.push(a + (x[k + 1] - a) * (t - k));
      t += this.step;
    }
    this.at = t - n;
    this.lastRaw = c[n - 1];
    this.last = x[n - 1];
    if (this.out.length >= PIECE) {
      const piece = Float32Array.from(this.out);
      this.out = [];
      this.port.postMessage(piece, [piece.buffer]);
    }
    return true;
  }
}
registerProcessor('mic-to-16k', MicTo16k);
