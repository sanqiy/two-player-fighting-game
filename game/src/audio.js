// Synthesised sound effects (WebAudio, no audio files): every sound is built
// from oscillators and filtered noise, so the game stays offline and original.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.3);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq, type = 'lowpass') {
    const ac = ensure();
    if (!ac || muted || !noiseBuf) return;
    const t0 = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  const sounds = {
    punch() { tone(160, 0.09, 'sine', 0.5, 55); noise(0.06, 0.35, 900); },
    heavy() { tone(120, 0.16, 'sine', 0.65, 40); noise(0.12, 0.5, 600); },
    block() { tone(880, 0.06, 'square', 0.12, 660); noise(0.05, 0.2, 3200, 'highpass'); },
    jump() { tone(280, 0.12, 'sine', 0.18, 620); },
    ko() { tone(70, 0.7, 'sine', 0.8, 28); noise(0.5, 0.6, 300); },
    bell() { tone(1244, 0.5, 'sine', 0.3); tone(1864, 0.4, 'sine', 0.15); },
    select() { tone(660, 0.07, 'square', 0.12, 880); },
    confirm() { tone(520, 0.09, 'square', 0.14, 780); },
    special() { tone(440, 0.22, 'sawtooth', 0.2, 1320); noise(0.18, 0.25, 2400, 'bandpass'); },
    fire() { noise(0.25, 0.35, 1400, 'bandpass'); tone(220, 0.2, 'sawtooth', 0.12, 90); },
  };

  return {
    ensure,
    play(name) { try { sounds[name]?.(); } catch { /* sound is decoration */ } },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
}
