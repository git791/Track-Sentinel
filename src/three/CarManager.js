/**
 * CarManager.js — Manages 20 F1 car markers on the 3D Monaco track.
 *
 * Each car is a small emissive sphere (team-colored) with a subtle PointLight
 * glow, moving along the track CatmullRomCurve3 at varying speeds driven by
 * the Monaco speed profile.
 *
 * Events emitted:
 *   'car:click'      — when a car is clicked (raycaster hit)
 *
 * Events consumed:
 *   'car:highlight'  — highlight a specific car by index
 *
 * @module CarManager
 */

import * as THREE from 'three';
import { EventBus } from '../utils/EventBus.js';
import { DRIVERS, MONACO_SPEED_PROFILE } from '../utils/constants.js';

/** Number of cars on track */
const CAR_COUNT = 20;

/** Sphere radius for each car marker */
const CAR_RADIUS = 1.2;

/** Point light intensity per car */
const CAR_GLOW_INTENSITY = 0.6;

/** Point light range per car */
const CAR_GLOW_DISTANCE = 12;

/** Base speed multiplier (normalised speed → world-units / sec) */
const BASE_SPEED = 0.035;

/**
 * Look up the Monaco speed factor at a given track parameter.
 * Linearly interpolates between the defined profile waypoints and
 * returns a normalised 0→1 factor (where 1 ≈ 280 km/h).
 *
 * @param {number} t - track parameter [0,1]
 * @returns {number} speed factor [0,1]
 */
function getSpeedFactor(t) {
  const p = ((t % 1) + 1) % 1; // wrap
  const profile = MONACO_SPEED_PROFILE;

  /* Find surrounding entries */
  let lo = profile[0];
  let hi = profile[profile.length - 1];
  for (let i = 0; i < profile.length - 1; i++) {
    if (p >= profile[i].pos && p <= profile[i + 1].pos) {
      lo = profile[i];
      hi = profile[i + 1];
      break;
    }
  }

  const range = hi.pos - lo.pos || 1;
  const alpha = (p - lo.pos) / range;
  const speed = lo.speed + (hi.speed - lo.speed) * alpha;
  return speed / 280; // normalise against top speed
}

/**
 * @class CarManager
 * @description Creates, positions, and animates 20 car markers on the track spline.
 */
class CarManager {
  constructor() {
    /** @type {THREE.Scene} */
    this._scene = null;
    /** @type {THREE.CatmullRomCurve3} */
    this._curve = null;
    /** @type {{ mesh: THREE.Mesh, light: THREE.PointLight, param: number, speed: number, driver: object, highlighted: boolean }[]} */
    this._cars = [];
    /** @type {THREE.Raycaster} */
    this._raycaster = new THREE.Raycaster();
    /** @type {THREE.Vector2} */
    this._mouse = new THREE.Vector2();
    /** @type {THREE.Camera} */
    this._camera = null;
    /** @type {HTMLElement} */
    this._domElement = null;

    this._onClick = this._onClick.bind(this);
  }

  /* ── Public API ──────────────────────────────────────────────────────────── */

  /**
   * Initialise car markers and add them to the scene.
   *
   * @param {THREE.Scene} scene
   * @param {THREE.CatmullRomCurve3} curve
   * @param {THREE.Camera} camera
   * @param {HTMLElement} domElement - renderer canvas (for raycaster events)
   */
  init(scene, curve, camera, domElement) {
    this._scene = scene;
    this._curve = curve;
    this._camera = camera;
    this._domElement = domElement;

    /* Create car meshes */
    for (let i = 0; i < CAR_COUNT; i++) {
      const driver = DRIVERS[i] || DRIVERS[0];
      const color = new THREE.Color(driver.color);

      /* Sphere geometry */
      const geo = new THREE.SphereGeometry(CAR_RADIUS, 16, 12);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.7,
        roughness: 0.3,
        metalness: 0.4,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.name = `car_${driver.code}`;
      mesh.userData = { carIndex: i, driver };

      /* PointLight glow */
      const light = new THREE.PointLight(color.getHex(), CAR_GLOW_INTENSITY, CAR_GLOW_DISTANCE, 2);
      mesh.add(light); // parented to mesh so it follows

      /* Initial track parameter — evenly spaced */
      const param = i / CAR_COUNT;

      /* Per-car random speed variance ±5% */
      const speedVariance = 0.95 + Math.random() * 0.10;

      this._cars.push({
        mesh,
        light,
        param,
        speedBase: speedVariance,
        driver,
        highlighted: false,
      });

      /* Position on track */
      const pos = curve.getPointAt(param);
      mesh.position.copy(pos);
      mesh.position.y += 3.5 + CAR_RADIUS * 0.5; // float slightly above road surface (radius 3.5)

      scene.add(mesh);
    }

    /* Raycaster listener */
    this._domElement.addEventListener('click', this._onClick);

    /* EventBus: highlight car */
    EventBus.on('car:highlight', (data) => this.highlightCar(typeof data === 'number' ? data : (data?.index ?? data?.carIndex)));
  }

  /**
   * Update car positions along the spline. Call each frame.
   *
   * @param {number} dt - delta time (seconds)
   */
  update(dt) {
    if (!this._curve) return;

    for (let i = 0; i < this._cars.length; i++) {
      const car = this._cars[i];

      /* Speed based on Monaco profile + per-car variance */
      const factor = getSpeedFactor(car.param);
      const speed = BASE_SPEED * factor * car.speedBase;

      /* Advance parameter */
      car.param = (car.param + speed * dt) % 1;

      /* Position on spline */
      const pos = this._curve.getPointAt(car.param);
      car.mesh.position.set(pos.x, pos.y + 3.5 + CAR_RADIUS * 0.5, pos.z);

      /* Orient mesh along tangent */
      const tangent = this._curve.getTangentAt(car.param);
      const lookTarget = car.mesh.position.clone().add(tangent);
      car.mesh.lookAt(lookTarget);

      /* Pulsing glow when highlighted */
      if (car.highlighted) {
        const pulse = 0.8 + Math.sin(Date.now() * 0.006) * 0.4;
        car.light.intensity = CAR_GLOW_INTENSITY * 2.5 * pulse;
        car.mesh.material.emissiveIntensity = 0.9 + pulse * 0.3;
      }
    }
  }

  /**
   * Highlight a specific car by index (pulsing glow effect).
   * Passing -1 or null clears all highlights.
   *
   * @param {number|null} index
   */
  highlightCar(index) {
    for (let i = 0; i < this._cars.length; i++) {
      const car = this._cars[i];
      if (i === index) {
        car.highlighted = true;
        car.mesh.scale.setScalar(1.6);
        car.light.intensity = CAR_GLOW_INTENSITY * 3;
      } else {
        car.highlighted = false;
        car.mesh.scale.setScalar(1.0);
        car.light.intensity = CAR_GLOW_INTENSITY;
        car.mesh.material.emissiveIntensity = 0.7;
      }
    }
  }

  /**
   * Get the current world position of a car by index.
   *
   * @param {number} index
   * @returns {THREE.Vector3|null}
   */
  getCarPosition(index) {
    const car = this._cars[index];
    return car ? car.mesh.position.clone() : null;
  }

  /**
   * Get the current track parameter (0-1) for a car by index.
   *
   * @param {number} index
   * @returns {number|null}
   */
  getCarParam(index) {
    const car = this._cars[index];
    return car ? car.param : null;
  }

  /**
   * Set the track parameter for a car (syncs with telemetry engine).
   *
   * @param {number} index
   * @param {number} param - track parameter [0,1]
   */
  setCarTrackPosition(index, param) {
    const car = this._cars[index];
    if (car && typeof param === 'number') {
      car.param = ((param % 1) + 1) % 1;
    }
  }

  /**
   * Dispose all car resources.
   */
  dispose() {
    this._domElement?.removeEventListener('click', this._onClick);

    for (const car of this._cars) {
      car.mesh.geometry.dispose();
      car.mesh.material.dispose();
      this._scene?.remove(car.mesh);
    }
    this._cars = [];
  }

  /* ── Private ─────────────────────────────────────────────────────────────── */

  /**
   * Handle click — test raycaster against car meshes and emit 'car:click'.
   * @param {MouseEvent} event
   * @private
   */
  _onClick(event) {
    if (!this._domElement || !this._camera) return;

    const rect = this._domElement.getBoundingClientRect();
    this._mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this._mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this._raycaster.setFromCamera(this._mouse, this._camera);

    const meshes = this._cars.map((c) => c.mesh);
    const hits = this._raycaster.intersectObjects(meshes, false);

    if (hits.length > 0) {
      const hit = hits[0].object;
      const carIndex = hit.userData.carIndex;
      const driver = hit.userData.driver;

      EventBus.emit('car:click', {
        carIndex,
        driver,
        position: hit.position.clone(),
        trackParam: this._cars[carIndex].param,
      });
    }
  }
}

export const carManager = new CarManager();
export default carManager;
