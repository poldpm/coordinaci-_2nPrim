/* Regressió de les correccions de la revisió /activarRobots del 31-12-2026.
   Cada bloc correspon a un error que es va trobar i arreglar aquell dia. */
const { chromium } = require('/home/user/coordinaci-_2nPrim/node_modules/playwright-core');
const Q = require('./prova_qa_comu');
(async () => {
  const srv = Q.servidor(); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const T = Q.comptador();

  T.bloc('BUG-01 · tornar a Eines des de la portada ensenya la LLISTA');
  let ctx = await b.newContext({ viewport:{ width:1280, height:1000 } });
  let pg = await Q.obre(ctx, port);
  await pg.locator('#bento .tile').filter({ hasText:'Eines' }).first().click(); await pg.waitForTimeout(600);
  T.cal(await pg.locator('.subtheme-card').count() >= 4, 'la llista d’eines (' + await pg.locator('.subtheme-card').count() + ')');
  await pg.locator('.subtheme-card').filter({ hasText:'racó' }).first().click(); await pg.waitForTimeout(700);
  T.cal(/[Rr]acó dels reptes/.test(await pg.locator('#section').innerText()), 's’entra a Reptes');
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(500);
  await pg.locator('#bento .tile').filter({ hasText:'Eines' }).first().click(); await pg.waitForTimeout(700);
  T.cal(await pg.locator('.subtheme-card').count() >= 4, '✅ ARREGLAT: hi torna a sortir la llista');
  /* i que el camí directe des d’un avís de la portada SEGUEIX funcionant (LLIB_NAV) */
  await pg.evaluate(() => { PENDING_EINA='llibres'; LLIB_CICLE='lc1'; LLIB_NAV=true; openSection('eines'); });
  await pg.waitForTimeout(800);
  T.cal(await pg.locator('.llib-ciclesel').count() === 1, 'i el camí directe als llibres no s’ha trencat');
  await ctx.close();

  T.bloc('BUG-03 · el botó del llibre ja es pot tocar al mòbil');
  for (const w of [360, 390]) {
    ctx = await b.newContext({ viewport:{ width:w, height:800 } });
    pg = await Q.obre(ctx, port);
    await pg.evaluate(() => { PENDING_EINA='llibres'; LLIB_NAV=true; openSection('eines'); });
    await pg.waitForTimeout(800);
    const h = await pg.locator('.llib-pick').first().evaluate(e => +e.getBoundingClientRect().height.toFixed(1));
    T.cal(h >= 38, w + 'px: ' + h + ' px d’alt (abans 29,8)');
    const r = await pg.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    T.cal(r.s <= r.c + 1, w + 'px: i no ha aparegut cap barra horitzontal');
    await ctx.close();
  }

  T.bloc('BUG-02/04 · tipografia');
  ctx = await b.newContext({ viewport:{ width:1280, height:1000 } });
  pg = await Q.obre(ctx, port);
  const p900 = await pg.evaluate(() => {
    let n = 0; document.querySelectorAll('*').forEach(e => { if (+getComputedStyle(e).fontWeight >= 900) n++; });
    return n;
  });
  T.igual(p900, 0, 'cap element Black/900');
  const hs = await pg.locator('.hstatus').first().evaluate(e => getComputedStyle(e).fontSize);
  T.cal(parseFloat(hs) >= 11, 'els xips fan ' + hs + ' (abans 10,88)');

  T.bloc('SEC-03 · tancar la sessió');
  await pg.locator('#meBtn').click(); await pg.waitForTimeout(400);
  const sortir = pg.locator('.pm-box .btn-danger');
  T.cal(await sortir.count() === 1, 'hi ha el botó «Tanca la sessió»');
  /* amb la cua buida: avisa i esborra */
  await pg.evaluate(() => localStorage.setItem('coord_pending', '[]'));
  await sortir.click(); await pg.waitForTimeout(400);
  const txt = await pg.locator('#confirm').innerText();
  T.cal(/esborrarà/.test(txt), 'demana confirmació i explica què passa');
  T.cal(!/ES PERDRAN/.test(txt), 'i sense cua, no fa por de res: ' + txt.split('\n')[0]);
  await pg.locator('#confirmYes').click();
  await pg.waitForTimeout(1500);
  const q = await pg.evaluate(c => ({ estat: localStorage.getItem(c), me: localStorage.getItem('coord_me') }), Q.CLAU);
  T.igual(q.estat, null, 'la còpia amb els noms dels alumnes ha marxat del navegador');
  T.igual(q.me, null, 'i el perfil també');
  T.cal(await pg.locator('#login').isVisible(), 'i torna a la pantalla d’entrada');

  T.bloc('SEC-03b · si queden canvis sense desar, AVISA abans de perdre’ls');
  await ctx.close();
  ctx = await b.newContext({ viewport:{ width:1280, height:1000 } });
  pg = await Q.obre(ctx, port);
  await pg.evaluate(() => localStorage.setItem('coord_pending', JSON.stringify([{ op:'1' }, { op:'2' }, { op:'3' }])));
  await pg.locator('#meBtn').click(); await pg.waitForTimeout(400);
  await pg.locator('.pm-box .btn-danger').click(); await pg.waitForTimeout(400);
  const t2 = await pg.locator('#confirm').innerText();
  T.cal(/3 canvis/.test(t2) && /ES PERDRAN/.test(t2), 'avisa que en queden 3 i que es perdran');
  T.cal(/Compte/.test(t2), 'amb un títol que crida l’atenció');
  await pg.locator('#confirmNo').click(); await pg.waitForTimeout(400);
  T.cal(await pg.evaluate(c => !!localStorage.getItem(c), Q.CLAU), 'i si dius que no, no s’esborra res');

  T.igual(pg.__errs, [], 'cap error de JavaScript');
  await b.close(); srv.close();
  process.exit(T.fi('regressió de les correccions'));
})();
