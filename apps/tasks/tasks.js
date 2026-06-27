/**
 * Tasks App
 *
 * CONCEPTS COVERED:
 *  - OOP (class)
 *  - Array methods: filter, map, reduce, sort
 *  - Event Delegation
 *  - Closures
 *  - Async/Await
 *  - this binding
 */

class TasksApp {

  constructor() {
    this.WIN_ID  = 'app-tasks';
    this._tasks  = [];
    this._filter = 'all';   // 'all' | 'active' | 'completed'
  }

  // ─── Open ──────────────────────────────────────────────────────────
  async open() {
    if (WM.isOpen(this.WIN_ID)) {
      WM.restore(this.WIN_ID);
      return;
    }

    await this._load();

    WM.open({
      id:      this.WIN_ID,
      title:   'Task Manager',
      icon:    '✅',
      width:   500,
      height:  480,
      content: this._buildHTML()
    });

    this._bindEvents();
    this._render();
  }

  // ─── HTML ──────────────────────────────────────────────────────────
  _buildHTML() {
    return `
      <div class="tasks-app">
        <div class="tasks-add-form">
          <input
            type="text"
            id="task-input"
            placeholder="Add a new task… (press Enter)"
          />
          <select id="task-priority" style="padding:8px;border:1px solid #ddd;border-radius:6px;font-size:12px">
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="low">Low</option>
          </select>
          <button class="btn btn-primary" id="task-add-btn">Add</button>
        </div>

        <div class="tasks-filters">
          <button class="filter-btn active" data-filter="all">All</button>
          <button class="filter-btn" data-filter="active">Active</button>
          <button class="filter-btn" data-filter="completed">Done</button>
        </div>

        <div id="tasks-stats" style="padding:6px 14px;font-size:11px;color:#888;border-bottom:1px solid #eee;background:#fafafa"></div>

        <ul class="tasks-list" id="tasks-list"></ul>
      </div>
    `;
  }

  // ─── Events ────────────────────────────────────────────────────────
  _bindEvents() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    const input    = body.querySelector('#task-input');
    const addBtn   = body.querySelector('#task-add-btn');
    const priority = body.querySelector('#task-priority');

    // Add task
    const addTask = () => {
      const text = input.value.trim();
      if (!text) return;
      this._add(text, priority.value);
      input.value = '';
      input.focus();
    };

    addBtn.addEventListener('click', addTask);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addTask();
    });

    // Filter buttons — event delegation
    body.querySelector('.tasks-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;

      body.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      this._filter = btn.dataset.filter;
      this._render();
    });

    // Task list — event delegation for toggle & delete
    body.querySelector('#tasks-list').addEventListener('click', (e) => {
      const item = e.target.closest('.task-item');
      if (!item) return;

      const id = item.dataset.taskId;

      if (e.target.closest('.task-checkbox') || e.target.classList.contains('task-text')) {
        this._toggle(id);
      }

      if (e.target.closest('.task-delete')) {
        this._delete(id);
      }
    });
  }

  // ─── CRUD ──────────────────────────────────────────────────────────
  async _load() {
    const saved = await DB.tasks.get('all');
    this._tasks = saved || [];
  }

  async _persist() {
    await DB.tasks.set('all', this._tasks);
    GlobalSearch.index('task', this._tasks.map(t => ({
      id: t.id, title: t.text, body: ''
    })));
  }

  _add(text, priority = 'medium') {
    this._tasks.push({
      id:        `task_${Date.now()}`,
      text,
      priority,
      completed: false,
      created:   new Date().toISOString()
    });

    this._persist();
    this._render();
    EventBus.emit('notify', { message: `Task added: "${text}"`, type: 'success', title: 'Tasks' });
  }

  _toggle(id) {
    const task = this._tasks.find(t => t.id === id);
    if (!task) return;

    task.completed = !task.completed;
    this._persist();
    this._render();
  }

  _delete(id) {
    this._tasks = this._tasks.filter(t => t.id !== id);
    this._persist();
    this._render();
  }

  // ─── Computed Stats (demonstrates reduce) ──────────────────────────
  _getStats() {
    const total     = this._tasks.length;
    const completed = this._tasks.filter(t => t.completed).length;
    const active    = total - completed;

    // reduce() to count by priority
    const byPriority = this._tasks.reduce((acc, task) => {
      acc[task.priority] = (acc[task.priority] || 0) + 1;
      return acc;
    }, {});

    return { total, completed, active, byPriority };
  }

  // ─── Render ────────────────────────────────────────────────────────
  _render() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    // Stats bar
    const stats = this._getStats();
    body.querySelector('#tasks-stats').textContent =
      `${stats.total} total · ${stats.active} active · ${stats.completed} done`;

    // Filter visible tasks
    const visible = this._tasks.filter(task => {
      if (this._filter === 'active')    return !task.completed;
      if (this._filter === 'completed') return  task.completed;
      return true;
    });

    const ul = body.querySelector('#tasks-list');

    if (visible.length === 0) {
      ul.innerHTML = `
        <div class="tasks-empty">
          <span style="font-size:32px">✅</span>
          <span>${this._filter === 'completed' ? 'Nothing completed yet' : 'No tasks here!'}</span>
        </div>
      `;
      return;
    }

    // Sort: high priority first, then incomplete before complete
    const sorted = [...visible].sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    ul.innerHTML = sorted.map(task => `
      <li class="task-item ${task.completed ? 'completed' : ''}" data-task-id="${task.id}">
        <div class="task-checkbox">${task.completed ? '✓' : ''}</div>
        <span class="task-text">${task.text}</span>
        <span class="task-priority priority-${task.priority}">${task.priority}</span>
        <button class="task-delete" title="Delete">✕</button>
      </li>
    `).join('');
  }
}

window._TasksApp = TasksApp;
