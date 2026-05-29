/**
 * StatusBar.js — Top status bar component
 * Shows race status, lap counter, elapsed time, weather, system status
 */
import { EventBus } from '../utils/EventBus.js';
import { TRACK_STATUS, RACE_CONFIG } from '../utils/constants.js';

export class StatusBar {
  constructor() {
    this.currentStatus = 'GREEN';
    this.lap = 1;
    this.elapsedMs = 0;
    this.startTime = Date.now();
    this._timerInterval = null;

    this._els = {
      indicator: document.getElementById('track-status-indicator'),
      statusText: document.getElementById('track-status-text'),
      lapCounter: document.getElementById('lap-counter'),
      elapsed: document.getElementById('elapsed-time'),
      trackTemp: document.getElementById('track-temp'),
      weather: document.getElementById('weather'),
      triggerBtn: document.getElementById('btn-trigger-incident'),
    };
  }

  init() {
    // Start elapsed timer
    this._timerInterval = setInterval(() => this._updateTimer(), 1000);

    // Listen for status changes
    EventBus.on('status:changed', (status) => this.setStatus(status));

    // Listen for lap updates
    EventBus.on('race:lap', (lap) => {
      this.lap = lap;
      this._els.lapCounter.innerHTML = `${lap}<span class="stat__dim">/${RACE_CONFIG.totalLaps}</span>`;
    });

    // Trigger button
    this._els.triggerBtn.addEventListener('click', () => {
      EventBus.emit('demo:trigger-incident');
    });

    // Simulate lap progress
    this._lapInterval = setInterval(() => {
      if (this.lap < RACE_CONFIG.totalLaps) {
        this.lap++;
        this._els.lapCounter.innerHTML = `${this.lap}<span class="stat__dim">/${RACE_CONFIG.totalLaps}</span>`;
        EventBus.emit('race:lap', this.lap);
      }
    }, RACE_CONFIG.lapTimeAvg * 1000 / 3); // Accelerated for demo

    // Random track temp fluctuation
    setInterval(() => {
      const temp = 40 + Math.floor(Math.random() * 8);
      this._els.trackTemp.textContent = `${temp}°C`;
    }, 10000);
  }

  setStatus(status) {
    this.currentStatus = status;
    const cfg = TRACK_STATUS[status];
    if (!cfg) return;

    const indicator = this._els.indicator;
    // Remove all status classes
    indicator.className = 'status-indicator';

    switch (status) {
      case 'GREEN':
        indicator.classList.add('status-indicator--green');
        break;
      case 'YELLOW':
        indicator.classList.add('status-indicator--yellow');
        break;
      case 'VSC':
        indicator.classList.add('status-indicator--vsc');
        break;
      case 'SC':
        indicator.classList.add('status-indicator--sc');
        break;
      case 'RED':
        indicator.classList.add('status-indicator--red');
        break;
    }

    this._els.statusText.textContent = cfg.label;
  }

  _updateTimer() {
    this.elapsedMs = Date.now() - this.startTime;
    const totalSec = Math.floor(this.elapsedMs / 1000);
    const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    this._els.elapsed.textContent = `${hrs}:${mins}:${secs}`;
  }

  dispose() {
    clearInterval(this._timerInterval);
    clearInterval(this._lapInterval);
  }
}
