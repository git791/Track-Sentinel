/**
 * TelemetryPanel.js — Live telemetry sparklines using Chart.js
 * Shows speed, G-force, throttle, brake for selected car
 */
import { EventBus } from '../utils/EventBus.js';
import { DRIVERS } from '../utils/constants.js';
import Chart from 'chart.js/auto';

const MAX_POINTS = 50; // number of data points visible

export class TelemetryPanel {
  constructor() {
    this.charts = {};
    this.selectedCar = 0;
    this.dataBuffers = {
      speed: [],
      gForce: [],
      throttle: [],
      brake: [],
    };
    this.selectEl = document.getElementById('telemetry-car-select');
    this.valueEls = {
      speed: document.getElementById('speed-value'),
      gForce: document.getElementById('gforce-value'),
      throttle: document.getElementById('throttle-value'),
      brake: document.getElementById('brake-value'),
    };
  }

  init() {
    // Populate driver select
    DRIVERS.forEach((d, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = `${d.code} — ${d.team}`;
      this.selectEl.appendChild(opt);
    });

    this.selectEl.addEventListener('change', (e) => {
      this.selectedCar = parseInt(e.target.value);
      this._resetBuffers();
      EventBus.emit('car:highlight', this.selectedCar);
    });

    // Create Chart.js sparklines
    this._createChart('chart-speed', 'speed', '#4589FF');
    this._createChart('chart-gforce', 'gForce', '#FF6B35');
    this._createChart('chart-throttle', 'throttle', '#24A148');
    this._createChart('chart-brake', 'brake', '#DA1E28');

    // Listen to telemetry
    EventBus.on('telemetry:update', (data) => this._onTelemetry(data));

    // Listen to car click from 3D
    EventBus.on('car:click', (data) => {
      this.selectedCar = data.carIndex;
      this.selectEl.value = data.carIndex;
      this._resetBuffers();
      EventBus.emit('car:highlight', data.carIndex);
    });
  }

  _createChart(canvasId, key, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 40);
    gradient.addColorStop(0, color + '40');
    gradient.addColorStop(1, color + '00');

    this.charts[key] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: Array(MAX_POINTS).fill(''),
        datasets: [{
          data: Array(MAX_POINTS).fill(0),
          borderColor: color,
          backgroundColor: gradient,
          borderWidth: 1.5,
          fill: true,
          pointRadius: 0,
          tension: 0.4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: { display: false },
          y: { display: false },
        },
        elements: {
          line: { borderCapStyle: 'round' },
        },
      },
    });
  }

  _onTelemetry(data) {
    const cars = data?.cars;
    if (!cars || !cars[this.selectedCar]) return;
    const car = cars[this.selectedCar];

    // Push new values
    this.dataBuffers.speed.push(car.speed || 0);
    this.dataBuffers.gForce.push(Math.abs(car.gForceLon || 0));
    this.dataBuffers.throttle.push(car.throttle || 0);
    this.dataBuffers.brake.push(car.brake || 0);

    // Trim to max
    for (const key of Object.keys(this.dataBuffers)) {
      if (this.dataBuffers[key].length > MAX_POINTS) {
        this.dataBuffers[key].shift();
      }
    }

    // Update charts
    for (const key of Object.keys(this.charts)) {
      const chart = this.charts[key];
      if (chart) {
        chart.data.datasets[0].data = [...this.dataBuffers[key]];
        chart.update('none');
      }
    }

    // Update value labels
    if (this.valueEls.speed) {
      this.valueEls.speed.innerHTML = `${Math.round(car.speed || 0)} <small>km/h</small>`;
    }
    if (this.valueEls.gForce) {
      this.valueEls.gForce.innerHTML = `${Math.abs(car.gForceLon || 0).toFixed(1)} <small>G</small>`;
    }
    if (this.valueEls.throttle) {
      this.valueEls.throttle.innerHTML = `${Math.round(car.throttle || 0)}<small>%</small>`;
    }
    if (this.valueEls.brake) {
      this.valueEls.brake.innerHTML = `${Math.round(car.brake || 0)}<small>%</small>`;
    }
  }

  _resetBuffers() {
    this.dataBuffers = {
      speed: [],
      gForce: [],
      throttle: [],
      brake: [],
    };
  }

  dispose() {
    Object.values(this.charts).forEach(c => c?.destroy());
  }
}
