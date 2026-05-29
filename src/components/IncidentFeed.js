/**
 * IncidentFeed.js — Live scrolling incident feed
 * Shows detected incidents with severity badges, timestamps, and details
 */
import { EventBus } from '../utils/EventBus.js';
import { DRIVERS, MARSHAL_ZONES, INCIDENT_TYPES, SEVERITY_LEVELS } from '../utils/constants.js';

export class IncidentFeed {
  constructor() {
    this.incidents = [];
    this.feedEl = document.getElementById('incident-feed');
    this.countEl = document.getElementById('incident-count');
    this.selectedIncidentId = null;
  }

  init() {
    EventBus.on('incident:classified', (data) => this.addIncident(data));
    EventBus.on('incident:cleared', (id) => this.removeIncident(id));
  }

  addIncident(data) {
    const incident = {
      id: data.id || `inc-${Date.now()}`,
      ...data,
      timestamp: data.timestamp || Date.now(),
    };
    this.incidents.unshift(incident);

    // Update counter
    this.countEl.textContent = this.incidents.length;

    // Clear empty state
    const emptyEl = this.feedEl.querySelector('.incident-feed__empty');
    if (emptyEl) emptyEl.remove();

    // Create card
    const card = this._createCard(incident);
    this.feedEl.prepend(card);

    // Auto-select latest incident
    this.selectIncident(incident.id);

    // Limit to 20 visible
    while (this.feedEl.children.length > 20) {
      this.feedEl.removeChild(this.feedEl.lastChild);
    }
  }

  removeIncident(id) {
    this.incidents = this.incidents.filter(i => i.id !== id);
    const card = this.feedEl.querySelector(`[data-incident-id="${id}"]`);
    if (card) {
      card.style.animation = 'slide-out-right 0.3s ease-in both';
      setTimeout(() => card.remove(), 300);
    }
    this.countEl.textContent = this.incidents.length;
  }

  selectIncident(id) {
    // Deselect previous
    this.feedEl.querySelectorAll('.incident-card').forEach(c => c.classList.remove('incident-card--selected'));

    const card = this.feedEl.querySelector(`[data-incident-id="${id}"]`);
    if (card) card.classList.add('incident-card--selected');

    this.selectedIncidentId = id;
    const incident = this.incidents.find(i => i.id === id);
    if (incident) {
      EventBus.emit('incident:selected', incident);
    }
  }

  _createCard(incident) {
    const card = document.createElement('div');
    const severityKey = (incident.severity || 'MINOR').toLowerCase();
    card.className = `incident-card incident-card--${severityKey}`;
    card.dataset.incidentId = incident.id;

    const driver = DRIVERS[incident.carIndex] || DRIVERS[0];
    const zone = MARSHAL_ZONES.find(z => z.id === incident.marshalZone) || MARSHAL_ZONES[0];
    const incidentType = INCIDENT_TYPES[incident.type] || INCIDENT_TYPES.CONTACT;
    const severity = SEVERITY_LEVELS[incident.severity] || SEVERITY_LEVELS.MINOR;
    const timeStr = new Date(incident.timestamp).toLocaleTimeString('en-US', { hour12: false });

    card.innerHTML = `
      <div class="incident-card__header">
        <div class="incident-card__type">
          <span class="incident-card__icon">${incidentType.icon}</span>
          <span class="incident-card__label">${incidentType.label.toUpperCase()}</span>
        </div>
        <span class="incident-card__time">${timeStr}</span>
      </div>
      <div class="incident-card__body">
        <div class="incident-card__driver">
          <span class="driver-dot" style="background:${driver.color}"></span>
          <span class="driver-code">${driver.code}</span>
        </div>
        <span class="incident-card__location">T${zone.turnNumber} — ${zone.name}</span>
      </div>
      <div class="incident-card__footer">
        <span class="severity-badge severity-badge--${severityKey}">${severity.label}</span>
        <div class="confidence-meter">
          <div class="confidence-bar">
            <div class="confidence-bar__fill" style="width:${(incident.confidence || 0.85) * 100}%"></div>
          </div>
          <span class="confidence-value">${((incident.confidence || 0.85) * 100).toFixed(1)}%</span>
        </div>
      </div>
    `;

    card.addEventListener('click', () => this.selectIncident(incident.id));

    return card;
  }
}
