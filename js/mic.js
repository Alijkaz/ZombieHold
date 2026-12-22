// AudioWorklet: microphone at the browser's sample rate in, 40 ms blocks of 16 kHz samples out.
const OUT = 16000, BLOCK = 640;
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.ratio = sampleRate / OUT; this.left = this.ratio; this.sum = 0; this.buf = new Float32Array(BLOCK); this.n = 0; }
  process(inputs) {
    const x = inputs[0][0]; if (!x) return true;
    for (let i = 0; i < x.length; i++) { // average over each output sample's slice of time, splitting the input sample on the edge
      let part = 1;
      while (part >= this.left) {
        this.sum += x[i] * this.left; part -= this.left; this.buf[this.n++] = this.sum / this.ratio; this.sum = 0; this.left = this.ratio;
        if (this.n === BLOCK) { this.port.postMessage(this.buf.slice()); this.n = 0; }
      }
      this.sum += x[i] * part; this.left -= part;
    }
    return true;
  }
}
registerProcessor('mic', Mic);
