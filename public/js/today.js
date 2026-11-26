(() => {
  const TYPES = [['Breakfast', '🍳'], ['Lunch', '🍛'], ['Snack', '🥜'], ['Dinner', '🍽️'], ['Brunch', '🥤']];
  let date = /^\d{4}-\d\d-\d\d$/.test(location.hash.slice(1)) ? location.hash.slice(1) : Store.today(), draft = null, mealType = 'Lunch', photoFull = null, photoThumb = null;
  const api = '/.netlify/functions/analyze';
  const headers = () => ({ 'content-type': 'application/json', ...(Store.settings.pin ? { 'x-app-pin': Store.settings.pin } : {}) });
  const scriptLoad = s => new Promise(r => { const e = document.createElement('script'); e.src = s; e.onload = r; document.head.appendChild(e); });

  function guessType() { const h = new Date().getHours(); return h < 10 ? 'Breakfast' : h < 12 ? 'Brunch' : h < 16 ? 'Lunch' : h < 19 ? 'Snack' : 'Dinner'; }
  const emoji = t => (TYPES.find(x => x[0] === t) || [, '🍴'])[1];

  function render() {
    const S = Store.settings, meals = Store.forDate(date);
    $('#date').value = date; $('#date').max = Store.today();
    const kcal = Store.sum(meals, 'kcal'), P = Store.sum(meals, 'protein'), C = Store.sum(meals, 'carbs'), F = Store.sum(meals, 'fat'), Fi = Store.sum(meals, 'fibre');
    const left = S.target - kcal, st = Store.status(kcal), pct = Math.min(1, kcal / S.target);
    $('#arc').style.strokeDashoffset = 590.6 * (1 - pct); $('#arc').style.stroke = kcal > S.target ? COLORS.over : kcal > S.target * 0.9 ? COLORS.near : COLORS.ok;
    $('#left').textContent = fmt(Math.abs(left)); $('#leftLbl').textContent = left >= 0 ? 'kcal left' : 'kcal over'; $('#of').textContent = `${fmt(kcal)} of ${fmt(S.target)}`;
    const bar = (id, v, t, txt) => { $(id).style.width = Math.min(100, v / t * 100) + '%'; };
    bar('#bP', P, S.protein); bar('#bC', C, 128); bar('#bF', F, 40); bar('#bFi', Fi, 25);
    $('#tP').textContent = `${fmt(P)} / ${S.protein} g`; $('#tC').textContent = `${fmt(C)} g`; $('#tF').textContent = `${fmt(F)} g`; $('#tFi').textContent = `${fmt(Fi)} / 25 g`;
    // insight
    const pg = S.protein - P; let msg;
    if (!meals.length) msg = `Nothing logged for ${niceDate(date)} yet. Target ${fmt(S.target)} kcal and about ${S.protein} g protein.`;
    else if (left < 0) msg = `You are ${fmt(-left)} kcal over target. Keep the next meal light and high in protein/fibre, and try a walk.`;
    else { msg = `${fmt(left)} kcal left`; if (pg > 5) msg += ` and ${fmt(pg)} g protein still to go, that is ${Math.round(pg / Math.max(left, 1) * 100)} g protein per 100 kcal needed, so pick lean protein (eggs, chicken, paneer, dal, curd).`; else msg += `. Protein goal is covered, nice.`; if (kcal && kcal < 1000 && new Date().getHours() >= 21 && date === Store.today()) msg += ' Careful: very low intake today, eat a proper meal.'; }
    $('#insight').textContent = msg;
    // meals
    $('#meals').innerHTML = meals.length ? meals.map(m => `<div class="meal"><div>${m.photo ? `<img src="${m.photo}" alt="">` : `<div class="ph">${emoji(m.meal)}</div>`}</div>
      <div class="t"><b>${esc(m.name)}</b><small>${esc(m.meal)} · ${esc(m.time || '')}${m.source === 'ai' ? ' · AI ' + esc(m.confidence || '') : m.source === 'import' ? ' · imported' : ''}</small></div>
      <div class="k">${fmt(m.kcal)} kcal<small>${fmt(m.protein)} g protein</small></div><button class="icon" data-del="${m.id}" title="Delete">🗑️</button></div>`).join('') : '<div class="empty">No meals yet. Tap “Add meal”.</div>';
    $$('[data-del]').forEach(b => b.onclick = () => { if (confirm('Delete this meal?')) { Store.remove(b.dataset.del); toast('Meal deleted'); } });
    charts(meals, S);
  }

  function charts(meals, S) {
    let run = 0; const labels = meals.map(m => m.time || ''), data = meals.map(m => (run += +m.kcal || 0));
    draw('cRun', { type: 'line', data: { labels, datasets: [{ label: 'Consumed', data, borderColor: '#0f766e', backgroundColor: '#0f766e33', fill: true, stepped: true, pointRadius: 4, order: 1 }, targetLine(labels.length, S.target)] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: S.target * 1.1 } } } });
    const by = {}; meals.forEach(m => by[m.meal] = (by[m.meal] || 0) + (+m.kcal || 0));
    draw('cMeal', { type: 'doughnut', data: { labels: Object.keys(by), datasets: [{ data: Object.values(by), backgroundColor: ['#0f766e', '#2563eb', '#d97706', '#db2777', '#7c3aed'] }] }, options: { plugins: { legend: { position: 'bottom' } }, cutout: '62%' } });
    const days = Store.days(Store.addDays(date, -6), date);
    draw('c7', { type: 'bar', data: { labels: days.map(d => Store.parse(d.date).toLocaleDateString('en-IN', { weekday: 'short' })), datasets: [{ label: 'kcal', data: days.map(d => d.kcal), backgroundColor: days.map(d => COLORS[Store.status(d.kcal)]), borderRadius: 6, order: 1 }, targetLine(7, S.target)] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } } });
  }

  // ---------- Add meal dialog ----------
  const dlg = $('#addDlg');
  function typeChips() { $('#mealType').innerHTML = TYPES.map(([t, e]) => `<button type="button" class="chip ${t === mealType ? 'on' : ''}" data-t="${t}">${e} ${t}</button>`).join(''); $$('#mealType .chip').forEach(c => c.onclick = () => { mealType = c.dataset.t; typeChips(); }); }
  function openAdd() { draft = null; photoFull = photoThumb = null; mealType = guessType(); typeChips(); $('#desc').value = ''; $('#photoImg').hidden = true; $('#photoHint').hidden = false; $('#result').hidden = true; $('#save').hidden = true; $('#estimate').hidden = false; $('#manual').hidden = false; $('#mDate').value = date; const n = new Date(); $('#mTime').value = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); dlg.showModal(); }

  const resize = (img, max, q) => { const c = document.createElement('canvas'), s = Math.min(1, max / Math.max(img.width, img.height)); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  $('#photo').onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => { photoFull = resize(img, 1024, 0.8); photoThumb = resize(img, 160, 0.6); $('#photoImg').src = photoFull; $('#photoImg').hidden = false; $('#photoHint').hidden = true; URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(f); };

  function showDraft() {
    $('#result').hidden = false; $('#rName').textContent = draft.meal_name;
    $('#rItems').innerHTML = '<div class="it"><small></small><small style="text-align:right">kcal</small><small style="text-align:right">protein g</small></div>' + draft.items.map((it, i) => `<div class="it"><div>${esc(it.name)}<small>${esc(it.quantity)}</small></div><input data-k="${i}" type="number" inputmode="numeric" value="${it.kcal}" aria-label="kcal for ${esc(it.name)}"><input data-p="${i}" type="number" inputmode="decimal" value="${it.protein_g}" aria-label="protein for ${esc(it.name)}"><button class="icon" data-x="${i}" type="button" aria-label="Remove ${esc(it.name)}">✕</button></div>`).join('');
    $$('[data-k]').forEach(i => i.oninput = () => { draft.items[+i.dataset.k].kcal = +i.value || 0; tot(); });
    $$('[data-p]').forEach(i => i.oninput = () => { draft.items[+i.dataset.p].protein_g = +i.value || 0; tot(); });
    $$('[data-x]').forEach(b => b.onclick = () => { draft.items.splice(+b.dataset.x, 1); showDraft(); });
    $('#rNote').textContent = (draft.confidence ? `Confidence: ${draft.confidence}. ` : '') + (draft.notes || '') + ' You can edit any number before saving.';
    $('#save').hidden = false; $('#estimate').textContent = '✨ Re-estimate'; tot();
  }
  const tot = () => { const k = Store.sum(draft.items, 'kcal'), p = Store.sum(draft.items, 'protein_g'); $('#rTot').textContent = `${fmt(k)} kcal · ${Math.round(p)} g protein`; };

  $('#estimate').onclick = async () => {
    const desc = $('#desc').value.trim(); if (!desc && !photoFull) return toast('Add a photo or a description first');
    const b = $('#estimate'); b.disabled = true; b.innerHTML = '<span class="spin"></span>Thinking…';
    try {
      const r = await fetch(api, { method: 'POST', headers: headers(), body: JSON.stringify({ description: desc, image: photoFull, meal: mealType }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || r.statusText);
      if (!j.items.length) throw new Error('No food recognised. Try adding a description.');
      draft = { ...j, source: 'ai' }; showDraft();
    } catch (e) { toast('AI error: ' + e.message, 6000); b.textContent = '✨ Estimate with AI'; }
    b.disabled = false; if (draft) b.textContent = '✨ Re-estimate';
  };
  $('#manual').onclick = () => { draft = { meal_name: $('#desc').value.trim().slice(0, 60) || 'Meal', items: [{ name: $('#desc').value.trim() || 'Meal', quantity: '', kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fibre_g: 0 }], source: 'manual', confidence: '', notes: 'Manual entry.' }; showDraft(); };
  $('#save').onclick = () => {
    const it = draft.items; if (!it.length) return toast('Nothing to save');
    Store.add({ date: $('#mDate').value || date, time: $('#mTime').value, meal: mealType, name: draft.meal_name, kcal: Math.round(Store.sum(it, 'kcal')), protein: +Store.sum(it, 'protein_g').toFixed(1), carbs: +Store.sum(it, 'carbs_g').toFixed(1), fat: +Store.sum(it, 'fat_g').toFixed(1), fibre: +Store.sum(it, 'fibre_g').toFixed(1), source: draft.source, confidence: draft.confidence, items: it, photo: photoThumb, note: draft.notes || '' });
    date = $('#mDate').value || date; dlg.close(); toast('Meal added'); render();
  };
  $('#cancelAdd').onclick = () => dlg.close(); $('#add').onclick = openAdd;

  $('#coach').onclick = async () => {
    const S = Store.settings, m = Store.forDate(date), k = Store.sum(m, 'kcal'), p = Store.sum(m, 'protein'); const out = $('#coachOut'); out.textContent = 'Thinking…';
    const summary = `Time now: ${new Date().toTimeString().slice(0, 5)}. Target ${S.target} kcal, ${S.protein} g protein. Eaten so far: ${k} kcal, ${Math.round(p)} g protein. Meals: ${m.map(x => x.name + ' (' + x.kcal + ' kcal)').join('; ') || 'none'}.`;
    try { const r = await fetch(api, { method: 'POST', headers: headers(), body: JSON.stringify({ mode: 'coach', summary }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); out.textContent = j.tip; } catch (e) { out.textContent = 'Could not reach the AI: ' + e.message; }
  };

  $('#prev').onclick = () => { date = Store.addDays(date, -1); render(); };
  $('#next').onclick = () => { if (date < Store.today()) { date = Store.addDays(date, 1); render(); } };
  $('#goToday').onclick = () => { date = Store.today(); render(); };
  $('#date').onchange = e => { date = e.target.value || date; render(); };
  let tx = 0, ty = 0;
  const main = $('main');
  main.addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; }, { passive: true });
  main.addEventListener('touchend', e => {
    if (e.target.closest('canvas')) return;
    const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 50) return;
    if (dx > 0) $('#prev').click(); else if (date < Store.today()) $('#next').click();
  }, { passive: true });
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (/^\d{4}-\d\d-\d\d$/.test(h)) { date = h; render(); } });
  window.addEventListener('ft:change', render);
  initSettings(); render();
})();
