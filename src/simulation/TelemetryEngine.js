/**
 * TelemetryEngine.js — Real-time telemetry simulation for 20 F1 cars
 * around the Circuit de Monaco for TrackSentinel AI.
 *
 * Generates realistic speed, G-force, throttle/brake, gear, RPM, DRS, ERS,
 * tyre temperatures, and fuel data. Cars follow the Monaco speed profile with
 * position-dependent speed and micro-noise for realism.
 *
 * Automatically injects anomalies every ~45 seconds. Provides a manual
 * incident trigger for the demo button.
 *
 * Emits:
 *  - 'telemetry:update' every 100ms with all 20 cars' data
 *  - 'telemetry:anomaly' when an anomaly is injected
 *
 * @module TelemetryEngine
 */

import { EventBus } from '../utils/EventBus.js';
import {
  DRIVERS,
  MARSHAL_ZONES,
  MONACO_SPEED_PROFILE,
  INCIDENT_TYPES,
  RACE_CONFIG,
} from '../utils/constants.js';

// ─── Constants ─────────────────────────────────────────────────────────────────

/** Maximum RPM for an F1 power unit */
const MAX_RPM = 15000;
/** Minimum RPM (idle) */
const MIN_RPM = 4000;
/** Maximum speed on circuit (km/h) */
const MAX_SPEED = 370;
/** Fuel consumption per lap (kg, approximate) */
const FUEL_PER_LAP = 1.74;
/** Starting fuel load (kg) */
const STARTING_FUEL = 110;
/** Number of cars */
const CAR_COUNT = RACE_CONFIG.carCount;
/** Telemetry tick rate (ms) */
const TICK_RATE = RACE_CONFIG.telemetryUpdateRate;
/** Auto-incident interval (ms) */
const AUTO_INCIDENT_INTERVAL = RACE_CONFIG.autoIncidentInterval;

// ─── Anomaly Types ─────────────────────────────────────────────────────────────

const ANOMALY_TYPES = ['g_spike', 'speed_drop', 'off_track'];

// ─── Track Interpolation ───────────────────────────────────────────────────────

/**
 * Interpolate the Monaco speed profile to get expected speed at a position.
 * @param {number} pos - Normalized track position (0-1)
 * @returns {number} Expected speed in km/h
 */
function getTrackSpeed(pos) {
  // Wrap position
  const p = ((pos % 1) + 1) % 1;
  const profile = MONACO_SPEED_PROFILE;

  // Find bounding entries
  for (let i = 0; i < profile.length - 1; i++) {
    if (p >= profile[i].pos && p <= profile[i + 1].pos) {
      const t = (p - profile[i].pos) / (profile[i + 1].pos - profile[i].pos);
      return profile[i].speed + t * (profile[i + 1].speed - profile[i].speed);
    }
  }
  // Fallback to last known speed
  return profile[profile.length - 1].speed;
}

/**
 * Calculate the gear for a given speed.
 * @param {number} speed - km/h
 * @returns {number} Gear 1-8
 */
function calcGear(speed) {
  if (speed < 60)  return 1;
  if (speed < 95)  return 2;
  if (speed < 130) return 3;
  if (speed < 170) return 4;
  if (speed < 210) return 5;
  if (speed < 260) return 6;
  if (speed < 310) return 7;
  return 8;
}

/**
 * Calculate RPM from speed and gear.
 * @param {number} speed
 * @param {number} gear
 * @returns {number}
 */
function calcRPM(speed, gear) {
  const ratio = speed / Math.max(gear * 42, 1);
  const rpm = MIN_RPM + ratio * (MAX_RPM - MIN_RPM) / 10;
  return Math.min(MAX_RPM, Math.max(MIN_RPM, Math.round(rpm + (Math.random() - 0.5) * 200)));
}

/**
 * Add micro-noise to a value.
 * @param {number} value
 * @param {number} amplitude - Max deviation
 * @returns {number}
 */
function noise(value, amplitude) {
  return value + (Math.random() - 0.5) * 2 * amplitude;
}

/**
 * Clamp a value between min and max.
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// ─── Car State ─────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} CarState
 * @property {number} carIndex
 * @property {string} driverCode
 * @property {string} driverName
 * @property {number} carNumber
 * @property {string} team
 * @property {string} teamColor
 * @property {number} position       - Normalized track position (0-1)
 * @property {number} speed          - km/h
 * @property {number} gForceLat      - Lateral G (-6 to 6)
 * @property {number} gForceLon      - Longitudinal G (-6 to 6)
 * @property {number} throttle       - 0-100%
 * @property {number} brake          - 0-100%
 * @property {number} gear           - 1-8
 * @property {number} rpm
 * @property {boolean} drs           - DRS enabled
 * @property {number} ersDeployment  - 0-100%
 * @property {Object} tyreTemp       - { fl, fr, rl, rr } in °C
 * @property {number} fuelLoad       - kg remaining
 * @property {number} lap            - Current lap
 * @property {boolean} isAnomaly     - Currently experiencing anomaly
 * @property {string|null} anomalyType
 */

/**
 * Initialise a car state.
 * @param {number} index
 * @returns {CarState}
 */
function initCarState(index) {
  const driver = DRIVERS[index];
  return {
    carIndex: index,
    driverCode: driver.code,
    driverName: driver.name,
    carNumber: driver.number,
    team: driver.team,
    teamColor: driver.color,
    // Stagger start positions
    position: ((index * 0.012) + Math.random() * 0.005) % 1,
    speed: 180 + Math.random() * 40,
    gForceLat: 0,
    gForceLon: 0,
    throttle: 60,
    brake: 0,
    gear: 5,
    rpm: 10000,
    drs: false,
    ersDeployment: 30 + Math.random() * 40,
    tyreTemp: {
      fl: 95 + Math.random() * 10,
      fr: 95 + Math.random() * 10,
      rl: 100 + Math.random() * 10,
      rr: 100 + Math.random() * 10,
    },
    fuelLoad: STARTING_FUEL - (Math.random() * 5),
    lap: 1,
    isAnomaly: false,
    anomalyType: null,
    _anomalyTicks: 0,
    _baseSpeed: 0, // for anomaly tracking
    _prevSpeed: 180,
  };
}

// ─── TelemetryEngine Class ─────────────────────────────────────────────────────

/**
 * TelemetryEngine — Simulates real-time telemetry for 20 F1 cars around Monaco.
 *
 * @example
 *   import { TelemetryEngine } from './TelemetryEngine.js';
 *   TelemetryEngine.start();
 *   // Later:
 *   TelemetryEngine.triggerManualIncident(0, 6, 'BARRIER_IMPACT');
 */
class TelemetryEngineClass {
  constructor() {
    /** @type {CarState[]} */
    this._cars = [];
    /** @type {number|null} */
    this._tickInterval = null;
    /** @type {number|null} */
    this._anomalyInterval = null;
    /** @type {boolean} */
    this._running = false;
    /** @type {number} */
    this._tickCount = 0;
    /** @type {number} */
    this._currentLap = 1;
    /** @type {number} */
    this._raceStartTime = 0;
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Start the telemetry simulation.
   */
  start() {
    if (this._running) return;
    this._running = true;
    this._raceStartTime = Date.now();

    // Initialise all 20 cars
    this._cars = [];
    for (let i = 0; i < CAR_COUNT; i++) {
      this._cars.push(initCarState(i));
    }

    // Main telemetry tick (every 100ms)
    this._tickInterval = setInterval(() => this._tick(), TICK_RATE);

    // Auto-anomaly injection (every ~45s)
    this._anomalyInterval = setInterval(() => this._injectAutoAnomaly(), AUTO_INCIDENT_INTERVAL);

    console.log(`[TelemetryEngine] Started — ${CAR_COUNT} cars, tick=${TICK_RATE}ms, autoIncident=${AUTO_INCIDENT_INTERVAL}ms`);
  }

  /**
   * Stop the simulation.
   */
  stop() {
    if (!this._running) return;
    this._running = false;
    if (this._tickInterval) clearInterval(this._tickInterval);
    if (this._anomalyInterval) clearInterval(this._anomalyInterval);
    this._tickInterval = null;
    this._anomalyInterval = null;
    console.log('[TelemetryEngine] Stopped');
  }

  /**
   * Get the current state of all cars.
   * @returns {CarState[]}
   */
  getCars() {
    return this._cars.map((c) => ({ ...c, tyreTemp: { ...c.tyreTemp } }));
  }

  /**
   * Get a specific car's state.
   * @param {number} index
   * @returns {CarState|undefined}
   */
  getCar(index) {
    const c = this._cars[index];
    return c ? { ...c, tyreTemp: { ...c.tyreTemp } } : undefined;
  }

  /**
   * Whether the engine is currently running.
   * @returns {boolean}
   */
  get isRunning() {
    return this._running;
  }

  /**
   * Manually trigger an incident on a specific car.
   * Used by the demo button in the UI.
   *
   * @param {number} carIndex - Car index (0-19)
   * @param {number} turnNumber - Turn number on the Monaco circuit
   * @param {string} type - Incident type key from INCIDENT_TYPES (e.g. 'BARRIER_IMPACT')
   */
  triggerManualIncident(carIndex, turnNumber, type) {
    if (carIndex < 0 || carIndex >= CAR_COUNT) {
      console.warn(`[TelemetryEngine] Invalid carIndex: ${carIndex}`);
      return;
    }

    // Find marshal zone for the requested turn
    const zone = MARSHAL_ZONES.find((z) => z.turnNumber === turnNumber) || MARSHAL_ZONES[0];
    const car = this._cars[carIndex];

    // Move car to the incident location
    car.position = zone.trackParam + (Math.random() - 0.5) * 0.01;
    if (type === 'BARRIER_IMPACT' && car.speed < 240) {
      car.speed = 255 + Math.random() * 20;
    }

    // Select anomaly type based on incident type
    let anomalyType = 'speed_drop';
    if (type === 'FIRE' || type === 'MULTI_CAR') anomalyType = 'g_spike';
    if (type === 'OFF_TRACK' || type === 'SPIN') anomalyType = 'off_track';
    if (type === 'BARRIER_IMPACT' || type === 'CONTACT') anomalyType = 'g_spike';

    this._applyAnomaly(carIndex, anomalyType, type);
    console.log(
      `[TelemetryEngine] Manual incident triggered: Car ${car.driverCode} at Turn ${turnNumber} (${zone.name}), type=${type}`
    );
  }

  // ── Private Methods ─────────────────────────────────────────────────────────

  /**
   * Main simulation tick — updates all cars and emits telemetry.
   * @private
   */
  _tick() {
    this._tickCount++;
    const dt = TICK_RATE / 1000; // seconds

    for (let i = 0; i < this._cars.length; i++) {
      this._updateCar(this._cars[i], dt);
    }

    // Emit telemetry for all cars
    const snapshot = this._cars.map((c) => ({
      carIndex: c.carIndex,
      driverCode: c.driverCode,
      driverName: c.driverName,
      carNumber: c.carNumber,
      team: c.team,
      teamColor: c.teamColor,
      position: c.position,
      speed: parseFloat(c.speed.toFixed(1)),
      gForceLat: parseFloat(c.gForceLat.toFixed(2)),
      gForceLon: parseFloat(c.gForceLon.toFixed(2)),
      throttle: parseFloat(c.throttle.toFixed(1)),
      brake: parseFloat(c.brake.toFixed(1)),
      gear: c.gear,
      rpm: c.rpm,
      drs: c.drs,
      ersDeployment: parseFloat(c.ersDeployment.toFixed(1)),
      tyreTemp: {
        fl: parseFloat(c.tyreTemp.fl.toFixed(1)),
        fr: parseFloat(c.tyreTemp.fr.toFixed(1)),
        rl: parseFloat(c.tyreTemp.rl.toFixed(1)),
        rr: parseFloat(c.tyreTemp.rr.toFixed(1)),
      },
      fuelLoad: parseFloat(c.fuelLoad.toFixed(2)),
      lap: c.lap,
      isAnomaly: c.isAnomaly,
      anomalyType: c.anomalyType,
      timestamp: Date.now(),
    }));

    EventBus.emit('telemetry:update', {
      cars: snapshot,
      tick: this._tickCount,
      raceTime: Date.now() - this._raceStartTime,
      currentLap: this._currentLap,
    });
  }

  /**
   * Update a single car's telemetry for one tick.
   * @param {CarState} car
   * @param {number} dt - Time delta in seconds
   * @private
   */
  _updateCar(car, dt) {
    // If the car is mid-anomaly, handle the anomaly duration
    if (car.isAnomaly) {
      car._anomalyTicks--;
      if (car._anomalyTicks <= 0) {
        // Anomaly over — recover
        car.isAnomaly = false;
        car.anomalyType = null;
        car._peakTicks = 0;
      } else if (car._peakTicks > 0) {
        // Preserve initial impact G-force for IncidentDetector to observe
        car._peakTicks--;
        return;
      } else {
        // Keep anomalous state, minor drift
        if (car.anomalyType === 'speed_drop' || car.anomalyType === 'g_spike') {
          car.speed = clamp(car.speed + noise(0, 2), 0, 30);
          car.gForceLon = noise(0, 0.5);
          car.gForceLat = noise(0, 0.3);
          car.throttle = 0;
          car.brake = clamp(noise(30, 15), 0, 100);
        }
        if (car.anomalyType === 'off_track') {
          car.speed = clamp(car.speed * 0.98, 20, car.speed);
          car.gForceLat = noise(2.5, 1.5);
        }
        return; // Don't do normal physics while in anomaly
      }
    }

    // ── Normal simulation ─────────────────────────────────────────────────

    // Store previous speed for delta calculations
    car._prevSpeed = car.speed;

    // Target speed from track profile (with per-car variation)
    const carSpeedVariation = 1 + (car.carIndex * 0.003 - 0.03); // slight per-car differences
    const targetSpeed = getTrackSpeed(car.position) * carSpeedVariation;

    // Smoothly approach target speed
    const speedDiff = targetSpeed - car.speed;
    const accelRate = speedDiff > 0 ? 0.15 : 0.25; // Brake harder than accelerate
    car.speed = clamp(
      car.speed + speedDiff * accelRate + noise(0, 1.5),
      0,
      MAX_SPEED
    );

    // Advance position based on speed
    // Track length ≈ 3.337 km, speed in km/h → km/s → normalized per tick
    const speedKmPerSec = car.speed / 3600;
    const distPerTick = (speedKmPerSec * dt) / RACE_CONFIG.trackLength;
    car.position += distPerTick;

    // Lap detection
    if (car.position >= 1.0) {
      car.position -= 1.0;
      car.lap++;
      car.fuelLoad = Math.max(0, car.fuelLoad - FUEL_PER_LAP);
      if (car.carIndex === 0) {
        this._currentLap = car.lap;
      }
    }

    // G-forces
    const speedDelta = car.speed - car._prevSpeed;
    car.gForceLon = clamp(noise(speedDelta * 0.06, 0.15), -6, 6);

    // Lateral G depends on corner severity (higher speed + lower target = corner)
    const cornerIntensity = Math.abs(speedDiff) / 80;
    car.gForceLat = clamp(noise(cornerIntensity * 2, 0.3) * (Math.random() < 0.5 ? 1 : -1), -6, 6);

    // Throttle & brake
    if (speedDiff > 5) {
      car.throttle = clamp(noise(85, 15), 0, 100);
      car.brake = clamp(noise(0, 3), 0, 10);
    } else if (speedDiff < -10) {
      car.throttle = clamp(noise(5, 5), 0, 20);
      car.brake = clamp(noise(70, 20), 20, 100);
    } else {
      car.throttle = clamp(noise(50, 15), 0, 100);
      car.brake = clamp(noise(5, 5), 0, 15);
    }

    // Gear
    car.gear = calcGear(car.speed);

    // RPM
    car.rpm = calcRPM(car.speed, car.gear);

    // DRS — available on straights (high speed, low lateral G)
    car.drs = car.speed > 240 && Math.abs(car.gForceLat) < 0.5;

    // ERS deployment — higher in acceleration zones
    car.ersDeployment = clamp(
      car.throttle > 70 ? noise(65, 20) : noise(20, 15),
      0, 100
    );

    // Tyre temps — vary with speed, braking, and cornering
    const brakeHeat = car.brake * 0.03;
    const cornerHeat = Math.abs(car.gForceLat) * 0.5;
    const coolRate = 0.02;
    car.tyreTemp.fl = clamp(noise(car.tyreTemp.fl + brakeHeat + cornerHeat * 0.8 - coolRate, 0.3), 75, 135);
    car.tyreTemp.fr = clamp(noise(car.tyreTemp.fr + brakeHeat + cornerHeat * 1.2 - coolRate, 0.3), 75, 135);
    car.tyreTemp.rl = clamp(noise(car.tyreTemp.rl + brakeHeat * 0.6 + cornerHeat * 0.6 - coolRate, 0.3), 80, 130);
    car.tyreTemp.rr = clamp(noise(car.tyreTemp.rr + brakeHeat * 0.6 + cornerHeat * 1.0 - coolRate, 0.3), 80, 130);

    // Fuel burn (continuous micro-consumption)
    car.fuelLoad = Math.max(0, car.fuelLoad - (car.throttle / 100) * 0.0003);
  }

  /**
   * Inject an automatic anomaly on a random car.
   * @private
   */
  _injectAutoAnomaly() {
    // Pick a random car that isn't already in an anomaly
    const available = this._cars.filter((c) => !c.isAnomaly);
    if (available.length === 0) return;

    const car = available[Math.floor(Math.random() * available.length)];
    const anomalyType = ANOMALY_TYPES[Math.floor(Math.random() * ANOMALY_TYPES.length)];

    // Map anomaly type to an incident type for event payload
    const incidentTypeMap = {
      g_spike: 'BARRIER_IMPACT',
      speed_drop: 'MECHANICAL',
      off_track: 'OFF_TRACK',
    };

    this._applyAnomaly(car.carIndex, anomalyType, incidentTypeMap[anomalyType]);
  }

  /**
   * Apply an anomaly to a specific car.
   * @param {number} carIndex
   * @param {string} anomalyType - 'g_spike' | 'speed_drop' | 'off_track'
   * @param {string} [incidentType='BARRIER_IMPACT'] - INCIDENT_TYPES key
   * @private
   */
  _applyAnomaly(carIndex, anomalyType, incidentType = 'BARRIER_IMPACT') {
    const car = this._cars[carIndex];
    car._baseSpeed = car.speed;
    car.isAnomaly = true;
    car.anomalyType = anomalyType;
    car._peakTicks = 2;
    car._anomalyTicks = 30 + Math.floor(Math.random() * 30); // 3-6 seconds at 100ms ticks

    const zone = this._nearestZone(car.position);

    switch (anomalyType) {
      case 'g_spike':
        // Sudden massive deceleration
        car.gForceLon = incidentType === 'BARRIER_IMPACT'
          ? -(55 + Math.random() * 15) // -55G to -70G critical barrier impact
          : -(15 + Math.random() * 40); // -15G to -55G
        car.gForceLat = noise(0, 8);
        car.speed = clamp(car.speed * 0.05, 0, 20); // Near-stop
        car.throttle = 0;
        car.brake = 100;
        break;

      case 'speed_drop':
        // Sudden engine failure / mechanical
        car.speed = clamp(car.speed * 0.1, 0, 30);
        car.gForceLon = -(4 + Math.random() * 6);
        car.throttle = 0;
        car.brake = 80;
        car.rpm = MIN_RPM;
        car.gear = 1;
        break;

      case 'off_track':
        // Off-track deviation
        car.position += (Math.random() < 0.5 ? 1 : -1) * (0.005 + Math.random() * 0.01);
        car.speed = clamp(car.speed * 0.4, 20, 100);
        car.gForceLat = (Math.random() < 0.5 ? 1 : -1) * (3 + Math.random() * 3);
        car.gForceLon = -(2 + Math.random() * 3);
        break;
    }

    // Build anomaly event payload
    const anomalyData = {
      carIndex,
      driverCode: car.driverCode,
      driverName: car.driverName,
      carNumber: car.carNumber,
      team: car.team,
      position: car.position,
      anomalyType,
      incidentType,
      speed: car.speed,
      speedBefore: car._baseSpeed,
      speedDrop: car._baseSpeed - car.speed,
      gForce: car.gForceLon,
      gForceLat: car.gForceLat,
      marshalZone: zone.id,
      zoneName: zone.name,
      turnNumber: zone.turnNumber,
      timestamp: Date.now(),
    };

    EventBus.emit('telemetry:anomaly', anomalyData);
    console.log(
      `[TelemetryEngine] ANOMALY: ${anomalyType} on Car ${car.driverCode} at ${zone.name} | ` +
      `G=${car.gForceLon.toFixed(1)}, speed=${car.speed.toFixed(0)} km/h`
    );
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
export const TelemetryEngine = new TelemetryEngineClass();
