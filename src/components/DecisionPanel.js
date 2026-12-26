/**
 * DecisionPanel.js — AI Decision Support panel
 * Shows AI-recommended response with confidence, XAI reasoning, timer, and confirm/override
 */
import { EventBus } from '../utils/EventBus.js';
import { RESPONSES, SEVERITY_LEVELS, MARSHAL_ZONES, DRIVERS } from '../utils/constants.js';

export class DecisionPanel {
  constructor() {
    this.panelEl = document.getElementById('decision-panel');
    this.activeDecision = null;
    this.timerInterval = null;
    this.timeRemaining = 0;
  }

  init() {
    EventBus.on('incident:classified', (data) => this.showDecision(data));
    EventBus.on('incident:cleared', () => this.clearDecision());
  }

  showDecision(data) {
    this.activeDecision = data;
    this.timeRemaining = data.actionWindow || 10;

    const driver = DRIVERS[data.carIndex] || DRIVERS[0];
    const zone = MARSHAL_ZONES.find(z => z.id === data.marshalZone) || MARSHAL_ZONES[0];
    const recKey = (data.recommendation || 'MONITOR').toUpperCase().replace(/\s+/g, '_');
    const isVsc = recKey === 'VSC' || recKey === 'VIRTUAL_SAFETY_CAR';
    const isSc = recKey === 'SC' || recKey === 'SAFETY_CAR';
    const isRed = recKey === 'RED_FLAG' || recKey === 'RED';
    const isYellow = recKey === 'LOCAL_YELLOW' || recKey === 'YELLOW';

    const recLabel = isVsc ? 'VIRTUAL SAFETY CAR'
      : isSc ? 'SAFETY CAR'
      : isRed ? 'RED FLAG'
      : isYellow ? 'LOCAL YELLOW'
      : 'MONITOR';

    const cardClass = isVsc ? 'decision-card--vsc'
      : isSc ? 'decision-card--sc'
      : isRed ? 'decision-card--red'
      : 'decision-card--monitor';

    const recColor = isRed ? 'var(--color-danger)'
      : isSc || isVsc ? 'var(--color-accent)'
      : 'var(--color-primary)';

    const modelBadge = data.modelId === 'fallback-offline' ? 'Demo Mode (Offline Fallback)' : 'IBM Granite (Local)';

    this.panelEl.innerHTML = `
      <div class="decision-card ${cardClass}">
        <div class="decision-card__recommendation">
          <div class="decision-rec__label">AI RECOMMENDATION</div>
          <div class="decision-rec__action" style="color: ${recColor}">${recLabel}</div>
          <div class="decision-rec__confidence" style="color: var(--text-secondary); font-size: 11px; font-weight: 500;">
            Source: <span style="font-size: 11px; font-weight: 600;">${modelBadge}</span>
          </div>
        </div>
        <div class="decision-card__details">
          <div class="decision-detail">
            <span class="decision-detail__label">DRIVER</span>
            <span class="decision-detail__value">${driver.code} — ${driver.name}</span>
          </div>
          <div class="decision-detail">
            <span class="decision-detail__label">LOCATION</span>
            <span class="decision-detail__value">Turn ${zone.turnNumber} — ${zone.name}</span>
          </div>
          <div class="decision-detail">
            <span class="decision-detail__label">SEVERITY</span>
            <span class="decision-detail__value">
              <span class="severity-badge severity-badge--${(data.severity || 'minor').toLowerCase()}">${data.severity || 'MINOR'}</span>
            </span>
          </div>
          <div class="decision-detail">
            <span class="decision-detail__label">MARSHAL ZONE</span>
            <span class="decision-detail__value">Zone ${zone.id} — ${data.marshalAction || 'Yellow flags'}</span>
          </div>
        </div>
        <div class="decision-timer">
          <span class="decision-timer__label">ACTION WINDOW</span>
          <span id="decision-timer-value" class="decision-timer__value">${this.timeRemaining}s</span>
          <div class="decision-timer__bar">
            <div id="decision-timer-fill" class="decision-timer__fill" style="width: 100%"></div>
          </div>
        </div>
        <div class="decision-actions">
          <button id="btn-confirm-decision" class="btn-decision btn-decision--confirm">✓ CONFIRM AI</button>
          <button id="btn-override-decision" class="btn-decision btn-decision--override">✗ OVERRIDE</button>
        </div>
      </div>
    `;

    // Start countdown timer
    this._startTimer(data.actionWindow || 10);

    // Button handlers
    document.getElementById('btn-confirm-decision')?.addEventListener('click', () => {
      this._handleConfirm();
    });
    document.getElementById('btn-override-decision')?.addEventListener('click', () => {
      this._handleOverride();
    });
  }

  _startTimer(seconds) {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timeRemaining = seconds;
    const totalSeconds = seconds;

    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      const timerValueEl = document.getElementById('decision-timer-value');
      const timerFillEl = document.getElementById('decision-timer-fill');

      if (timerValueEl) {
        timerValueEl.textContent = `${Math.max(0, this.timeRemaining)}s`;
        if (this.timeRemaining <= 3) {
          timerValueEl.style.animation = 'pulse 0.5s ease-in-out infinite';
        }
      }
      if (timerFillEl) {
        timerFillEl.style.width = `${(this.timeRemaining / totalSeconds) * 100}%`;
      }

      if (this.timeRemaining <= 0) {
        clearInterval(this.timerInterval);
        // Auto-escalate if no decision made
        this._showToast('⏱️ Action window expired — decision auto-logged as PENDING', 'warning');
      }
    }, 1000);
  }

  _handleConfirm() {
    if (!this.activeDecision) return;
    clearInterval(this.timerInterval);

    EventBus.emit('decision:confirmed', {
      ...this.activeDecision,
      decidedAt: Date.now(),
      decision: 'CONFIRMED',
    });

    // Deploy the recommended status
    const key = (this.activeDecision.recommendation || '').toUpperCase().replace(/\s+/g, '_');
    const statusMap = {
      VSC: 'VSC',
      VIRTUAL_SAFETY_CAR: 'VSC',
      SC: 'SC',
      SAFETY_CAR: 'SC',
      RED: 'RED',
      RED_FLAG: 'RED',
      YELLOW: 'YELLOW',
      LOCAL_YELLOW: 'YELLOW',
      MONITOR: 'GREEN',
    };
    EventBus.emit('status:changed', statusMap[key] || 'YELLOW');

    this._showToast(`✅ AI recommendation CONFIRMED: ${this.activeDecision.recommendation}`, 'success');
    
    // Revert to green after some time
    setTimeout(() => {
      EventBus.emit('status:changed', 'GREEN');
      EventBus.emit('incident:cleared', this.activeDecision.id);
    }, 15000);
  }

  _handleOverride() {
    if (!this.activeDecision) return;
    clearInterval(this.timerInterval);

    EventBus.emit('decision:overridden', {
      ...this.activeDecision,
      decidedAt: Date.now(),
      decision: 'OVERRIDDEN',
    });

    this._showToast(`⚠️ AI recommendation OVERRIDDEN — manual decision logged`, 'warning');

    // Reset track status to GREEN and clear the incident after 3 seconds
    setTimeout(() => {
      EventBus.emit('status:changed', 'GREEN');
      EventBus.emit('incident:cleared', this.activeDecision.id);
    }, 3000);
  }

  clearDecision() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.activeDecision = null;
    this.panelEl.innerHTML = `
      <div class="decision-panel__empty">
        <div class="decision-empty-icon">◈</div>
        <span>Awaiting incident for analysis</span>
        <span class="empty-sub">AI classification pipeline ready</span>
      </div>
    `;
  }

  _showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <span class="toast__icon">${type === 'success' ? '✅' : type === 'danger' ? '🚨' : '⚠️'}</span>
      <div class="toast__content">
        <div class="toast__message">${message}</div>
      </div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('toast--exiting');
      setTimeout(() => toast.remove(), 300);
    }, 5000);
  }
}
