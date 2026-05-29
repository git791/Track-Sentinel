/**
 * RadioSimulator.js — Synthetic marshal radio transcript generator
 * for TrackSentinel AI.
 *
 * Listens to 'incident:raw' events and generates realistic F1 marshal
 * radio communications with realistic protocol language, varied marshal
 * posts, and appropriate urgency levels.
 *
 * Emits 'radio:message' with a configurable delay (0.5-2 seconds) to
 * simulate real-world radio transmission latency.
 *
 * @module RadioSimulator
 */

import { EventBus } from '../utils/EventBus.js';
import {
  DRIVERS,
  MARSHAL_ZONES,
  INCIDENT_TYPES,
} from '../utils/constants.js';

// ─── Radio Protocol Constants ──────────────────────────────────────────────────

/** Priority levels for radio messages */
const PRIORITY = {
  ROUTINE: 'ROUTINE',
  URGENT: 'URGENT',
  EMERGENCY: 'EMERGENCY',
};

/** Radio callsigns for Race Control */
const RACE_CONTROL_CALLSIGNS = [
  'Race Control',
  'Charlie',       // Traditional Race Director callsign
  'Race Direction',
];

/** Post designations (suffix letters for sub-posts) */
const POST_SUFFIXES = ['A', 'B', 'C'];

// ─── Message Template Library ──────────────────────────────────────────────────

/**
 * Initial report templates — first radio call from marshal post.
 * Placeholders: {car}, {driver}, {zone}, {post}, {turn}, {details}
 */
const INITIAL_REPORT_TEMPLATES = {
  BARRIER_IMPACT: [
    '{post}, {post} to {control}. Car {car} in the barriers at {zone}. Heavy impact. Driver {status}. {debris} Request double yellow {zone}.',
    '{post} to {control}. We have Car {car} into the wall at Turn {turn}. {impact_detail}. {driver_status}. Request immediate yellow flags.',
    '{control}, {control}, {post}. Car {car} has impacted the barrier at {zone}. {severity_desc}. {debris} Standing by for instructions.',
    '{post} reporting. Car {car}, barrier contact Turn {turn}. {impact_detail}. {debris} Double yellows deployed locally. Awaiting confirmation.',
  ],
  CONTACT: [
    '{post} to {control}. Contact between cars at {zone}. Car {car} appears to have damage. {debris} Local yellow deployed.',
    '{post}, {post} to {control}. We have car-to-car contact at Turn {turn}. Car {car} {driver_status}. Minor debris on the outside.',
    '{control}, {post}. Contact incident {zone}. Car {car} involved. {driver_status}. {debris} Yellow flags showing.',
  ],
  OFF_TRACK: [
    '{post} to {control}. Car {car} off track at {zone}. {driver_status}. Car is {off_track_status}.',
    '{post} to {control}. Car {car} has gone off at Turn {turn}. {off_track_detail}. {driver_status}.',
    '{control}, {post}. Car {car} off circuit at {zone}. {off_track_detail}. No immediate danger to traffic.',
  ],
  SPIN: [
    '{post} to {control}. Car {car} has spun at {zone}. {spin_detail}. {driver_status}. {debris}',
    '{post} to {control}. Spin for Car {car} at Turn {turn}. {spin_detail}. Yellow flags deployed.',
    '{control}, {post}. Car {car} spinning at {zone}. {driver_status}. Standing by.',
  ],
  MECHANICAL: [
    '{post} to {control}. Car {car} appears to have stopped at {zone}. {mechanical_detail}. {driver_status}.',
    '{post} reporting. Car {car} slow, then stationary at Turn {turn}. {mechanical_detail}. {fluid}',
    '{control}, {post}. Mechanical for Car {car} at {zone}. Car pulling to the side. {fluid} Yellow flag.',
  ],
  FIRE: [
    '{post}, {post} to {control}. FIRE! Car {car} on fire at {zone}! Fire crew deploying! Request immediate {flag_request}!',
    'EMERGENCY, EMERGENCY. {post} to {control}. Car {car} is on fire at Turn {turn}. Flames visible. Fire marshals responding. Request {flag_request} immediately!',
    '{control}, {post}. Fire on Car {car} at {zone}. {fire_detail}. Fire crew is on scene. Request {flag_request}.',
  ],
  MULTI_CAR: [
    '{post}, {post} to {control}. Multiple cars involved at {zone}. {multi_detail}. {debris} Request immediate {flag_request}.',
    'EMERGENCY. {post} to {control}. Multi-car incident at Turn {turn}. {multi_detail}. Significant debris. Request {flag_request}.',
    '{control}, {control}, {post}. We have a multi-car incident at {zone}. {multi_detail}. {debris} {flag_request} required.',
  ],
  DEBRIS: [
    '{post} to {control}. Debris on track at {zone}. {debris_detail}. Request yellow flags.',
    '{post} reporting. Debris from Car {car} on circuit at Turn {turn}. {debris_detail}. Yellow flag deployed.',
  ],
  FLUID: [
    '{post} to {control}. Fluid on track at {zone} from Car {car}. {fluid_detail}. Yellow flag.',
    '{post} reporting. Oil or coolant on the racing surface at Turn {turn}. Source appears to be Car {car}. Request slippery surface warning.',
  ],
};

/**
 * Follow-up message templates — secondary radio calls after initial report.
 */
const FOLLOW_UP_TEMPLATES = [
  '{post} update. {update_detail}. Standing by.',
  '{post} to {control}, update on Car {car}. {update_detail}.',
  'Update from {post}. {update_detail}. Confirm instructions received.',
  '{post} confirming — {update_detail}. Awaiting further.',
];

/**
 * Acknowledgment templates from Race Control (simulated responses).
 */
const ACK_TEMPLATES = [
  '{control} to {post}, received. {ack_instruction}.',
  '{control} copies, {post}. {ack_instruction}.',
  'Understood {post}. {control} confirms {ack_instruction}.',
  'Roger {post}. {ack_instruction}. Confirm when complete.',
];

// ─── Detail Generators ─────────────────────────────────────────────────────────

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateDriverStatus(isSerious) {
  if (isSerious) {
    return randomFrom([
      'Driver attempting to exit vehicle',
      'Driver not yet visible',
      'Driver moving in cockpit',
      'Driver waving, appears conscious',
      'Driver signalling okay from cockpit',
      'Awaiting driver status confirmation',
    ]);
  }
  return randomFrom([
    'Driver okay',
    'Driver is out of the car',
    'Driver signalling okay',
    'Driver continuing at reduced speed',
    'Driver waving to confirm okay',
  ]);
}

function generateDebris(hasDebris) {
  if (!hasDebris) return '';
  return randomFrom([
    'Debris on track.',
    'Carbon fibre debris across the racing line.',
    'Front wing debris on the circuit.',
    'Bodywork scattered across the track.',
    'Significant debris field — both sides of the circuit.',
    'Small debris, nearside only.',
  ]);
}

function generateImpactDetail() {
  return randomFrom([
    'Nose-first into the TecPro barrier',
    'Side-on impact with the Armco',
    'Rear-first into the barrier at moderate speed',
    'Heavy frontal impact with concrete wall',
    'Glancing contact with the barrier, car rotating',
    'High-speed contact, car came to rest against the wall',
  ]);
}

function generateOffTrackDetail() {
  return randomFrom([
    'Car in the gravel trap',
    'Car on the run-off, attempting to rejoin',
    'Car beached on the kerb',
    'Car against the tyre wall in the escape road',
    'Car in the run-off area, not attempting to move',
    'Car stopped on the outside of the corner in the service road',
  ]);
}

function generateOffTrackStatus() {
  return randomFrom([
    'in the gravel, not moving',
    'attempting to reverse out',
    'stuck on the kerb',
    'in the run-off, engine running',
    'beached on the astroturf',
  ]);
}

function generateSpinDetail() {
  return randomFrom([
    'Full 360, car recovered and continuing',
    'Car spun and stalled, stationary on track',
    'Half spin, car facing the wrong way',
    'Lost the rear end, full rotation into the run-off',
    'Snap oversteer, car across the circuit momentarily',
  ]);
}

function generateMechanicalDetail() {
  return randomFrom([
    'Possible engine failure, smoke from rear',
    'Appears to be gearbox issue, car stuck in gear',
    'Power unit failure, car rolling to a stop',
    'Hydraulic leak visible, car losing drive',
    'Electrical issue, lights flashing on dashboard',
    'Car gradually slowing, possible fuel pressure',
  ]);
}

function generateFluid() {
  return randomFrom([
    'Fluid on track.',
    'Oil visible on the racing surface.',
    'Coolant leak spreading across the circuit.',
    '',
    '',
  ]);
}

function generateFireDetail() {
  return randomFrom([
    'Rear of the car fully engulfed',
    'Small fire in the engine bay, extinguisher deployed',
    'Brake fire, visible flames from left rear',
    'Fire from the power unit, flames and thick smoke',
    'Fire contained to the exhaust area, marshals attending',
  ]);
}

function generateMultiDetail() {
  return randomFrom([
    'At least two cars involved, both stationary',
    'Three cars tangled together in the run-off',
    'Chain reaction — lead car braked, two following cars collected',
    'Two cars interlocked at the apex, third car narrowly avoided',
    'Concertina effect, multiple cars with front-end damage',
  ]);
}

function generateDebrisDetail() {
  return randomFrom([
    'Front wing endplate on the racing line',
    'Large piece of bodywork across both lanes',
    'Small carbon pieces, nearside of the circuit',
    'Mirror and bargeboard debris scattered',
    'Tyre carcass on the outside of the corner',
  ]);
}

function generateFluidDetail() {
  return randomFrom([
    'Oil slick approximately 20 metres long',
    'Water or coolant, difficult to tell, slippery surface',
    'Hydraulic fluid — bright green, very slippery',
    'Fuel odour detected, possible minor fuel leak',
  ]);
}

function generateFlagRequest(type) {
  switch (type) {
    case 'FIRE':
    case 'MULTI_CAR':
      return randomFrom(['Safety Car', 'Red Flag', 'Safety Car deployment']);
    case 'BARRIER_IMPACT':
      return randomFrom(['VSC', 'Safety Car', 'double yellows all zones']);
    default:
      return randomFrom(['yellow flags', 'local yellows', 'double yellows']);
  }
}

function generateAckInstruction(type) {
  const instructions = {
    FIRE: [
      'Safety Car deployed. All posts double yellow. Medical car dispatched',
      'Red Flag confirmed. All drivers slow down immediately',
      'Fire crew authorised. Close the zone. SC deployed',
    ],
    BARRIER_IMPACT: [
      'VSC deploying. Recovery vehicle via access road. Stand by',
      'Double yellows confirmed. Recovery crane requested. Medical standby',
      'Safety Car deployed. Prepare recovery. Medical on standby',
    ],
    MULTI_CAR: [
      'Red Flag. All posts red flag now. Medical car deployed',
      'Safety Car deployed. All zones double yellow. Medical attending',
      'Red Flag confirmed. All drivers proceed slowly to pit lane',
    ],
    CONTACT: [
      'Yellow flags confirmed. Monitor and update',
      'Understood. Keep yellows showing. Update if situation changes',
    ],
    OFF_TRACK: [
      'Yellow flag confirmed. Monitor driver status',
      'Understood. If car cannot self-recover, prepare tow truck',
    ],
    SPIN: [
      'Yellow noted. Keep flags until car rejoins safely',
      'Confirmed. Monitor and inform when car is moving again',
    ],
    MECHANICAL: [
      'Yellow confirmed. If car stops, prepare recovery',
      'Noted. VSC standby if car becomes stationary on circuit',
    ],
    DEBRIS: [
      'Yellow confirmed. Prepare to sweep when gap allows',
      'Noted. Stand by for VSC if debris is on the racing line',
    ],
    FLUID: [
      'Slippery surface warning activated. Stand by to sweep',
      'Noted. Monitor grip levels. Report if worsening',
    ],
  };
  const pool = instructions[type] || instructions.CONTACT;
  return randomFrom(pool);
}

function generateUpdateDetail(type, car) {
  const updates = {
    BARRIER_IMPACT: [
      `Driver ${car.driverCode} is out of the car and walking to the medical centre`,
      `Recovery crane in position, preparing to lift Car ${car.carNumber}`,
      `Barrier inspection underway — TecPro deformation visible`,
      `Car ${car.carNumber} recovered. Checking barrier integrity before restart`,
      `Driver ${car.driverCode} confirmed okay on radio. Car being loaded onto flatbed`,
    ],
    FIRE: [
      'Fire extinguished. Cooling the area. Foam deployed',
      `Driver ${car.driverCode} extracted and with medical team`,
      'Fire crew confirming area safe. Chemical residue on track needs cleaning',
    ],
    MECHANICAL: [
      `Car ${car.carNumber} being pushed behind the barrier by marshals`,
      `Recovery vehicle removing Car ${car.carNumber} from the circuit`,
      'Track is clear, fluid has been swept',
    ],
    OFF_TRACK: [
      `Car ${car.carNumber} has self-recovered and is continuing slowly`,
      `Driver ${car.driverCode} unable to move the car. Recovery needed`,
      'Car is behind the barrier. Zone clear',
    ],
    SPIN: [
      `Car ${car.carNumber} has restarted and is continuing`,
      `Car stalled — driver attempting to restart`,
    ],
    CONTACT: [
      `Car ${car.carNumber} continuing with visible damage`,
      `Debris cleared from the racing line`,
    ],
    MULTI_CAR: [
      'All drivers accounted for. Medical checking each car',
      'Two cars recovered, one remaining. Recovery ongoing',
      'Zone clear. Barrier inspection required before restart',
    ],
    DEBRIS: [
      'Debris swept. Track clear',
      'Large piece of bodywork removed. Checking for smaller fragments',
    ],
    FLUID: [
      'Fluid swept and cement dust applied. Track drying',
      'Surface treatment complete. Grip levels improving',
    ],
  };
  const pool = updates[type] || updates.CONTACT;
  return randomFrom(pool);
}

// ─── RadioSimulator Class ──────────────────────────────────────────────────────

/**
 * RadioSimulator — Generates synthetic F1 marshal radio transcripts.
 *
 * Listens to 'incident:raw' and produces realistic radio communications
 * between marshal posts and Race Control, complete with proper F1 protocol
 * language and varied urgency levels.
 *
 * @example
 *   import { RadioSimulator } from './RadioSimulator.js';
 *   RadioSimulator.start();
 *   EventBus.on('radio:message', (msg) => console.log(msg.message));
 */
class RadioSimulatorClass {
  constructor() {
    /** @type {boolean} */
    this._active = false;
    /** @type {Function|null} */
    this._unsubscribe = null;
    /** @type {Array<Object>} */
    this._messageLog = [];
    /** @type {number[]} */
    this._pendingTimers = [];
    /** @type {number} */
    this._messageCount = 0;
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Start listening for incidents and generating radio messages.
   */
  start() {
    if (this._active) return;
    this._active = true;
    this._unsubscribe = EventBus.on('incident:raw', (raw) => this._onIncident(raw));
    console.log('[RadioSimulator] Started — listening for incident:raw events');
  }

  /**
   * Stop the simulator and clear pending timers.
   */
  stop() {
    if (!this._active) return;
    this._active = false;
    if (this._unsubscribe) this._unsubscribe();
    this._unsubscribe = null;
    // Clear all pending delayed messages
    this._pendingTimers.forEach((t) => clearTimeout(t));
    this._pendingTimers = [];
    console.log('[RadioSimulator] Stopped');
  }

  /**
   * Get the full message log.
   * @returns {Array<Object>}
   */
  getMessageLog() {
    return [...this._messageLog];
  }

  /**
   * Clear message history.
   */
  clearLog() {
    this._messageLog = [];
    this._messageCount = 0;
  }

  // ── Private Methods ─────────────────────────────────────────────────────────

  /**
   * Handle a raw incident — generate and schedule radio messages.
   * @param {Object} raw - Raw incident data
   * @private
   */
  _onIncident(raw) {
    const type = raw.type || 'CONTACT';
    const zone = this._getZone(raw);
    const postId = `Marshal Post ${zone.id}${randomFrom(POST_SUFFIXES)}`;
    const control = randomFrom(RACE_CONTROL_CALLSIGNS);

    // Determine priority based on incident type
    const priority = this._determinePriority(type, raw);

    // 1. Initial report (delay 500-1200ms)
    const initialDelay = 500 + Math.random() * 700;
    this._scheduleMessage(initialDelay, () => {
      const message = this._buildInitialMessage(type, raw, postId, control, zone);
      this._emitRadioMessage({
        id: `radio-${++this._messageCount}`,
        from: postId,
        to: control,
        message,
        priority,
        type: 'initial_report',
        incidentType: type,
        carIndex: raw.carIndex,
        driverCode: raw.driverCode,
        carNumber: raw.carNumber,
        marshalZone: zone.id,
        zoneName: zone.name,
        timestamp: Date.now(),
      });
    });

    // 2. Race Control acknowledgment (delay 2-4s after initial)
    const ackDelay = initialDelay + 2000 + Math.random() * 2000;
    this._scheduleMessage(ackDelay, () => {
      const ackInstruction = generateAckInstruction(type);
      const template = randomFrom(ACK_TEMPLATES);
      const message = template
        .replace('{control}', control)
        .replace('{post}', postId)
        .replace('{ack_instruction}', ackInstruction);

      this._emitRadioMessage({
        id: `radio-${++this._messageCount}`,
        from: control,
        to: postId,
        message,
        priority: priority === PRIORITY.EMERGENCY ? PRIORITY.EMERGENCY : PRIORITY.ROUTINE,
        type: 'acknowledgment',
        incidentType: type,
        carIndex: raw.carIndex,
        driverCode: raw.driverCode,
        marshalZone: zone.id,
        zoneName: zone.name,
        timestamp: Date.now(),
      });
    });

    // 3. Follow-up update (delay 6-12s after initial) — for serious incidents
    if (priority !== PRIORITY.ROUTINE) {
      const followUpDelay = initialDelay + 6000 + Math.random() * 6000;
      this._scheduleMessage(followUpDelay, () => {
        const updateDetail = generateUpdateDetail(type, raw);
        const template = randomFrom(FOLLOW_UP_TEMPLATES);
        const message = template
          .replace('{post}', postId)
          .replace('{control}', control)
          .replace('{car}', `${raw.carNumber}`)
          .replace('{update_detail}', updateDetail);

        this._emitRadioMessage({
          id: `radio-${++this._messageCount}`,
          from: postId,
          to: control,
          message,
          priority: PRIORITY.ROUTINE,
          type: 'follow_up',
          incidentType: type,
          carIndex: raw.carIndex,
          driverCode: raw.driverCode,
          marshalZone: zone.id,
          zoneName: zone.name,
          timestamp: Date.now(),
        });
      });
    }
  }

  /**
   * Build the initial radio message from templates.
   * @param {string} type - Incident type
   * @param {Object} raw - Raw incident data
   * @param {string} postId - Marshal post ID
   * @param {string} control - Race Control callsign
   * @param {Object} zone - Marshal zone data
   * @returns {string}
   * @private
   */
  _buildInitialMessage(type, raw, postId, control, zone) {
    const templates = INITIAL_REPORT_TEMPLATES[type] || INITIAL_REPORT_TEMPLATES.CONTACT;
    let template = randomFrom(templates);

    const isSerious = ['FIRE', 'BARRIER_IMPACT', 'MULTI_CAR'].includes(type);
    const hasDebris = Math.random() < (isSerious ? 0.8 : 0.4);

    // Replace all placeholders
    template = template
      .replace(/\{post\}/g, postId)
      .replace(/\{control\}/g, control)
      .replace(/\{car\}/g, `${raw.carNumber}`)
      .replace(/\{driver\}/g, raw.driverCode)
      .replace(/\{zone\}/g, zone.name)
      .replace(/\{turn\}/g, `${zone.turnNumber}`)
      .replace(/\{status\}/g, generateDriverStatus(isSerious))
      .replace(/\{driver_status\}/g, generateDriverStatus(isSerious))
      .replace(/\{debris\}/g, generateDebris(hasDebris))
      .replace(/\{impact_detail\}/g, generateImpactDetail())
      .replace(/\{off_track_detail\}/g, generateOffTrackDetail())
      .replace(/\{off_track_status\}/g, generateOffTrackStatus())
      .replace(/\{spin_detail\}/g, generateSpinDetail())
      .replace(/\{mechanical_detail\}/g, generateMechanicalDetail())
      .replace(/\{fluid\}/g, generateFluid())
      .replace(/\{fire_detail\}/g, generateFireDetail())
      .replace(/\{multi_detail\}/g, generateMultiDetail())
      .replace(/\{debris_detail\}/g, generateDebrisDetail())
      .replace(/\{fluid_detail\}/g, generateFluidDetail())
      .replace(/\{flag_request\}/g, generateFlagRequest(type))
      .replace(/\{severity_desc\}/g, isSerious ? 'Heavy impact, possible driver injury' : 'Light contact, driver appears okay');

    // Clean up any double spaces
    return template.replace(/\s{2,}/g, ' ').trim();
  }

  /**
   * Determine radio priority from incident type and signals.
   * @param {string} type
   * @param {Object} raw
   * @returns {string}
   * @private
   */
  _determinePriority(type, raw) {
    if (['FIRE', 'MULTI_CAR'].includes(type)) return PRIORITY.EMERGENCY;
    if (['BARRIER_IMPACT'].includes(type)) return PRIORITY.URGENT;
    if (Math.abs(raw.gForce || 0) > 20) return PRIORITY.EMERGENCY;
    if (Math.abs(raw.gForce || 0) > 8) return PRIORITY.URGENT;
    return PRIORITY.ROUTINE;
  }

  /**
   * Get the marshal zone for an incident.
   * @param {Object} raw
   * @returns {Object}
   * @private
   */
  _getZone(raw) {
    if (raw.marshalZone) {
      return MARSHAL_ZONES.find((z) => z.id === raw.marshalZone) || MARSHAL_ZONES[0];
    }
    // Fallback: find nearest zone
    let closest = MARSHAL_ZONES[0];
    let minDist = Infinity;
    for (const zone of MARSHAL_ZONES) {
      const dist = Math.abs(zone.trackParam - (raw.position || 0));
      if (dist < minDist) {
        minDist = dist;
        closest = zone;
      }
    }
    return closest;
  }

  /**
   * Schedule a message emission after a delay.
   * @param {number} delayMs
   * @param {Function} fn
   * @private
   */
  _scheduleMessage(delayMs, fn) {
    const timer = setTimeout(() => {
      if (!this._active) return;
      fn();
      // Remove from pending list
      const idx = this._pendingTimers.indexOf(timer);
      if (idx >= 0) this._pendingTimers.splice(idx, 1);
    }, delayMs);
    this._pendingTimers.push(timer);
  }

  /**
   * Emit a radio message event and log it.
   * @param {Object} msg - Radio message payload
   * @private
   */
  _emitRadioMessage(msg) {
    this._messageLog.push(msg);
    if (this._messageLog.length > 200) this._messageLog.shift();

    EventBus.emit('radio:message', msg);
    console.log(
      `[RadioSimulator] [${msg.priority}] ${msg.from} → ${msg.to}: ${msg.message.substring(0, 80)}…`
    );
  }
}

/** Singleton instance */
export const RadioSimulator = new RadioSimulatorClass();
