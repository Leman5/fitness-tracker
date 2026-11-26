// Browser smoke test: node test/run.js  (needs playwright)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'public');
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.end(fs.readFileSync(p)); }).listen(0);
(async () => {
  const b = await chromium.launch(), port = srv.address().port, base = `http://localhost:${port}/`;
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await pg.route('**/.netlify/functions/analyze', async r => { const body = JSON.parse(r.request().postData()); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body.mode === 'coach' ? { tip: 'Eat 2 eggs and a katori of dal.' } : { meal_name: 'Dal rice', items: [{ name: 'Dal', quantity: '1 katori', kcal: 150, protein_g: 9, carbs_g: 20, fat_g: 4, fibre_g: 5 }, { name: 'Rice', quantity: '100 g cooked', kcal: 130, protein_g: 2.7, carbs_g: 28, fat_g: .3, fibre_g: .4 }], confidence: 'medium', notes: 'Assumed a medium katori.', web_search: true }) }); });
  await pg.goto(base + 'index.html'); await pg.click('#openSettings'); await pg.click('#seedBtn'); await pg.waitForTimeout(500); await pg.click('#closeSettings');
  await pg.click('#add'); await pg.fill('#desc', 'dal rice'); await pg.click('#estimate'); await pg.waitForSelector('#save:not([hidden])');
  const tot = await pg.textContent('#rTot'); console.log('AI total:', tot); await pg.click('#save'); await pg.waitForTimeout(700);
  console.log('left:', await pg.textContent('#left'), await pg.textContent('#leftLbl'), '| meals:', (await pg.$$('.meal')).length);
  await pg.click('#coach'); await pg.waitForTimeout(300); console.log('coach:', await pg.textContent('#coachOut'));
  await pg.screenshot({ path: '/tmp/today.png', fullPage: true });
  await pg.goto(base + 'history.html'); await pg.click('[data-r="30"]'); await pg.waitForTimeout(800); console.log('kpi:', (await pg.textContent('#kpi')).replace(/\s+/g, ' '));
  await pg.click('[data-r="custom"]'); await pg.fill('#from', '2026-11-01'); await pg.fill('#to', '2026-11-10'); await pg.waitForTimeout(600); console.log('range:', await pg.textContent('#rangeLbl'));
  await pg.click('[data-r="all"]'); await pg.waitForTimeout(600); await pg.click('#tbl .row'); await pg.screenshot({ path: '/tmp/history.png', fullPage: true });
  console.log('errors:', errs.length ? errs : 'none'); await b.close(); srv.close(); process.exit(errs.length ? 1 : 0);
})();
