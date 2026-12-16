// Crushing app checklist runner. See checklist.md for what each line means.
//   node run.mjs [url] [widths]        default: live URL, 360,412
// Needs: npm i puppeteer-core, and google-chrome on the machine.
import puppeteer from 'puppeteer-core';

const APP = process.argv[2] || 'https://mohamedfakeh23-ops.github.io/crushing/';
const WIDTHS = (process.argv[3] || '360,412').split(',').map(Number);

const POURS = [
  {id:'c1',pourNo:'P-1042',date:'2026-12-09',station:'ST-3',elName:'SP10-P02&05',elType:'C',grade:'C40',qty:42,groups:2,
   r7:{'1':[['8100','512'],['8220','498'],['8050','520']],'2':[['8180','505'],['',''],['','']]}},
  {id:'c2',pourNo:'P-1041',date:'2026-12-08',station:'ST-1',elName:'C1-COL',elType:'C',grade:'C35',qty:18,groups:1,
   r7:{'1':[['8100','470'],['8150','465'],['8090','480']]}},
  {id:'c3',pourNo:'P-1040',date:'2026-12-02',station:'ST-2',elName:'SP12-FT',elType:'C',grade:'C30',qty:60,groups:3},
  {id:'c4',pourNo:'P-1039',date:'2026-12-16',station:'ST-4',elName:'FND-2',elType:'C',grade:'C25',qty:24,groups:1},
  {id:'c5',pourNo:'P-1038',date:'2026-12-15',station:'ST-3',elName:'SP9-BEAM',elType:'C',grade:'C40',qty:33,groups:2},
];

const results = [];
function check(id, ok, detail) { results.push({id, ok: !!ok, detail}); }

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
  await page.evaluate(() => {['keyModal','encBar','lateBan','errBar'].forEach(id => {const e = document.getElementById(id); if (e) e.style.display = 'none';});});
}

for (const w of WIDTHS) {
  // ---------- technician landing ----------
  {
    const {page, errs} = await newPage(w);
    await seed(page, 'tech');
    const land = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.throw')];
      const dates = rows.map(r => {
        const em = r.querySelector('em'); const sp = em ? em.querySelectorAll('span') : [];
        return sp[1] ? sp[1].textContent.trim() : '';
      });
      const vis = id => {const e = document.getElementById(id); return e ? getComputedStyle(e).display !== 'none' : false;};
      return {n: rows.length, dates, text: document.body.innerText || '',
        dateBar: vis('dateBar'), install: vis('installBtn'), verChip: vis('verChip'), esc: vis('escBtn')};
    });
    check(`L1 rows == pours (${w})`, land.n === POURS.length, `rows=${land.n}`);
    const asNum = s => {const p = s.split('/'); return p.length === 2 ? (+p[1]) * 100 + (+p[0]) : 0;};
    let desc = true;
    for (let i = 1; i < land.dates.length; i++) if (asNum(land.dates[i]) > asNum(land.dates[i-1])) desc = false;
    check(`L2 newest first (${w})`, desc, land.dates.join(' > '));
    const bad = ['Import log', 'WhatsApp', 'Excel', 'Send all', 'Due today', 'Add to home screen'].filter(t => land.text.includes(t));
    check(`L3 no admin furniture on technician screen (${w})`, bad.length === 0, bad.join(', ') || 'clean');
    check(`L4 date chips hidden (${w})`, !land.dateBar, `dateBar visible=${land.dateBar}`);
    check(`L5 install button hidden (${w})`, !land.install, `installBtn visible=${land.install}`);
    check(`L6 nothing floating (${w})`, !land.verChip && !land.esc, `verChip=${land.verChip} escBtn=${land.esc}`);

    await page.evaluate(() => {const b = document.querySelector('.throw'); if (b) b.click();});
    await new Promise(r => setTimeout(r, 600));
    const opened = await page.evaluate(() => {
      const pg = document.getElementById('pgTEntry');
      return {open: pg ? !pg.classList.contains('hide') : false};
    });
    check(`E1 row opens entry screen (${w})`, opened.open, `pgTEntry open=${opened.open}`);
    // shape picker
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
    const pv = await page.evaluate(() => ({
      strip: (document.querySelector('.thpv') || {}).textContent || '',
      rows: document.querySelectorAll('.throw').length,
    }));
    check(`V1 preview opens without a code (${w})`, pv.rows === POURS.length && pv.strip.length > 0, `rows=${pv.rows} strip="${pv.strip}"`);

    // open the 2-group pour
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.throw')];
      const target = rows.find(r => r.textContent.includes('مجموعتان')) || rows[0];
      target.click();
    });
    await new Promise(r => setTimeout(r, 700));
    const ent = await page.evaluate(() => {
      const de = document.documentElement;
      const pg = document.getElementById('pgTEntry');
      const tabs = [...document.querySelectorAll('#teTabs .tetab')];
      const cols = [...document.querySelectorAll('#teCols .tecol')];
      const colTxt = cols.map(c => c.innerText);
      const save = document.getElementById('teSave');
      return {
        open: pg ? !pg.classList.contains('hide') : false,
        tabs: tabs.map(t => t.textContent.trim()),
        ncols: cols.length,
        colTxt,
        scrollH: de.scrollHeight, innerH: innerHeight,
        hOver: de.scrollWidth > de.clientWidth,
        saveBottom: save ? Math.round(save.getBoundingClientRect().bottom) : -1,
        colTops: cols.map(c => Math.round(c.getBoundingClientRect().top)),
      };
    });
    check(`V2 preview opens the technician entry screen (${w})`, ent.open, `open=${ent.open}`);
    check(`E2 one group per screen with tabs (${w})`, ent.tabs.length >= 2 && ent.tabs[0] === '1', `tabs=${ent.tabs.join(',')}`);
    check(`E3 three columns side by side (${w})`, ent.ncols === 3 && new Set(ent.colTops).size === 1, `cols=${ent.ncols} tops=${ent.colTops.join(',')}`);
    const labelsOk = ent.colTxt.every(t => t.includes('وزن (جم)') && t.includes('حمل (kN)') && t.includes('صورة') && t.includes('شكل'));
    check(`E4 weight/load/photo/shape in every column (${w})`, labelsOk, labelsOk ? 'all 3 columns' : ent.colTxt.join(' || ').slice(0, 160));
    check(`E5 no vertical scrolling (${w})`, ent.scrollH <= ent.innerH + 1, `scrollH=${ent.scrollH} innerH=${ent.innerH}`);
    check(`E6 nothing clipped horizontally (${w})`, !ent.hOver, `scrollW overflow=${ent.hOver}`);
    check(`E7 save bar on screen (${w})`, ent.saveBottom > 0 && ent.saveBottom <= ent.innerH, `saveBottom=${ent.saveBottom} innerH=${ent.innerH}`);

    // formulas: 8100 g and 500 kN in cube 1
    const f = await page.evaluate(async () => {
      const wIn = document.querySelector('.tecw[data-i="0"]'), lIn = document.querySelector('.tecl[data-i="0"]');
      if (!wIn || !lIn) return {err: 'no inputs'};
      wIn.value = '8100'; wIn.dispatchEvent(new Event('input', {bubbles: true}));
      lIn.value = '500'; lIn.dispatchEvent(new Event('input', {bubbles: true}));
      await new Promise(r => setTimeout(r, 300));
      const dens = (document.querySelector('.tecd[data-d="0"]') || {}).textContent || '';
      const stress = (document.querySelector('.tecs[data-s="0"]') || {}).textContent || '';
      const avg = (document.getElementById('teAvg') || {}).textContent || '';
      return {dens: dens.trim(), stress: stress.trim(), avg: avg.trim()};
    });
    check(`F1 8100 g reads 2.40 g/cm³ (${w})`, /2\.40/.test(f.dens || ''), `density="${f.dens}"`);
    check(`F2 500 kN reads 22.2 MPa (${w})`, /22\.2/.test(f.stress || '') && /22\.2/.test(f.avg || ''), `stress="${f.stress}" avg="${f.avg}"`);

    // save must write nothing
    await page.evaluate(() => {const s = document.getElementById('teSave'); if (s) s.click();});
    await new Promise(r => setTimeout(r, 400));
    const after = await page.evaluate(() => localStorage.getItem('pours_v4'));
    check(`V3 preview writes nothing (${w})`, after === before, after === before ? 'pours unchanged' : 'POURS CHANGED');

    // back to admin
    await page.evaluate(() => {const b = document.getElementById('teBack'); if (b) b.click();});
    await new Promise(r => setTimeout(r, 400));
    await page.evaluate(() => {const b = document.getElementById('prevBack'); if (b) b.click();});
    await new Promise(r => setTimeout(r, 700));
    const back = await page.evaluate(() => ({
      techmode: document.body.classList.contains('techmode'),
      nav: (document.querySelector('nav') || {}).style.display || '',
      adminHome: (() => {const s = document.getElementById('statsBox'); return s ? !s.classList.contains('hide') : false;})(),
    }));
    check(`V4 preview returns to the admin home (${w})`, !back.techmode && back.adminHome, `techmode=${back.techmode} nav=${back.nav} adminHome=${back.adminHome}`);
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
