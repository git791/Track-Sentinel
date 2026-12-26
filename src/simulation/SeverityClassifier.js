/**
 * SeverityClassifier.js — Refactored to use the real Python Backend.
 *
 * Listens to 'incident:raw' events from IncidentDetector. For each incident,
 * it sends a request to the local FastAPI backend (Langflow + IBM Granite),
 * which returns the severity classification and XAI reasoning.
 *
 * Emits 'incident:classified' with the full classification payload.
 *
 * @module SeverityClassifier
 */

import { EventBus } from '../utils/EventBus.js';

class SeverityClassifierClass {
  constructor() {
    /** @type {boolean} */
    this._active = false;
    /** @type {Function|null} */
    this._unsubscribe = null;
    /** @type {Array<Object>} */
    this._classificationHistory = [];
  }

  /**
   * Start listening for raw incidents.
   */
  start() {
    if (this._active) return;
    this._active = true;
    this._unsubscribe = EventBus.on('incident:raw', (raw) => this._classify(raw));
    console.log('[SeverityClassifier] Started — connected to real backend');
  }

  /**
   * Stop the classifier and unsubscribe from events.
   */
  stop() {
    if (!this._active) return;
    this._active = false;
    if (this._unsubscribe) this._unsubscribe();
    this._unsubscribe = null;
    console.log('[SeverityClassifier] Stopped');
  }

  /**
   * Return classification history.
   * @returns {Array<Object>}
   */
  getHistory() {
    return [...this._classificationHistory];
  }

  /**
   * Manually classify a raw incident (for testing / external calls).
   * @param {Object} raw - Raw incident payload
   * @returns {Promise<Object>} Classification result
   */
  async classifyManual(raw) {
    return await this._classify(raw);
  }

  // ── Private ─────────────────────────────────────────────────────────────────

  /**
   * Core classification pipeline contacting the Python Backend.
   * @param {Object} raw - Raw incident data from IncidentDetector
   * @returns {Promise<Object>} Full classification payload
   * @private
   */
  async _classify(raw) {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      // Call the local Python backend
      const response = await fetch(`${apiUrl}/api/incident/classify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(raw),
      });

      if (!response.ok) {
        throw new Error(`Backend error: ${response.statusText}`);
      }

      const classification = await response.json();

      // Ensure some frontend-specific meta is attached if not sent by backend
      classification.severityMeta = this._getSeverityMeta(classification.severity);
      
      const driver = classification.driverName || `Driver ${classification.carIndex}`;
      
      // Persist to history
      this._classificationHistory.push(classification);
      if (this._classificationHistory.length > 50) {
        this._classificationHistory.shift();
      }

      // Emit classified event
      EventBus.emit('incident:classified', classification);
      
      console.log(
        `[SeverityClassifier (Backend)] ${classification.severity} → ${classification.recommendation} | ` +
        `${driver} | ${classification.incidentId}`
      );

      return classification;
    } catch (error) {
      console.error('[SeverityClassifier] Failed to connect to Python backend:', error);
      // Fallback for demo purposes if backend is down
      const fallback = this._getFallbackClassification(raw);
      EventBus.emit('incident:classified', fallback);
      return fallback;
    }
  }

  _getSeverityMeta(severity) {
    const meta = {
      CRITICAL: { color: 'DA1E28', label: 'CRITICAL', icon: 'Alert' },
      HIGH: { color: 'FF832B', label: 'HIGH SEVERITY', icon: 'WarningAlt' },
      MINOR: { color: 'F1C21B', label: 'MINOR', icon: 'Information' },
    };
    return meta[severity] || meta.MINOR;
  }

  _getFallbackClassification(raw) {
    // Deterministic rule-based fallback when Python backend is unreachable
    const gForce = Math.abs(raw.gForce || 0);
    const speedDrop = raw.speedDrop || 0;

    let severity = 'MINOR';
    let recommendation = 'LOCAL_YELLOW';
    let actionWindow = 15;

    if (gForce >= 40 || speedDrop >= 200) {
      severity = 'CRITICAL';
      recommendation = 'SC';
      actionWindow = 10;
    } else if (gForce >= 15 || speedDrop >= 100) {
      severity = 'HIGH';
      recommendation = 'VSC';
      actionWindow = 12;
    }

    const incId = `INC-DEMO-${Date.now().toString(36).toUpperCase()}`;
    return {
      id: incId,
      incidentId: incId,
      timestamp: raw.timestamp || Date.now(),
      classifiedAt: Date.now(),
      carIndex: raw.carIndex ?? 0,
      marshalZone: raw.marshalZone || 12,
      type: raw.type || 'BARRIER_IMPACT',
      gForce: raw.gForce || 0,
      speedDrop: raw.speedDrop || 0,
      severity,
      severityMeta: this._getSeverityMeta(severity),
      recommendation,
      reasoning: [
        {
          step: 1,
          analysis: 'Telemetry Thresholds (Offline Demo)',
          detail: `Detected ${gForce.toFixed(1)}G deceleration and ${speedDrop.toFixed(0)} km/h speed drop.`
        },
        {
          step: 2,
          analysis: 'Rule-Based Severity',
          detail: `Classified as ${severity} using deterministic G-force/speed thresholds (backend offline).`
        },
        {
          step: 3,
          analysis: 'Recommended Action',
          detail: `Deploy ${recommendation === 'SC' ? 'Safety Car' : recommendation === 'VSC' ? 'Virtual Safety Car' : 'Local Yellow'} and neutralize affected marshal zone.`
        }
      ],
      historicalPrecedents: [],
      actionWindow,
      modelId: 'fallback-offline',
      processingTimeMs: 0
    };
  }
}

/** Singleton instance */
export const SeverityClassifier = new SeverityClassifierClass();
