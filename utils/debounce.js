/**
 * debounce — Delay function execution until after user stops triggering it
 *
 * CONCEPT: Closures
 * The returned function "closes over" the timer variable.
 * Each call to debounce() creates a NEW closure with its own private timer.
 *
 * USE CASE: Search bars — don't fire API on every keystroke, wait for pause
 *
 * @param {Function} fn    - function to debounce
 * @param {number}   delay - ms to wait after last call
 * @returns {Function}     - debounced wrapper function
 *
 * EXAMPLE:
 *   const search = debounce((query) => api.search(query), 300);
 *   input.addEventListener('input', () => search(input.value));
 *   // search() only fires 300ms after user stops typing
 */
function debounce(fn, delay = 300) {
  let timer = null;   // <-- this is the CLOSURE variable

  return function (...args) {
    // 'this' is preserved because we use a regular function, not an arrow fn
    const context = this;

    // Cancel any pending execution
    clearTimeout(timer);

    // Schedule new execution after delay
    timer = setTimeout(function () {
      fn.apply(context, args);  // apply() to preserve this and spread args
      timer = null;
    }, delay);
  };
}

/**
 * debounceImmediate — fires immediately on first call, then debounces
 * Good for: saving on first edit, then waiting before saving again
 */
function debounceImmediate(fn, delay = 300) {
  let timer = null;
  let called = false;

  return function (...args) {
    const context = this;

    if (!called) {
      called = true;
      fn.apply(context, args);
    }

    clearTimeout(timer);
    timer = setTimeout(function () {
      called = false;
    }, delay);
  };
}
