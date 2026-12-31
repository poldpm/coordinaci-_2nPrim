/* FASES 8, 9 i 10 · Responsive, accessibilitat i consola/xarxa. */
const path = require('path');
const { chromium } = require('/home/user/coordinaci-_2nPrim/node_modules/playwright-core');
const Q = require('./prova_qa_comu');
const QA = path.join(Q.ARREL, '.qa');
require('fs').mkdirSync(QA, { recursive:true });

const AMPLADES = [
  { w:360, h:740, n:'360 (mòbil petit)' },
  { w:390, h:844, n:'390 (iPhone)' },
  { w:768, h:1024, n:'768 (tauleta)' },
  { w:1024, h:768, n:'1024 (tauleta horitzontal)' },
  { w:1440, h:900, n:'1440 (escriptori)' },
  { w:844, h:390, n:'844×390 (mòbil horitzontal)' },
];

/* Contrast WCAG, amb els degradats resolts (viuen a background-image). */
const CONTRAST = `(el) => {
  const lum = c => { const n=(c.match(/[\\d.]+/g)||[0,0,0]).map(Number);
    const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};
    return .2126*f(n[0])+.7152*f(n[1])+.0722*f(n[2]); };
  const fons = e => { let n=e; while(n && n!==document.documentElement){ const st=getComputedStyle(n);
      const gr=(st.backgroundImage||'').match(/rgba?\\([^)]+\\)/); if(gr) return gr[0];
      const bg=st.backgroundColor; if(bg && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(bg)) return bg;
      n=n.parentElement; } return 'rgb(255,255,255)'; };
  const a=lum(getComputedStyle(el).color), b=lum(fons(el));
  return Math.round(((Math.max(a,b)+.05)/(Math.min(a,b)+.05))*100)/100;
}`;

(async () => {
  const srv = Q.servidor();
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const T = Q.comptador();

  /* ---------- FASE 8 · RESPONSIVE ---------- */
  for (const v of AMPLADES) {
    T.bloc('FASE 8 · ' + v.n);
    const ctx = await b.newContext({ viewport:{ width:v.w, height:v.h } });
    const pg = await Q.obre(ctx, port);
    const mira = async (on) => pg.evaluate(() => {
      const d = document.documentElement;
      const fora = [];
      document.querySelectorAll('#app *').forEach(e => {
        const r = e.getBoundingClientRect();
        if (r.width && (r.right > d.clientWidth + 1 || r.left < -1)) fora.push((e.className || e.tagName) + '');
      });
      return { scroll: d.scrollWidth > d.clientWidth + 1, fora: [...new Set(fora)].slice(0, 5) };
    });
    let r = await mira('portada');
    T.cal(!r.scroll, 'portada: cap barra horitzontal');
    T.igual(r.fora, [], 'portada: res se’n surt');
    /* una secció densa: Gestió de grups (25 alumnes × caselles) */
    await pg.locator('.tile-pill').filter({ hasText:'Gestió de grups' }).click(); await pg.waitForTimeout(700);
    r = await mira('grups');
    T.cal(!r.scroll, 'Gestió de grups: cap barra horitzontal');
    T.igual(r.fora, [], 'Gestió de grups: res se’n surt');
    /* i els llibres */
    await pg.evaluate(() => { EINA = null; PENDING_EINA = 'llibres'; LLIB_NAV = true; openSection('eines'); });
    await pg.waitForTimeout(800);
    r = await mira('llibres');
    T.cal(!r.scroll, 'Llibres: cap barra horitzontal');
    T.igual(r.fora, [], 'Llibres: res se’n surt');
    /* àrea tàctil mínima al mòbil */
    if (v.w <= 420) {
      const petits = await pg.evaluate(() => {
        const out = [];
        document.querySelectorAll('#section button, #home button').forEach(x => {
          const r = x.getBoundingClientRect();
          if (r.width && (r.height < 30 || r.width < 30)) out.push((x.className || '') + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
        });
        return [...new Set(out)].slice(0, 6);
      });
      T.cal(petits.length === 0, 'cap botó per sota de 30×30 px' + (petits.length ? ': ' + petits.join(' · ') : ''));
    }
    if (v.w === 390) await pg.screenshot({ path: path.join(QA, 'qa-mobil-390.png'), fullPage:true });
    await ctx.close();
  }

  /* ---------- FASE 9 · ACCESSIBILITAT ---------- */
  T.bloc('FASE 9 · Accessibilitat');
  const ctx = await b.newContext({ viewport:{ width:1280, height:1000 } });
  const pg = await Q.obre(ctx, port);

  /* contrast dels textos principals de la portada */
  for (const [sel, nom] of [
    ['.hpanel-head h3', 'títol d’un panell'],
    ['.htitle', 'text d’una fila'],
    ['.avis-text', 'text d’un avís'],
    ['.avis-llegit', 'botó «marca’l com a llegit»'],
    ['.tile h3', 'títol d’una rajola'],
    ['.tile .t-meta', 'subtítol d’una rajola'],
    ['.topbar .me', 'el teu perfil'],
  ]) {
    const el = pg.locator(sel).first();
    if (!await el.count()) { T.cal(false, 'no he trobat ' + nom); continue; }
    const c = await el.evaluate(eval('(' + CONTRAST + ')'));
    T.cal(c >= 4.5, nom + ': contrast ' + c.toFixed(2) + (c >= 4.5 ? '' : ' ← per sota de 4,5'));
  }

  /* focus visible i ordre de teclat */
  const foc = await pg.evaluate(() => {
    const res = { visibles:0, invisibles:[], ordre:[] };
    const q = [...document.querySelectorAll('#app button, #app a[href], #app input, #app select, #app textarea')]
      .filter(e => e.offsetParent !== null).slice(0, 25);
    q.forEach(e => {
      e.focus();
      const s = getComputedStyle(e);
      const te = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0)
        || /inset|0 0 0/.test(s.boxShadow) || s.boxShadow !== 'none';
      if (te) res.visibles++; else res.invisibles.push((e.className || e.tagName) + '');
      res.ordre.push((e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 18));
    });
    res.total = q.length;
    return res;
  });
  T.cal(foc.invisibles.length === 0, foc.visibles + '/' + foc.total + ' elements amb focus visible'
    + (foc.invisibles.length ? ' · SENSE: ' + [...new Set(foc.invisibles)].slice(0,5).join(' · ') : ''));

  /* etiquetes i noms accessibles */
  const etiq = await pg.evaluate(() => {
    const sense = [];
    document.querySelectorAll('#app button').forEach(b => {
      if (b.offsetParent === null) return;
      const n = (b.textContent || '').trim() || b.getAttribute('aria-label') || b.getAttribute('title');
      if (!n) sense.push((b.className || 'button') + '');
    });
    const img = [...document.querySelectorAll('#app img')].filter(i => !i.hasAttribute('alt')).length;
    const inputs = [...document.querySelectorAll('#app input,#app textarea,#app select')].filter(i => {
      if (i.offsetParent === null) return false;
      return !i.getAttribute('aria-label') && !i.labels?.length && !i.getAttribute('placeholder');
    }).map(i => (i.className || i.type) + '');
    return { sense:[...new Set(sense)].slice(0,6), img, inputs:[...new Set(inputs)].slice(0,6) };
  });
  T.cal(etiq.sense.length === 0, 'tots els botons tenen nom accessible' + (etiq.sense.length ? ': falten ' + etiq.sense.join(' · ') : ''));
  T.igual(etiq.img, 0, 'totes les imatges tenen alt');
  T.cal(etiq.inputs.length === 0, 'tots els camps tenen etiqueta' + (etiq.inputs.length ? ': falten ' + etiq.inputs.join(' · ') : ''));

  /* idioma i títol */
  T.igual(await pg.evaluate(() => document.documentElement.lang), 'ca', 'la pàgina està marcada en català (lang="ca")');
  T.cal((await pg.title()).length > 3, 'té títol: «' + await pg.title() + '»');

  /* regla tipogràfica */
  const pesos = await pg.evaluate(() => {
    const m = {};
    document.querySelectorAll('#app *').forEach(e => {
      if (e.offsetParent === null) return;
      const w = getComputedStyle(e).fontWeight;
      m[w] = (m[w] || 0) + 1;
    });
    return m;
  });
  const n900 = Object.entries(pesos).filter(([w]) => +w >= 900).reduce((a, [, n]) => a + n, 0);
  T.igual(n900, 0, 'cap element amb pes Black/900 a la pantalla');

  /* mida de lletra mínima */
  const petita = await pg.evaluate(() => {
    const out = [];
    document.querySelectorAll('#app *').forEach(e => {
      if (e.offsetParent === null || !(e.textContent || '').trim()) return;
      const s = parseFloat(getComputedStyle(e).fontSize);
      if (s && s < 11) out.push((e.className || e.tagName) + ' ' + s + 'px');
    });
    return [...new Set(out)].slice(0, 6);
  });
  T.cal(petita.length === 0, 'cap text per sota d’11 px' + (petita.length ? ': ' + petita.join(' · ') : ''));

  /* ---------- FASE 10 · CONSOLA / XARXA / RENDIMENT ---------- */
  T.bloc('FASE 10 · Consola, xarxa i rendiment');
  T.igual(pg.__errs, [], 'cap error ni avís de consola');
  T.igual(pg.__xarxa, [], 'cap petició local fallida');
  const perf = await pg.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0] || {};
    const r = performance.getEntriesByType('resource');
    return {
      dom: Math.round(n.domContentLoadedEventEnd || 0),
      carregat: Math.round(n.loadEventEnd || 0),
      recursos: r.length,
      lents: r.filter(x => x.duration > 1000).map(x => x.name.split('/').pop() + ' ' + Math.round(x.duration) + 'ms'),
      /* gstatic queda fora: aquesta prova TALLA internet expressament, i fbCarrega()
         reintenta quan falla (és el comportament correcte, no una petició duplicada). */
      duplicats: Object.entries(r.filter(x => !/gstatic|googleapis/.test(x.name))
        .reduce((a, x) => (a[x.name] = (a[x.name] || 0) + 1, a), {}))
        .filter(([, n]) => n > 1).map(([u, n]) => u.split('/').pop() + ' ×' + n),
    };
  });
  console.log('      DOM a punt: ' + perf.dom + ' ms · carregat: ' + perf.carregat + ' ms · ' + perf.recursos + ' recursos');
  T.cal(perf.dom < 3000, 'el DOM és a punt en menys de 3 s (' + perf.dom + ' ms)');
  T.igual(perf.lents, [], 'cap recurs local triga més d’un segon');
  T.igual(perf.duplicats, [], 'cap petició duplicada');

  await b.close(); srv.close();
  process.exit(T.fi('responsive, accessibilitat i consola'));
})();
