/**
 * boot.js — JS-OS Entry Point
 *
 * CONCEPTS COVERED:
 *  - Async/Await (sequential async initialisation)
 *  - Module pattern (Apps registry is a plain object)
 *  - Event delegation (desktop icon double-click)
 *  - Closures (clock interval kept in module scope)
 *  - Higher-order functions (keyboard shortcut map)
 *  - EventBus (window open/close ↔ taskbar sync)
 */

// ─── Global Apps Registry ─────────────────────────────────────────────────
// All app instances live here so any module can call Apps.notes.open() etc.
const Apps = {
  notes:        new (window._NotesApp)(),
  tasks:        new (window._TasksApp)(),
  calendar:     new (window._CalendarApp)(),
  terminal:     new (window._TerminalApp)(),
  fileexplorer: new (window._FileExplorerApp)(),
};

// ─── Boot Sequence ────────────────────────────────────────────────────────
(async function boot() {

  console.log('[JS-OS] Booting…');

  // 1. Theme — restore saved preference or use OS default
  await ThemeEngine.init();

  // 2. UI overlays & core modules
  CommandPalette.init();
  GlobalSearch.init();

  // 3. Desktop clock
  _startClock();

  // 4. Desktop icon double-click → open app
  document.getElementById('desktop-icons')
    .addEventListener('dblclick', (e) => {
      const icon = e.target.closest('.desktop-icon[data-app]');
      if (!icon) return;
      const app = Apps[icon.dataset.app];
      if (app) app.open();
    });

  // 5. Taskbar buttons
  document.getElementById('start-btn')
    .addEventListener('click', () => CommandPalette.toggle());

  document.getElementById('search-btn')
    .addEventListener('click', () => GlobalSearch.toggle());

  document.getElementById('theme-btn')
    .addEventListener('click', () => ThemeEngine.toggle());

  document.getElementById('notif-btn')
    .addEventListener('click', () => NotificationCenter.clearBadge());

  // 6. Global keyboard shortcuts
  document.addEventListener('keydown', _handleShortcut);

  // 7. Taskbar window list — sync with WindowManager events
  _initTaskbarWindowList();

  console.log('[JS-OS] Boot complete ✅');
  NotificationCenter.success('JS-OS is ready!', 'System');

})();

// ─── Clock ────────────────────────────────────────────────────────────────
function _startClock() {
  const el = document.getElementById('taskbar-clock');
  if (!el) return;

  function tick() {
    const now  = new Date();
    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const date = now.toLocaleDateString([], { month: 'short', day: 'numeric' });
    el.textContent = `${time}  ${date}`;
  }

  tick();
  setInterval(tick, 1000); // closure: el captured above
}

// ─── Keyboard Shortcuts ───────────────────────────────────────────────────
// Higher-order pattern: map of key combo → handler function
const _shortcuts = {
  'ctrl+p': () => CommandPalette.toggle(),
  'ctrl+f': () => GlobalSearch.toggle(),
  'ctrl+,': () => Apps.settings?.open(),
  'ctrl+t': () => Apps.terminal.open(),
};

function _handleShortcut(e) {
  // Skip if user is typing inside an input / textarea
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    // Still allow Escape to close overlays
    if (e.key !== 'Escape') return;
  }

  const combo = [
    e.ctrlKey  ? 'ctrl'  : '',
    e.altKey   ? 'alt'   : '',
    e.shiftKey ? 'shift' : '',
    e.key.toLowerCase()
  ].filter(Boolean).join('+');

  const handler = _shortcuts[combo];
  if (handler) {
    e.preventDefault();
    handler();
  }
}

// ─── Taskbar Window List ──────────────────────────────────────────────────
// Dynamically shows open windows in the taskbar centre, driven by EventBus.
function _initTaskbarWindowList() {
  const center = document.getElementById('taskbar-center');
  if (!center) return;

  // Remove the static clock from center — it now sits inline with window buttons
  // (clock element is kept; we just add window buttons alongside it)
  const _openWindows = {}; // id → button element

  EventBus.on('window:opened', ({ id, title, icon }) => {
    const btn = document.createElement('button');
    btn.className      = 'taskbar-win-btn';
    btn.dataset.winId  = id;
    btn.title          = title;
    btn.textContent    = `${icon} ${title}`;
    btn.addEventListener('click', () => {
      if (WM.isOpen(id)) {
        WM.restore(id);
      }
    });
    center.appendChild(btn);
    _openWindows[id] = btn;
  });

  EventBus.on('window:closed', (id) => {
    _openWindows[id]?.remove();
    delete _openWindows[id];
  });

  EventBus.on('window:minimized', (id) => {
    _openWindows[id]?.classList.add('minimized');
  });

  EventBus.on('window:restored', (id) => {
    _openWindows[id]?.classList.remove('minimized');
  });

  EventBus.on('window:focused', (id) => {
    // Highlight the focused window's taskbar button
    Object.entries(_openWindows).forEach(([wid, btn]) => {
      btn.classList.toggle('active', wid === id);
    });
  });
}
