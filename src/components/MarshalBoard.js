/**
 * MarshalBoard.js — Marshal Zone status board
 * Shows 12 Monaco GP marshal zones with real-time status
 */
import { EventBus } from '../utils/EventBus.js';
import { MARSHAL_ZONES } from '../utils/constants.js';

export class MarshalBoard {
  constructor() {
    this.gridEl = document.getElementById('marshal-zones-grid');
    this.zoneStatuses = {};
    MARSHAL_ZONES.forEach(z => this.zoneStatuses[z.id] = 'green');
  }

  init() {
    // Create zone cells
    MARSHAL_ZONES.forEach(zone => {
      const cell = document.createElement('div');
      cell.className = 'marshal-cell marshal-cell--green';
      cell.id = `marshal-zone-${zone.id}`;
      cell.innerHTML = `
        <span class="marshal-cell__zone">Z${zone.id}</span>
        <span class="marshal-cell__name">${zone.shortName}</span>
        <span class="marshal-cell__status"></span>
      `;
      cell.addEventListener('click', () => {
        EventBus.emit('zone:selected', zone);
      });
      this.gridEl.appendChild(cell);
    });

    // Listen for zone status changes
    EventBus.on('marshal:zone-status', ({ zoneId, status }) => {
      this.setZoneStatus(zoneId, status);
    });

    // When incident is classified, update the affected zone
    EventBus.on('incident:classified', (data) => {
      if (data.marshalZone) {
        const status = data.severity === 'CRITICAL' ? 'red'
          : data.severity === 'HIGH' ? 'red'
          : 'yellow';
        this.setZoneStatus(data.marshalZone, status);
      }
    });

    // Clear zone when incident cleared
    EventBus.on('incident:cleared', (id) => {
      // Reset all zones to green (simplified)
      MARSHAL_ZONES.forEach(z => this.setZoneStatus(z.id, 'green'));
    });
  }

  setZoneStatus(zoneId, status) {
    this.zoneStatuses[zoneId] = status;
    const cell = document.getElementById(`marshal-zone-${zoneId}`);
    if (!cell) return;

    cell.className = `marshal-cell marshal-cell--${status}`;
  }

  getZoneStatus(zoneId) {
    return this.zoneStatuses[zoneId] || 'green';
  }
}
