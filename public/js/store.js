// Tiny data layer on top of localStorage (all data stays in your browser).
(function () {
  const KEY = 'ft.v1';
  const DEF = { target: 1290, protein: 104, maintenance: 1869, pin: '' };
  let state = { settings: { ...DEF }, entries: [] };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) state = { settings: { ...DEF, ...s.settings }, entries: s.entries || [] }; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { alert('Storage is full. Export a backup and remove old photos.'); } window.dispatchEvent(new Event('ft:change')); };

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const today = () => ymd(new Date());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const sum = (a, k) => a.reduce((t, x) => t + (+x[k] || 0), 0);

  const S = {
    ymd, parse, addDays, today, sum,
    get settings() { return state.settings; },
    setSettings(p) { state.settings = { ...state.settings, ...p }; save(); },
    all() { return state.entries.slice(); },
    forDate(d) { return state.entries.filter(e => e.date === d).sort((a, b) => (a.time || '').localeCompare(b.time || '')); },
    add(e) { e.id = e.id || uid(); state.entries.push(e); save(); return e; },
    update(id, p) { const i = state.entries.findIndex(e => e.id === id); if (i >= 0) { state.entries[i] = { ...state.entries[i], ...p }; save(); } },
    remove(id) { state.entries = state.entries.filter(e => e.id !== id); save(); },
    // Per-day totals for every date in [from, to] (inclusive), including empty days.
    days(from, to) {
      const out = []; const map = {};
      state.entries.forEach(e => { (map[e.date] = map[e.date] || []).push(e); });
      for (let d = from; d <= to; d = addDays(d, 1)) {
        const m = map[d] || [];
        out.push({ date: d, meals: m, logged: m.length > 0, kcal: sum(m, 'kcal'), protein: sum(m, 'protein'), carbs: sum(m, 'carbs'), fat: sum(m, 'fat'), fibre: sum(m, 'fibre') });
      }
      return out;
    },
    firstDate() { return state.entries.reduce((m, e) => (!m || e.date < m ? e.date : m), null); },
    importEntries(list) { const have = new Set(state.entries.map(e => e.id)); let n = 0; list.forEach(e => { if (!have.has(e.id)) { state.entries.push(e); n++; } }); save(); return n; },
    exportJSON() { return JSON.stringify(state, null, 1); },
    importJSON(txt) { const s = JSON.parse(txt); if (!Array.isArray(s.entries)) throw new Error('Not a backup file'); const n = S.importEntries(s.entries); if (s.settings) state.settings = { ...state.settings, ...s.settings }; save(); return n; },
    status(kcal) { const t = state.settings.target; if (kcal <= 0) return 'none'; if (kcal < 1000) return 'low'; if (kcal <= t) return 'ok'; if (kcal <= t * 1.1) return 'near'; return 'over'; }
  };
  window.Store = S;
})();
