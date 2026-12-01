// Emberfall Vale — a tiny WebAudio synth. Every sound is a short oscillator
// blip made up on the spot; nothing is loaded, and every call is guarded so
// a missing AudioContext can never throw.

let ctx = null;

function audio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq, dur, type = "sine", vol = 0.08, slide = 0) {
  try {
    const ac = audio();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Sound is decoration; it never breaks the game.
  }
}

function later(ms, fn) {
  try {
    setTimeout(fn, ms);
  } catch {
    // No timers, no sound.
  }
}

export const sfx = {
  gather() {
    blip(660, 0.07, "triangle", 0.07);
  },
  craft() {
    blip(440, 0.08, "triangle", 0.08);
    later(80, () => blip(660, 0.09, "triangle", 0.08));
  },
  eat() {
    blip(520, 0.06, "triangle", 0.06);
  },
  attack() {
    blip(540, 0.06, "square", 0.05);
  },
  hit() {
    blip(180, 0.12, "sawtooth", 0.09, -70);
  },
  howl() {
    blip(300, 0.55, "sine", 0.05, 190);
  },
  win() {
    [523, 659, 784].forEach((f, i) => later(i * 150, () => blip(f, 0.2, "triangle", 0.09)));
  },
  lose() {
    blip(220, 0.45, "sawtooth", 0.08, -120);
  },
};
