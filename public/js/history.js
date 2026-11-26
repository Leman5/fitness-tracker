(() => {
  const R = [['7', 'Past 7 days'], ['14', 'Past 14 days'], ['30', 'Past 30 days'], ['90', 'Past 90 days'], ['week', 'This week'], ['month', 'This month'], ['all', 'All time'], ['custom', 'Custom']];
  let range = '7', from, to, open = null;
  const today = Store.today();
  function bounds() {
    if (range === 'custom') return [from || today, to || today];
    if (range === 'all') return [Store.firstDate() || today, today];
    if (range === 'week') { const d = Store.parse(today), off = (d.getDay() + 6) % 7; return [Store.addDays(today, -off), today]; }
    if (range === 'month') return [today.slice(0, 8) + '01', today];
    return [Store.addDays(today, -(+range - 1)), today];
  }
  function chips() { $('#ranges').innerHTML = R.map(([k, l]) => `<button class="chip ${k === range ? 'on' : ''}" data-r="${k}">${l}</button>`).join(''); $$('#ranges .chip').forEach(c => c.onclick = () => { range = c.dataset.r; if (range === 'custom') { [from, to] = bounds(); } $('#custom').hidden = range !== 'custom'; $('#from').value = from || today; $('#to').value = to || today; chips(); render(); }); }
  $('#from').onchange = e => { from = e.target.value; render(); }; $('#to').onchange = e => { to = e.target.value; render(); };

  function render() {
    const S = Store.settings, [a, b] = bounds(); if (a > b) return;
    const days = Store.days(a, b), logged = days.filter(d => d.logged), n = logged.length;
    $('#rangeLbl').textContent = `${niceDate(a)} to ${niceDate(b)} · ${days.length} days · ${n} logged`;
    const avg = k => n ? Store.sum(logged, k) / n : 0;
    const ok = logged.filter(d => d.kcal <= S.target && d.kcal >= 1000).length, over = logged.filter(d => d.kcal > S.target).length, low = logged.filter(d => d.kcal < 1000).length;
    const deficit = logged.reduce((t, d) => t + (S.maintenance - d.kcal), 0), kg = deficit / 7700;
    const protHit = logged.filter(d => d.protein >= S.protein * 0.9).length;
    $('#kpi').innerHTML = [['Avg calories / day', fmt(avg('kcal')), `target ${fmt(S.target)}`], ['Days on target', `${ok} / ${n}`, `${over} over · ${low} too low`], ['Avg protein / day', fmt(avg('protein')) + ' g', `goal ${S.protein} g · hit ${protHit} days`], ['Est. fat loss', (kg >= 0 ? '' : '+') + Math.abs(kg).toFixed(2) + ' kg', `${fmt(deficit)} kcal deficit vs ${fmt(S.maintenance)}`]].map(([l, v, s]) => `<div><small>${l}</small><b>${v}</b><small>${s}</small></div>`).join('');
    const lab = days.map(d => shortDate(d.date));
    const scaleX = { ticks: { maxTicksLimit: innerWidth < 700 ? 5 : 10, autoSkip: true, maxRotation: 0 } };
    draw('cKcal', { type: 'bar', data: { labels: lab, datasets: [{ label: 'kcal', data: days.map(d => d.logged ? d.kcal : null), backgroundColor: days.map(d => COLORS[Store.status(d.kcal)]), borderRadius: 4, order: 1 }, targetLine(days.length, S.target, `Target ${S.target}`)] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => { const d = days[c.dataIndex]; return d.logged ? `${d.meals.length} meals · ${Math.round(d.protein)} g protein` : 'Not logged'; } } } }, scales: { x: scaleX, y: { beginAtZero: true } } } });
    draw('cProt', { type: 'line', data: { labels: lab, datasets: [{ label: 'Protein g', data: days.map(d => d.logged ? Math.round(d.protein) : null), borderColor: '#2563eb', backgroundColor: '#2563eb22', fill: true, tension: .3, spanGaps: true, order: 1 }, targetLine(days.length, S.protein, 'Goal')] }, options: { plugins: { legend: { display: false } }, scales: { x: scaleX, y: { beginAtZero: true } } } });
    let cum = 0; const cumData = days.map(d => d.logged ? +((cum += (S.maintenance - d.kcal)) / 7700).toFixed(2) : (cum / 7700 ? +(cum / 7700).toFixed(2) : 0));
    draw('cDef', { type: 'line', data: { labels: lab, datasets: [{ label: 'kg', data: cumData, borderColor: '#16a34a', backgroundColor: '#16a34a22', fill: true, tension: .3, pointRadius: 0 }] }, options: { plugins: { legend: { display: false } }, scales: { x: scaleX } } });
    const mm = logged.flatMap(d => d.meals).filter(m => (+m.carbs || 0) + (+m.fat || 0) > 0); const P = Store.sum(mm, 'protein') * 4, C = Store.sum(mm, 'carbs') * 4, F = Store.sum(mm, 'fat') * 9;
    draw('cMacro', { type: 'doughnut', data: { labels: ['Protein', 'Carbs', 'Fat'], datasets: [{ data: [P, C, F].map(Math.round), backgroundColor: ['#2563eb', '#d97706', '#db2777'] }] }, options: { cutout: '60%', plugins: { legend: { position: 'bottom' } } } });
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], sums = wd.map(() => [0, 0]);
    logged.forEach(d => { const i = (Store.parse(d.date).getDay() + 6) % 7; sums[i][0] += d.kcal; sums[i][1]++; });
    const wv = sums.map(s => s[1] ? Math.round(s[0] / s[1]) : 0);
    draw('cWeek', { type: 'bar', data: { labels: wd, datasets: [{ label: 'Avg kcal', data: wv, backgroundColor: wv.map(v => v > S.target ? COLORS.over : COLORS.ok), borderRadius: 6, order: 1 }, targetLine(7, S.target)] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } } });
    const types = ['Breakfast', 'Brunch', 'Lunch', 'Snack', 'Dinner'], tv = types.map(t => { const m = logged.flatMap(d => d.meals).filter(x => x.meal === t); return n ? Math.round(Store.sum(m, 'kcal') / n) : 0; });
    draw('cType', { type: 'bar', data: { labels: types, datasets: [{ label: 'kcal per logged day', data: tv, backgroundColor: '#0f766e', borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } });
    const miss = days.length - n;
    draw('cOut', { type: 'doughnut', data: { labels: ['On target', 'Slightly over', 'Over', 'Too low (<1000)', 'Not logged'], datasets: [{ data: [ok, logged.filter(d => d.kcal > S.target && d.kcal <= S.target * 1.1).length, logged.filter(d => d.kcal > S.target * 1.1).length, low, miss], backgroundColor: [COLORS.ok, COLORS.near, COLORS.over, COLORS.low, COLORS.none] }] }, options: { cutout: '55%', plugins: { legend: { position: 'bottom' } } } });
    // verdict
    let v;
    if (!n) v = 'No meals logged in this period yet.';
    else { const d = avg('kcal') - S.target; v = `You logged ${n} of ${days.length} days. On average you ate ${fmt(avg('kcal'))} kcal, which is ${d > 0 ? fmt(d) + ' above' : fmt(-d) + ' below'} your ${fmt(S.target)} target. ${ok} days were on target. Protein averaged ${fmt(avg('protein'))} g against a ${S.protein} g goal${avg('protein') < S.protein * 0.8 ? ', so protein is the main thing to improve' : ''}. ${kg > 0 ? `If your numbers are accurate, that is roughly ${kg.toFixed(2)} kg of fat lost in this period.` : ''} ${miss ? `${miss} days have no log, so the real picture may differ.` : ''}`; }
    $('#verdict').textContent = v;
    // table
    $('#tbl').innerHTML = '<tr><th>Date</th><th class="n">kcal</th><th class="n">Protein</th><th></th></tr>' + days.slice().reverse().map(d => { const st = Store.status(d.kcal); const lbl = { ok: 'On target', near: 'Slightly over', over: 'Over', low: 'Too low', none: 'Not logged' }[st];
      return `<tr class="row" data-d="${d.date}"><td>${niceDate(d.date)}</td><td class="n">${d.logged ? fmt(d.kcal) : '–'}</td><td class="n">${d.logged ? fmt(d.protein) + ' g' : '–'}</td><td><span class="pill" style="background:${COLORS[st]}">${lbl}</span></td></tr>` + (open === d.date ? `<tr><td colspan="4" class="note">${d.meals.map(m => `${esc(m.time || '')} ${esc(m.meal)}: ${esc(m.name)} (${fmt(m.kcal)} kcal, ${fmt(m.protein)} g)`).join('<br>') || 'Nothing logged'} <br><a href="index.html#${d.date}">Open this day</a></td></tr>` : ''); }).join('');
    $$('#tbl .row').forEach(r => r.onclick = () => { open = open === r.dataset.d ? null : r.dataset.d; render(); });
  }
  $('#csv').onclick = () => { const [a, b] = bounds(); const rows = [['date', 'time', 'meal', 'name', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'fibre_g']]; Store.days(a, b).forEach(d => d.meals.forEach(m => rows.push([m.date, m.time, m.meal, m.name, m.kcal, m.protein, m.carbs, m.fat, m.fibre]))); const csv = rows.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); el.download = `meals-${a}-to-${b}.csv`; el.click(); };
  window.addEventListener('ft:change', render);
  initSettings(); chips(); render();
})();
