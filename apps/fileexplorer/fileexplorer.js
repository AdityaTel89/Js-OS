/**
 * File Explorer App
 *
 * CONCEPTS COVERED:
 *  - OOP (class with methods)
 *  - Async/Await (LocalDB reads/writes)
 *  - DOM manipulation & event delegation
 *  - Closures (_cwd tracks current directory in module scope)
 *  - Array methods: filter, map, sort
 *  - EventBus integration (search, notifications)
 */

class FileExplorerApp {

  constructor() {
    this.WIN_ID  = 'app-fileexplorer';
    this._files  = [];      // flat array of { id, name, content, created, updated }
    this._cwd    = '/';     // current working directory (stub — always root for now)
  }

  // ─── Open ────────────────────────────────────────────────────────────
  async open() {
    if (WM.isOpen(this.WIN_ID)) {
      WM.restore(this.WIN_ID);
      return;
    }

    await this._loadFiles();

    WM.open({
      id:      this.WIN_ID,
      title:   'File Explorer',
      icon:    '📁',
      width:   700,
      height:  460,
      content: this._buildHTML()
    });

    this._bindEvents();
    this._renderFiles();

    // Register files in the global search index
    GlobalSearch.index('file', this._files.map(f => ({
      id: f.id, title: f.name, body: f.content
    })));
  }

  // ─── HTML Template ───────────────────────────────────────────────────
  _buildHTML() {
    return `
      <div class="fileexplorer-app">
        <div class="fe-toolbar">
          <span class="fe-path" id="fe-path">${this._cwd}</span>
          <button class="btn btn-primary btn-sm" id="fe-new-btn">+ New File</button>
          <button class="btn btn-danger  btn-sm" id="fe-delete-btn">🗑 Delete</button>
        </div>

        <div class="fe-body">
          <aside class="fe-sidebar">
            <div class="fe-sidebar-item active" data-location="home">🏠 Home</div>
            <div class="fe-sidebar-item" data-location="documents">📄 Documents</div>
            <div class="fe-sidebar-item" data-location="downloads">⬇️ Downloads</div>
          </aside>

          <div class="fe-content">
            <div class="fe-empty-state" id="fe-empty" style="display:none">
              <span>📂</span>
              <span>This folder is empty</span>
            </div>
            <ul class="fe-file-grid" id="fe-file-grid"></ul>
          </div>
        </div>

        <div class="fe-statusbar" id="fe-statusbar">0 items</div>
      </div>
    `;
  }

  // ─── Events ──────────────────────────────────────────────────────────
  _bindEvents() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    // New file
    body.querySelector('#fe-new-btn').addEventListener('click', () => {
      this._createFile();
    });

    // Delete selected
    body.querySelector('#fe-delete-btn').addEventListener('click', () => {
      this._deleteSelected();
    });

    // File grid — select / open via event delegation
    body.querySelector('#fe-file-grid').addEventListener('click', (e) => {
      const li = e.target.closest('li[data-file-id]');
      if (!li) return;

      // Single click → select
      body.querySelectorAll('.fe-file-grid li').forEach(el =>
        el.classList.toggle('selected', el === li)
      );
    });

    body.querySelector('#fe-file-grid').addEventListener('dblclick', (e) => {
      const li = e.target.closest('li[data-file-id]');
      if (li) this._openFile(li.dataset.fileId);
    });

    // Jump to file from global search
    EventBus.on('search:result:selected', (result) => {
      if (result.type === 'file') {
        this.open().then(() => this._highlightFile(result.id));
      }
    });
  }

  // ─── CRUD ─────────────────────────────────────────────────────────────
  async _loadFiles() {
    try {
      const saved = await DB.files.get('all');
      this._files = saved || [];
    } catch {
      this._files = [];
    }
  }

  async _persist() {
    await DB.files.set('all', this._files);
    // Keep global search index fresh
    GlobalSearch.index('file', this._files.map(f => ({
      id: f.id, title: f.name, body: f.content
    })));
    this._renderFiles();
  }

  async _createFile() {
    const name = prompt('File name:', 'untitled.txt');
    if (!name || !name.trim()) return;

    const id = `file_${Date.now()}`;
    this._files.push({
      id,
      name:    name.trim(),
      content: '',
      created: new Date().toISOString(),
      updated: new Date().toISOString()
    });

    await this._persist();
    EventBus.emit('notify', { message: `"${name.trim()}" created`, type: 'success', title: 'Files' });
  }

  _openFile(id) {
    const file = this._files.find(f => f.id === id);
    if (!file) return;

    const content = prompt(`Edit "${file.name}":`, file.content);
    if (content === null) return; // cancelled

    file.content = content;
    file.updated = new Date().toISOString();
    this._persist();
    EventBus.emit('notify', { message: `"${file.name}" saved`, type: 'success', title: 'Files' });
  }

  async _deleteSelected() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    const selected = body.querySelector('.fe-file-grid li.selected');
    if (!selected) {
      NotificationCenter.warning('Select a file first.', 'Files');
      return;
    }

    const id   = selected.dataset.fileId;
    const file = this._files.find(f => f.id === id);
    if (!file) return;

    if (!confirm(`Delete "${file.name}"?`)) return;

    this._files = this._files.filter(f => f.id !== id);
    GlobalSearch.deindex('file');
    await this._persist();
    EventBus.emit('notify', { message: `"${file.name}" deleted`, type: 'info', title: 'Files' });
  }

  _highlightFile(id) {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    body.querySelectorAll('.fe-file-grid li').forEach(li => {
      li.classList.toggle('selected', li.dataset.fileId === id);
    });
  }

  // ─── Render ───────────────────────────────────────────────────────────
  _renderFiles() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    const grid   = body.querySelector('#fe-file-grid');
    const empty  = body.querySelector('#fe-empty');
    const status = body.querySelector('#fe-statusbar');
    if (!grid) return;

    const sorted = [...this._files].sort((a, b) => a.name.localeCompare(b.name));

    if (sorted.length === 0) {
      grid.innerHTML  = '';
      empty.style.display  = '';
      status.textContent   = '0 items';
      return;
    }

    empty.style.display = 'none';
    status.textContent  = `${sorted.length} item${sorted.length !== 1 ? 's' : ''}`;

    grid.innerHTML = sorted.map(f => {
      const ext  = f.name.split('.').pop().toLowerCase();
      const icon = _feIcon(ext);
      const date = new Date(f.updated).toLocaleDateString();
      return `
        <li data-file-id="${f.id}" title="${f.name} — double-click to open">
          <span class="fe-icon">${icon}</span>
          <span class="fe-name">${f.name}</span>
          <span class="fe-date">${date}</span>
        </li>
      `;
    }).join('');
  }
}

/** Map file extension → emoji icon */
function _feIcon(ext) {
  const map = {
    txt: '📄', md: '📝', js: '⚡', json: '📋',
    html: '🌐', css: '🎨', png: '🖼', jpg: '🖼',
    jpeg: '🖼', gif: '🖼', pdf: '📕', zip: '📦',
    mp3: '🎵', mp4: '🎬', csv: '📊'
  };
  return map[ext] || '📄';
}

// Register with global Apps registry (boot.js picks this up)
window._FileExplorerApp = FileExplorerApp;
