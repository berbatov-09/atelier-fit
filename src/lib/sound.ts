"use client";

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let lastMeasureTickAt = 0;
let lastMatchChimeAt = 0;
let lastZoomSoundAt = 0;

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

function getContext(): AudioContext | null {
  if (!soundEnabled || typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

let unlockBound = false;
export function bindMobileAudioUnlock() {
  if (unlockBound || typeof window === "undefined") return;
  unlockBound = true;

  const unlock = () => {
    const ctx = getContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    window.removeEventListener("touchstart", unlock);
    window.removeEventListener("pointerdown", unlock);
  };

  window.addEventListener("touchstart", unlock, { passive: true });
  window.addEventListener("pointerdown", unlock, { passive: true });
}

export function playSwitchClick() {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(760, now);
  osc.frequency.exponentialRampToValueAtTime(320, now + 0.025);

  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}

export function playCompartmentToggle(opening: boolean) {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  if (opening) {
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.075);
  } else {
    osc.frequency.setValueAtTime(500, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.07);
  }

  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

export function playMeasureTick() {
  const nowMs = Date.now();
  if (nowMs - lastMeasureTickAt < 75) return;
  lastMeasureTickAt = nowMs;

  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.018);

  gain.gain.setValueAtTime(0.022, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.022);
}

export function playThemeSwitch(toDark: boolean) {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  if (toDark) {
    osc.frequency.setValueAtTime(460, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.11);
  } else {
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
  }

  gain.gain.setValueAtTime(0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.13);
}

export function playMatchChime() {
  const nowMs = Date.now();
  if (nowMs - lastMatchChimeAt < 700) return;
  lastMatchChimeAt = nowMs;

  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25]; // C5 -> E5 soft interval

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.028, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.2);
  });
}

/**
 * Ascending resonant "voooom" sweep for zooming in.
 */
export function playZoomIn() {
  const nowMs = Date.now();
  if (nowMs - lastZoomSoundAt < 170) return;
  lastZoomSoundAt = nowMs;

  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 0.26;

  const subOsc = ctx.createOscillator();
  const overtoneOsc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  subOsc.type = "sawtooth";
  subOsc.frequency.setValueAtTime(110, now);
  subOsc.frequency.exponentialRampToValueAtTime(285, now + duration);

  overtoneOsc.type = "triangle";
  overtoneOsc.frequency.setValueAtTime(220, now);
  overtoneOsc.frequency.exponentialRampToValueAtTime(570, now + duration);

  filter.type = "lowpass";
  filter.Q.setValueAtTime(3.2, now);
  filter.frequency.setValueAtTime(260, now);
  filter.frequency.exponentialRampToValueAtTime(1450, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.045, now + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  subOsc.connect(filter);
  overtoneOsc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  subOsc.start(now);
  overtoneOsc.start(now);
  subOsc.stop(now + duration + 0.02);
  overtoneOsc.stop(now + duration + 0.02);
}

/**
 * Descending resonant "moooooooov" sweep for zooming out.
 */
export function playZoomOut() {
  const nowMs = Date.now();
  if (nowMs - lastZoomSoundAt < 170) return;
  lastZoomSoundAt = nowMs;

  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 0.34;

  const mainOsc = ctx.createOscillator();
  const subOsc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  mainOsc.type = "sawtooth";
  mainOsc.frequency.setValueAtTime(310, now);
  mainOsc.frequency.exponentialRampToValueAtTime(84, now + duration);

  subOsc.type = "triangle";
  subOsc.frequency.setValueAtTime(155, now);
  subOsc.frequency.exponentialRampToValueAtTime(62, now + duration);

  filter.type = "lowpass";
  filter.Q.setValueAtTime(3.6, now);
  filter.frequency.setValueAtTime(1350, now);
  filter.frequency.exponentialRampToValueAtTime(190, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.048, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  mainOsc.connect(filter);
  subOsc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  mainOsc.start(now);
  subOsc.start(now);
  mainOsc.stop(now + duration + 0.02);
  subOsc.stop(now + duration + 0.02);
}
