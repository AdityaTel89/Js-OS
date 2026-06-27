/**
 * WindowManager — OS Window System
 *
 * CONCEPTS COVERED:
 *  - Classes & OOP
 *  - Closures (drag state kept in createWindow scope)
 *  - Event Delegation (one listener on container handles all windows)
 *  - this binding (arrow functions vs regular functions)
 *  - DOM manipulation
 *  - z-index management
 */

class WindowManager {

  constructor() {
    this.container   = document.getElementById('window-container');
    this.windows     = {};          // id -> { el, state, config }
    this._zCounter   = 100;        // monotonically increasing z-index
    this._nextId     = 1;

    this._setupDelegation();
  }

  // ─── Event Delegation ───────────────────────────────────────────
  // ONE listener on the container handles ALL window button clicks.
  // This is event delegation — efficient O(1) instead of O(n) listeners.
  _setupDelegation() {
    this.container.addEventListener('click', (e) => {
      const btn = e.target.closest('.win-btn');
      if (!btn) return;

      const win = btn.closest('.window');
      if (!win) return;

      const id = win.dataset.windowId;

      if (btn.classList.contains('close'))    this.close(id);
      if (btn.classList.contains('minimize')) this.minimize(id);
      if (btn.classList.contains('maximize')) this.maximize(id);
    });

    // Bring window to front when clicked
    this.container.addEventListener('mousedown', (e) => {
      const win = e.target.closest('.window');
      if (win) this._bringToFront(win.dataset.windowId);
    });
  }

  // ─── Open ────────────────────────────────────────────────────────
  /**
   * Open a new window
   * @param {Object} config
   * @param {string} config.title
   * @param {string} config.icon
   * @param {string} config.content  - HTML string
   * @param {number} [config.width]
   * @param {number} [config.height]
   * @param {number} [config.x]
   * @param {number} [config.y]
   * @param {string} [config.id]     - provide to reuse existing window
   */
  open(config) {
    // If a window with this id already exists, just restore + focus it
    if (config.id && this.windows[config.id]) {
      const entry = this.windows[config.id];
      entry.el.classList.remove('minimized');
      this._bringToFront(config.id);
      EventBus.emit('window:focused', config.id);
      return config.id;
    }

    const id = config.id || `win_${this._nextId++}`;
    const width  = config.width  || 600;
    const height = config.height || 420;

    // Center on screen with slight cascade offset
    const offset = Object.keys(this.windows).length * 22;
    const x = config.x ?? Math.max(0, (window.innerWidth  - width)  / 2 + offset);
    const y = config.y ?? Math.max(0, (window.innerHeight - height - 48) / 2 + offset);

    const el = this._buildDOM(id, config, width, height, x, y);
    this.container.appendChild(el);

    this.windows[id] = {
      el,
      config,
      state: { minimized: false, maximized: false, x, y, width, height }
    };

    this._attachDrag(el, id);
    this._attachResize(el, id);
    this._bringToFront(id);

    // Add taskbar button
    EventBus.emit('window:opened', { id, title: config.title, icon: config.icon });

    return id;
  }

  // ─── Build DOM ───────────────────────────────────────────────────
  _buildDOM(id, config, width, height, x, y) {
    const el = document.createElement('div');
    el.className = 'window';
    el.dataset.windowId = id;
    el.style.cssText = `
      width:${width}px; height:${height}px;
      left:${x}px; top:${y}px;
    `;

    el.innerHTML = `
      <div class="window-titlebar">
        <div class="window-controls">
          <button class="win-btn close"    title="Close">✕</button>
          <button class="win-btn minimize" title="Minimize">−</button>
          <button class="win-btn maximize" title="Maximize">⤢</button>
        </div>
        <span class="window-icon">${config.icon || '🪟'}</span>
        <span class="window-title">${config.title || 'Window'}</span>
      </div>
      <div class="window-body">
        ${config.content || ''}
      </div>
      <div class="resize-handle se" data-dir="se"></div>
      <div class="resize-handle e"  data-dir="e"></div>
      <div class="resize-handle s"  data-dir="s"></div>
    `;

    return el;
  }

  // ─── Drag ────────────────────────────────────────────────────────
  _attachDrag(el, id) {
    const titlebar = el.querySelector('.window-titlebar');
    let isDragging = false;
    let startMouseX, startMouseY, startWinX, startWinY;

    // Closure: startMouseX/Y and startWinX/Y are captured per-drag
    titlebar.addEventListener('mousedown', (e) => {
      // Don't drag when clicking buttons
      if (e.target.closest('.win-btn')) return;

      const entry = this.windows[id];
      if (entry.state.maximized) return;

      isDragging  = true;
      startMouseX = e.clientX;
      startMouseY = e.clientY;
      startWinX   = parseInt(el.style.left);
      startWinY   = parseInt(el.style.top);

      el.style.transition = 'none';
      document.body.style.cursor = 'grabbing';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;

      const dx = e.clientX - startMouseX;
      const dy = e.clientY - startMouseY;

      // Keep window within viewport bounds
      const newX = Math.max(0, Math.min(startWinX + dx, window.innerWidth  - 100));
      const newY = Math.max(0, Math.min(startWinY + dy, window.innerHeight - 100));

      el.style.left = newX + 'px';
      el.style.top  = newY + 'px';

      this.windows[id].state.x = newX;
      this.windows[id].state.y = newY;
    });

    document.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      document.body.style.cursor = '';
    });
  }

  // ─── Resize ──────────────────────────────────────────────────────
  _attachResize(el, id) {
    const handles = el.querySelectorAll('.resize-handle');

    handles.forEach(handle => {
      let isResizing = false;
      let startX, startY, startW, startH;
      const dir = handle.dataset.dir;

      handle.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        isResizing = true;
        startX = e.clientX;
        startY = e.clientY;
        startW = el.offsetWidth;
        startH = el.offsetHeight;
        document.body.style.cursor = dir + '-resize';
      });

      document.addEventListener('mousemove', (e) => {
        if (!isResizing) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (dir === 'se' || dir === 'e') {
          el.style.width = Math.max(300, startW + dx) + 'px';
        }
        if (dir === 'se' || dir === 's') {
          el.style.height = Math.max(200, startH + dy) + 'px';
        }
      });

      document.addEventListener('mouseup', () => {
        if (!isResizing) return;
        isResizing = false;
        document.body.style.cursor = '';
      });
    });
  }

  // ─── Controls ────────────────────────────────────────────────────
  close(id) {
    const entry = this.windows[id];
    if (!entry) return;

    entry.el.remove();
    delete this.windows[id];

    EventBus.emit('window:closed', id);
  }

  minimize(id) {
    const entry = this.windows[id];
    if (!entry) return;

    entry.el.classList.add('minimized');
    entry.state.minimized = true;

    EventBus.emit('window:minimized', id);
  }

  restore(id) {
    const entry = this.windows[id];
    if (!entry) return;

    entry.el.classList.remove('minimized');
    entry.state.minimized = false;
    this._bringToFront(id);

    EventBus.emit('window:restored', id);
  }

  maximize(id) {
    const entry = this.windows[id];
    if (!entry) return;

    if (entry.state.maximized) {
      // Restore to saved size
      const { x, y, width, height } = entry.state;
      entry.el.style.left   = x + 'px';
      entry.el.style.top    = y + 'px';
      entry.el.style.width  = width  + 'px';
      entry.el.style.height = height + 'px';
      entry.el.classList.remove('maximized');
      entry.state.maximized = false;
    } else {
      // Save current size before maximizing
      entry.state.x      = parseInt(entry.el.style.left);
      entry.state.y      = parseInt(entry.el.style.top);
      entry.state.width  = entry.el.offsetWidth;
      entry.state.height = entry.el.offsetHeight;
      entry.el.classList.add('maximized');
      entry.state.maximized = true;
    }

    EventBus.emit('window:maximized', { id, state: entry.state.maximized });
  }

  _bringToFront(id) {
    const entry = this.windows[id];
    if (!entry) return;

    // Remove focused class from all windows
    Object.values(this.windows).forEach(w => w.el.classList.remove('focused'));

    this._zCounter++;
    entry.el.style.zIndex = this._zCounter;
    entry.el.classList.add('focused');
  }

  // ─── Helpers ─────────────────────────────────────────────────────
  getWindowBody(id) {
    const entry = this.windows[id];
    return entry ? entry.el.querySelector('.window-body') : null;
  }

  isOpen(id) {
    return !!this.windows[id];
  }

  closeAll() {
    Object.keys(this.windows).forEach(id => this.close(id));
  }
}

// Global singleton
const WM = new WindowManager();
