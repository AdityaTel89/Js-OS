/**
 * ThemeEngine — Dark/Light Mode with Observer Pattern
 *
 * CONCEPTS COVERED:
 *  - Observer Pattern (subscribers notified on theme change)
 *  - Closures (_observers and _current are private)
 *  - EventBus integration
 *  - localStorage persistence
 */

const ThemeEngine = (function () {

  // Private state — closure
  const _observers = [];    // array of functions to call on change
  let   _current   = 'dark';

  const THEMES = ['dark', 'light'];

  // ─── Core ─────────────────────────────────────────────────────────

  function set(theme) {
    if (!THEMES.includes(theme)) return;

    _current = theme;
    document.body.className = theme === 'light' ? 'theme-light' : '';

    // Update theme toggle button icon
    const btn = document.getElementById('theme-btn');
    if (btn) btn.textContent = theme === 'light' ? '☀️' : '🌙';

    // Persist
    DB.settings.set('theme', theme);

    // Notify all observers (Observer Pattern)
    _observers.forEach(fn => {
      try { fn(theme); } catch (e) { console.error('[ThemeEngine] Observer error:', e); }
    });

    // Broadcast via EventBus (decoupled notification)
    EventBus.emit('theme:changed', theme);
  }

  function toggle() {
    set(_current === 'dark' ? 'light' : 'dark');
  }

  function get() {
    return _current;
  }

  // ─── Observer API ─────────────────────────────────────────────────

  /**
   * Subscribe to theme changes
   * @param {Function} fn - called with new theme name
   * @returns {Function} unsubscribe function (closure)
   */
  function subscribe(fn) {
    _observers.push(fn);
    fn(_current); // call immediately with current theme

    // Return unsubscribe fn — closure over fn reference
    return () => {
      const i = _observers.indexOf(fn);
      if (i > -1) _observers.splice(i, 1);
    };
  }

  // ─── Init ─────────────────────────────────────────────────────────

  async function init() {
    // Restore saved theme or use system preference
    const saved = await DB.settings.get('theme');

    if (saved) {
      set(saved);
    } else {
      // Check OS preference via matchMedia
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      set(prefersDark ? 'dark' : 'light');
    }

    // Listen for OS theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      // Only auto-switch if user hasn't manually set a preference
      DB.settings.get('theme').then(saved => {
        if (!saved) set(e.matches ? 'dark' : 'light');
      });
    });
  }

  return { set, toggle, get, subscribe, init };

})();
