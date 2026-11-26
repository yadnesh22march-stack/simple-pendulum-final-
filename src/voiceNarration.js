/**
 * Voice Narration & Spatial Web Audio System
 * Manages prerecorded educational narration files, browser speech fallback,
 * subtle laboratory ambience, and tactile procedural sound effects.
 */

export class VoiceNarration {
  constructor(options = {}) {
    this.isMuted = false;
    this.volume = 0.8;
    this.isUnlocked = false;

    // Web Audio Context
    this.audioCtx = null;
    this.masterGain = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.narrationGain = null;

    // Prerecorded WAV files catalog
    this.soundClips = {
      'intro': '/audio/intro.wav',
      'grab_bob': '/audio/grab_bob.wav',
      'release_bob': '/audio/release_bob.wav',
      'length_change': '/audio/length_change.wav',
      'ten_oscillations': '/audio/ten_oscillations.wav',
      'mass_experiment': '/audio/mass_experiment.wav',
      'gravity_experiment': '/audio/gravity_experiment.wav',
      'challenge_complete': '/audio/challenge_complete.wav'
    };

    // Text backup for SpeechSynthesis if audio fetch fails
    this.clipTexts = {
      'intro': 'Welcome to the Simple Pendulum Virtual Physics Laboratory. In this experiment, you will investigate how the time period of a pendulum depends on its length and gravitational acceleration.',
      'grab_bob': 'Click and drag the bob, or grab it with your VR controller grip button, then pull it back to set your initial release angle.',
      'release_bob': 'Release the bob to begin swinging. Notice how the stopwatch starts automatically and counts each completed oscillation.',
      'length_change': 'Observe how increasing the pendulum length increases the time required to complete one oscillation.',
      'ten_oscillations': 'Excellent. You have completed ten oscillations. Compare your measured period with the theoretical value.',
      'mass_experiment': 'Notice that altering the bob mass does not change the oscillation period. The period of an ideal simple pendulum is independent of mass.',
      'gravity_experiment': 'Observe how changing gravitational acceleration alters the restoring force. Under lower gravity, the pendulum swings much more slowly.',
      'challenge_complete': 'Outstanding work! You have successfully calculated gravitational acceleration from your experimental period measurements.'
    };

    this.audioBufferCache = new Map();
    this.currentNarrationSource = null;
    this.lastPlayedKey = null;

    // Ambience oscillator nodes
    this.ambienceNodes = [];

    // Setup unlock listeners on user interaction
    this.setupUnlockListeners();
  }

  /**
   * Unlocks Web Audio API on first user gesture
   */
  setupUnlockListeners() {
    const unlock = () => {
      if (!this.isUnlocked) {
        this.initAudioContext();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  initAudioContext() {
    try {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtxClass) return;

      this.audioCtx = new AudioCtxClass();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }

      // Gain graph
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : this.volume;
      this.masterGain.connect(this.audioCtx.destination);

      this.narrationGain = this.audioCtx.createGain();
      this.narrationGain.gain.value = 1.0;
      this.narrationGain.connect(this.masterGain);

      this.sfxGain = this.audioCtx.createGain();
      this.sfxGain.gain.value = 0.6;
      this.sfxGain.connect(this.masterGain);

      this.ambienceGain = this.audioCtx.createGain();
      this.ambienceGain.gain.value = 0.08; // subtle
      this.ambienceGain.connect(this.masterGain);

      this.isUnlocked = true;
      this.startLabAmbience();

      // Preload audio files
      this.preloadAudioClips();
      console.log('✅ Web Audio Context initialized and unlocked');
    } catch (err) {
      console.warn('AudioContext initialization deferred:', err);
    }
  }

  /**
   * Preload audio clips into memory buffers
   */
  async preloadAudioClips() {
    if (!this.audioCtx) return;

    for (const [key, url] of Object.entries(this.soundClips)) {
      try {
        const response = await fetch(url);
        if (response.ok) {
          const arrayBuffer = await response.arrayBuffer();
          const audioBuffer = await this.audioCtx.decodeAudioData(arrayBuffer);
          this.audioBufferCache.set(key, audioBuffer);
        }
      } catch (e) {
        // Fallback to TTS if needed
      }
    }
  }

  /**
   * Play narration by key without overlapping
   */
  async playNarration(key) {
    if (this.isMuted) return;
    this.lastPlayedKey = key;

    // Stop currently running narration
    this.stopCurrentNarration();

    // Ensure audio context is running
    if (!this.audioCtx || this.audioCtx.state === 'suspended') {
      this.initAudioContext();
    }

    // Try playing preloaded audio buffer first
    if (this.audioCtx && this.audioBufferCache.has(key)) {
      try {
        const buffer = this.audioBufferCache.get(key);
        const source = this.audioCtx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.narrationGain);
        source.start(0);
        this.currentNarrationSource = source;
        source.onended = () => {
          if (this.currentNarrationSource === source) {
            this.currentNarrationSource = null;
          }
        };
        return;
      } catch (err) {
        console.warn(`Buffer play error for ${key}:`, err);
      }
    }

    // Secondary fallback: Web Speech API
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const text = this.clipTexts[key];
        if (text) {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.rate = 1.0;
          utterance.pitch = 1.0;
          utterance.volume = this.volume;
          window.speechSynthesis.speak(utterance);
        }
      } catch (e) {
        console.warn('Speech synthesis error:', e);
      }
    }
  }

  /**
   * Replay last narration
   */
  replayLast() {
    if (this.lastPlayedKey) {
      this.playNarration(this.lastPlayedKey);
    } else {
      this.playNarration('intro');
    }
  }

  /**
   * Stop current narration
   */
  stopCurrentNarration() {
    if (this.currentNarrationSource) {
      try {
        this.currentNarrationSource.stop();
      } catch (e) {}
      this.currentNarrationSource = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    }
  }

  /**
   * Procedural subtle laboratory ambience (gentle HVAC hum)
   */
  startLabAmbience() {
    if (!this.audioCtx || this.ambienceNodes.length > 0) return;

    try {
      // 60 Hz gentle hum
      const osc1 = this.audioCtx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(60, this.audioCtx.currentTime);

      const filter1 = this.audioCtx.createBiquadFilter();
      filter1.type = 'lowpass';
      filter1.frequency.setValueAtTime(120, this.audioCtx.currentTime);

      osc1.connect(filter1);
      filter1.connect(this.ambienceGain);
      osc1.start();
      this.ambienceNodes.push(osc1);

      // Low air noise
      const bufferSize = this.audioCtx.sampleRate * 2;
      const noiseBuffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = this.audioCtx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const noiseFilter = this.audioCtx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(240, this.audioCtx.currentTime);
      noiseFilter.Q.setValueAtTime(1.5, this.audioCtx.currentTime);

      const noiseGain = this.audioCtx.createGain();
      noiseGain.gain.setValueAtTime(0.015, this.audioCtx.currentTime);

      whiteNoise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ambienceGain);

      whiteNoise.start();
      this.ambienceNodes.push(whiteNoise);
    } catch (e) {
      console.warn('Ambience generation error:', e);
    }
  }

  /**
   * Sound effect: Equilibrum crossing click/tick
   */
  playTick() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(200, this.audioCtx.currentTime + 0.03);

      gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.03);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.035);
    } catch (e) {}
  }

  /**
   * Sound effect: UI Button Click
   */
  playClick() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(400, this.audioCtx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.4, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.045);
    } catch (e) {}
  }

  /**
   * Sound effect: Bob Grab
   */
  playGrab() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(540, this.audioCtx.currentTime + 0.06);

      gain.gain.setValueAtTime(0.4, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.06);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.07);
    } catch (e) {}
  }

  /**
   * Sound effect: Bob Release
   */
  playRelease() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(260, this.audioCtx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.4, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.09);
    } catch (e) {}
  }

  /**
   * Sound effect: Milestone / Achievement Chime
   */
  playSuccess() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 arpeggio
      notes.forEach((freq, idx) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime + idx * 0.08);

        gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + idx * 0.08 + 0.35);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(this.audioCtx.currentTime + idx * 0.08);
        osc.stop(this.audioCtx.currentTime + idx * 0.08 + 0.4);
      });
    } catch (e) {}
  }

  setMuted(muted) {
    this.isMuted = muted;
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.audioCtx.currentTime);
    }
    if (this.isMuted) {
      this.stopCurrentNarration();
    }
  }

  toggleMute() {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.audioCtx && !this.isMuted) {
      this.masterGain.gain.setValueAtTime(this.volume, this.audioCtx.currentTime);
    }
  }
}
