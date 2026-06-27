/**
 * EventBus — Global Pub/Sub System
 *
 * CONCEPTS COVERED:
 *  - Closures (listeners kept in private _events object)
 *  - IIFE (immediately invoked to return singleton)
 *  - Prototype / OOP
 *  - this keyword
 *  - Higher-order functions (on/emit accept functions)
 */

const EventBus = (function () {

  // Private state via closure — nothing outside can touch _events
  const _events = {};

  return {

    /**
     * Subscribe to an event
     * @param {string} event - event name
     * @param {Function} callback - function to call when event fires
     * @returns {Function} unsubscribe function
     */
    on(event, callback) {
      if (!_events[event]) {
        _events[event] = [];
      }
      _events[event].push(callback);

      // Return an unsubscribe function (closure over event & callback)
      return () => this.off(event, callback);
    },

    /**
     * Emit an event — calls all listeners with given data
     * @param {string} event
     * @param {*} data
     */
    emit(event, data) {
      if (!_events[event]) return;

      // Slice creates a copy so listeners added during emit don't run this cycle
      _events[event].slice().forEach(function (cb) {
        try {
          cb(data);
        } catch (err) {
          console.error(`[EventBus] Error in listener for "${event}":`, err);
        }
      });
    },

    /**
     * Subscribe to an event only once
     */
    once(event, callback) {
      const unsubscribe = this.on(event, (data) => {
        callback(data);
        unsubscribe();
      });
    },

    /**
     * Remove a specific listener
     */
    off(event, callback) {
      if (!_events[event]) return;
      _events[event] = _events[event].filter(cb => cb !== callback);
    },

    /**
     * Remove ALL listeners for an event
     */
    clear(event) {
      delete _events[event];
    },

    /**
     * Debug: list all active event names
     */
    list() {
      return Object.keys(_events);
    }

  };

})();
