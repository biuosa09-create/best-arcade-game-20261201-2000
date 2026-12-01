// Synthesized sound only: every effect is a Web Audio oscillator (or a short filtered-noise
// burst) built at call time, so the game ships no audio files and makes no network request.
// The context is created on the first user gesture, as browsers require.

const MASTER_GAIN = 0.16;

function tone(context, master, { type, from, to, seconds, gain, when = 0 }) {
  const start = context.currentTime + when;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  if (to !== undefined && to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noiseBurst(context, master, { seconds, gain, cutoff }) {
  const start = context.currentTime;
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const amp = context.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(master);
  source.start(start);
}

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let drone = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : MASTER_GAIN;
      master.connect(context.destination);
      // A low ember hum under the game, two detuned sines through a slow tremolo.
      const droneGain = context.createGain();
      droneGain.gain.value = 0.05;
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.4;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain).connect(droneGain.gain);
      const oscA = context.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = 55;
      const oscB = context.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.value = 55 * 1.5;
      oscA.connect(droneGain);
      oscB.connect(droneGain);
      droneGain.connect(master);
      oscA.start();
      oscB.start();
      lfo.start();
      drone = { oscA, oscB, lfo };
    } catch {
      context = null;
      return false;
    }
    return true;
  }

  function play(fn) {
    if (muted || !ensure() || !context || !master) return;
    try {
      fn(context, master);
    } catch {
      // A sound that fails to build must never stop the game.
    }
  }

  return {
    /** Call on any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : MASTER_GAIN;
      return muted;
    },
    dash() {
      play((ctx, out) => noiseBurst(ctx, out, { seconds: 0.16, gain: 0.5, cutoff: 2400 }));
    },
    shatter(multiplier) {
      const base = 340 + multiplier * 60;
      play((ctx, out) => {
        tone(ctx, out, { type: 'square', from: base, to: base * 0.4, seconds: 0.14, gain: 0.35 });
        tone(ctx, out, { type: 'sine', from: base * 2, to: base * 3, seconds: 0.1, gain: 0.2 });
      });
    },
    pickup() {
      play((ctx, out) => tone(ctx, out, { type: 'sine', from: 660, to: 990, seconds: 0.09, gain: 0.25 }));
    },
    deposit(count) {
      play((ctx, out) => {
        tone(ctx, out, { type: 'triangle', from: 523, to: 523, seconds: 0.12, gain: 0.3 });
        tone(ctx, out, { type: 'triangle', from: 659, to: 659, seconds: 0.12, gain: 0.3, when: 0.07 });
        tone(ctx, out, { type: 'triangle', from: 784, to: 784, seconds: 0.18, gain: 0.3, when: 0.14 });
        if (count >= 3) tone(ctx, out, { type: 'triangle', from: 1047, to: 1047, seconds: 0.2, gain: 0.25, when: 0.21 });
      });
    },
    hit() {
      play((ctx, out) => {
        tone(ctx, out, { type: 'sawtooth', from: 160, to: 40, seconds: 0.35, gain: 0.45 });
        noiseBurst(ctx, out, { seconds: 0.2, gain: 0.3, cutoff: 900 });
      });
    },
    lanternHurt() {
      play((ctx, out) => tone(ctx, out, { type: 'sawtooth', from: 220, to: 110, seconds: 0.25, gain: 0.3 }));
    },
    waveClear() {
      play((ctx, out) => {
        tone(ctx, out, { type: 'triangle', from: 392, to: 392, seconds: 0.12, gain: 0.3 });
        tone(ctx, out, { type: 'triangle', from: 523, to: 523, seconds: 0.12, gain: 0.3, when: 0.09 });
        tone(ctx, out, { type: 'triangle', from: 659, to: 659, seconds: 0.2, gain: 0.3, when: 0.18 });
      });
    },
    gameOver() {
      play((ctx, out) => {
        tone(ctx, out, { type: 'triangle', from: 392, to: 392, seconds: 0.25, gain: 0.3 });
        tone(ctx, out, { type: 'triangle', from: 311, to: 311, seconds: 0.25, gain: 0.3, when: 0.22 });
        tone(ctx, out, { type: 'triangle', from: 233, to: 175, seconds: 0.5, gain: 0.3, when: 0.44 });
      });
    },
    start() {
      play((ctx, out) => {
        tone(ctx, out, { type: 'triangle', from: 262, to: 262, seconds: 0.1, gain: 0.28 });
        tone(ctx, out, { type: 'triangle', from: 392, to: 392, seconds: 0.1, gain: 0.28, when: 0.08 });
        tone(ctx, out, { type: 'triangle', from: 523, to: 523, seconds: 0.16, gain: 0.28, when: 0.16 });
      });
    },
  };
}
