/**
 * IncidentDetector.js — Anomaly detection engine for TrackSentinel AI.
 *
 * Listens to 'telemetry:update' events and analyses each car's telemetry
 * for anomalous patterns. Detects:
 *  - G-force spikes > 4G longitudinal (potential crash)
 *  - Sudden speed drops > 100 km/h within 500ms
 *  - Track position deviations (off-track GPS)
 *
 * Combines multiple signals with confidence scoring and emits 'incident:raw'
 * when an incident is detected.
 *
 * @module IncidentDetector
 */

import { EventBus } from '../utils/EventBus.js';
import {
  DRIVERS,
  MARSHAL_ZONES,
  INCIDENT_TYPES,
  RACE_CONFIG,
} from '../utils/constants.js';

// ─── Detection Thresholds ──────────────────────────────────────────────────────

/** Longitudinal G-force threshold for crash detection */
const G_THRESHOLD = 4;
/** Speed drop threshold in km/h for sudden deceleration */
const SPEED_DROP_THRESHOLD = 100;
/** Time window for speed drop detection (ms) */
const SPEED_DROP_WINDOW = 500;
/** Number of ticks in the detection window (at 100ms per tick) */
const SPEED_DROP_TICKS = Math.ceil(SPEED_DROP_WINDOW / RACE_CONFIG.telemetryUpdateRate);
/** Minimum track position for valid data (anything < this is off-track) */
const TRACK_POSITION_MIN = -0.015;
/** Maximum track position for valid data */
const TRACK_POSITION_MAX = 1.015;
/** Cooldown period between detections for the same car (ms) */
const DETECTION_COOLDOWN = 5000;
/** Minimum speed to consider a car "running" (avoid false positives on stationary) */
const MIN_RUNNING_SPEED = 15;

// ─── IncidentDetector Class ────────────────────────────────────────────────────

/**
 * IncidentDetector — Analyses real-time telemetry to detect incidents.
 *
 * Maintains a rolling window of recent telemetry for each car to enable
 * time-series analysis (e.g. speed-drop-over-time). Emits 'incident:raw'
 * with a detailed signal breakdown when anomalies are found.
 *
 * @example
 *   import { IncidentDetector } from './IncidentDetector.js';
 *   IncidentDetector.start();
 */
class IncidentDetectorClass {
  constructor() {
    /** @type {boolean} */
    this._active = false;
    /** @type {Function|null} */
    this._unsubscribe = null;

    /**
     * Rolling history of speed values per car for time-series detection.
     * @type {Map<number, number[]>}
     */
    this._speedHistory = new Map();

    /**
     * Last detection timestamp per car (cooldown tracking).
     * @type {Map<number, number>}
     */
    this._lastDetection = new Map();

    /**
     * All raw incidents emitted so far.
     * @type {Array<Object>}
     */
    this._incidentLog = [];
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Start listening for telemetry updates.
   */
  start() {
    if (this._active) return;
    this._active = true;
    this._unsubscribe = EventBus.on('telemetry:update', (data) => this._analyse(data));
    console.log('[IncidentDetector] Started — listening for telemetry:update events');
  }

  /**
   * Stop listening.
   */
  stop() {
    if (!this._active) return;
    this._active = false;
    if (this._unsubscribe) this._unsubscribe();
    this._unsubscribe = null;
    this._speedHistory.clear();
    this._lastDetection.clear();
    console.log('[IncidentDetector] Stopped');
  }

  /**
   * Retrieve the log of all detected incidents.
   * @returns {Array<Object>}
   */
  getIncidentLog() {
    return [...this._incidentLog];
  }

  /**
   * Clear detection history (for reset/restart scenarios).
   */
  reset() {
    this._speedHistory.clear();
    this._lastDetection.clear();
    this._incidentLog = [];
  }

  // ── Private Methods ─────────────────────────────────────────────────────────

  /**
   * Analyse a full telemetry update for all cars.
   * @param {Object} data - Telemetry update payload
   * @private
   */
  _analyse(data) {
    const { cars, tick } = data;
    const now = Date.now();

    for (const car of cars) {
      // Update speed history
      if (!this._speedHistory.has(car.carIndex)) {
        this._speedHistory.set(car.carIndex, []);
      }
      const history = this._speedHistory.get(car.carIndex);
      history.push(car.speed);
      // Keep only last 10 ticks (1 second)
      if (history.length > 10) history.shift();

      // Check cooldown
      const lastDet = this._lastDetection.get(car.carIndex) || 0;
      if (now - lastDet < DETECTION_COOLDOWN) continue;

      // Run detection pipeline
      const signals = this._detectSignals(car, history);

      if (signals.length > 0) {
        this._emitRawIncident(car, signals, now);
        this._lastDetection.set(car.carIndex, now);
      }
    }
  }

  /**
   * Run all detection checks on a single car.
   * @param {Object} car - Car telemetry snapshot
   * @param {number[]} speedHistory - Rolling speed history
   * @returns {string[]} Array of detected signal codes
   * @private
   */
  _detectSignals(car, speedHistory) {
    const signals = [];

    // 1. G-force spike detection
    if (Math.abs(car.gForceLon) > G_THRESHOLD) {
      signals.push('g_spike');
    }
    if (Math.abs(car.gForceLat) > G_THRESHOLD * 1.2) {
      signals.push('lateral_g_spike');
    }

    // 2. Sudden speed drop detection
    if (speedHistory.length >= SPEED_DROP_TICKS) {
      const oldestInWindow = speedHistory[speedHistory.length - SPEED_DROP_TICKS];
      const current = car.speed;
      const drop = oldestInWindow - current;
      if (drop > SPEED_DROP_THRESHOLD && oldestInWindow > MIN_RUNNING_SPEED) {
        signals.push('speed_drop');
      }
    }

    // 3. Off-track position detection
    if (car.position < TRACK_POSITION_MIN || car.position > TRACK_POSITION_MAX) {
      signals.push('off_track');
    }

    // 4. Car stationary on track (speed near zero after being in motion)
    if (car.speed < 5 && speedHistory.length > 3 && speedHistory[0] > 50) {
      signals.push('stationary');
    }

    // 5. Anomaly flag from TelemetryEngine
    if (car.isAnomaly) {
      if (!signals.includes('g_spike') && car.anomalyType === 'g_spike') signals.push('g_spike');
      if (!signals.includes('off_track') && car.anomalyType === 'off_track') signals.push('off_track');
      if (!signals.includes('speed_drop') && car.anomalyType === 'speed_drop') signals.push('speed_drop');
    }

    return signals;
  }

  /**
   * Emit an 'incident:raw' event for a detected incident.
   * @param {Object} car - Car telemetry data
   * @param {string[]} signals - Detected signal codes
   * @param {number} timestamp
   * @private
   */
  _emitRawIncident(car, signals, timestamp) {
    const zone = this._nearestZone(car.position);
    const speedHistory = this._speedHistory.get(car.carIndex) || [];

    // Determine speed drop magnitude
    const maxHistoricSpeed = speedHistory.length > 0 ? Math.max(...speedHistory) : car.speed;
    const speedDrop = maxHistoricSpeed - car.speed;

    // Infer incident type from signals
    const type = this._inferType(signals, car);

    const rawIncident = {
      carIndex: car.carIndex,
      driverCode: car.driverCode,
      driverName: car.driverName,
      carNumber: car.carNumber,
      team: car.team,
      teamColor: car.teamColor,
      position: car.position,
      type,
      gForce: car.gForceLon,
      gForceLat: car.gForceLat,
      speed: car.speed,
      speedDrop,
      speedBefore: maxHistoricSpeed,
      throttle: car.throttle,
      brake: car.brake,
      gear: car.gear,
      marshalZone: zone.id,
      zoneName: zone.name,
      turnNumber: zone.turnNumber,
      signals,
      signalCount: signals.length,
      timestamp,
      lap: car.lap,
    };

    // Log it
    this._incidentLog.push(rawIncident);
    if (this._incidentLog.length > 100) this._incidentLog.shift();

    // Emit event
    EventBus.emit('incident:raw', rawIncident);
    console.log(
      `[IncidentDetector] INCIDENT DETECTED: ${type} | ${car.driverCode} at ${zone.name} | ` +
      `Signals: [${signals.join(', ')}] | G=${car.gForceLon.toFixed(1)}, speed=${car.speed.toFixed(0)} km/h`
    );
  }

  /**
   * Infer the most likely incident type from detected signals.
   * @param {string[]} signals
   * @param {Object} car
   * @returns {string} INCIDENT_TYPES key
   * @private
   */
  _inferType(signals, car) {
    // Priority-based type inference
    if (signals.includes('g_spike') && signals.includes('stationary')) return 'BARRIER_IMPACT';
    if (signals.includes('g_spike') && signals.includes('speed_drop')) return 'BARRIER_IMPACT';
    if (signals.includes('g_spike') && signals.includes('lateral_g_spike')) return 'CONTACT';
    if (signals.includes('g_spike')) return 'BARRIER_IMPACT';
    if (signals.includes('off_track')) return 'OFF_TRACK';
    if (signals.includes('speed_drop') && signals.includes('stationary')) return 'MECHANICAL';
    if (signals.includes('speed_drop')) return 'SPIN';
    if (signals.includes('stationary')) return 'MECHANICAL';
    return 'CONTACT';
  }

  /**
   * Find the nearest marshal zone to a track position.
   * @param {number} position
   * @returns {Object}
   * @private
   */
  _nearestZone(position) {
    let closest = MARSHAL_ZONES[0];
    let minDist = Infinity;
    for (const zone of MARSHAL_ZONES) {
      const dist = Math.abs(zone.trackParam - position);
      if (dist < minDist) {
        minDist = dist;
        closest = zone;
      }
    }
    return closest;
  }
}

/** Singleton instance */
export const IncidentDetector = new IncidentDetectorClass();
