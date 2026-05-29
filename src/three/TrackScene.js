/**
 * TrackScene.js — Main Three.js scene for TrackSentinel AI
 *
 * Creates the Monaco GP 3D circuit visualization:
 *  - CatmullRomCurve3 track spline with realistic elevation changes
 *  - TubeGeometry asphalt surface + barriers on both sides
 *  - Dark ground plane with grid, fog, multi-source lighting
 *  - OrbitControls for camera interaction
 *  - EventBus integration: listens to 'status:changed' to tint ambient lighting
 *
 * @module TrackScene
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EventBus } from '../utils/EventBus.js';

/* ── Monaco GP 3D circuit points ────────────────────────────────────────────── */
const MONACO_POINTS = [
  new THREE.Vector3(0, 0, 50),        // Start / Finish
  new THREE.Vector3(30, 0, 50),       // Sainte Devote
  new THREE.Vector3(50, 8, 35),       // Beau Rivage (uphill)
  new THREE.Vector3(55, 12, 15),      // Massenet
  new THREE.Vector3(45, 14, 0),       // Casino
  new THREE.Vector3(35, 12, -15),     // Mirabeau
  new THREE.Vector3(30, 10, -20),     // Grand Hotel Hairpin
  new THREE.Vector3(35, 8, -30),      // Portier
  new THREE.Vector3(45, 4, -45),      // Tunnel entry
  new THREE.Vector3(40, 0, -55),      // Tunnel mid
  new THREE.Vector3(25, -2, -50),     // Tunnel exit
  new THREE.Vector3(10, -2, -45),     // Nouvelle Chicane
  new THREE.Vector3(-5, -2, -35),     // Tabac
  new THREE.Vector3(-15, -2, -20),    // Piscine
  new THREE.Vector3(-10, -1, -5),     // Rascasse
  new THREE.Vector3(-5, 0, 15),       // Anthony Noghes
  new THREE.Vector3(0, 0, 35),        // Pit approach
];

/** Status → ambient light color map */
const STATUS_COLORS = {
  GREEN:  0x24a148,
  YELLOW: 0xffb020,
  VSC:    0xff6b35,
  SC:     0xff6b35,
  RED:    0xda1e28,
};

/**
 * @class TrackScene
 * @description Manages the full Three.js scene for the Monaco GP 3D track visualization.
 */
class TrackScene {
  constructor() {
    /** @type {THREE.WebGLRenderer} */
    this.renderer = null;
    /** @type {THREE.Scene} */
    this.scene = null;
    /** @type {THREE.PerspectiveCamera} */
    this.camera = null;
    /** @type {OrbitControls} */
    this.controls = null;
    /** @type {THREE.CatmullRomCurve3} */
    this.trackCurve = null;
    /** @type {THREE.AmbientLight} */
    this.ambientLight = null;
    /** @type {HTMLElement} */
    this._container = null;
    /** @type {number} */
    this._animFrameId = null;
    /** @type {THREE.Clock} */
    this._clock = new THREE.Clock();
    /** @type {Function[]} frame-update callbacks registered by child modules */
    this._updateCallbacks = [];
    /** @type {boolean} */
    this._disposed = false;

    /* Bind methods */
    this._onResize = this._onResize.bind(this);
    this._animate = this._animate.bind(this);
  }

  /* ── Public API ──────────────────────────────────────────────────────────── */

  /**
   * Initialise the scene and mount it into the given container.
   * @param {HTMLElement} container - DOM element to host the renderer canvas
   */
  init(container) {
    this._container = container;

    /* ── Renderer ───────────────────────────────────────────────────────── */
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    /* ── Scene ──────────────────────────────────────────────────────────── */
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd0e4ff);
    this.scene.fog = new THREE.FogExp2(0xd0e4ff, 0.002);

    /* ── Camera ─────────────────────────────────────────────────────────── */
    const aspect = container.clientWidth / container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.5, 500);
    this.camera.position.set(0, 100, 120);
    this.camera.lookAt(0, 0, 0);

    /* ── Controls ───────────────────────────────────────────────────────── */
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 30;
    this.controls.maxDistance = 250;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.target.set(15, 0, -5);

    /* ── Lighting ───────────────────────────────────────────────────────── */
    this._setupLights();

    /* ── Track ──────────────────────────────────────────────────────────── */
    this._buildTrack();

    /* ── Ground ─────────────────────────────────────────────────────────── */
    this._buildGround();

    /* ── Resize listener ───────────────────────────────────────────────── */
    window.addEventListener('resize', this._onResize);

    /* ── EventBus: track-status tinting ─────────────────────────────────── */
    EventBus.on('status:changed', (data) => this._onStatusChanged(data));

    return this;
  }

  /**
   * Start the render loop.
   */
  animate() {
    if (this._disposed) return;
    this._clock.start();
    this._animate();
  }

  /**
   * Register a callback to be invoked every frame.
   * @param {Function} cb - callback(deltaTime)
   */
  onUpdate(cb) {
    this._updateCallbacks.push(cb);
  }

  /**
   * Get the track spline curve.
   * @returns {THREE.CatmullRomCurve3}
   */
  getTrackCurve() {
    return this.trackCurve;
  }

  /**
   * Get a world-space point on the track at parameter t (0–1).
   * @param {number} t - normalised parameter [0,1]
   * @returns {THREE.Vector3}
   */
  getPointAtParam(t) {
    return this.trackCurve.getPointAt(t % 1);
  }

  /**
   * Clean up all resources.
   */
  dispose() {
    this._disposed = true;
    cancelAnimationFrame(this._animFrameId);
    window.removeEventListener('resize', this._onResize);

    this.controls?.dispose();
    this.renderer?.dispose();

    /* Walk scene tree and dispose geometry / materials */
    this.scene?.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });

    /* Remove canvas from DOM */
    if (this.renderer?.domElement && this._container) {
      this._container.removeChild(this.renderer.domElement);
    }
  }

  /* ── Private helpers ─────────────────────────────────────────────────────── */

  /**
   * Set up multi-source lighting: ambient, directional, hemisphere, point lights.
   * @private
   */
  _setupLights() {
    /* Ambient — will be tinted by track status */
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(this.ambientLight);

    /* Hemisphere — sky / ground tones */
    const hemi = new THREE.HemisphereLight(0xd0e4ff, 0x608050, 0.55);
    this.scene.add(hemi);

    /* Main directional (sun-like) */
    const dir = new THREE.DirectionalLight(0xffffff, 1.4);
    dir.position.set(60, 120, 40);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -100;
    dir.shadow.camera.right = 100;
    dir.shadow.camera.top = 100;
    dir.shadow.camera.bottom = -100;
    this.scene.add(dir);

    /* Fill light from opposite side */
    const fill = new THREE.DirectionalLight(0x4488aa, 0.3);
    fill.position.set(-40, 50, -30);
    this.scene.add(fill);

    /* Point lights scattered along the circuit for dramatic illumination */
    const pointPositions = [
      [0, 18, 50],     // Start / finish
      [50, 22, 35],    // Beau Rivage
      [35, 18, -20],   // Grand Hotel
      [40, 12, -55],   // Tunnel (brighter inside)
      [-10, 10, -20],  // Piscine
      [-5, 10, 15],    // Anthony Noghes
    ];

    pointPositions.forEach(([x, y, z]) => {
      const pl = new THREE.PointLight(0x4488cc, 0.5, 80, 1.5);
      pl.position.set(x, y, z);
      this.scene.add(pl);
    });
  }

  /**
   * Build the CatmullRomCurve3 and its geometry (asphalt surface + barriers).
   * @private
   */
  _buildTrack() {
    /* ── Spline ─────────────────────────────────────────────────────────── */
    this.trackCurve = new THREE.CatmullRomCurve3(MONACO_POINTS, true, 'catmullrom', 0.3);

    /* ── Asphalt road surface — TubeGeometry ───────────────────────────── */
    const tubeSegments = 500;
    const trackRadius = 3.5; // half-width of the road
    const radialSegments = 8;

    const tubeGeo = new THREE.TubeGeometry(
      this.trackCurve,
      tubeSegments,
      trackRadius,
      radialSegments,
      true, // closed
    );

    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1e,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: false,
    });

    const trackMesh = new THREE.Mesh(tubeGeo, asphaltMat);
    trackMesh.receiveShadow = true;
    trackMesh.name = 'track_surface';
    this.scene.add(trackMesh);

    /* ── Centre line / track markings ───────────────────────────────────── */
    const linePoints = this.trackCurve.getPoints(tubeSegments);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.12,
    });
    const centreLine = new THREE.Line(lineGeo, lineMat);
    centreLine.position.y += 0.05; // barely above asphalt
    centreLine.name = 'track_centreline';
    this.scene.add(centreLine);

    /* ── Barriers / walls ──────────────────────────────────────────────── */
    this._buildBarriers(tubeSegments);

    /* ── Start / finish line marker ────────────────────────────────────── */
    this._buildStartFinish();
  }

  /**
   * Build barriers (thin wall meshes) on both sides of the track.
   * @param {number} segments
   * @private
   */
  _buildBarriers(segments) {
    const barrierHeight = 2.2;
    const barrierThickness = 0.35;
    const offset = 4.2; // distance from centre to barrier

    const barrierMat = new THREE.MeshStandardMaterial({
      color: 0x888899,
      roughness: 0.6,
      metalness: 0.3,
    });

    const pointCount = segments + 1;
    const frames = this.trackCurve.computeFrenetFrames(segments, true);

    for (const side of [-1, 1]) {
      const positions = [];
      const indices = [];
      const normals = [];

      for (let i = 0; i < pointCount; i++) {
        const t = i / segments;
        const pt = this.trackCurve.getPointAt(t);
        const normal = frames.normals[i];
        const binormal = frames.binormals[i];

        /* Offset point sideways (binormal is roughly the lateral direction) */
        const lateral = new THREE.Vector3()
          .copy(binormal)
          .multiplyScalar(offset * side);

        /* Bottom vertex */
        const base = new THREE.Vector3().copy(pt).add(lateral);
        positions.push(base.x, base.y, base.z);

        /* Top vertex */
        positions.push(base.x, base.y + barrierHeight, base.z);

        /* Surface normal — pointing away from track centre */
        const nDir = lateral.clone().normalize();
        normals.push(nDir.x, nDir.y, nDir.z);
        normals.push(nDir.x, nDir.y, nDir.z);
      }

      /* Faces — quad-strip between consecutive bottom/top pairs */
      for (let i = 0; i < pointCount - 1; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }

      const barrierGeo = new THREE.BufferGeometry();
      barrierGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      barrierGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      barrierGeo.setIndex(indices);

      const barrierMesh = new THREE.Mesh(barrierGeo, barrierMat.clone());
      barrierMesh.name = `barrier_${side === -1 ? 'left' : 'right'}`;
      barrierMesh.castShadow = true;
      barrierMesh.receiveShadow = true;
      this.scene.add(barrierMesh);
    }
  }

  /**
   * Build a start / finish line indicator.
   * @private
   */
  _buildStartFinish() {
    const startPt = this.trackCurve.getPointAt(0);
    const tangent = this.trackCurve.getTangentAt(0);

    /* Chequered-style line */
    const lineGeo = new THREE.PlaneGeometry(10, 1.5);
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const lineMesh = new THREE.Mesh(lineGeo, lineMat);
    lineMesh.position.copy(startPt);
    lineMesh.position.y += 0.1;

    /* Orient plane perpendicular to track direction */
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, tangent).normalize();
    lineMesh.lookAt(
      startPt.x + up.x,
      startPt.y + up.y,
      startPt.z + up.z,
    );
    lineMesh.rotation.x = -Math.PI / 2; // flat on the track
    lineMesh.name = 'start_finish_line';
    this.scene.add(lineMesh);
  }

  /**
   * Build the ground plane with a subtle grid.
   * @private
   */
  _buildGround() {
    /* Large dark plane */
    const groundGeo = new THREE.PlaneGeometry(500, 500);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x486440, // Nice neutral green grass
      roughness: 0.9,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -3;
    ground.receiveShadow = true;
    ground.name = 'ground_plane';
    this.scene.add(ground);

    /* Grid helper - soft grey grid */
    const grid = new THREE.GridHelper(500, 80, 0x6e8a60, 0x5e7a50);
    grid.position.y = -2.95;
    grid.material.transparent = true;
    grid.material.opacity = 0.4;
    grid.name = 'ground_grid';
    this.scene.add(grid);
  }

  /**
   * Handle window / container resize.
   * @private
   */
  _onResize() {
    if (!this._container || this._disposed) return;
    const w = this._container.clientWidth;
    const h = this._container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /**
   * Core render loop.
   * @private
   */
  _animate() {
    if (this._disposed) return;
    this._animFrameId = requestAnimationFrame(this._animate);

    const dt = this._clock.getDelta();

    /* Update orbit controls */
    this.controls.update();

    /* Invoke registered update callbacks */
    for (let i = 0; i < this._updateCallbacks.length; i++) {
      this._updateCallbacks[i](dt);
    }

    /* Render */
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Handle 'status:changed' EventBus event — tint ambient light.
   * @param {{ status: string }} data
   * @private
   */
  _onStatusChanged(data) {
    const status = (typeof data === 'string' ? data : data?.status ?? 'GREEN').toUpperCase();
    const col = STATUS_COLORS[status] ?? STATUS_COLORS.GREEN;

    /* Smoothly transition ambient color */
    const target = new THREE.Color(col);
    const current = this.ambientLight.color;
    current.lerp(target, 0.5); // snap halfway, rest will animate

    /* Also adjust background fog tint slightly */
    if (status === 'RED') {
      this.scene.background.set(0xf5d8d8); // Light red sky
      this.scene.fog.color.set(0xf5d8d8);
    } else if (status === 'YELLOW' || status === 'VSC' || status === 'SC') {
      this.scene.background.set(0xfaf0d8); // Light yellow sky
      this.scene.fog.color.set(0xfaf0d8);
    } else {
      this.scene.background.set(0xd0e4ff); // Normal daylight sky
      this.scene.fog.color.set(0xd0e4ff);
    }
  }
}

/** Singleton export */
export const trackScene = new TrackScene();
export default trackScene;
