/**
 * NotificationCenter — Async Toast System
 *
 * CONCEPTS COVERED:
 *  - Promises
 *  - Async/Await
 *  - Event Loop (setTimeout is macrotask; Promises are microtask)
 *  - Callbacks
 *  - Closures (queue & badge count in module scope)
 *  - Queue data structure
 */

const NotificationCenter = (function () {

  // Private state via closure
  const _container = () => document.getElementById('notification-container');
  const _badge     = () => document.getElementById('notif-badge');
  let   _count     = 0;           // total unread notifications
  const _queue     = [];          // pending notifications
  let   _processing = false;      // whether queue is being drained

  // ─── Public API ──────────────────────────────────────────────────

  /**
   * Show a notification toast
   * @param {string}  message
   * @param {string}  [type]     - 'info' | 'success' | 'error' | 'warning'
   * @param {string}  [title]
   * @param {number}  [duration] - ms before auto-dismiss
   * @returns {Promise<void>}    - resolves when toast is dismissed
   */
  function show(message, type = 'info', title = '', duration = 4000) {
    return new Promise((resolve) => {
      _queue.push({ message, type, title, duration, resolve });
      _updateBadge(++_count);

      // Start draining queue if not already
      if (!_processing) _drain();
    });
  }

  // Convenience methods — call/apply/bind concept:
  // These all call show() but with a pre-set type argument
  function success(msg, title = 'Success') {
    return show(msg, 'success', title);
  }

  function error(msg, title = 'Error') {
    return show(msg, 'error', title);
  }

  function warning(msg, title = 'Warning') {
    return show(msg, 'warning', title);
  }

  function info(msg, title = '') {
    return show(msg, 'info', title);
  }

  // ─── Queue Processing ─────────────────────────────────────────────
  async function _drain() {
    _processing = true;

    while (_queue.length > 0) {
      const notif = _queue.shift();
      await _showToast(notif); // await so toasts don't all appear at once
    }

    _processing = false;
  }

  /**
   * Shows one toast, returns Promise that resolves after dismiss
   * Demonstrates: async/await + Promise wrapping a setTimeout (event loop)
   */
  function _showToast({ message, type, title, duration, resolve }) {
    return new Promise((innerResolve) => {
      const toast = document.createElement('div');
      toast.className = `notification-toast type-${type}`;

      if (title) {
        toast.innerHTML = `
          <div class="notification-title">${title}</div>
          <div class="notification-body">${message}</div>
        `;
      } else {
        toast.innerHTML = `<div class="notification-body">${message}</div>`;
      }

      // Click to dismiss early
      toast.addEventListener('click', () => dismiss(toast, resolve, innerResolve));

      _container().appendChild(toast);

      // setTimeout is a macrotask — runs after current call stack + microtasks clear
      // This is a live demo of the Event Loop
      setTimeout(() => {
        dismiss(toast, resolve, innerResolve);
      }, duration);
    });
  }

  function dismiss(toast, outerResolve, innerResolve) {
    if (!toast.parentNode) return; // already removed

    toast.classList.add('fade-out');

    // After CSS transition completes (300ms), remove from DOM
    setTimeout(() => {
      toast.remove();
      outerResolve();
      innerResolve();
    }, 300);
  }

  // ─── Badge ───────────────────────────────────────────────────────
  function _updateBadge(n) {
    const badge = _badge();
    if (!badge) return;
    badge.textContent = n > 9 ? '9+' : n;
    badge.classList.toggle('hidden', n === 0);
  }

  function clearBadge() {
    _count = 0;
    _updateBadge(0);
  }

  // ─── EventBus Integration ─────────────────────────────────────────
  // Other modules fire 'notify' on EventBus; we listen here
  // This demonstrates the Observer pattern
  EventBus.on('notify', ({ message, type, title, duration } = {}) => {
    show(message, type, title, duration);
  });

  return { show, success, error, warning, info, clearBadge };

})();
