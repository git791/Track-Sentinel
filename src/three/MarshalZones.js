/**
 * MarshalZones.js — 12 Monaco GP marshal zone indicators on the 3D track.
 *
 * Each zone is represented by:
 *   1. A semi-transparent colored ring on the track surface
 *   2. A billboard sprite label showing the zone name (always faces camera)
 *   3. A vertical pillar / pole for visibility from a distance
 *
 * Zone colour states: GREEN (safe), YELLOW (caution), RED (danger)
 *
 * Events consumed:
 *   'zone:status'   — set zone status  { zoneId, status }
 *
 * Events emitted:
 *   'zone:hover'    — when a zone ring is hovered
 *
 * @module MarshalZones
 */

import * as THREE from 'three';
import { EventBus } from '../utils/EventBus.js';
import { MARSHAL_ZONES } from '../utils/constants.js';

/* ── Status → colour map ─────────────────────────────────────────────────── */
const STATUS_PALETTE = {
  GREEN:  { hex: 0x24a148, css: '#24A148' },
  YELLOW: { hex: 0xffb020, css: '#FFB020' },
  RED:    { hex: 0xda1e28, css: '#DA1E28' },
};

/** Ring inner/outer radii */
const RING_INNER = 4.5;
const RING_OUTER = 6.5;

/** Label sprite scale */
const LABEL_SCALE = 8;
const LABEL_HEIGHT = 8;

/** Pillar dimensions */
const PILLAR_RADIUS = 0.15;
const PILLAR_HEIGHT = 7;

/**
 * @typedef {Object} ZoneObject
 * @property {number}          id       - Zone id (1-12)
 * @property {string}          name     - Zone name
 * @property {THREE.Group}     group    - Scene group holding all zone meshes
 * @property {THREE.Mesh}      ring     - Coloured ring mesh
 * @property {THREE.Sprite}    label    - Billboard sprite label
 * @property {THREE.Mesh}      pillar   - Vertical pillar mesh
 * @property {string}          status   - Current status (GREEN | YELLOW | RED)
 * @property {THREE.Vector3}   position - World-space position on track
 */

/**
 * @class MarshalZones
 * @description Manages 12 Monaco marshal zone indicators on the 3D track.
 */
class MarshalZones {
  constructor() {
    /** @type {THREE.Scene} */
    this._scene = null;
    /** @type {THREE.CatmullRomCurve3} */
    this._curve = null;
    /** @type {Map<number, ZoneObject>} */
    this._zones = new Map();
    /** @type {THREE.Raycaster} */
    this._raycaster = new THREE.Raycaster();
    /** @type {THREE.Vector2} */
    this._mouse = new THREE.Vector2();
    /** @type {THREE.Camera} */
    this._camera = null;
    /** @type {HTMLElement} */
    this._domElement = null;
    /** @type {number|null} */
    this._hoveredZoneId = null;

    this._onMouseMove = this._onMouseMove.bind(this);
  }

  /* ── Public API ──────────────────────────────────────────────────────────── */

  /**
   * Initialise marshal zones and add them to the scene.
   *
   * @param {THREE.Scene} scene
   * @param {THREE.CatmullRomCurve3} curve
   * @param {THREE.Camera} camera
   * @param {HTMLElement} domElement
   */
  init(scene, curve, camera, domElement) {
    this._scene = scene;
    this._curve = curve;
    this._camera = camera;
    this._domElement = domElement;

    for (const zone of MARSHAL_ZONES) {
      this._createZone(zone);
    }

    /* Hover detection */
    this._domElement.addEventListener('mousemove', this._onMouseMove);

    /* EventBus */
    EventBus.on('zone:status', (data) => {
      if (data?.zoneId != null && data?.status) {
        this.setZoneStatus(data.zoneId, data.status);
      }
    });
  }

  /**
   * Set the status of a zone (GREEN / YELLOW / RED).
   *
   * @param {number} zoneId
   * @param {string} status - 'GREEN' | 'YELLOW' | 'RED'
   */
  setZoneStatus(zoneId, status) {
    const zone = this._zones.get(zoneId);
    if (!zone) return;

    const palette = STATUS_PALETTE[status.toUpperCase()] || STATUS_PALETTE.GREEN;
    zone.status = status.toUpperCase();

    /* Update ring colour */
    zone.ring.material.color.setHex(palette.hex);
    zone.ring.material.emissive.setHex(palette.hex);

    /* Update pillar colour */
    zone.pillar.material.color.setHex(palette.hex);
    zone.pillar.material.emissive.setHex(palette.hex);

    /* Regenerate label sprite with new colour */
    const newTex = this._createLabelTexture(zone.name, palette.css);
    zone.label.material.map.dispose();
    zone.label.material.map = newTex;
    zone.label.material.needsUpdate = true;
  }

  /**
   * Highlight a zone (scale up + brighter glow).
   *
   * @param {number} zoneId
   */
  highlightZone(zoneId) {
    for (const [id, zone] of this._zones) {
      if (id === zoneId) {
        zone.group.scale.setScalar(1.25);
        zone.ring.material.opacity = 0.7;
      } else {
        zone.group.scale.setScalar(1.0);
        zone.ring.material.opacity = 0.4;
      }
    }
  }

  /**
   * Keep labels facing the camera (billboard). Call each frame.
   *
   * @param {THREE.Camera} camera
   */
  updateLabels(camera) {
    /* Sprites auto-face camera, but we can adjust scale/visibility */
    const cam = camera || this._camera;
    if (!cam) return;

    for (const [, zone] of this._zones) {
      /* Distance-based label sizing */
      const dist = cam.position.distanceTo(zone.position);
      const s = THREE.MathUtils.clamp(dist * 0.06, 3, 14);
      zone.label.scale.set(s, s * 0.4, 1);

      /* Fade labels that are very far away */
      zone.label.material.opacity = dist > 180 ? 0.3 : 1.0;
    }

    /* Animate ring pulse for non-GREEN zones */
    const time = Date.now() * 0.001;
    for (const [, zone] of this._zones) {
      if (zone.status !== 'GREEN') {
        const pulse = 0.35 + Math.sin(time * 3) * 0.15;
        zone.ring.material.opacity = pulse;
        zone.ring.material.emissiveIntensity = 0.4 + Math.sin(time * 3) * 0.3;
      }
    }
  }

  /**
   * Dispose all zone resources.
   */
  dispose() {
    this._domElement?.removeEventListener('mousemove', this._onMouseMove);

    for (const [, zone] of this._zones) {
      zone.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (obj.material.map) obj.material.map.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      this._scene?.remove(zone.group);
    }
    this._zones.clear();
  }

  /* ── Private helpers ─────────────────────────────────────────────────────── */

  /**
   * Create all meshes for a single marshal zone.
   * @param {{ id: number, name: string, trackParam: number }} zoneData
   * @private
   */
  _createZone(zoneData) {
    const pos = this._curve.getPointAt(zoneData.trackParam);
    pos.y += 3.5; // sit on top of the road surface (radius 3.5)
    const palette = STATUS_PALETTE.GREEN;

    const group = new THREE.Group();
    group.position.copy(pos);
    group.name = `zone_${zoneData.id}_${zoneData.name}`;

    /* ── Ring ────────────────────────────────────────────────────────── */
    const ringGeo = new THREE.RingGeometry(RING_INNER, RING_OUTER, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: palette.hex,
      emissive: palette.hex,
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.5,
      metalness: 0.1,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.15;
    ring.name = `zone_ring_${zoneData.id}`;
    ring.userData = { zoneId: zoneData.id, zoneName: zoneData.name };
    group.add(ring);

    /* ── Pillar ──────────────────────────────────────────────────────── */
    const pillarGeo = new THREE.CylinderGeometry(PILLAR_RADIUS, PILLAR_RADIUS, PILLAR_HEIGHT, 8);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: palette.hex,
      emissive: palette.hex,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.6,
      roughness: 0.3,
      metalness: 0.2,
    });
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.y = PILLAR_HEIGHT / 2;
    pillar.name = `zone_pillar_${zoneData.id}`;
    group.add(pillar);

    /* ── Sprite label ───────────────────────────────────────────────── */
    const labelTex = this._createLabelTexture(zoneData.name, palette.css);
    const labelMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthTest: false,
      sizeAttenuation: true,
    });
    const label = new THREE.Sprite(labelMat);
    label.position.y = LABEL_HEIGHT;
    label.scale.set(LABEL_SCALE, LABEL_SCALE * 0.35, 1);
    label.name = `zone_label_${zoneData.id}`;
    group.add(label);

    /* ── Add to scene & store ────────────────────────────────────────── */
    this._scene.add(group);

    this._zones.set(zoneData.id, {
      id: zoneData.id,
      name: zoneData.name,
      group,
      ring,
      label,
      pillar,
      status: 'GREEN',
      position: pos.clone(),
    });
  }

  /**
   * Create a canvas-based texture for a zone label sprite.
   *
   * @param {string} text
   * @param {string} cssColor
   * @returns {THREE.CanvasTexture}
   * @private
   */
  _createLabelTexture(text, cssColor) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 512;
    canvas.height = 128;

    /* Background — semi-transparent dark */
    ctx.fillStyle = 'rgba(10, 14, 26, 0.75)';
    _roundRect(ctx, 4, 4, canvas.width - 8, canvas.height - 8, 16);

    /* Border */
    ctx.strokeStyle = cssColor;
    ctx.lineWidth = 3;
    _roundRect(ctx, 4, 4, canvas.width - 8, canvas.height - 8, 16, true);

    /* Text */
    ctx.fillStyle = cssColor;
    ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.toUpperCase(), canvas.width / 2, canvas.height / 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Mousemove handler for zone hover detection.
   * @param {MouseEvent} event
   * @private
   */
  _onMouseMove(event) {
    if (!this._domElement || !this._camera) return;

    const rect = this._domElement.getBoundingClientRect();
    this._mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this._mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this._raycaster.setFromCamera(this._mouse, this._camera);

    /* Collect ring meshes */
    const rings = [];
    for (const [, zone] of this._zones) {
      rings.push(zone.ring);
    }

    const hits = this._raycaster.intersectObjects(rings, false);

    if (hits.length > 0) {
      const hit = hits[0].object;
      const zoneId = hit.userData.zoneId;

      if (zoneId !== this._hoveredZoneId) {
        this._hoveredZoneId = zoneId;
        this.highlightZone(zoneId);

        EventBus.emit('zone:hover', {
          zoneId,
          zoneName: hit.userData.zoneName,
          status: this._zones.get(zoneId)?.status,
        });
      }
    } else if (this._hoveredZoneId !== null) {
      /* Un-highlight all */
      this._hoveredZoneId = null;
      for (const [, zone] of this._zones) {
        zone.group.scale.setScalar(1.0);
        zone.ring.material.opacity = zone.status === 'GREEN' ? 0.4 : 0.5;
      }
    }
  }
}

/* ── Canvas drawing utility ────────────────────────────────────────────────── */

/**
 * Draw a rounded rectangle path (fill + optional stroke).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r - corner radius
 * @param {boolean} [strokeOnly=false]
 * @private
 */
function _roundRect(ctx, x, y, w, h, r, strokeOnly = false) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (strokeOnly) {
    ctx.stroke();
  } else {
    ctx.fill();
  }
}

export const marshalZones = new MarshalZones();
export default marshalZones;
