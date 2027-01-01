export type SoundscapeType = 'off' | 'brown' | 'rain' | 'gamma40';

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let activeNodes: AudioNode[] = [];
let currentKind: SoundscapeType = 'off';

function ensureCtx(): AudioContext | null {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.28;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function stopSoundscape(): void {
  for (const n of activeNodes) {
    try {
      if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
        (n as OscillatorNode).stop();
      }
      n.disconnect();
    } catch {
      // ignore
    }
  }
  activeNodes = [];
  currentKind = 'off';
}

export function setSoundscapeVolume(volume: number): void {
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * 0.42, ctx.currentTime, 0.08);
  }
}

/**
 * Pure offline procedural Web Audio ambient soundscapes for Focus Timer:
 * - brown: warm deep brown noise (ideal for coding/reading focus)
 * - rain: filtered pink-like soft rainfall hiss
 * - gamma40: subtle 40Hz binaural beat (200Hz L / 240Hz R) for peak alertness
 */
export function startSoundscape(kind: SoundscapeType, volume = 0.6): void {
  if (kind === currentKind && kind !== 'off') {
    setSoundscapeVolume(volume);
    return;
  }
  stopSoundscape();
  if (kind === 'off') return;

  const audio = ensureCtx();
  if (!audio || !masterGain) return;
  setSoundscapeVolume(volume);
  currentKind = kind;

  if (kind === 'brown' || kind === 'rain') {
    const bufferSize = audio.sampleRate * 3;
    const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const out = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === 'brown') {
        out[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = out[i];
        out[i] *= 3.4;
      } else {
        out[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = out[i];
        out[i] *= 1.8;
      }
    }
    const src = audio.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = audio.createBiquadFilter();
    filter.type = kind === 'brown' ? 'lowpass' : 'bandpass';
    filter.frequency.value = kind === 'brown' ? 320 : 1200;
    filter.Q.value = kind === 'brown' ? 0.8 : 0.45;

    src.connect(filter);
    filter.connect(masterGain);
    src.start();
    activeNodes.push(src, filter);
    return;
  }

  if (kind === 'gamma40') {
    const merger = audio.createChannelMerger(2);
    const oscL = audio.createOscillator();
    const oscR = audio.createOscillator();
    const g = audio.createGain();
    oscL.type = 'sine';
    oscR.type = 'sine';
    oscL.frequency.value = 200;
    oscR.frequency.value = 240;
    g.gain.value = 0.22;

    oscL.connect(merger, 0, 0);
    oscR.connect(merger, 0, 1);
    merger.connect(g);
    g.connect(masterGain);

    oscL.start();
    oscR.start();
    activeNodes.push(oscL, oscR, merger, g);
  }
}
