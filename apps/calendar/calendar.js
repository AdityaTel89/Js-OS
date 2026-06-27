/**
 * Calendar App
 *
 * CONCEPTS COVERED:
 *  - Date API
 *  - Array methods: fill, map, filter
 *  - OOP (class)
 *  - DOM grid rendering
 *  - Async/Await (event persistence)
 */

class CalendarApp {

  constructor() {
    this.WIN_ID   = 'app-calendar';
    this._date    = new Date();   // currently displayed month
    this._today   = new Date();
    this._selected = null;
    this._events  = {};           // date-string -> event[]
  }

  async open() {
    if (WM.isOpen(this.WIN_ID)) { WM.restore(this.WIN_ID); return; }

    await this._loadEvents();

    WM.open({
      id:      this.WIN_ID,
      title:   'Calendar',
      icon:    '📅',
      width:   360,
      height:  460,
      content: this._buildHTML()
    });

    this._bindEvents();
    this._renderCalendar();
  }

  _buildHTML() {
    return `
      <div class="calendar-app">
        <div class="calendar-header">
          <button class="calendar-nav" id="cal-prev">‹</button>
          <span class="calendar-month-label" id="cal-month-label"></span>
          <button class="calendar-nav" id="cal-next">›</button>
        </div>
        <div class="calendar-grid" id="cal-grid"></div>
        <div class="calendar-events" id="cal-events">
          <h4>No date selected</h4>
        </div>
      </div>
    `;
  }

  _bindEvents() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    body.querySelector('#cal-prev').addEventListener('click', () => {
      this._date.setMonth(this._date.getMonth() - 1);
      this._renderCalendar();
    });

    body.querySelector('#cal-next').addEventListener('click', () => {
      this._date.setMonth(this._date.getMonth() + 1);
      this._renderCalendar();
    });

    // Event delegation for day clicks
    body.querySelector('#cal-grid').addEventListener('click', (e) => {
      const cell = e.target.closest('.calendar-day[data-date]');
      if (cell) this._selectDate(cell.dataset.date);
    });
  }

  _renderCalendar() {
    const body = WM.getWindowBody(this.WIN_ID);
    if (!body) return;

    const year  = this._date.getFullYear();
    const month = this._date.getMonth();

    body.querySelector('#cal-month-label').textContent =
      this._date.toLocaleDateString('en', { month: 'long', year: 'numeric' });

    const grid = body.querySelector('#cal-grid');

    // Day name headers
    const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    let html = dayNames.map(d =>
      `<div class="calendar-day-name">${d}</div>`
    ).join('');

    // Days in month
    const firstDay    = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrev  = new Date(year, month, 0).getDate();

    const todayStr = this._dateStr(this._today);

    // Padding from previous month
    for (let i = 0; i < firstDay; i++) {
      const day = daysInPrev - firstDay + 1 + i;
      html += `<div class="calendar-day other-month">${day}</div>`;
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr  = this._dateStr(new Date(year, month, d));
      const isToday  = dateStr === todayStr;
      const isSel    = dateStr === this._selected;
      const hasEvent = this._events[dateStr]?.length > 0;

      const classes  = [
        'calendar-day',
        isToday  ? 'today'       : '',
        isSel    ? 'selected'    : '',
        hasEvent ? 'has-event'   : '',
      ].filter(Boolean).join(' ');

      html += `<div class="${classes}" data-date="${dateStr}">${d}</div>`;
    }

    // Padding for next month
    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    for (let i = 1; i <= totalCells - firstDay - daysInMonth; i++) {
      html += `<div class="calendar-day other-month">${i}</div>`;
    }

    grid.innerHTML = html;
  }

  _selectDate(dateStr) {
    this._selected = dateStr;
    this._renderCalendar();     // re-render to show selection

    const body = WM.getWindowBody(this.WIN_ID);
    const eventsEl = body.querySelector('#cal-events');
    const events = this._events[dateStr] || [];

    const label = new Date(dateStr + 'T00:00:00').toLocaleDateString('en', {
      weekday: 'long', month: 'long', day: 'numeric'
    });

    const addForm = `
      <div style="display:flex;gap:6px;margin-top:10px">
        <input type="text" id="new-event-input" placeholder="Add event…"
          style="flex:1;padding:6px 10px;border:1px solid #ddd;border-radius:6px;font-size:12px;outline:none"/>
        <button class="btn btn-primary btn-sm" id="new-event-btn">+</button>
      </div>
    `;

    const eventsHtml = events.length
      ? events.map(ev => `<div class="event-item">${ev}</div>`).join('')
      : '<p style="font-size:12px;color:#aaa;margin-top:6px">No events</p>';

    eventsEl.innerHTML = `<h4>${label}</h4>${eventsHtml}${addForm}`;

    // Add event handler
    body.querySelector('#new-event-btn').addEventListener('click', () => {
      const input = body.querySelector('#new-event-input');
      const text  = input.value.trim();
      if (!text) return;

      if (!this._events[dateStr]) this._events[dateStr] = [];
      this._events[dateStr].push(text);
      this._persist();
      this._selectDate(dateStr);   // re-render events section
      this._renderCalendar();
    });

    body.querySelector('#new-event-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') body.querySelector('#new-event-btn').click();
    });
  }

  _dateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  async _loadEvents() {
    const saved = await DB.calendar.get('events');
    this._events = saved || {};
  }

  async _persist() {
    await DB.calendar.set('events', this._events);
  }
}

window._CalendarApp = CalendarApp;
