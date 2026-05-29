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
      // Call the local Python backend
      const response = await fetch('http://localhost:8000/api/incident/classify', {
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
    // Simple fallback structure when backend is unreachable
    return {
      incidentId: `INC-FALLBACK-${Date.now()}`,
      timestamp: raw.timestamp || Date.now(),
      classifiedAt: Date.now(),
      carIndex: raw.carIndex,
      severity: "MINOR",
      severityMeta: this._getSeverityMeta("MINOR"),
      confidence: 0.5,
      recommendation: "Local Yellow",
      reasoning: [{
        step: 1,
        analysis: "Backend Error",
        detail: "Could not connect to Python backend. Ensure uvicorn is running on port 8000."
      }],
      historicalPrecedents: [],
      actionWindow: 15,
      modelId: "fallback-offline",
      processingTimeMs: 0
    };
  }
}

/** Singleton instance */
export const SeverityClassifier = new SeverityClassifierClass();
