/* FASE 7 · Intentar trencar-la: XSS, buit, enorme, accents, doble clic,
   tornar enrere, sense connexió. */
const path = require('path');
const { chromium } = require('/home/user/coordinaci-_2nPrim/node_modules/playwright-core');
const Q = require('./prova_qa_comu');

const XSS = '<img src=x onerror="window.__PWNED=1">';
const XSS2 = '"><script>window.__PWNED2=1</script>';
const LLARG = 'À'.repeat(12000);
const RAR = "L'Ángel «d'Hostalets» — ñ ç ü & < > \" ' \\ \u0000 👧🏽 \u202E";

(async () => {
  const srv = Q.servidor();
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const ctx = await b.newContext({ viewport:{ width:1280, height:1000 } });
  const T = Q.comptador();
  const pg = await Q.obre(ctx, port);
  const pwned = () => pg.evaluate(() => !!(window.__PWNED || window.__PWNED2));

  T.bloc('A. XSS a un avís ràpid (text que escriu una mestra)');
  await pg.locator('#avisBtn').click(); await pg.waitForTimeout(400);
  await pg.evaluate(() => { EINA = null; });
  /* el botó de dalt obre la secció; escrivim des del compositor de la targeta */
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(400);
  const btnNou = pg.locator('.avis-nou-btn');
  if (await btnNou.count()) {
    await btnNou.click(); await pg.waitForTimeout(400);
    await pg.locator('.avis-ta').fill(XSS + XSS2);
    await pg.locator('.avis-modal .btn-primary').first().click();
    await pg.waitForTimeout(900);
    T.cal(!(await pwned()), 'l’script NO s’executa');
    /* textContent, no innerText: el text de l'avís va retallat a 8 línies amb
       -webkit-line-clamp, i innerText només torna el que es veu renderitzat. */
    const t = await pg.locator('.avis-panel').evaluate(e => e.textContent);
    T.cal(t.includes('<img'), 'el text es veu TAL QUAL, com a text, no com a HTML');
    T.igual(await pg.locator('.avis-panel img').count(), 0, 'i no s’hi ha creat cap <img>');
  } else T.cal(false, 'no he trobat el botó d’escriure un avís');

  T.bloc('B. XSS al títol d’una tasca');
  await pg.evaluate(async (x) => {
    await api.addTask({ id:'xss1', title:x, owner:'pol', status:'pendent', author:'pol',
      date:new Date().toISOString(), createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(), readBy:['pol'] });
    goHome();
  }, XSS);
  await pg.waitForTimeout(600);
  T.cal(!(await pwned()), 'tampoc s’executa des d’una tasca');
  await pg.locator('#bento .tile').filter({ hasText:'Tasques' }).click(); await pg.waitForTimeout(600);
  T.cal((await pg.locator('#section').innerText()).includes('<img'), 'i es veu escapat a la secció');
  T.igual(await pg.locator('#section img').count(), 0, 'cap <img> injectat');

  T.bloc('C. XSS al nom corregit d’un alumne (Gestió de grups)');
  await pg.evaluate(async (x) => { await api.grupNom('2nC|Alumne Prova 01', x); goHome(); }, XSS);
  await pg.waitForTimeout(400);
  await pg.locator('.tile-pill').filter({ hasText:'Gestió de grups' }).click(); await pg.waitForTimeout(800);
  T.cal(!(await pwned()), 'tampoc des del nom d’un alumne');
  T.igual(await pg.locator('#section img').count(), 0, 'cap <img> injectat a la graella');
  T.cal((await pg.locator('.gg-nom').first().innerText()).includes('<img'), 'el nom surt escapat');

  T.bloc('D. XSS al títol d’un llibre i al nom d’un cicle');
  await pg.evaluate(async (x) => {
    await api.llibTitols([{ id:'l01', nom:x }]);
    await api.llibCicleSet('lc1', { nom:x });
    EINA = null; PENDING_EINA = 'llibres'; LLIB_NAV = true; openSection('eines');
  }, XSS);
  await pg.waitForTimeout(900);
  T.cal(!(await pwned()), 'tampoc des dels llibres');
  T.igual(await pg.locator('#section img').count(), 0, 'cap <img> injectat');

  T.bloc('E. Entrades buides i només espais');
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(300);
  await pg.locator('.avis-nou-btn').click(); await pg.waitForTimeout(300);
  const nAbans = await pg.evaluate(() => STATE.entries.filter(e => e.section === 'avisos').length);
  await pg.locator('.avis-ta').fill('      ');
  await pg.locator('.avis-modal .btn-primary').first().click(); await pg.waitForTimeout(500);
  T.igual(await pg.evaluate(() => STATE.entries.filter(e => e.section === 'avisos').length), nAbans,
    'un avís de només espais NO es publica');
  T.cal(await pg.locator('.avis-modal').count() === 1, 'i el modal es queda obert');
  T.cal(await pg.locator('.modal-err:not([hidden])').count() > 0, 'amb un missatge d’error');
  await pg.locator('.avis-modal .btn-ghost').first().click(); await pg.waitForTimeout(300);

  T.bloc('F. Text enorme (12.000 caràcters)');
  const abansL = await pg.evaluate(() => document.body.scrollWidth);
  await pg.evaluate(async (t) => {
    await api.addEntry({ id:'gran', section:'general', author:'pol', title:t.slice(0,200), body:t,
      rich:false, url:'', date:new Date().toISOString(), createdAt:new Date().toISOString(),
      updatedAt:new Date().toISOString(), readBy:['pol'] });
    goHome();
  }, LLARG);
  await pg.waitForTimeout(600);
  await pg.locator('#bento .tile').filter({ hasText:'Aspectes generals' }).click(); await pg.waitForTimeout(700);
  const desp = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  T.cal(desp.sw <= desp.cw + 1, 'no provoca cap barra horitzontal (' + desp.sw + ' vs ' + desp.cw + ')');
  T.cal(!(await pwned()), 'i res no peta');

  T.bloc('G. Accents, cometes i caràcters rars');
  await pg.evaluate(async (t) => { await api.grupNota('2nC|Alumne Prova 02', t); goHome(); }, RAR);
  await pg.waitForTimeout(400);
  await pg.locator('.tile-pill').filter({ hasText:'Gestió de grups' }).click(); await pg.waitForTimeout(700);
  const nota = await pg.evaluate(() => (STATE.grups.notes || {})['2nC|Alumne Prova 02'] || '');
  T.cal(nota.includes('Ángel') && nota.includes('👧🏽'), 'els accents i els emoji es conserven');
  T.cal(await pg.locator('.gg-fila-sub:not([hidden])').count() >= 1, 'i la nota es veu');

  T.bloc('H. Doble clic: no ha de duplicar');
  await pg.evaluate(() => { STATE.comments = {}; goHome(); }); await pg.waitForTimeout(400);
  const resp = pg.locator('.avis-contesta').first();
  if (await resp.count()) {
    await resp.click(); await pg.waitForTimeout(400);
    await pg.locator('.avis-comp textarea').fill('Resposta de prova');
    const publica = pg.locator('.avis-comp .btn-primary');
    await publica.click({ clickCount:2, delay:40 }).catch(()=>{});
    await pg.waitForTimeout(1200);
    const n = await pg.evaluate(() => Object.values(STATE.comments || {}).reduce((a, v) => a + v.length, 0));
    T.igual(n, 1, 'dos clics seguits fan UN sol comentari');
  } else T.cal(false, 'no hi ha cap avís per contestar');

  T.bloc('I. Tornar enrere a mig fer');
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(400);
  await pg.locator('#bento .tile').filter({ hasText:'Tasques' }).click(); await pg.waitForTimeout(600);
  await pg.goBack(); await pg.waitForTimeout(700);
  T.cal(await pg.locator('#home').isVisible(), 'l’enrere torna a la portada, no tanca l’app');
  T.cal(!(await pg.evaluate(() => document.getElementById('app').hasAttribute('inert'))), 'i l’app no queda bloquejada');

  T.bloc('J. Sense connexió: la cua no ha de perdre res');
  await pg.evaluate(() => { localStorage.setItem('coord_pending', '[]'); });
  await ctx.setOffline(true);
  await pg.evaluate(async () => {
    await api.addTask({ id:'off1', title:'Feta sense xarxa', owner:'pol', status:'pendent', author:'pol',
      date:new Date().toISOString(), createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(), readBy:['pol'] });
  });
  await pg.waitForTimeout(1200);
  const cua = await pg.evaluate(() => JSON.parse(localStorage.getItem('coord_pending') || '[]'));
  T.cal(cua.length >= 1, 'l’acció queda a la cua (' + cua.length + ')');
  T.cal(await pg.evaluate(() => !!STATE.tasks.find(t => t.id === 'off1')), 'i es veu igualment a l’app (optimista)');
  const copia = await pg.evaluate(c => JSON.parse(localStorage.getItem(c)), Q.CLAU);
  T.cal(!!(copia.tasks || []).find(t => t.id === 'off1'), 'i a la còpia local, per si es tanca l’app');
  T.cal(await pg.evaluate(() => !!document.querySelector('.sync-badge, #syncBadge, .pendent-pill')), 'surt l’indicador de «sense desar»');
  await ctx.setOffline(false);

  T.bloc('K. Cap secret ni dada personal a la pàgina servida');
  const html = await pg.evaluate(() => document.documentElement.outerHTML);
  T.igual((html.match(/AIza[0-9A-Za-z_-]{35}/g) || []).length, 1,
    'només la clau pública de Firebase (ho és per disseny, §3)');
  T.igual(html.match(/-----BEGIN [A-Z ]*PRIVATE KEY/), null, 'cap clau privada');
  T.igual(html.match(/bot\d{8,}:[A-Za-z0-9_-]{30,}/), null, 'cap token de Telegram');

  T.bloc('L. Res no ha petat');
  T.igual(pg.__errs, [], 'cap error de JavaScript en tot l’atac');

  await b.close(); srv.close();
  process.exit(T.fi('adversarial'));
})();
