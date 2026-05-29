/**
 * EventBus — Simple pub/sub event system for TrackSentinel component communication.
 * Singleton pattern: import { EventBus } from './EventBus.js';
 */
class EventBusClass {
  constructor() {
    this._listeners = {};
    this._onceListeners = {};
  }

  /**
   * Subscribe to an event.
   * @param {string} event - Event name
   * @param {Function} callback - Handler function
   * @returns {Function} Unsubscribe function
   */
  on(event, callback) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(callback);
    return () => this.off(event, callback);
  }

  /**
   * Subscribe to an event, auto-remove after first fire.
   * @param {string} event
   * @param {Function} callback
   */
  once(event, callback) {
    if (!this._onceListeners[event]) this._onceListeners[event] = [];
    this._onceListeners[event].push(callback);
  }

  /**
   * Unsubscribe from an event.
   * @param {string} event
   * @param {Function} callback
   */
  off(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event] = this._listeners[event].filter(cb => cb !== callback);
    }
  }

  /**
   * Emit an event with data.
   * @param {string} event
   * @param {*} data
   */
  emit(event, data) {
    if (this._listeners[event]) {
      this._listeners[event].forEach(cb => {
        try { cb(data); } catch (e) { console.error(`[EventBus] Error in ${event} handler:`, e); }
      });
    }
    if (this._onceListeners[event]) {
      this._onceListeners[event].forEach(cb => {
        try { cb(data); } catch (e) { console.error(`[EventBus] Error in once ${event} handler:`, e); }
      });
      this._onceListeners[event] = [];
    }
  }

  /**
   * Remove all listeners for an event, or all events if no event specified.
   * @param {string} [event]
   */
  clear(event) {
    if (event) {
      delete this._listeners[event];
      delete this._onceListeners[event];
    } else {
      this._listeners = {};
      this._onceListeners = {};
    }
  }
}

export const EventBus = new EventBusClass();
