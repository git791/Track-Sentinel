/**
 * DocumentQuery.js — FIA Document Intelligence panel (simulated Docling)
 * Natural language query interface for FIA regulations and precedents
 */
import { EventBus } from '../utils/EventBus.js';

export class DocumentQuery {
  constructor() {
    this.inputEl = document.getElementById('doc-query-input');
    this.btnEl = document.getElementById('doc-query-btn');
    this.resultsEl = document.getElementById('doc-query-results');
    this.documentStore = null;
  }

  init(documentStore) {
    this.documentStore = documentStore;

    this.btnEl.addEventListener('click', () => this._search());
    this.inputEl.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this._search();
    });

    // Auto-query when incident is selected
    EventBus.on('incident:classified', (data) => {
      // Auto-populate a relevant query
      const autoQuery = data.type === 'BARRIER_IMPACT' ? 'safety car barrier impact'
        : data.type === 'FIRE' ? 'fire safety procedures'
        : data.type === 'DEBRIS' ? 'debris on track yellow flag'
        : data.type === 'MULTI_CAR' ? 'multi car incident red flag'
        : 'incident safety response';
      this.inputEl.value = autoQuery;
      this._search();
    });
  }

  async _search() {
    const query = this.inputEl.value.trim();
    if (!query) return;

    // Show loading
    this.resultsEl.innerHTML = `
      <div style="text-align: center; padding: var(--space-lg); color: var(--text-tertiary);">
        <div class="loading-spinner" style="margin: 0 auto var(--space-sm);"></div>
        <span style="font-family: var(--font-mono); font-size: var(--text-xs);">Querying IBM Docling + FAISS...</span>
      </div>
    `;

    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const resp = await fetch(`${apiUrl}/api/documents/query?q=${encodeURIComponent(query)}&top_k=5`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (Array.isArray(data.results) && data.results.length > 0) {
        this._renderDoclingResults(data.results);
        return;
      }
    } catch (err) {
      // Backend offline — fall back to built-in DocumentStore
    }

    if (this.documentStore) {
      const results = this.documentStore.query(query);
      this._renderResults(results);
    }
  }

  _renderDoclingResults(results) {
    this.resultsEl.innerHTML = '';
    results.slice(0, 5).forEach((item, i) => {
      const el = document.createElement('div');
      el.className = 'doc-result';
      el.style.animationDelay = `${i * 0.1}s`;

      const distance = typeof item.score === 'number' ? `Distance: ${item.score.toFixed(3)}` : '';
      el.innerHTML = `
        <div class="doc-result__type">DOCLING + FAISS</div>
        <div class="doc-result__title">${item.source || 'FIA Document'}</div>
        <div class="doc-result__text">${item.content || ''}</div>
        <div class="doc-result__meta">${distance}</div>
      `;
      this.resultsEl.appendChild(el);
    });
  }

  _renderResults(results) {
    if (!results || results.length === 0) {
      this.resultsEl.innerHTML = `
        <div style="text-align: center; padding: var(--space-lg); color: var(--text-tertiary); font-size: var(--text-sm);">
          No matching documents found.
        </div>
      `;
      return;
    }

    this.resultsEl.innerHTML = '';
    results.slice(0, 5).forEach((item, i) => {
      const { document: doc, score } = item;
      const el = document.createElement('div');
      el.className = 'doc-result';
      el.style.animationDelay = `${i * 0.1}s`;

      const typeLabel = doc.type === 'regulation' ? 'FIA REGULATION' 
        : doc.type === 'historical_incident' ? 'HISTORICAL INCIDENT'
        : 'DOCUMENT';

      const title = doc.type === 'historical_incident' 
        ? `${doc.year} ${doc.grandPrix} — ${doc.driversInvolved?.join(', ') || ''}` 
        : doc.title || 'Untitled';

      const text = doc.summary || doc.description || '';
      const source = doc.article || doc.track || '';

      el.innerHTML = `
        <div class="doc-result__type">${typeLabel}</div>
        <div class="doc-result__title">${title}</div>
        <div class="doc-result__text">${text}</div>
        <div class="doc-result__meta">${source} • Relevance: ${(score * 100).toFixed(0)}%</div>
      `;

      this.resultsEl.appendChild(el);
    });
  }
}
