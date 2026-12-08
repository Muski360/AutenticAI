import { writeFileSync } from "node:fs";

const rate = 48_000;
const seconds = 42;
const beat = 60 / 120;
const length = rate * seconds;
const left = new Float32Array(length);
const right = new Float32Array(length);
const tau = 2 * Math.PI;
const hz = (key) => 440 * 2 ** ((key - 69) / 12);
const at = (time) => Math.round(time * rate);

let seed = 812121;
function noise() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 2 ** 31 - 1;
}

function add(start, span, gain, pan, sample) {
  const startIndex = at(start);
  const a = gain * Math.cos((pan + 1) * Math.PI / 4);
  const b = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < at(span); i++) {
    const position = (i + startIndex + length) % length;
    const wave = sample(i / rate);
    left[position] += a * wave;
    right[position] += b * wave;
  }
}

function struck(start, key, strength, pan) {
  const frequency = hz(key);
  const voice = (t) => {
    const phase = tau * frequency * t;
    const attack = 1 - Math.exp(-t * 190);
    const tail = Math.min(1, (2.25 - t) * 5);
    return attack * tail * (
      Math.sin(phase) * Math.exp(-t * 3.6) +
      Math.sin(phase * 2.003 - 0.5) * 0.26 * Math.exp(-t * 5.7) +
      Math.sin(phase * 3.012 + 0.65) * 0.10 * Math.exp(-t * 13) +
      Math.sin(phase * 4.027) * 0.07 * Math.exp(-t * 27)
    );
  };
  add(start, 2.25, strength, pan, voice);
  add(start + 0.177, 2.25, strength * 0.13, -pan * 0.95, voice);
  add(start + 0.398, 2.25, strength * 0.075, pan * 0.54, voice);
}

function bass(start, key, strength) {
  const frequency = hz(key);
  add(start, 1.5, strength, 0, (t) => {
    const phase = tau * frequency * t;
    const envelope = Math.sin(Math.PI * Math.min(t / 0.12, 1) / 2)
      * Math.exp(-t * 2.9) * Math.min(1, (1.5 - t) * 8);
    return envelope * (Math.sin(phase) + 0.20 * Math.sin(2 * phase));
  });
}

function wash(start, span, gain, pan) {
  let low = 0;
  let high = 0;
  add(start, span, gain, pan, (t) => {
    const raw = noise();
    low += 0.017 * (raw - low);
    high += 0.23 * (raw - high);
    const arc = Math.sin(Math.PI * (t / span) ** 2.4) ** 2;
    return (high - low) * arc;
  });
}

function touch(start, gain, pan) {
  let low = 0;
  add(start, 0.19, gain, pan, (t) => {
    low += 0.15 * (noise() - low);
    return (1 - Math.exp(-t * 380)) * Math.exp(-t * 43)
      * (low + 0.24 * Math.sin(tau * (220 * t - 280 * t * t)));
  });
}

// Leito periódico de ré e lá. As caudas das outras vozes também atravessam a emenda.
for (const [key, pan, gain, cycles] of [[38, 0, 0.046, 1], [45, -0.60, 0.028, 2], [57, 0.58, 0.018, 3], [65, -0.30, 0.012, 1]]) {
  const frequency = Math.round(hz(key) * seconds) / seconds;
  add(0, seconds, gain, pan, (t) => {
    const drift = Math.sin(tau * t * cycles / seconds + pan);
    return (0.74 + 0.23 * drift) * (Math.sin(tau * frequency * t + drift * 0.55)
      + 0.18 * Math.sin(tau * frequency * 2 * t + pan));
  });
}

// Vinte e um compassos de 4/4 a 120 BPM. A textura abre no medidor e recua na marca.
const voicings = [
  [38, 57, 60, 65], [38, 53, 60, 64], [46, 57, 62, 65], [46, 53, 62, 69],
  [43, 58, 62, 65], [38, 57, 64, 69], [38, 60, 64, 65], [46, 57, 62, 69],
  [46, 53, 57, 65], [43, 58, 62, 67], [45, 55, 60, 64], [38, 57, 65, 69],
  [38, 60, 64, 69], [38, 53, 57, 65],
  [43, 58, 62, 67], [45, 55, 60, 64], [38, 57, 65, 69], [38, 53, 57, 65],
  [38, 60, 64, 69], [38, 57, 65, 69], [38, 53, 57, 65],
];

voicings.forEach(([root, low, middle, high], bar) => {
  const start = bar * 4 * beat;
  const proof = bar >= 5 && bar <= 17;
  const sparse = bar === 0 || bar >= 18;
  bass(start + (bar === 0 ? beat * 2 : 0), root, proof ? 0.31 : 0.17);
  struck(start + (bar === 0 ? beat : 0.025), low, sparse ? 0.11 : 0.17, -0.34);
  struck(start + beat, middle, proof ? 0.18 : 0.10, 0.31);
  struck(start + 2 * beat, high, proof ? 0.19 : 0.13, -0.18);
  if (proof) {
    bass(start + 2.75 * beat, root, 0.14);
    struck(start + 3.5 * beat, middle, 0.07, 0.51);
  }
});

wash(6.93, 1.11, 0.19, -0.23);
wash(9.23, 1.08, 0.11, 0.21);
wash(13.77, 0.86, 0.12, 0.21);
wash(19.43, 0.87, 0.15, -0.19);
wash(26.1, 1.23, 0.14, 0.16);
wash(35.42, 1.47, 0.20, 0.15);
wash(40.69, 1.65, 0.11, 0.37);
touch(1.36, 0.25, 0.32);
touch(2.84, 0.26, 0.29);
touch(5.46, 0.30, 0.44);
touch(11.06, 0.28, 0.29);
touch(14.22, 0.29, 0.27);
touch(21.04, 0.23, 0.35);
touch(23.73, 0.26, -0.11);
touch(26.60, 0.23, 0.35);
struck(27.55, 74, 0.17, 0.08);
struck(36.54, 69, 0.21, -0.39);
struck(36.78, 72, 0.15, 0.41);
struck(37.03, 74, 0.24, 0.08);

const wav = Buffer.alloc(44 + length * 4);
wav.write("RIFF", 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(rate, 24);
wav.writeUInt32LE(rate * 4, 28);
wav.writeUInt16LE(4, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(length * 4, 40);

let peak = 0;
let energy = 0;
for (let i = 0; i < length; i++) {
  left[i] = Math.tanh(left[i] * 2);
  right[i] = Math.tanh(right[i] * 2);
  peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  energy += left[i] ** 2 + right[i] ** 2;
}

const db = (value) => (20 * Math.log10(value)).toFixed(1);
const amplitude = 10 ** (-3 / 20) / peak;
for (let i = 0; i < length; i++) {
  wav.writeInt16LE(Math.round(left[i] * 32767 * amplitude), 44 + i * 4);
  wav.writeInt16LE(Math.round(right[i] * 32767 * amplitude), 46 + i * 4);
}

writeFileSync(new URL("../public/trilha.wav", import.meta.url), wav);
console.log(`${seconds} s · ${rate} Hz · estéreo · pico ${db(peak * amplitude)} dBFS · RMS ${db(Math.sqrt(energy / (2 * length)) * amplitude)} dBFS`);
