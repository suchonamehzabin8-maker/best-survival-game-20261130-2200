// Every sound is synthesised with WebAudio: short oscillator blips and filtered
// noise, no audio files and no network. The context starts on the first gesture,
// so the game is silent until the player interacts, as browsers require.
export function createSoundBank() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, filterFreq, volume) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    chop() {
      noiseBurst(0.09, 900, 0.5);
      tone(140, 0.08, 'triangle', 0.25, 70);
    },
    clink() {
      tone(1180, 0.07, 'square', 0.12, 900);
      tone(1750, 0.05, 'sine', 0.1, 1400);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.22, 990);
    },
    eat() {
      tone(300, 0.08, 'triangle', 0.25, 180);
      setTimeout(() => tone(420, 0.08, 'triangle', 0.2, 240), 90);
    },
    hurt() {
      tone(110, 0.25, 'sawtooth', 0.35, 55);
      noiseBurst(0.15, 500, 0.3);
    },
    build() {
      tone(220, 0.1, 'triangle', 0.25, 180);
      setTimeout(() => tone(330, 0.12, 'triangle', 0.25, 260), 110);
      setTimeout(() => tone(440, 0.16, 'triangle', 0.22, 330), 230);
    },
    denied() {
      tone(180, 0.12, 'square', 0.14, 140);
    },
    chime() {
      tone(523, 0.35, 'sine', 0.2);
      setTimeout(() => tone(784, 0.45, 'sine', 0.18), 160);
    },
    howl() {
      tone(620, 1.1, 'sine', 0.16, 380);
      setTimeout(() => tone(520, 0.9, 'sine', 0.1, 700), 350);
    },
    firePop() {
      noiseBurst(0.05, 2400, 0.08);
    },
    gameOver() {
      tone(392, 0.4, 'triangle', 0.25, 370);
      setTimeout(() => tone(311, 0.5, 'triangle', 0.25, 290), 350);
      setTimeout(() => tone(233, 0.9, 'triangle', 0.25, 180), 750);
    },
  };
}
