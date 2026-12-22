/* global AudioWorkletProcessor, registerProcessor, sampleRate */

class PlaybackLimiter extends AudioWorkletProcessor {
  constructor({ processorOptions: { gain, ceiling } }) {
    super();
    this.gain = gain;
    this.ceiling = ceiling;
    this.delay = Math.max(1, Math.round(sampleRate * 0.005));
    this.windowSize = this.delay + 1;
    this.release = 1 - Math.exp(-1 / (sampleRate * 0.055));

    // Keep a rolling peak queue and average its gain over one lookahead window.
    this.peaks = new Float32Array(this.windowSize + 1);
    this.peakFrames = new Float64Array(this.peaks.length);
    this.head = 0;
    this.tail = 0;
    this.envelopes = new Float64Array(this.windowSize).fill(gain);
    this.envelope = gain;
    this.envelopeSum = gain * this.windowSize;

    this.delayLines = [];
    this.frame = 0;
  }

  process(inputs, outputs) {
    const input = inputs[0] ?? [];
    const output = outputs[0];
    if (!output?.length) return true;

    while (this.delayLines.length < output.length) {
      this.delayLines.push(new Float32Array(this.delay));
    }

    const queueLength = this.peaks.length;
    for (let i = 0; i < output[0].length; i++) {
      const frame = this.frame++;
      let peak = 0;
      for (const channel of input) peak = Math.max(peak, Math.abs(channel[i] ?? 0));

      if (this.head !== this.tail && this.peakFrames[this.head] < frame - this.delay) {
        this.head = (this.head + 1) % queueLength;
      }
      while (this.head !== this.tail) {
        const last = (this.tail + queueLength - 1) % queueLength;
        if (this.peaks[last] > peak) break;
        this.tail = last;
      }
      this.peaks[this.tail] = peak;
      this.peakFrames[this.tail] = frame;
      this.tail = (this.tail + 1) % queueLength;

      const safeGain = this.ceiling / this.peaks[this.head];
      this.envelope = Math.min(safeGain, this.envelope + (this.gain - this.envelope) * this.release);
      const envelopeIndex = frame % this.windowSize;
      this.envelopeSum += this.envelope - this.envelopes[envelopeIndex];
      this.envelopes[envelopeIndex] = this.envelope;
      const smoothedGain = this.envelopeSum / this.windowSize;

      const delayIndex = frame % this.delay;
      for (let channel = 0; channel < output.length; channel++) {
        const line = this.delayLines[channel];
        output[channel][i] = line[delayIndex] * smoothedGain;
        line[delayIndex] = (input[channel] ?? input[0])?.[i] ?? 0;
      }
    }
    return true;
  }
}

registerProcessor('playback-limiter', PlaybackLimiter);
