/**
 * main.js — TrackSentinel AI Application Entry Point
 * Wires together all modules: 3D scene, simulation engine, UI components
 */
import { EventBus } from './utils/EventBus.js';
import { audioAlerts } from './utils/AudioAlerts.js';
import { DRIVERS, MARSHAL_ZONES, RACE_CONFIG } from './utils/constants.js';

// 3D Modules
import { trackScene } from './three/TrackScene.js';
import { carManager } from './three/CarManager.js';
import { incidentEffects } from './three/IncidentEffects.js';
import { marshalZones } from './three/MarshalZones.js';

// Simulation Modules
import { TelemetryEngine as telemetryEngine } from './simulation/TelemetryEngine.js';
import { IncidentDetector as incidentDetector } from './simulation/IncidentDetector.js';
import { SeverityClassifier as severityClassifier } from './simulation/SeverityClassifier.js';
import { RadioSimulator as radioSimulator } from './simulation/RadioSimulator.js';
import { DocumentStore as documentStore } from './simulation/DocumentStore.js';

// UI Components
import { StatusBar } from './components/StatusBar.js';
import { IncidentFeed } from './components/IncidentFeed.js';
import { DecisionPanel } from './components/DecisionPanel.js';
import { TelemetryPanel } from './components/TelemetryPanel.js';
import { MarshalBoard } from './components/MarshalBoard.js';
import { XAIPanel } from './components/XAIPanel.js';
import { DocumentQuery } from './components/DocumentQuery.js';

// ─── Application State ───
const state = {
  initialized: false,
  trackStatus: 'GREEN',
  activeIncidents: [],
  decisionsLog: [],
};

// ─── Initialize Application ───
async function init() {
  console.log('%c[TrackSentinel AI] Initializing...', 'color: #4589FF; font-weight: bold; font-size: 14px;');

  // Initialize audio (needs user gesture)
  document.addEventListener('click', () => {
    if (!audioAlerts.initialized) {
      audioAlerts.init();
      console.log('[TrackSentinel] Audio initialized');
    }
  }, { once: true });

  // ─── 1. Initialize 3D Scene ───
  const threeContainer = document.getElementById('three-container');
  try {
    trackScene.init(threeContainer);
    const curve = trackScene.getTrackCurve();
    const canvas = trackScene.renderer.domElement;

    // Init child 3D modules
    carManager.init(trackScene.scene, curve, trackScene.camera, canvas);
    incidentEffects.init(trackScene.scene);
    marshalZones.init(trackScene.scene, curve, trackScene.camera, canvas);

    // Register frame updates
    trackScene.onUpdate((dt) => {
      carManager.update(dt);
      incidentEffects.updateEffects(dt);
      marshalZones.updateLabels(trackScene.camera);
    });

    // Start render loop
    trackScene.animate();

    // Hide loading
    const loadingEl = document.getElementById('three-loading');
    if (loadingEl) loadingEl.classList.add('hidden');

    console.log('[TrackSentinel] 3D scene initialized');
  } catch (e) {
    console.error('[TrackSentinel] 3D scene initialization failed:', e);
  }

  // ─── 2. Initialize UI Components ───
  const statusBar = new StatusBar();
  statusBar.init();

  const incidentFeed = new IncidentFeed();
  incidentFeed.init();

  const decisionPanel = new DecisionPanel();
  decisionPanel.init();

  const telemetryPanel = new TelemetryPanel();
  telemetryPanel.init();

  const marshalBoard = new MarshalBoard();
  marshalBoard.init();

  const xaiPanel = new XAIPanel();
  xaiPanel.init();

  const documentQuery = new DocumentQuery();
  documentQuery.init(documentStore);

  console.log('[TrackSentinel] UI components initialized');

  // ─── 3. Initialize and Start Simulation ───
  telemetryEngine.start();
  incidentDetector.start();
  severityClassifier.start();
  radioSimulator.start();

  console.log('[TrackSentinel] Simulation engine initialized');

  // ─── 4. Wire Up Cross-Module Events ───

  // When incident is detected, show on 3D track
  EventBus.on('incident:classified', (data) => {
    // Get 3D position from track parameter
    const zone = MARSHAL_ZONES.find(z => z.id === data.marshalZone);
    if (zone && trackScene.getTrackCurve()) {
      const position = trackScene.getPointAtParam(zone.trackParam);
      EventBus.emit('incident:detected', {
        id: data.id,
        position,
        severity: data.severity,
      });
    }

    // Update marshal zone in 3D
    if (data.marshalZone) {
      const status3D = data.severity === 'CRITICAL' ? 'RED'
        : data.severity === 'HIGH' ? 'RED'
        : 'YELLOW';
      marshalZones.setZoneStatus(data.marshalZone, status3D);
    }

    // Play audio alert
    if (data.severity === 'CRITICAL') {
      audioAlerts.playCritical();
    } else if (data.severity === 'HIGH') {
      audioAlerts.playHigh();
    } else {
      audioAlerts.playMinor();
    }

    // Show toast notification
    showToast(
      data.severity === 'CRITICAL' ? '🚨' : data.severity === 'HIGH' ? '⚠️' : '⚡',
      `${data.severity} INCIDENT DETECTED`,
      `${DRIVERS[data.carIndex]?.code || 'UNK'} at ${zone?.name || 'Unknown'}`,
      data.severity === 'CRITICAL' ? 'danger' : data.severity === 'HIGH' ? 'warning' : 'warning'
    );

    state.activeIncidents.push(data);
  });

  // Radio messages → show radio overlay
  EventBus.on('radio:message', (msg) => {
    audioAlerts.playRadioCrackle();
    showRadioMessage(msg);
  });

  // Decision confirmed → play chime
  EventBus.on('decision:confirmed', (data) => {
    audioAlerts.playConfirm();
    state.decisionsLog.push(data);
  });

  // When incident cleared, clean up 3D
  EventBus.on('incident:cleared', (id) => {
    // Reset marshal zones in 3D
    MARSHAL_ZONES.forEach(z => marshalZones.setZoneStatus(z.id, 'GREEN'));
  });

  // ─── 5. Demo Trigger Button ───
  EventBus.on('demo:trigger-incident', () => {
    // Trigger a critical incident at Turn 12 (Rascasse) for demo
    const carIndex = Math.floor(Math.random() * 20);
    telemetryEngine.triggerManualIncident(carIndex, 12, 'BARRIER_IMPACT');
    console.log(`[TrackSentinel] Demo incident triggered: Car ${DRIVERS[carIndex]?.code} at Rascasse`);
  });

  // ─── 6. Toolbar Buttons ───
  document.getElementById('btn-reset-camera')?.addEventListener('click', () => {
    if (trackScene.controls) {
      trackScene.controls.reset();
    }
  });

  // Telemetry is started in step 3 above

  // ─── 7. Update Car Positions in 3D from Telemetry ───
  EventBus.on('telemetry:update', (data) => {
    const cars = data?.cars;
    if (!cars) return;
    cars.forEach((car, i) => {
      if (car && typeof car.position === 'number') {
        carManager.setCarTrackPosition(i, car.position);
      }
    });
  });

  state.initialized = true;

  console.log(
    '%c[TrackSentinel AI] ✓ System Online — Monitoring %c20 cars%c across %c12 marshal zones',
    'color: #24A148; font-weight: bold; font-size: 14px;',
    'color: #4589FF; font-weight: bold; font-size: 14px;',
    'color: #24A148; font-weight: bold; font-size: 14px;',
    'color: #FF6B35; font-weight: bold; font-size: 14px;',
  );
}

// ─── Helper: Show Toast ───
function showToast(icon, title, message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `
    <span class="toast__icon">${icon}</span>
    <div class="toast__content">
      <div class="toast__title">${title}</div>
      <div class="toast__message">${message}</div>
    </div>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast--exiting');
    setTimeout(() => toast.remove(), 300);
  }, 6000);
}

// ─── Helper: Show Radio Message ───
function showRadioMessage(msg) {
  const overlay = document.getElementById('radio-overlay');
  const container = document.getElementById('radio-messages');
  if (!overlay || !container) return;

  // Show overlay
  overlay.classList.remove('radio-overlay--hidden');

  const el = document.createElement('div');
  el.className = `radio-msg ${msg.priority === 'URGENT' ? 'radio-msg--urgent' : ''}`;
  const timeStr = new Date(msg.timestamp || Date.now()).toLocaleTimeString('en-US', { hour12: false });

  el.innerHTML = `
    <div class="radio-msg__header">
      <span class="radio-msg__from">${msg.from || 'RACE CONTROL'}</span>
      <span class="radio-msg__time">${timeStr}</span>
    </div>
    <div class="radio-msg__text">${msg.message || ''}</div>
  `;

  container.prepend(el);

  // Limit messages
  while (container.children.length > 5) {
    container.removeChild(container.lastChild);
  }

  // Auto-hide overlay after 10s of no new messages
  clearTimeout(showRadioMessage._hideTimeout);
  showRadioMessage._hideTimeout = setTimeout(() => {
    overlay.classList.add('radio-overlay--hidden');
  }, 10000);
}
showRadioMessage._hideTimeout = null;

// ─── Boot ───
document.addEventListener('DOMContentLoaded', init);
