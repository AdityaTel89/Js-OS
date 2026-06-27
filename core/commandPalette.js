/**
 * CommandPalette — VS Code-Style Command Runner
 *
 * CONCEPTS COVERED:
 *  - Closures (commands registry private)
 *  - Higher-order functions (commands are functions stored as values)
 *  - Array methods (filter, map)
 *  - Keyboard event handling
 *  - Debouncing
 */

const CommandPalette = (function () {

  // Private registry — closure variable
  const _commands = [];
  let _activeIndex = -1;

  const _overlay = () => document.getElementById('command-palette-overlay');
  const _input   = () => document.getElementById('command-input');
  const _results = () => document.getElementById('command-results');

  // ─── Register ─────────────────────────────────────────────────────

  /**
   * Register a command
   * @param {Object} cmd
   * @param {string}   cmd.name    - display name
   * @param {string}   cmd.icon    - emoji
   * @param {string}   cmd.desc    - description
   * @param {string[]} [cmd.keywords] - extra search terms
   * @param {Function} cmd.action  - higher-order fn: the command itself
   */
  function register({ name, icon = '⚡', desc = '', keywords = [], action }) {
    _commands.push({ name, icon, desc, keywords, action });
  }

  // ─── Open / Close ─────────────────────────────────────────────────

  function open() {
    _overlay().classList.remove('hidden');
    const input = _input();
    input.value = '';
    input.focus();
    _render('');   // show all commands on open
  }

  function close() {
    _overlay().classList.add('hidden');
    _activeIndex = -1;
  }

  function toggle() {
    _overlay().classList.contains('hidden') ? open() : close();
  }

  // ─── Rendering ───────────────────────────────────────────────────

  function _render(query) {
    const q   = query.toLowerCase().trim();
    const ul  = _results();
    ul.innerHTML = '';
    _activeIndex = -1;

    // filter is a higher-order function — takes a function as argument
    const filtered = q
      ? _commands.filter(cmd => {
          return (
            cmd.name.toLowerCase().includes(q) ||
            cmd.desc.toLowerCase().includes(q) ||
            cmd.keywords.some(kw => kw.toLowerCase().includes(q))
          );
        })
      : _commands;

    if (filtered.length === 0) {
      ul.innerHTML = '<li style="color:#888;padding:12px 16px;font-size:13px">No commands found</li>';
      return;
    }

    // map is a higher-order function
    filtered.forEach((cmd, i) => {
      const li = document.createElement('li');
      li.dataset.index = i;
      li.innerHTML = `
        <span class="cmd-icon">${cmd.icon}</span>
        <span class="cmd-name">${_highlight(cmd.name, q)}</span>
        <span class="cmd-desc">${cmd.desc}</span>
      `;
      li.addEventListener('click', () => {
        _execute(cmd);
        close();
      });
      ul.appendChild(li);
    });

    // Store filtered for keyboard navigation
    _CommandPalette_filtered = filtered;
  }

  // Highlight matching text
  function _highlight(text, query) {
    if (!query) return text;
    const re = new RegExp(`(${query})`, 'gi');
    return text.replace(re, '<mark style="background:#4fc3f722;color:#4fc3f7;border-radius:2px">$1</mark>');
  }

  // ─── Keyboard Nav ─────────────────────────────────────────────────

  function _navigate(dir) {
    const items = _results().querySelectorAll('li[data-index]');
    if (!items.length) return;

    items[_activeIndex]?.classList.remove('active');

    if (dir === 'down') _activeIndex = Math.min(_activeIndex + 1, items.length - 1);
    if (dir === 'up')   _activeIndex = Math.max(_activeIndex - 1, 0);

    if (_activeIndex < 0) _activeIndex = 0;

    items[_activeIndex]?.classList.add('active');
    items[_activeIndex]?.scrollIntoView({ block: 'nearest' });
  }

  function _confirmSelection() {
    const items = _results().querySelectorAll('li[data-index]');
    if (_activeIndex >= 0 && items[_activeIndex]) {
      items[_activeIndex].click();
    } else if (items.length === 1) {
      items[0].click();
    }
  }

  function _execute(cmd) {
    try {
      cmd.action();
    } catch (err) {
      NotificationCenter.error(`Command "${cmd.name}" failed: ${err.message}`);
    }
  }

  // ─── Built-in Commands ────────────────────────────────────────────

  function _registerDefaults() {
    register({
      name: 'Open Notes',
      icon: '📝', desc: 'Open the Notes application',
      keywords: ['note', 'write', 'text'],
      action: () => Apps.notes.open()
    });
    register({
      name: 'Open Tasks',
      icon: '✅', desc: 'Open Task Manager',
      keywords: ['todo', 'task', 'checklist'],
      action: () => Apps.tasks.open()
    });
    register({
      name: 'Open Calendar',
      icon: '📅', desc: 'Open Calendar',
      keywords: ['date', 'schedule', 'event'],
      action: () => Apps.calendar.open()
    });
    register({
      name: 'Open Terminal',
      icon: '💻', desc: 'Open Terminal',
      keywords: ['shell', 'console', 'cmd'],
      action: () => Apps.terminal.open()
    });
    register({
      name: 'Open File Explorer',
      icon: '📁', desc: 'Browse files',
      keywords: ['file', 'folder', 'directory', 'explorer'],
      action: () => Apps.fileexplorer.open()
    });
    register({
      name: 'Toggle Theme',
      icon: '🎨', desc: 'Switch dark/light mode',
      keywords: ['dark', 'light', 'theme', 'color'],
      action: () => ThemeEngine.toggle()
    });
    register({
      name: 'Close All Windows',
      icon: '🗂️', desc: 'Close every open window',
      keywords: ['close', 'clear'],
      action: () => WM.closeAll()
    });
    register({
      name: 'Open Settings',
      icon: '⚙️', desc: 'OS Settings',
      keywords: ['config', 'preferences', 'settings'],
      action: () => Apps.settings.open()
    });
  }

  // ─── Init ─────────────────────────────────────────────────────────

  function init() {
    _registerDefaults();

    // Input: filter commands as user types (debounced)
    _input().addEventListener('input', debounce(function () {
      _render(this.value);
    }, 150));

    // Keyboard navigation
    _input().addEventListener('keydown', (e) => {
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); _navigate('down'); break;
        case 'ArrowUp':   e.preventDefault(); _navigate('up');   break;
        case 'Enter':     e.preventDefault(); _confirmSelection(); break;
        case 'Escape':    close(); break;
      }
    });

    // Click outside to close
    _overlay().addEventListener('click', (e) => {
      if (e.target === _overlay()) close();
    });
  }

  // temp storage for filtered list (keyboard nav)
  let _CommandPalette_filtered = [];

  return { open, close, toggle, register, init };

})();
