/**
 * Terminal App
 *
 * CONCEPTS COVERED:
 *  - Closures (history array, private state)
 *  - Array methods: push, pop, indexOf
 *  - Async/Await (async command execution)
 *  - this binding
 *  - Higher-order functions (command registry maps cmd name -> function)
 *  - Prototype chain (TerminalCommand base)
 */

class TerminalApp {

  constructor() {
    this.WIN_ID   = 'app-terminal';
    this._history = [];       // command history (closure)
    this._histIdx = -1;       // current history index

    // Command registry: { commandName: async function(args) -> string }
    this._commands = this._buildCommands();
  }

  async open() {
    if (WM.isOpen(this.WIN_ID)) { WM.restore(this.WIN_ID); return; }

    WM.open({
      id:      this.WIN_ID,
      title:   'Terminal',
      icon:    '💻',
      width:   580,
      height:  380,
      content: this._buildHTML()
    });

    this._bindEvents();
    this._printLine('JS-OS Terminal v1.0', 'info');
    this._printLine('Type "help" for available commands.', 'output');
    this._printLine('', 'output');
  }

  _buildHTML() {
    return `
      <div class="terminal-app">
        <div class="terminal-output" id="term-output"></div>
        <div class="terminal-input-row">
          <span class="terminal-prompt-label">js-os:~$</span>
          <input
            type="text"
            class="terminal-input"
            id="term-input"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </div>
    `;
  }

  _bindEvents() {
    const body  = WM.getWindowBody(this.WIN_ID);
    const input = body.querySelector('#term-input');

    // Focus input when terminal body is clicked
    body.querySelector('.terminal-app').addEventListener('click', () => input.focus());

    input.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        const cmd = input.value.trim();
        input.value = '';

        if (cmd) {
          this._history.push(cmd);
          this._histIdx = this._history.length;  // reset pointer to end
        }

        await this._execute(cmd);
      }

      // History navigation
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this._histIdx > 0) {
          this._histIdx--;
          input.value = this._history[this._histIdx];
        }
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this._histIdx < this._history.length - 1) {
          this._histIdx++;
          input.value = this._history[this._histIdx];
        } else {
          this._histIdx = this._history.length;
          input.value = '';
        }
      }

      // Ctrl+C clears input
      if (e.ctrlKey && e.key === 'c') {
        this._printLine('^C', 'error');
        input.value = '';
      }

      // Ctrl+L clears terminal
      if (e.ctrlKey && e.key === 'l') {
        e.preventDefault();
        const out = WM.getWindowBody(this.WIN_ID)?.querySelector('#term-output');
        if (out) out.innerHTML = '';
      }
    });

    setTimeout(() => input.focus(), 100);
  }

  // ─── Execute ───────────────────────────────────────────────────────
  async _execute(raw) {
    if (!raw) return;

    // Echo the command
    this._printLine(`js-os:~$ ${raw}`, 'cmd');

    const [cmdName, ...args] = raw.split(/\s+/);
    const handler = this._commands[cmdName.toLowerCase()];

    if (!handler) {
      this._printLine(
        `Command not found: "${cmdName}". Type "help" for list.`,
        'error'
      );
      return;
    }

    try {
      const result = await handler.call(this, args);
      if (result) this._printLine(result, 'output');
    } catch (err) {
      this._printLine(`Error: ${err.message}`, 'error');
    }

    this._printLine('', 'output'); // blank line after each command
  }

  // ─── Output ────────────────────────────────────────────────────────
  _printLine(text, type = 'output') {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    const out  = body.querySelector('#term-output');
    if (!out) return;

    const div = document.createElement('div');
    div.className = `terminal-line ${type}`;
    div.textContent = text;
    out.appendChild(div);

    // Auto-scroll to bottom
    out.scrollTop = out.scrollHeight;
  }

  // ─── Built-in Commands ─────────────────────────────────────────────
  _buildCommands() {
    // Higher-order fn: object maps strings -> async functions
    return {

      help: () => {
        const cmds = Object.keys(this._commands);
        this._printLine('Available commands:', 'info');
        cmds.forEach(c => this._printLine(`  ${c}`, 'output'));
        return '';
      },

      echo: (args) => args.join(' '),

      clear: () => {
        const body = WM.getWindowBody(this.WIN_ID);
        if (body) body.querySelector('#term-output').innerHTML = '';
        return '';
      },

      date: () => new Date().toString(),

      ls: async () => {
        const keys = await DB.files.keys();
        return keys.length ? keys.join('\n') : '(no files)';
      },

      pwd: () => '/home/user',

      whoami: () => 'user@js-os',

      history: () => {
        return this._history.map((cmd, i) => `  ${i + 1}  ${cmd}`).join('\n') || '(empty)';
      },

      open: (args) => {
        const app = args[0];
        if (!app) return 'Usage: open <appname>';
        if (Apps[app]) {
          Apps[app].open();
          return `Opening ${app}…`;
        }
        return `Unknown app: "${app}"`;
      },

      notes: async () => {
        const notes = await DB.notes.get('all') || [];
        return notes.length
          ? notes.map(n => `  [${n.id}] ${n.title}`).join('\n')
          : '(no notes)';
      },

      tasks: async () => {
        const tasks = await DB.tasks.get('all') || [];
        return tasks.length
          ? tasks.map(t => `  [${t.completed ? '✓' : ' '}] ${t.text}`).join('\n')
          : '(no tasks)';
      },

      theme: (args) => {
        const t = args[0];
        if (t === 'dark' || t === 'light') {
          ThemeEngine.set(t);
          return `Theme set to: ${t}`;
        }
        return `Current theme: ${ThemeEngine.get()}. Usage: theme dark|light`;
      },

      notify: (args) => {
        const msg = args.join(' ');
        if (!msg) return 'Usage: notify <message>';
        NotificationCenter.info(msg, 'Terminal');
        return 'Notification sent.';
      },

      plugins: () => {
        const list = PluginManager.list();
        return list.length
          ? list.map(p => `  ${p.name} v${p.version} [${p.enabled ? 'on' : 'off'}]`).join('\n')
          : '(no plugins installed)';
      },

      storage: async () => {
        const total = localStorage.length;
        let used = 0;
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          used += (key + localStorage.getItem(key)).length * 2; // UTF-16
        }
        return `localStorage: ${total} keys, ~${(used / 1024).toFixed(1)} KB used`;
      },

    };
  }
}

window._TerminalApp = TerminalApp;
