window.$ = (s, r = document) => r.querySelector(s);
window.$$ = (s, r = document) => [...r.querySelectorAll(s)];
window.fmt = n => Math.round(n).toLocaleString('en-IN');
window.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
window.toast = (msg, ms = 2600) => { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), ms); };
window.niceDate = (s, long) => Store.parse(s).toLocaleDateString('en-IN', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
window.shortDate = s => Store.parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
window.COLORS = { ok: '#16a34a', near: '#d97706', over: '#dc2626', low: '#6366f1', none: '#94a3b8' };

// Settings dialog shared by both pages
window.initSettings = function () {
  const dlg = $('#settingsDlg'); if (!dlg) return;
  $('#openSettings').onclick = () => { const s = Store.settings; $('#sTarget').value = s.target; $('#sProtein').value = s.protein; $('#sMaint').value = s.maintenance; $('#sPin').value = s.pin || ''; dlg.showModal(); };
  $('#saveSettings').onclick = e => { e.preventDefault(); Store.setSettings({ target: +$('#sTarget').value || 1290, protein: +$('#sProtein').value || 104, maintenance: +$('#sMaint').value || 1869, pin: $('#sPin').value.trim() }); dlg.close(); toast('Settings saved'); };
  $('#closeSettings').onclick = e => { e.preventDefault(); dlg.close(); };
  $('#exportBtn').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Store.exportJSON()], { type: 'application/json' })); a.download = `fitness-tracker-backup-${Store.today()}.json`; a.click(); };
  $('#importFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const n = Store.importJSON(await f.text()); toast(`Imported ${n} new meals`); } catch (err) { toast('Import failed: ' + err.message); } e.target.value = ''; };
  $('#seedBtn').onclick = async () => { try { const r = await fetch('data/seed.json'); const n = Store.importEntries(await r.json()); toast(n ? `Added ${n} past meals (26 Oct–21 Nov)` : 'Past meals already added'); } catch (err) { toast('Could not load past data'); } };
  $('#wipeBtn').onclick = () => { if (confirm('Delete ALL meals on this device? Export a backup first.') ) { localStorage.removeItem('ft.v1'); location.reload(); } };
};

// Installable app: offline cache (only on https or localhost)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
