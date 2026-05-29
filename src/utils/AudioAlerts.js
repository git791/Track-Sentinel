/**
 * AudioAlerts.js — Web Audio API sound effects for incidents
 * Synthetic, pulse-modulated alert tones resembling FIA pit-wall chimes
 */

export class AudioAlerts {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.initialized = false;
  }

  /** Initialize AudioContext (must be called after user gesture) */
  init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.initialized = true;
    } catch (e) {
      console.warn('[AudioAlerts] Web Audio API not available:', e);
    }
  }

  /** Ensure AudioContext is resumed (autoplay policy) */
  _ensureResumed() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Play a minor incident alert — soft double-tone
   */
  playMinor() {
    if (!this.enabled || !this.initialized) return;
    this._ensureResumed();
    this._playTone(880, 0.1, 0.08, 'sine');
    setTimeout(() => this._playTone(1100, 0.1, 0.06, 'sine'), 120);
  }

  /**
   * Play a high severity alert — urgent pulsing tone
   */
  playHigh() {
    if (!this.enabled || !this.initialized) return;
    this._ensureResumed();
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this._playTone(700, 0.15, 0.12, 'square');
        this._playTone(880, 0.15, 0.10, 'sine');
      }, i * 200);
    }
  }

  /**
   * Play a critical incident alert — aggressive alarm pattern
   * Resembles FIA emergency alarm chimes
   */
  playCritical() {
    if (!this.enabled || !this.initialized) return;
    this._ensureResumed();
    // Rapid alternating tones — emergency pattern
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        this._playTone(600, 0.12, 0.18, 'sawtooth');
        setTimeout(() => this._playTone(800, 0.12, 0.15, 'square'), 60);
      }, i * 160);
    }
  }

  /**
   * Play a confirmation chime — pleasant descending tone
   */
  playConfirm() {
    if (!this.enabled || !this.initialized) return;
    this._ensureResumed();
    this._playTone(1200, 0.15, 0.08, 'sine');
    setTimeout(() => this._playTone(900, 0.2, 0.08, 'sine'), 100);
    setTimeout(() => this._playTone(600, 0.25, 0.06, 'sine'), 200);
  }

  /**
   * Play a radio crackle effect
   */
  playRadioCrackle() {
    if (!this.enabled || !this.initialized) return;
    this._ensureResumed();

    const duration = 0.15;
    const now = this.ctx.currentTime;

    // White noise burst
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.05;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2000;
    filter.Q.value = 3;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(now);
    source.stop(now + duration);
  }

  /**
   * Internal: Play a single tone
   */
  _playTone(freq, duration, volume = 0.1, type = 'sine') {
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Envelope: quick attack, sustain, smooth release
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.setValueAtTime(volume, now + duration * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }
}

export const audioAlerts = new AudioAlerts();
