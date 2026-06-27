/**
 * Notes App
 *
 * CONCEPTS COVERED:
 *  - OOP (class with methods)
 *  - Async/Await (localStorage via LocalDB)
 *  - DOM manipulation
 *  - Event handling
 *  - Closures (activeNoteId captured in event listeners)
 *  - Array methods: find, filter, sort, map
 */

class NotesApp {

  constructor() {
    this.WIN_ID      = 'app-notes';
    this._notes      = [];      // in-memory cache
    this._activeId   = null;    // currently selected note id
    this._autoSave   = null;    // debounced save timer
  }

  // ─── Open ──────────────────────────────────────────────────────────
  async open() {
    if (WM.isOpen(this.WIN_ID)) {
      WM.restore(this.WIN_ID);
      return;
    }

    await this._loadNotes();

    WM.open({
      id:      this.WIN_ID,
      title:   'Notes',
      icon:    '📝',
      width:   680,
      height:  460,
      content: this._buildHTML()
    });

    this._bindEvents();
    this._renderList();
    GlobalSearch.index('note', this._notes.map(n => ({
      id: n.id, title: n.title, body: n.content
    })));
  }

  // ─── HTML Template ─────────────────────────────────────────────────
  _buildHTML() {
    return `
      <div class="notes-app">
        <aside class="notes-sidebar">
          <div class="notes-sidebar-header">
            <span>Notes</span>
            <button class="btn btn-primary btn-sm" id="notes-new-btn">+ New</button>
          </div>
          <ul class="notes-list" id="notes-list"></ul>
        </aside>
        <div class="notes-editor-area">
          <div class="notes-empty-state" id="notes-empty">
            <span class="empty-icon">📝</span>
            <span>Select a note or create one</span>
          </div>
          <div id="notes-editor" style="display:none;flex-direction:column;height:100%;display:none">
            <div class="notes-editor-toolbar">
              <button class="btn btn-primary btn-sm" id="notes-save-btn">💾 Save</button>
              <button class="btn btn-danger btn-sm"  id="notes-delete-btn">🗑 Delete</button>
            </div>
            <input
              type="text"
              class="notes-title-input"
              id="notes-title"
              placeholder="Note title..."
            />
            <textarea
              class="notes-content-input"
              id="notes-content"
              placeholder="Start writing..."
            ></textarea>
          </div>
        </div>
      </div>
    `;
  }

  // ─── Events ────────────────────────────────────────────────────────
  _bindEvents() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    // New note
    body.querySelector('#notes-new-btn').addEventListener('click', () => {
      this._newNote();
    });

    // Save
    body.querySelector('#notes-save-btn').addEventListener('click', () => {
      this._saveActive();
    });

    // Delete
    body.querySelector('#notes-delete-btn').addEventListener('click', () => {
      this._deleteActive();
    });

    // Auto-save on typing — debounced (1.5s after user stops typing)
    const autoSave = debounce(() => this._saveActive(true), 1500);
    body.querySelector('#notes-title').addEventListener('input', autoSave);
    body.querySelector('#notes-content').addEventListener('input', autoSave);

    // List: select note via event delegation
    body.querySelector('#notes-list').addEventListener('click', (e) => {
      const li = e.target.closest('li[data-note-id]');
      if (li) this._selectNote(li.dataset.noteId);
    });

    // Search result — jump to this note
    EventBus.on('search:result:selected', (result) => {
      if (result.type === 'note') {
        this.open().then(() => this._selectNote(result.id));
      }
    });
  }

  // ─── CRUD ──────────────────────────────────────────────────────────
  async _loadNotes() {
    try {
      const saved = await DB.notes.get('all');
      this._notes = saved || [];
    } catch {
      this._notes = [];
    }
  }

  async _persist() {
    await DB.notes.set('all', this._notes);
    GlobalSearch.index('note', this._notes.map(n => ({
      id: n.id, title: n.title, body: n.content
    })));
  }

  _newNote() {
    const id = `note_${Date.now()}`;
    const note = {
      id,
      title:   'Untitled Note',
      content: '',
      created: new Date().toISOString(),
      updated: new Date().toISOString()
    };

    this._notes.unshift(note);    // add to front of array
    this._renderList();
    this._selectNote(id);
    this._persist();
  }

  _selectNote(id) {
    this._activeId = id;
    const note = this._notes.find(n => n.id === id);
    if (!note) return;

    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    body.querySelector('#notes-empty').style.display   = 'none';
    const editor = body.querySelector('#notes-editor');
    editor.style.display    = 'flex';
    editor.style.flexDirection = 'column';
    editor.style.height     = '100%';

    body.querySelector('#notes-title').value   = note.title;
    body.querySelector('#notes-content').value = note.content;

    // Highlight active in list
    body.querySelectorAll('.notes-list li').forEach(li => {
      li.classList.toggle('active', li.dataset.noteId === id);
    });
  }

  async _saveActive(silent = false) {
    if (!this._activeId) return;

    const note = this._notes.find(n => n.id === this._activeId);
    if (!note) return;

    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    note.title   = body.querySelector('#notes-title').value || 'Untitled Note';
    note.content = body.querySelector('#notes-content').value;
    note.updated = new Date().toISOString();

    await this._persist();
    this._renderList();

    if (!silent) {
      EventBus.emit('notify', { message: 'Note saved', type: 'success', title: 'Notes' });
    }
  }

  async _deleteActive() {
    if (!this._activeId) return;

    if (!confirm('Delete this note?')) return;

    this._notes = this._notes.filter(n => n.id !== this._activeId);
    this._activeId = null;

    await this._persist();
    this._renderList();

    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    body.querySelector('#notes-empty').style.display = '';
    body.querySelector('#notes-editor').style.display = 'none';

    EventBus.emit('notify', { message: 'Note deleted', type: 'info', title: 'Notes' });
  }

  // ─── Render List ───────────────────────────────────────────────────
  _renderList() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    const ul = body.querySelector('#notes-list');
    if (!ul) return;

    if (this._notes.length === 0) {
      ul.innerHTML = '<li style="padding:16px;color:#aaa;font-size:12px;text-align:center">No notes yet</li>';
      return;
    }

    ul.innerHTML = this._notes.map(note => {
      const date    = new Date(note.updated).toLocaleDateString();
      const preview = note.content.replace(/\n/g, ' ').substring(0, 45);
      return `
        <li data-note-id="${note.id}" class="${note.id === this._activeId ? 'active' : ''}">
          <div class="note-item-title">${note.title}</div>
          ${preview ? `<div class="note-item-preview">${preview}${preview.length === 45 ? '…' : ''}</div>` : ''}
          <div class="note-item-date">${date}</div>
        </li>
      `;
    }).join('');
  }
}

// Register with global Apps registry (set up in boot.js)
window._NotesApp = NotesApp;
