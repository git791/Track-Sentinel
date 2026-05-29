/**
 * constants.js — All constants for TrackSentinel AI
 */

/** F1 2024 Grid — 20 drivers with team data */
export const DRIVERS = [
  { code: 'VER', name: 'Max Verstappen', number: 1, team: 'Red Bull', color: '#3671C6' },
  { code: 'NOR', name: 'Lando Norris', number: 4, team: 'McLaren', color: '#FF8000' },
  { code: 'LEC', name: 'Charles Leclerc', number: 16, team: 'Ferrari', color: '#E80020' },
  { code: 'SAI', name: 'Carlos Sainz', number: 55, team: 'Ferrari', color: '#E80020' },
  { code: 'HAM', name: 'Lewis Hamilton', number: 44, team: 'Mercedes', color: '#27F4D2' },
  { code: 'RUS', name: 'George Russell', number: 63, team: 'Mercedes', color: '#27F4D2' },
  { code: 'PIA', name: 'Oscar Piastri', number: 81, team: 'McLaren', color: '#FF8000' },
  { code: 'ALO', name: 'Fernando Alonso', number: 14, team: 'Aston Martin', color: '#229971' },
  { code: 'STR', name: 'Lance Stroll', number: 18, team: 'Aston Martin', color: '#229971' },
  { code: 'GAS', name: 'Pierre Gasly', number: 10, team: 'Alpine', color: '#FF87BC' },
  { code: 'OCO', name: 'Esteban Ocon', number: 31, team: 'Alpine', color: '#FF87BC' },
  { code: 'TSU', name: 'Yuki Tsunoda', number: 22, team: 'RB', color: '#6692FF' },
  { code: 'RIC', name: 'Daniel Ricciardo', number: 3, team: 'RB', color: '#6692FF' },
  { code: 'BOT', name: 'Valtteri Bottas', number: 77, team: 'Kick Sauber', color: '#52E252' },
  { code: 'ZHO', name: 'Guanyu Zhou', number: 24, team: 'Kick Sauber', color: '#52E252' },
  { code: 'MAG', name: 'Kevin Magnussen', number: 20, team: 'Haas', color: '#B6BABD' },
  { code: 'HUL', name: 'Nico Hulkenberg', number: 27, team: 'Haas', color: '#B6BABD' },
  { code: 'ALB', name: 'Alexander Albon', number: 23, team: 'Williams', color: '#64C4FF' },
  { code: 'SAR', name: 'Logan Sargeant', number: 2, team: 'Williams', color: '#64C4FF' },
  { code: 'LAW', name: 'Liam Lawson', number: 40, team: 'RB', color: '#6692FF' },
];

/** Monaco GP Marshal Zones */
export const MARSHAL_ZONES = [
  { id: 1, name: 'Sainte Devote', shortName: 'STE DEV', turnNumber: 1, trackParam: 0.03 },
  { id: 2, name: 'Beau Rivage', shortName: 'BEAU RIV', turnNumber: 2, trackParam: 0.10 },
  { id: 3, name: 'Massenet', shortName: 'MASSENET', turnNumber: 3, trackParam: 0.17 },
  { id: 4, name: 'Casino', shortName: 'CASINO', turnNumber: 4, trackParam: 0.22 },
  { id: 5, name: 'Mirabeau', shortName: 'MIRABEAU', turnNumber: 5, trackParam: 0.28 },
  { id: 6, name: 'Grand Hotel Hairpin', shortName: 'HAIRPIN', turnNumber: 6, trackParam: 0.34 },
  { id: 7, name: 'Portier', shortName: 'PORTIER', turnNumber: 7, trackParam: 0.40 },
  { id: 8, name: 'Tunnel', shortName: 'TUNNEL', turnNumber: 8, trackParam: 0.50 },
  { id: 9, name: 'Nouvelle Chicane', shortName: 'NOUVELLE', turnNumber: 10, trackParam: 0.60 },
  { id: 10, name: 'Tabac', shortName: 'TABAC', turnNumber: 12, trackParam: 0.70 },
  { id: 11, name: 'Piscine', shortName: 'PISCINE', turnNumber: 14, trackParam: 0.80 },
  { id: 12, name: 'Rascasse', shortName: 'RASCASSE', turnNumber: 17, trackParam: 0.90 },
];

/** Incident types */
export const INCIDENT_TYPES = {
  CONTACT: { label: 'Contact', icon: '⚡', color: '#FFB020' },
  SPIN: { label: 'Spin', icon: '🔄', color: '#FFB020' },
  OFF_TRACK: { label: 'Off Track', icon: '↗️', color: '#FFB020' },
  BARRIER_IMPACT: { label: 'Barrier Impact', icon: '💥', color: '#DA1E28' },
  DEBRIS: { label: 'Debris on Track', icon: '⚠️', color: '#FF6B35' },
  MECHANICAL: { label: 'Mechanical Failure', icon: '🔧', color: '#FFB020' },
  FIRE: { label: 'Fire', icon: '🔥', color: '#DA1E28' },
  MULTI_CAR: { label: 'Multi-Car Incident', icon: '💥💥', color: '#DA1E28' },
  FLUID: { label: 'Fluid on Track', icon: '💧', color: '#FF6B35' },
};

/** Severity levels */
export const SEVERITY_LEVELS = {
  MINOR: { label: 'MINOR', color: '#FFB020', bgColor: 'rgba(255, 176, 32, 0.15)', textColor: '#FFB020' },
  HIGH: { label: 'HIGH', color: '#FF6B35', bgColor: 'rgba(255, 107, 53, 0.15)', textColor: '#FF6B35' },
  CRITICAL: { label: 'CRITICAL', color: '#DA1E28', bgColor: 'rgba(218, 30, 40, 0.15)', textColor: '#DA1E28' },
};

/** Response recommendations */
export const RESPONSES = {
  MONITOR: { label: 'Monitor', icon: '👁️', color: '#4589FF' },
  LOCAL_YELLOW: { label: 'Local Yellow', icon: '🟡', color: '#FFB020' },
  VSC: { label: 'Virtual Safety Car', icon: '🟡🏎️', color: '#FF6B35' },
  SC: { label: 'Safety Car', icon: '🟠🏎️', color: '#FF6B35' },
  RED_FLAG: { label: 'Red Flag', icon: '🔴', color: '#DA1E28' },
};

/** Track status */
export const TRACK_STATUS = {
  GREEN: { label: 'GREEN FLAG', color: '#24A148', bgColor: 'rgba(36, 161, 72, 0.2)' },
  YELLOW: { label: 'YELLOW FLAG', color: '#FFB020', bgColor: 'rgba(255, 176, 32, 0.2)' },
  VSC: { label: 'VIRTUAL SAFETY CAR', color: '#FF6B35', bgColor: 'rgba(255, 107, 53, 0.2)' },
  SC: { label: 'SAFETY CAR', color: '#FF6B35', bgColor: 'rgba(255, 107, 53, 0.2)' },
  RED: { label: 'RED FLAG', color: '#DA1E28', bgColor: 'rgba(218, 30, 40, 0.2)' },
};

/** Monaco track speed profiles (normalized position → typical speed km/h) */
export const MONACO_SPEED_PROFILE = [
  { pos: 0.00, speed: 280 }, // Start/Finish straight
  { pos: 0.03, speed: 110 }, // Sainte Devote braking
  { pos: 0.05, speed: 90 },  // Sainte Devote apex
  { pos: 0.10, speed: 270 }, // Beau Rivage uphill
  { pos: 0.15, speed: 260 }, // Massenet approach
  { pos: 0.17, speed: 160 }, // Massenet
  { pos: 0.22, speed: 170 }, // Casino Square
  { pos: 0.26, speed: 150 }, // Mirabeau approach
  { pos: 0.28, speed: 70 },  // Mirabeau
  { pos: 0.32, speed: 60 },  // Loews/Grand Hotel Hairpin approach
  { pos: 0.34, speed: 48 },  // Grand Hotel Hairpin — slowest point
  { pos: 0.38, speed: 120 }, // Portier approach
  { pos: 0.40, speed: 140 }, // Portier
  { pos: 0.45, speed: 260 }, // Tunnel entry
  { pos: 0.50, speed: 280 }, // Tunnel mid — fastest enclosed section
  { pos: 0.55, speed: 260 }, // Tunnel exit
  { pos: 0.58, speed: 120 }, // Nouvelle Chicane braking
  { pos: 0.60, speed: 80 },  // Nouvelle Chicane
  { pos: 0.65, speed: 200 }, // Tabac approach
  { pos: 0.70, speed: 170 }, // Tabac
  { pos: 0.75, speed: 230 }, // Piscine approach
  { pos: 0.78, speed: 120 }, // Piscine 1
  { pos: 0.80, speed: 110 }, // Piscine 2
  { pos: 0.85, speed: 200 }, // Rascasse approach
  { pos: 0.90, speed: 60 },  // Rascasse
  { pos: 0.93, speed: 70 },  // Anthony Noghes
  { pos: 0.97, speed: 180 }, // Pit straight approach
  { pos: 1.00, speed: 280 }, // Start/Finish
];

/** IBM-inspired color palette */
export const COLORS = {
  IBM_BLUE: '#0043CE',
  IBM_DARK: '#161616',
  IBM_LIGHT_BLUE: '#D0E2FF',
  IBM_MID: '#4589FF',
  ACCENT: '#FF6B35',
  DANGER: '#DA1E28',
  WARNING: '#FFB020',
  SUCCESS: '#24A148',
  SURFACE: '#0a0e1a',
  SURFACE_RAISED: '#141a2e',
  SURFACE_OVERLAY: '#1c2440',
  TEXT_PRIMARY: '#f4f4f4',
  TEXT_SECONDARY: '#a8a8a8',
  BORDER: 'rgba(69, 137, 255, 0.2)',
};

/** Race configuration */
export const RACE_CONFIG = {
  totalLaps: 78,       // Monaco GP
  trackLength: 3.337,  // km
  lapTimeAvg: 75,      // seconds (approx)
  autoIncidentInterval: 45000, // ms — auto-generate incident every 45s
  telemetryUpdateRate: 100,    // ms — telemetry refresh
  carCount: 20,
};
