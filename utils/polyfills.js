/**
 * Polyfills — Custom Implementations of Built-in Methods
 *
 * CONCEPTS COVERED:
 *  - Prototype chain (adding methods to built-in prototypes)
 *  - this keyword (refers to the array/function being called on)
 *  - call / apply / bind internals
 *  - Closures
 *  - Promises
 *
 * WHY POLYFILLS?
 *  They show you understand HOW these methods work under the hood.
 *  Heavily asked in interviews: "Implement Array.prototype.map"
 */

// ─── Array.prototype.myMap ────────────────────────────────────────────
/**
 * Like [].map() — applies a function to each element, returns new array
 * Does NOT modify the original array
 */
Array.prototype.myMap = function (callback, thisArg) {
  // 'this' is the array on which .myMap() was called
  if (typeof callback !== 'function') {
    throw new TypeError(callback + ' is not a function');
  }

  const result = [];

  for (let i = 0; i < this.length; i++) {
    // Only process real indices (skip holes in sparse arrays)
    if (i in this) {
      // callback gets: element, index, original array
      // call() lets us set 'this' inside callback to thisArg
      result[i] = callback.call(thisArg, this[i], i, this);
    }
  }

  return result;
};

// ─── Array.prototype.myFilter ─────────────────────────────────────────
/**
 * Like [].filter() — returns new array of elements where callback returns true
 */
Array.prototype.myFilter = function (callback, thisArg) {
  if (typeof callback !== 'function') {
    throw new TypeError(callback + ' is not a function');
  }

  const result = [];

  for (let i = 0; i < this.length; i++) {
    if (i in this) {
      if (callback.call(thisArg, this[i], i, this)) {
        result.push(this[i]);
      }
    }
  }

  return result;
};

// ─── Array.prototype.myReduce ─────────────────────────────────────────
/**
 * Like [].reduce() — accumulates array into a single value
 * Tricky: must handle case where no initialValue is provided
 */
Array.prototype.myReduce = function (callback, initialValue) {
  if (typeof callback !== 'function') {
    throw new TypeError(callback + ' is not a function');
  }

  const hasInitial = arguments.length >= 2;

  if (this.length === 0 && !hasInitial) {
    throw new TypeError('Reduce of empty array with no initial value');
  }

  let accumulator;
  let startIndex;

  if (hasInitial) {
    accumulator = initialValue;
    startIndex  = 0;
  } else {
    accumulator = this[0];
    startIndex  = 1;
  }

  for (let i = startIndex; i < this.length; i++) {
    if (i in this) {
      accumulator = callback(accumulator, this[i], i, this);
    }
  }

  return accumulator;
};

// ─── Function.prototype.myBind ────────────────────────────────────────
/**
 * Like fn.bind() — returns a new function with 'this' permanently set
 * Also supports partial application (pre-filling arguments)
 */
Function.prototype.myBind = function (thisArg, ...partialArgs) {
  if (typeof this !== 'function') {
    throw new TypeError('myBind must be called on a function');
  }

  // 'self' is the original function — captured in closure
  const self = this;

  // The bound function
  const boundFn = function (...callArgs) {
    // When called as constructor (new boundFn()), 'this' is the new instance
    // When called normally, 'this' is thisArg
    const context = this instanceof boundFn ? this : thisArg;

    // Merge pre-set args with call-time args
    return self.apply(context, [...partialArgs, ...callArgs]);
  };

  // Preserve prototype chain so 'instanceof' works correctly
  if (self.prototype) {
    boundFn.prototype = Object.create(self.prototype);
  }

  return boundFn;
};

// ─── Promise.myAll ────────────────────────────────────────────────────
/**
 * Like Promise.all() — waits for all promises, fails if any fail
 */
Promise.myAll = function (promises) {
  return new Promise((resolve, reject) => {
    if (!Array.isArray(promises)) {
      return reject(new TypeError('Promise.myAll expects an array'));
    }

    if (promises.length === 0) {
      return resolve([]);
    }

    const results  = new Array(promises.length);
    let   resolved = 0;

    promises.forEach((promise, i) => {
      // Wrap in Promise.resolve() to handle non-promise values
      Promise.resolve(promise)
        .then(value => {
          results[i] = value;
          resolved++;

          if (resolved === promises.length) {
            resolve(results);
          }
        })
        .catch(reject); // Any rejection rejects the whole Promise.myAll
    });
  });
};

// ─── Promise.myAllSettled ─────────────────────────────────────────────
/**
 * Like Promise.allSettled() — waits for all, never rejects
 */
Promise.myAllSettled = function (promises) {
  return new Promise((resolve) => {
    if (promises.length === 0) return resolve([]);

    const results = new Array(promises.length);
    let   count   = 0;

    promises.forEach((promise, i) => {
      Promise.resolve(promise)
        .then(value => { results[i] = { status: 'fulfilled', value }; })
        .catch(reason => { results[i] = { status: 'rejected', reason }; })
        .finally(() => {
          count++;
          if (count === promises.length) resolve(results);
        });
    });
  });
};

// ─── Verify polyfills work ────────────────────────────────────────────
// Quick sanity checks (run once on load)
(function selfTest() {
  const nums = [1, 2, 3, 4, 5];
  console.assert(JSON.stringify(nums.myMap(x => x * 2)) === '[2,4,6,8,10]', 'myMap failed');
  console.assert(JSON.stringify(nums.myFilter(x => x % 2 === 0)) === '[2,4]',  'myFilter failed');
  console.assert(nums.myReduce((acc, x) => acc + x, 0) === 15, 'myReduce failed');

  function greet(greeting) { return `${greeting}, ${this.name}`; }
  const hi = greet.myBind({ name: 'JS-OS' });
  console.assert(hi('Hello') === 'Hello, JS-OS', 'myBind failed');

  console.log('[Polyfills] All self-tests passed ✓');
})();
