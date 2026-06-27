/**
 * throttle — Limit function execution to at most once per interval
 *
 * CONCEPT: Closures
 * The returned function closes over lastRan — remembers when it last executed.
 *
 * DIFFERENCE FROM DEBOUNCE:
 *  - debounce: waits for calls to STOP, then fires once
 *  - throttle: fires at most once per interval WHILE calls are happening
 *
 * USE CASES:
 *  - Window resize handlers (layout recalculation)
 *  - Scroll event handlers
 *  - Mouse move tracking
 *
 * @param {Function} fn       - function to throttle
 * @param {number}   interval - minimum ms between calls
 * @returns {Function}
 *
 * EXAMPLE:
 *   const onResize = throttle(() => recalcLayout(), 100);
 *   window.addEventListener('resize', onResize);
 *   // recalcLayout() runs at most every 100ms even if resize fires 60fps
 */
function throttle(fn, interval = 100) {
  let lastRan = 0;        // closure: timestamp of last execution
  let timer   = null;     // closure: pending trailing call

  return function (...args) {
    const context = this;
    const now = Date.now();
    const remaining = interval - (now - lastRan);

    if (remaining <= 0) {
      // Enough time has passed — execute immediately
      clearTimeout(timer);
      timer = null;
      lastRan = now;
      fn.apply(context, args);
    } else {
      // Schedule a trailing call so the last event is always handled
      clearTimeout(timer);
      timer = setTimeout(function () {
        lastRan = Date.now();
        timer   = null;
        fn.apply(context, args);
      }, remaining);
    }
  };
}

// ─── INTERVIEW DEMO ─────────────────────────────────────────────────
// Attach throttled resize handler for window manager layout refresh
window.addEventListener('resize', throttle(function () {
  EventBus.emit('window:resized', {
    width:  window.innerWidth,
    height: window.innerHeight
  });
}, 150));
