// A small plucked-string synth (Karplus-Strong) for the chord pad.
const CHORDS = {
  Em: [82.41, 123.47, 164.81, 196.0, 246.94, 329.63],
  G: [98.0, 123.47, 146.83, 196.0, 246.94, 392.0],
  D: [146.83, 220.0, 293.66, 369.99],
  C: [130.81, 164.81, 196.0, 261.63, 329.63],
};

let ctx = null, out = null, analyser = null, data = null;
const cache = new Map();

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  data = new Float32Array(analyser.fftSize);
  out.connect(comp).connect(analyser).connect(ctx.destination);
  return ctx;
}

function pluckBuffer(freq) {
  const key = Math.round(freq * 100);
  if (cache.has(key)) return cache.get(key);
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 2.6);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const period = Math.round(sr / freq);
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const next = (idx + 1) % period;
    const v = 0.4985 * (ring[idx] + ring[next]);
    d[i] = ring[idx];
    ring[idx] = v;
    idx = next;
  }
  cache.set(key, buf);
  return buf;
}

export function strum(name, down = true) {
  if (!ensure()) return false;
  if (ctx.state === 'suspended') ctx.resume();
  const notes = CHORDS[name] || CHORDS.Em;
  const order = down ? notes : [...notes].reverse();
  const t0 = ctx.currentTime + 0.01;
  order.forEach((f, i) => {
    const src = ctx.createBufferSource();
    src.buffer = pluckBuffer(f);
    const g = ctx.createGain();
    g.gain.value = 0.32;
    src.connect(g).connect(out);
    src.start(t0 + i * 0.022);
  });
  return true;
}

// Loudness right now, 0 to about 1.
export function level() {
  if (!analyser) return 0;
  analyser.getFloatTimeDomainData(data);
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
  return Math.min(1, Math.sqrt(sum / data.length) * 4);
}

export const CHORD_NAMES = Object.keys(CHORDS);
