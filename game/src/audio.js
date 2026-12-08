// All sound is synthesized with the Web Audio API: no audio files, no network. A kick is a
// short filtered thump, the whistle is two tones, a goal is a swelling crowd of filtered
// noise, and a click is a blip. Nothing plays until the first user gesture creates the
// context, and M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      const length = context.sampleRate;
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noise(seconds, filterFreq, gainValue, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted || noiseBuffer === null) return;
    const start = ctx.currentTime + when;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(start);
    source.stop(start + seconds + 0.05);
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.12);
    },
    kick(power = 1) {
      noise(0.09, 320, 0.25 * power);
      tone(140, 0.1, 'sine', 0.22 * power);
    },
    bounce() {
      noise(0.05, 500, 0.08);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.32, 'square', 0.05, i * 0.42);
        tone(2480, 0.32, 'square', 0.04, i * 0.42);
      }
    },
    cheer() {
      noise(2.4, 900, 0.3);
      noise(2.4, 500, 0.2, 0.15);
    },
  };
}
