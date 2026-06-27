/**
 * GlobalSearch — Cross-App Search
 *
 * CONCEPTS COVERED:
 *  - Debouncing (prevents search on every keystroke)
 *  - Array methods: filter, map, flatMap, sort
 *  - Closures (_index is private)
 *  - Objects (search result shape)
 */

const GlobalSearch = (function () {

  // Private search index — closure
  // Each entry: { type, id, title, body, app }
  const _index = [];

  const _overlay = () => document.getElementById('search-overlay');
  const _input   = () => document.getElementById('search-input');
  const _results = () => document.getElementById('search-results');

  // ─── Index Management ────────────────────────────────────────────

  /**
   * Add or update items in the search index
   * @param {string} type  - 'note' | 'task' | 'file' | etc.
   * @param {Array}  items - array of { id, title, body }
   */
  function index(type, items) {
    // Remove old entries for this type, then add fresh ones
    const fresh = items.map(item => ({ type, ...item }));

    // Filter out old, add new — demonstrates filter + spread
    const existing = _index.filter(e => e.type !== type);
    _index.length = 0;
    _index.push(...existing, ...fresh);
  }

  /**
   * Remove all entries for a type
   */
  function deindex(type) {
    const keep = _index.filter(e => e.type !== type);
    _index.length = 0;
    _index.push(...keep);
  }

  // ─── Search Algorithm ────────────────────────────────────────────

  /**
   * Search the index
   * @param {string} query
   * @returns {Array} results ranked by relevance
   */
  function search(query) {
    if (!query.trim()) return [];

    const q = query.toLowerCase();

    return _index
      .map(entry => {
        // Score: title match scores higher than body match
        let score = 0;
        const title = (entry.title || '').toLowerCase();
        const body  = (entry.body  || '').toLowerCase();

        if (title === q)           score += 100;
        if (title.startsWith(q))   score += 50;
        if (title.includes(q))     score += 30;
        if (body.includes(q))      score += 10;

        return { ...entry, score };
      })
      .filter(e => e.score > 0)           // discard non-matches
      .sort((a, b) => b.score - a.score)  // highest score first
      .slice(0, 12);                       // max 12 results
  }

  // ─── Open / Close ─────────────────────────────────────────────────

  function open() {
    _overlay().classList.remove('hidden');
    const input = _input();
    input.value = '';
    input.focus();
    _render([]);
  }

  function close() {
    _overlay().classList.add('hidden');
  }

  function toggle() {
    _overlay().classList.contains('hidden') ? open() : close();
  }

  // ─── Render Results ───────────────────────────────────────────────

  function _render(results) {
    const ul = _results();
    ul.innerHTML = '';

    if (results.length === 0) {
      ul.innerHTML = `<li style="color:#888;padding:12px 16px;font-size:13px">
        Type to search notes, tasks, files...
      </li>`;
      return;
    }

    results.forEach(result => {
      const li = document.createElement('li');

      // Trim body preview
      const preview = (result.body || '').substring(0, 60).replace(/\n/g, ' ');

      li.innerHTML = `
        <span class="search-result-type">${result.type}</span>
        <div style="flex:1;min-width:0">
          <div class="search-result-title">${result.title || '(untitled)'}</div>
          ${preview ? `<div class="search-result-preview">${preview}${preview.length === 60 ? '…' : ''}</div>` : ''}
        </div>
      `;

      li.style.flexDirection = 'column';
      li.style.alignItems = 'flex-start';
      li.style.gap = '4px';

      li.addEventListener('click', () => {
        close();
        // Let the app handle opening by emitting an event
        EventBus.emit('search:result:selected', result);
      });

      ul.appendChild(li);
    });
  }

  // ─── Init ─────────────────────────────────────────────────────────

  function init() {
    // Debounce: only search 250ms after user stops typing
    // Without debounce, search() fires on EVERY keystroke
    _input().addEventListener('input', debounce(function () {
      const results = search(this.value);
      _render(results);
    }, 250));

    _input().addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });

    _overlay().addEventListener('click', (e) => {
      if (e.target === _overlay()) close();
    });
  }

  return { open, close, toggle, index, deindex, search, init };

})();
