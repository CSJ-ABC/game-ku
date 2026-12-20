(() => {
  const Context = window.AudioContext || window.webkitAudioContext;
  const preferenceKey = '2048-audio-settings';
  let preferences = { music: true, effects: true };
  try { preferences = { ...preferences, ...JSON.parse(localStorage.getItem(preferenceKey) || '{}') }; } catch {}
  let context = null;
  let musicGain = null;
  let effectGain = null;
  let scheduler = null;
  let nextNoteTime = 0;
  let melodyIndex = 0;
  const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880, 783.99, 659.25, 783.99, 1046.5, 783.99, 880, 783.99, 659.25, 587.33];
  const bass = [130.81, 196, 174.61, 220];
  const beat = 60 / 116 / 2;

  function createContext() {
    if (!Context) return null;
    if (!context) {
      context = new Context();
      musicGain = context.createGain();
      effectGain = context.createGain();
      musicGain.gain.value = 0.12;
      effectGain.gain.value = 0.72;
      musicGain.connect(context.destination);
      effectGain.connect(context.destination);
    }
    return context;
  }

  function remember() {
    try { localStorage.setItem(preferenceKey, JSON.stringify({ music: preferences.music, effects: preferences.effects })); } catch {}
  }

  function tone(frequency, start, duration, wave, volume, destination, endFrequency) {
    const audio = createContext();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.018, duration / 4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.015);
  }

  function scheduleMusic() {
    if (!context || !preferences.music) return;
    while (nextNoteTime < context.currentTime + 0.13) {
      const note = melody[melodyIndex % melody.length];
      tone(note, nextNoteTime, beat * 0.84, 'triangle', 0.24, musicGain);
      if (melodyIndex % 2 === 0) tone(bass[Math.floor(melodyIndex / 2) % bass.length], nextNoteTime, beat * 1.75, 'sine', 0.34, musicGain);
      melodyIndex++;
      nextNoteTime += beat;
    }
  }

  function startMusic() {
    if (!context || !preferences.music || scheduler !== null) return;
    musicGain.gain.setTargetAtTime(0.12, context.currentTime, 0.08);
    nextNoteTime = context.currentTime + 0.035;
    scheduler = window.setInterval(scheduleMusic, 25);
    scheduleMusic();
  }

  function unlock() {
    const audio = createContext();
    if (!audio) return false;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    if (preferences.music) startMusic();
    return true;
  }

  function playSlide(direction) {
    if (!preferences.effects || !unlock()) return;
    const audio = context;
    const start = audio.currentTime + 0.012;
    const pitch = { left: 420, right: 660, up: 760, down: 510 }[direction] || 560;
    tone(pitch, start, 0.13, 'sawtooth', 0.09, effectGain, pitch * 0.48);
    tone(pitch * 1.7, start, 0.09, 'sine', 0.035, effectGain, pitch * 1.15);
  }

  function playMerge(value) {
    if (!preferences.effects || !unlock()) return;
    const audio = context;
    const start = audio.currentTime + 0.012;
    const base = Math.min(620, 360 + 42 * Math.log2(Math.max(2, value) / 2));
    tone(base, start, 0.2, 'sine', 0.17, effectGain);
    tone(base * 1.25, start + 0.018, 0.23, 'triangle', 0.12, effectGain);
    tone(base * 1.5, start + 0.032, 0.28, 'sine', 0.09, effectGain);
    tone(base * 1.9, start + 0.035, 0.23, 'triangle', 0.075, effectGain, base * 0.72);
  }

  function setMusic(enabled) {
    preferences.music = Boolean(enabled);
    remember();
    if (!context) { if (preferences.music) unlock(); return; }
    if (preferences.music) {
      unlock();
      startMusic();
    } else {
      if (scheduler !== null) window.clearInterval(scheduler);
      scheduler = null;
      musicGain.gain.setTargetAtTime(0.0001, context.currentTime, 0.04);
    }
  }

  function setEffects(enabled) {
    preferences.effects = Boolean(enabled);
    remember();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && context) {
      if (scheduler !== null) window.clearInterval(scheduler);
      scheduler = null;
      context.suspend().catch(() => {});
    }
  });

  window.gameAudio = {
    get musicEnabled() { return preferences.music; },
    get sfxEnabled() { return preferences.effects; },
    unlock,
    playSlide,
    playMerge,
    toggleMusic() { setMusic(!preferences.music); },
    toggleSfx() { setEffects(!preferences.effects); }
  };
  window.dispatchEvent(new Event('gameaudioready'));
})();
