/**
 * IncidentEffects.js — Visual effects for incidents on the 3D Monaco track.
 *
 * Effect types per incident:
 *   1. Pulsing sphere — severity-colored (MINOR=yellow, HIGH=orange, CRITICAL=red)
 *   2. Expanding ring — animated warning zone indicator
 *   3. Debris particles — small cubes flying outward from impact point
 *
 * Events consumed:
 *   'incident:detected' — add incident effect at location
 *   'incident:cleared'  — remove incident effect by id
 *
 * @module IncidentEffects
 */

import * as THREE from 'three';
import { EventBus } from '../utils/EventBus.js';

/* ── Severity colour palette ─────────────────────────────────────────────── */
const SEVERITY_COLORS = {
  MINOR:    { core: 0xffb020, ring: 0xffcc44, particle: 0xffdd66 },
  HIGH:     { core: 0xff6b35, ring: 0xff8855, particle: 0xffaa66 },
  CRITICAL: { core: 0xda1e28, ring: 0xff3344, particle: 0xff6655 },
};

/** Max duration (seconds) before auto-fade */
const MAX_DURATION = 60;

/** Debris particle count per incident */
const PARTICLE_COUNT = 18;

/**
 * @typedef {Object} IncidentEffect
 * @property {string}           id         - Unique incident identifier
 * @property {THREE.Group}      group      - Parent group containing all meshes
 * @property {THREE.Mesh}       sphere     - Pulsing core sphere
 * @property {THREE.Mesh}       ring       - Expanding warning ring
 * @property {THREE.Mesh[]}     particles  - Debris cube particles
 * @property {string}           severity   - MINOR | HIGH | CRITICAL
 * @property {number}           elapsed    - Seconds since creation
 * @property {THREE.Vector3}    origin     - World-space position
 * @property {{ vel: THREE.Vector3 }[]} particleData - Per-particle velocity state
 */

/**
 * @class IncidentEffects
 * @description Manages incident visual effects on the 3D track scene.
 */
class IncidentEffects {
  constructor() {
    /** @type {THREE.Scene} */
    this._scene = null;
    /** @type {Map<string, IncidentEffect>} */
    this._effects = new Map();
    /** @type {number} */
    this._idCounter = 0;
  }

  /* ── Public API ──────────────────────────────────────────────────────────── */

  /**
   * Initialise the effects system.
   *
   * @param {THREE.Scene} scene
   */
  init(scene) {
    this._scene = scene;

    /* EventBus listeners */
    EventBus.on('incident:detected', (data) => this._onIncidentDetected(data));
    EventBus.on('incident:cleared', (data) => this._onIncidentCleared(data));
  }

  /**
   * Add an incident effect at the given world-space position.
   *
   * @param {THREE.Vector3|{x:number,y:number,z:number}} position
   * @param {string} severity - 'MINOR' | 'HIGH' | 'CRITICAL'
   * @param {string} [id]     - optional custom id; auto-generated if omitted
   * @returns {string} id of the created effect
   */
  addIncident(position, severity = 'HIGH', id) {
    const sev = severity.toUpperCase();
    const palette = SEVERITY_COLORS[sev] || SEVERITY_COLORS.HIGH;
    const effectId = id || `incident_${++this._idCounter}`;

    /* Remove existing effect with same id if any */
    if (this._effects.has(effectId)) {
      this.removeIncident(effectId);
    }

    const pos = position instanceof THREE.Vector3
      ? position.clone()
      : new THREE.Vector3(position.x, position.y, position.z);
    pos.y += 3.5; // sit on top of the road surface (radius 3.5)

    /* ── Parent group ───────────────────────────────────────────────────── */
    const group = new THREE.Group();
    group.position.copy(pos);
    group.name = `incident_${effectId}`;

    /* ── 1. Pulsing core sphere ─────────────────────────────────────────── */
    const sphereGeo = new THREE.SphereGeometry(2.0, 24, 18);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: palette.core,
      emissive: palette.core,
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.75,
      roughness: 0.2,
      metalness: 0.1,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.name = 'incident_sphere';
    group.add(sphere);

    /* ── 2. Expanding ring ──────────────────────────────────────────────── */
    const ringGeo = new THREE.RingGeometry(3, 3.6, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: palette.ring,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2; // flat on ground
    ring.position.y = 0.15;
    ring.name = 'incident_ring';
    group.add(ring);

    /* ── 3. Debris particle cubes ───────────────────────────────────────── */
    const particles = [];
    const particleData = [];
    const cubeGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const cubeMat = new THREE.MeshStandardMaterial({
        color: palette.particle,
        emissive: palette.particle,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.9,
        roughness: 0.8,
      });
      const cube = new THREE.Mesh(cubeGeo, cubeMat);
      cube.name = `debris_${i}`;

      /* Random outward velocity */
      const angle = Math.random() * Math.PI * 2;
      const upward = 2 + Math.random() * 4;
      const lateral = 3 + Math.random() * 5;
      const vel = new THREE.Vector3(
        Math.cos(angle) * lateral,
        upward,
        Math.sin(angle) * lateral,
      );

      cube.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI,
      );

      particles.push(cube);
      particleData.push({ vel, rotSpeed: new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6,
      )});
      group.add(cube);
    }

    /* ── PointLight at impact ───────────────────────────────────────────── */
    const impactLight = new THREE.PointLight(palette.core, 2.5, 30, 2);
    impactLight.name = 'incident_light';
    group.add(impactLight);

    /* ── Store in map ───────────────────────────────────────────────────── */
    this._scene.add(group);

    this._effects.set(effectId, {
      id: effectId,
      group,
      sphere,
      ring,
      particles,
      particleData,
      light: impactLight,
      severity: sev,
      elapsed: 0,
      origin: pos,
    });

    return effectId;
  }

  /**
   * Remove an incident effect by id.
   *
   * @param {string} id
   */
  removeIncident(id) {
    const fx = this._effects.get(id);
    if (!fx) return;

    /* Dispose geometry & material */
    fx.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });

    this._scene.remove(fx.group);
    this._effects.delete(id);
  }

  /**
   * Update all active effects. Call each frame.
   *
   * @param {number} dt - delta time (seconds)
   */
  updateEffects(dt) {
    for (const [id, fx] of this._effects) {
      fx.elapsed += dt;

      /* Auto-remove after MAX_DURATION */
      if (fx.elapsed > MAX_DURATION) {
        this.removeIncident(id);
        continue;
      }

      const t = fx.elapsed;

      /* ── 1. Pulsing sphere ─────────────────────────────────────────── */
      const pulseMag = fx.severity === 'CRITICAL' ? 0.35 : fx.severity === 'HIGH' ? 0.25 : 0.15;
      const pulseFreq = fx.severity === 'CRITICAL' ? 5.0 : fx.severity === 'HIGH' ? 3.5 : 2.0;
      const scale = 1.0 + Math.sin(t * pulseFreq) * pulseMag;
      fx.sphere.scale.setScalar(scale);
      fx.sphere.material.emissiveIntensity = 0.8 + Math.sin(t * pulseFreq) * 0.4;

      /* Fade opacity over time */
      const fadeStart = MAX_DURATION * 0.7;
      if (t > fadeStart) {
        const fadeFactor = 1.0 - (t - fadeStart) / (MAX_DURATION - fadeStart);
        fx.sphere.material.opacity = 0.75 * fadeFactor;
      }

      /* ── 2. Expanding ring ─────────────────────────────────────────── */
      const ringCycle = (t * 0.5) % 1.0; // repeat every 2s
      const ringScale = 1.0 + ringCycle * 8.0;
      fx.ring.scale.setScalar(ringScale);
      fx.ring.material.opacity = 0.6 * (1.0 - ringCycle);

      /* ── 3. Debris particles ───────────────────────────────────────── */
      const gravity = -9.8;
      const particleLife = Math.min(t, 3.0); // particles active for 3s

      for (let i = 0; i < fx.particles.length; i++) {
        const cube = fx.particles[i];
        const pd = fx.particleData[i];

        if (t < 3.0) {
          /* Kinematic: pos = v*t + 0.5*g*t^2 */
          cube.position.set(
            pd.vel.x * particleLife,
            pd.vel.y * particleLife + 0.5 * gravity * particleLife * particleLife,
            pd.vel.z * particleLife,
          );

          /* Clamp to ground */
          if (cube.position.y < 0) cube.position.y = 0;

          /* Spin */
          cube.rotation.x += pd.rotSpeed.x * dt;
          cube.rotation.y += pd.rotSpeed.y * dt;
          cube.rotation.z += pd.rotSpeed.z * dt;

          cube.material.opacity = Math.max(0, 0.9 - particleLife * 0.3);
        } else {
          /* After 3s — debris settles, fade out */
          cube.material.opacity = Math.max(0, cube.material.opacity - dt * 0.4);
        }
      }

      /* ── Impact light pulse ────────────────────────────────────────── */
      const lightPulse = 1.5 + Math.sin(t * pulseFreq * 0.8) * 1.0;
      fx.light.intensity = lightPulse * (t < 5 ? 1.0 : Math.max(0, 1.0 - (t - 5) * 0.1));
    }
  }

  /**
   * Remove all active effects.
   */
  clearAll() {
    for (const id of this._effects.keys()) {
      this.removeIncident(id);
    }
  }

  /**
   * Dispose all resources.
   */
  dispose() {
    this.clearAll();
  }

  /* ── Private EventBus handlers ───────────────────────────────────────────── */

  /**
   * @param {{ position: {x:number,y:number,z:number}, severity: string, id?: string, zoneId?: number, trackParam?: number }} data
   * @private
   */
  _onIncidentDetected(data) {
    if (!data) return;

    let pos = data.position;

    /* If position not provided but trackParam is, compute it from the curve */
    if (!pos && data.trackParam != null) {
      /* We don't have direct curve access, so emit position as zero — the
         caller (main app) should supply the position from trackScene. */
      console.warn('[IncidentEffects] No position provided, skipping.');
      return;
    }

    this.addIncident(pos, data.severity || 'HIGH', data.id);
  }

  /**
   * @param {{ id: string }} data
   * @private
   */
  _onIncidentCleared(data) {
    const id = typeof data === 'string' ? data : data?.id;
    if (id) {
      this.removeIncident(id);
    }
  }
}

export const incidentEffects = new IncidentEffects();
export default incidentEffects;
