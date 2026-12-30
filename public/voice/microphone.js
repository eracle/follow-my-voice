// The microphone, opened once and shared: its audio goes to the recognizer (as
// 16 kHz pieces) and, through `source`, to anything else that wants it, such as
// the recording of a take. Browser-only.

let context = null;
let workletReady = null;

/** The page's AudioContext. First call it from a tap: iOS keeps it silent otherwise. */
export function audioContext() {
  context ||= new AudioContext();
  return context;
}

export class Microphone {
  /**
   * Open the microphone. Rejects as getUserMedia does.
   * @param {{onAudio: (pcm: Float32Array) => void, onLost: () => void}} handlers
   */
  static async open({ onAudio, onLost }) {
    const ctx = audioContext();
    const resumed = ctx.resume(); // before any await, while still inside the tap
    // The model was trained on unprocessed audio; gain control stays, as the
    // phone is usually an arm's length or more away.
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
    });
    try {
      workletReady ||= ctx.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url));
      await Promise.all([resumed, workletReady]);
      return new Microphone(ctx, stream, onAudio, onLost);
    } catch (err) {
      workletReady = null;
      stream.getTracks().forEach((t) => t.stop());
      throw err;
    }
  }

  constructor(ctx, stream, onAudio, onLost) {
    this.ctx = ctx;
    this.stream = stream;
    this.source = ctx.createMediaStreamSource(stream);
    this.node = new AudioWorkletNode(ctx, 'mic-to-16k', { numberOfOutputs: 0 });
    this.node.port.onmessage = ({ data }) => onAudio(data);
    this.source.connect(this.node);
    stream.getAudioTracks()[0].onended = onLost; // unplugged, or taken away by the system
    // a phone call or a switch to another app suspends the audio
    this.onVisible = () => { if (document.visibilityState === 'visible') ctx.resume().catch(() => {}); };
    document.addEventListener('visibilitychange', this.onVisible);
  }

  close() {
    document.removeEventListener('visibilitychange', this.onVisible);
    this.node.port.onmessage = null;
    this.source.disconnect();
    this.stream.getTracks().forEach((t) => t.stop());
    this.ctx.suspend().catch(() => {});
  }
}
