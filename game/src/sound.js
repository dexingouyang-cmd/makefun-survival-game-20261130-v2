// Tiny WebAudio sound effects, synthesised on the spot — no audio files.
// A short blip for a pickup, a low thud for a hit, a warm chord for a craft.
export function createSound() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, duration, type, volume, when = 0) {
    const audio = ensure();
    if (!audio || !enabled) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audio.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + when + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(audio.currentTime + when);
    oscillator.stop(audio.currentTime + when + duration);
  }

  return {
    pickup() { tone(660, 0.12, 'sine', 0.12); tone(880, 0.14, 'sine', 0.1, 0.07); },
    chop() { tone(180, 0.08, 'square', 0.08); },
    craft() { tone(523, 0.14, 'sine', 0.12); tone(659, 0.14, 'sine', 0.12, 0.09); tone(784, 0.2, 'sine', 0.12, 0.18); },
    hit() { tone(140, 0.16, 'sawtooth', 0.14); },
    hurt() { tone(90, 0.25, 'sawtooth', 0.16); },
    wolfDown() { tone(220, 0.2, 'triangle', 0.12); tone(110, 0.3, 'triangle', 0.1, 0.1); },
    dawn() { tone(392, 0.3, 'sine', 0.1); tone(523, 0.3, 'sine', 0.1, 0.12); },
    night() { tone(196, 0.5, 'sine', 0.1); tone(147, 0.6, 'sine', 0.08, 0.15); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'sine', 0.12, i * 0.13)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, i * 0.16)); },
    toggle() { enabled = !enabled; return enabled; },
  };
}
