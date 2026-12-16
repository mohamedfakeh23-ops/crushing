// Crushing app checklist runner. See checklist.md for what each line means.
//   node run.mjs [url] [widths]        default: live URL, 360,412
// Needs: npm i puppeteer-core, and google-chrome on the machine.
import puppeteer from 'puppeteer-core';

const APP = process.argv[2] || 'https://mohamedfakeh23-ops.github.io/crushing/';
const WIDTHS = (process.argv[3] || '360,412').split(',').map(Number);

const iso = off => {const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10);};
const full7 = {'1': [['8100', '512'], ['8220', '498'], ['8050', '520']]};
const P = (id, no, date, groups, r7) => ({id, pourNo: no, date, station: 'ST-3', elName: 'SP10-P02&05', elType: 'C', grade: 'C40', qty: 42, groups, r7});
const POURS = [
  P('a', 'P-1050', iso(-7), 2, {'1': [['8100', '512'], ['8220', '498'], ['8050', '520']], '2': [['8180', '505'], ['', ''], ['', '']]}),
  P('b', 'P-0901', iso(-28), 1, full7),
  P('c', 'P-1049', iso(-8), 1, null),
  P('d', 'P-0902', iso(-29), 1, full7),
  P('e', 'P-1115', iso(-9), 1, null),
  P('f', 'P-1116', iso(-10), 2, null),
  P('g', 'P-1030', iso(-11), 1, null),
  P('h', 'P-1051', iso(0), 1, null),
  P('i', 'P-1048', iso(-7), 1, full7),
];

const results = [];
const check = (id, ok, detail) => results.push({id, ok: !!ok, detail});

const browser = await puppeteer.launch({executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox']});

async function newPage(w) {
  const page = await browser.newPage();
  await page.setViewport({width: w, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = req.url();
    if (/pours\.json|results\/|archive\//.test(u)) req.abort().catch(() => {}); else req.continue().catch(() => {});
  });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(APP, {waitUntil: 'networkidle2'});
  await new Promise(r => setTimeout(r, 600));
  return {page, errs};
}

async function seed(page, mode) {
  await page.evaluate((pours, mode) => {
    localStorage.setItem('pours_v4', JSON.stringify(pours));
    const cfg = Object.assign({}, window.CFG, {
      mode: mode, active: true, techName: mode === 'admin' ? 'محمد' : 'رجب', perGroup: 3,
      people: [{name: 'رجب', role: 'tech'}],
    });
    localStorage.setItem('cfg_v4', JSON.stringify(cfg));
  }, POURS, mode);
  await page.reload({waitUntil: 'networkidle2'});
  await new Promise(r => setTimeout(r, 1200));
  await page.evaluate(() => {['keyModal', 'encBar', 'lateBan', 'errBar'].forEach(id => {const e = document.getElementById(id); if (e) e.style.display = 'none';});});
}

const landingProbe = () => {
  const de = document.documentElement;
  const rows = [...document.querySelectorAll('.throw')].map(r => r.querySelector('b').textContent.trim());
  const ages = [...document.querySelectorAll('.thage')].map(a => ({age: a.querySelector('b').textContent.trim(), n: a.querySelector('i').textContent.trim()}));
  const tabs = [...document.querySelectorAll('.thdaytab')].map(t => {
    const r = t.getBoundingClientRect();
    return {label: t.querySelector('b').textContent.trim(), date: t.querySelector('span').textContent.trim(), n: t.querySelector('i').textContent.trim(),
      off: t.disabled, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width)};
  });
  const over = [];
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > de.clientWidth + 0.6 || r.left < -0.6)) over.push(el.tagName + '.' + String(el.className).slice(0, 20));
  });
  const vis = id => {const e = document.getElementById(id); return e ? getComputedStyle(e).display !== 'none' : false;};
  return {rows, ages, tabs, text: document.body.innerText || '', hOver: de.scrollWidth > de.clientWidth, overflowing: over.slice(0, 4),
    scrollH: de.scrollHeight, innerH: innerHeight,
    dateBar: vis('dateBar'), install: vis('installBtn'), verChip: vis('verChip'), esc: vis('escBtn')};
};

for (const w of WIDTHS) {
  // ---------- technician landing: search, date strip, 7/28 counters, list ----------
  {
    const {page, errs} = await newPage(w);
    await seed(page, 'tech');
    const L = await page.evaluate(() => {
      const de = document.documentElement;
      const chips = [...document.querySelectorAll('#techDateBar .dbtn')].map(b => ({t: b.textContent.trim(), on: b.classList.contains('on')}));
      const ages = [...document.querySelectorAll('.thagebtn')].map(b => ({label: b.querySelector('b').textContent.trim(), n: b.querySelector('i').textContent.trim(), on: b.classList.contains('on')}));
      const rows = [...document.querySelectorAll('.throw')].map(r => r.querySelector('b').textContent.trim());
      const ph = (document.getElementById('techSearch') || {}).placeholder || '';
      const over = [];
      document.querySelectorAll('body *').forEach(el => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        if (el.closest('#techDateBar')) return;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > de.clientWidth + 0.6 || r.left < -0.6)) over.push(el.tagName + '.' + String(el.className).slice(0, 20));
      });
      const vis = id => {const e = document.getElementById(id); return e ? getComputedStyle(e).display !== 'none' : false;};
      return {chips, ages, rows, ph, text: document.body.innerText || '', hOver: de.scrollWidth > de.clientWidth,
        overflowing: over.slice(0, 4), scrollH: de.scrollHeight, innerH: innerHeight,
        install: vis('installBtn'), verChip: vis('verChip'), esc: vis('escBtn')};
    });
    check(`L1 Arabic search field on the technician tab (${w})`, /[\u0600-\u06FF]/.test(L.ph) && !/[A-Za-z]{3,}/.test(L.ph), `placeholder="${L.ph}"`);
    const todayOn = L.chips.find(c => c.on);
    check(`L2 date strip with اليوم selected (${w})`, !!todayOn && todayOn.t === 'اليوم', `selected=${todayOn ? todayOn.t : 'none'} chips=${L.chips.length}`);
    check(`L3 two age counters with their numbers (${w})`, L.ages.length === 2 && L.ages[0].n === '1' && L.ages[1].n === '1' && L.ages[0].on,
      L.ages.map(a => a.label + '=' + a.n + (a.on ? '*' : '')).join(' '));
    check(`L4 list shows today's 7-day pour (${w})`, L.rows.length === 1 && L.rows[0] === 'P-1050', L.rows.join(','));
    const sw28 = await page.evaluate(async () => {
      const b = [...document.querySelectorAll('.thagebtn')].find(x => /28/.test(x.textContent)); b.click();
      await new Promise(r => setTimeout(r, 250));
      return [...document.querySelectorAll('.throw')].map(r => r.querySelector('b').textContent.trim());
    });
    check(`L5 the 28-day counter switches the list (${w})`, sw28.length === 1 && sw28[0] === 'P-0901', sw28.join(','));
    const wantChip = iso(-1).slice(8) + '/' + iso(-1).slice(5, 7);
    const day = await page.evaluate(async (want) => {
      const b = [...document.querySelectorAll('#techDateBar .dbtn')].find(x => x.textContent.trim() === want)
        || [...document.querySelectorAll('#techDateBar .dbtn')].find(x => x.textContent.trim() !== 'اليوم' && !x.classList.contains('on'));
      if (!b) return {err: 'no other chip'};
      const label = b.textContent.trim(); b.click();
      await new Promise(r => setTimeout(r, 250));
      return {label, rows: [...document.querySelectorAll('.throw')].map(r => r.querySelector('b').textContent.trim()),
        on: [...document.querySelectorAll('#techDateBar .dbtn.on')].map(x => x.textContent.trim())};
    }, wantChip);
    check(`L6 picking another date shows that day's pours (${w})`, day.on && day.on[0] === day.label && (day.rows || []).length > 0, `${day.label} -> ${(day.rows || []).join(',')}`);
    const search = await page.evaluate(async () => {
      const i = document.getElementById('techSearch');
      i.value = '1049'; i.dispatchEvent(new Event('input', {bubbles: true}));
      await new Promise(r => setTimeout(r, 200));
      const hit = [...document.querySelectorAll('.throw')].map(r => r.querySelector('b').textContent.trim());
      i.value = 'zzzz'; i.dispatchEvent(new Event('input', {bubbles: true}));
      await new Promise(r => setTimeout(r, 200));
      const miss = [...document.querySelectorAll('.throw')].length;
      const empty = (document.querySelector('#techList .thempty') || {}).textContent || '';
      i.value = ''; i.dispatchEvent(new Event('input', {bubbles: true}));
      return {hit, miss, empty};
    });
    check(`L7 search filters the list (${w})`, search.hit.includes('P-1049') && search.miss === 0 && /مفيش/.test(search.empty),
      `hit=${(search.hit || []).join(',')} missRows=${search.miss} empty="${search.empty}"`);
    const bad = ['Import log', 'WhatsApp', 'Excel', 'Send all', 'Add to home screen', 'Not you? switch user', 'Search by pour no'].filter(t => L.text.includes(t));
    check(`L8 no English admin furniture on the technician screen (${w})`, bad.length === 0, bad.join(', ') || 'clean');
    check(`L9 install button hidden (${w})`, !L.install, `installBtn visible=${L.install}`);
    check(`L10 nothing floating (${w})`, !L.verChip && !L.esc, `verChip=${L.verChip} escBtn=${L.esc}`);
    check(`L11 nothing clipped horizontally (${w})`, !L.hOver, JSON.stringify(L.overflowing));

    const ent = await page.evaluate(async () => {
      const today = [...document.querySelectorAll('#techDateBar .dbtn')].find(x => x.textContent.trim() === 'اليوم');
      if (today) today.click();
      await new Promise(x => setTimeout(x, 250));
      const a28 = [...document.querySelectorAll('.thagebtn')].find(x => /28/.test(x.textContent));
      if (a28) a28.click();
      await new Promise(x => setTimeout(x, 250));
      const rows = [...document.querySelectorAll('.throw')];
      const r = rows[0];
      if (!r) return {open: false};
      r.click();
      await new Promise(x => setTimeout(x, 500));
      return {open: !document.getElementById('pgTEntry').classList.contains('hide'),
        sub: (document.getElementById('teEl') || {}).textContent || ''};
    });
    check(`E1 row opens the entry screen at its own age (${w})`, ent.open && ent.sub.includes('28 يوم'), `open=${ent.open} sub="${ent.sub}"`);

    const pat = await page.evaluate(async () => {
      const b = document.querySelector('.tecpat[data-pt="0"]');
      if (!b) return {err: 'no shape button'};
      b.click();
      await new Promise(r => setTimeout(r, 400));
      const ov = document.getElementById('patOv');
      const cells = ov ? [...ov.querySelectorAll('.patcell')] : [];
      const txt = ov ? ov.innerText : '';
      const names = cells.map(c => (c.querySelector('b') || {}).textContent || '');
      const out = {n: cells.length, ok: /مقبول/.test(txt), bad: /مرفوض/.test(txt), arabic: names.filter(x => /[\u0600-\u06FF]/.test(x)).length};
      ov && ov.remove();
      return out;
    });
    check(`P1 twelve Arabic failure shapes, accepted/rejected (${w})`, pat.n === 12 && pat.ok && pat.bad && pat.arabic === 12, `cells=${pat.n} ok=${pat.ok} bad=${pat.bad} arabic=${pat.arabic}`);
    if (errs.length) check(`no page errors (${w})`, false, errs.join(' | '));
    await page.close();
  }

  // ---------- entry screen through the admin preview (writes nothing) ----------
  {
    const {page, errs} = await newPage(w);
    await seed(page, 'admin');
    const before = await page.evaluate(() => localStorage.getItem('pours_v4'));
    await page.evaluate(() => {try {switchTab('pgSet')} catch (e) {} const b = document.getElementById('techOpenBtn'); if (b) b.click();});
    await new Promise(r => setTimeout(r, 700));
    const pv = await page.evaluate(landingProbe);
    check(`V1 preview opens without a code (${w})`, pv.rows.length >= 1 && pv.text.includes('معاينة شاشة الفني'), `rows=${pv.rows.length}`);

    await page.evaluate(() => {const r = document.querySelector('.throw'); if (r) r.click();});
    await new Promise(r => setTimeout(r, 700));
    const ent = await page.evaluate(() => {
      const de = document.documentElement;
      const pg = document.getElementById('pgTEntry');
      const tabs = [...document.querySelectorAll('#teTabs .tetab')];
      const cols = [...document.querySelectorAll('#teCols .tecol')];
      const save = document.getElementById('teSave');
      return {open: pg ? !pg.classList.contains('hide') : false,
        tabs: tabs.map(t => t.textContent.trim()), ncols: cols.length,
        colTxt: cols.map(c => c.innerText),
        scrollH: de.scrollHeight, innerH: innerHeight, hOver: de.scrollWidth > de.clientWidth,
        saveBottom: save ? Math.round(save.getBoundingClientRect().bottom) : -1,
        colTops: cols.map(c => Math.round(c.getBoundingClientRect().top))};
    });
    check(`V2 preview opens the technician entry screen (${w})`, ent.open, `open=${ent.open}`);
    check(`E2 one group per screen with tabs (${w})`, ent.tabs.length >= 2 && ent.tabs[0] === '1', `tabs=${ent.tabs.join(',')}`);
    check(`E3 three columns side by side (${w})`, ent.ncols === 3 && new Set(ent.colTops).size === 1, `cols=${ent.ncols} tops=${ent.colTops.join(',')}`);
    const labelsOk = ent.colTxt.every(t => t.includes('وزن (جم)') && t.includes('حمل (kN)') && t.includes('صورة') && t.includes('شكل'));
    check(`E4 weight/load/photo/shape in every column (${w})`, labelsOk, labelsOk ? 'all 3 columns' : ent.colTxt.join(' || ').slice(0, 160));
    check(`E5 no vertical scrolling (${w})`, ent.scrollH <= ent.innerH + 1, `scrollH=${ent.scrollH} innerH=${ent.innerH}`);
    check(`E6 nothing clipped horizontally (${w})`, !ent.hOver, `overflow=${ent.hOver}`);
    check(`E7 save bar on screen (${w})`, ent.saveBottom > 0 && ent.saveBottom <= ent.innerH, `saveBottom=${ent.saveBottom} innerH=${ent.innerH}`);

    const f = await page.evaluate(async () => {
      const wIn = document.querySelector('.tecw[data-i="0"]'), lIn = document.querySelector('.tecl[data-i="0"]');
      if (!wIn || !lIn) return {err: 'no inputs'};
      wIn.value = '8100'; wIn.dispatchEvent(new Event('input', {bubbles: true}));
      lIn.value = '500'; lIn.dispatchEvent(new Event('input', {bubbles: true}));
      await new Promise(r => setTimeout(r, 300));
      const per = [...document.querySelectorAll('.tecs')].map(e => parseFloat(e.textContent)).filter(v => !isNaN(v));
      const mean = per.length ? per.reduce((a, b) => a + b, 0) / per.length : null;
      return {dens: ((document.querySelector('.tecd[data-d="0"]') || {}).textContent || '').trim(),
        stress: ((document.querySelector('.tecs[data-s="0"]') || {}).textContent || '').trim(),
        avg: ((document.getElementById('teAvg') || {}).textContent || '').trim(),
        mean, nStress: per.length};
    });
    check(`F1 8100 g reads 2.40 g/cm³ (${w})`, /2\.40/.test(f.dens || ''), `density="${f.dens}"`);
    const avgNum = f.avg ? parseFloat((f.avg.match(/([0-9]+\.[0-9]+)/) || [])[1]) : NaN;
    check(`F2 500 kN reads 22.2 MPa and المتوسط is the mean of the cubes (${w})`,
      /22\.2/.test(f.stress || '') && f.mean != null && Math.abs(avgNum - f.mean) < 0.06,
      `stress="${f.stress}" avg="${f.avg}" mean=${f.mean && f.mean.toFixed(2)} cubes=${f.nStress}`);

    await page.evaluate(() => {const s = document.getElementById('teSave'); if (s) s.click();});
    await new Promise(r => setTimeout(r, 400));
    const after = await page.evaluate(() => localStorage.getItem('pours_v4'));
    check(`V3 preview writes nothing (${w})`, after === before, after === before ? 'pours unchanged' : 'POURS CHANGED');

    await page.evaluate(() => {const b = document.getElementById('teBack'); if (b) b.click();});
    await new Promise(r => setTimeout(r, 400));
    await page.evaluate(() => {const b = document.getElementById('prevBack'); if (b) b.click();});
    await new Promise(r => setTimeout(r, 700));
    const back = await page.evaluate(() => ({
      techmode: document.body.classList.contains('techmode'),
      nav: (document.querySelector('nav') || {}).style.display || '',
      adminHome: (() => {const s = document.getElementById('statsBox'); return s ? !s.classList.contains('hide') : false;})(),
    }));
    check(`V4 preview returns to the admin home (${w})`, !back.techmode && back.adminHome, `techmode=${back.techmode} adminHome=${back.adminHome}`);
    if (errs.length) check(`no page errors (${w})`, false, errs.join(' | '));
    await page.close();
  }
}

await browser.close();

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}${r.detail ? '  [' + r.detail + ']' : ''}`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
