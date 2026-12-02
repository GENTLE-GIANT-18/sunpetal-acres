// Tiny original sounds, synthesized with WebAudio — no audio files, no
// network. Each effect is a few oscillator notes; the garden stays quiet
// until the first click or keypress creates the audio context.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context;
  }

  function note(frequency, at, length, type, volume) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + length);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(ctx.currentTime + at);
    oscillator.stop(ctx.currentTime + at + length + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    click() {
      note(660, 0, 0.07, 'triangle', 0.08);
    },
    plant() {
      note(392, 0, 0.12, 'sine', 0.14);
      note(523, 0.08, 0.16, 'sine', 0.12);
    },
    water() {
      note(880, 0, 0.1, 'sine', 0.07);
      note(659, 0.09, 0.12, 'sine', 0.08);
      note(494, 0.18, 0.16, 'sine', 0.08);
    },
    harvest() {
      note(523, 0, 0.1, 'triangle', 0.14);
      note(659, 0.08, 0.1, 'triangle', 0.14);
      note(784, 0.16, 0.18, 'triangle', 0.14);
    },
    coin() {
      note(1047, 0, 0.09, 'sine', 0.1);
      note(1319, 0.07, 0.14, 'sine', 0.1);
    },
    day() {
      note(392, 0, 0.14, 'triangle', 0.12);
      note(523, 0.12, 0.14, 'triangle', 0.12);
      note(659, 0.24, 0.22, 'triangle', 0.12);
    },
    season() {
      note(523, 0, 0.16, 'triangle', 0.12);
      note(659, 0.14, 0.16, 'triangle', 0.12);
      note(784, 0.28, 0.16, 'triangle', 0.12);
      note(1047, 0.42, 0.3, 'triangle', 0.12);
    },
    error() {
      note(196, 0, 0.16, 'sawtooth', 0.05);
    },
    weed() {
      note(330, 0, 0.08, 'square', 0.05);
      note(262, 0.07, 0.12, 'square', 0.05);
    },
  };
}
