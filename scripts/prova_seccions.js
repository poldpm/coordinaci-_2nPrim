/* FASE 5 · Recorre TOTES les seccions i eines en un Chromium real.
   Comprova que cada pantalla es pinta, que els botons principals hi són i que
   no hi ha cap error de JavaScript. Fa captures a .qa/ com a evidència. */
const path = require('path');
const { chromium } = require('/home/user/coordinaci-_2nPrim/node_modules/playwright-core');
const Q = require('./prova_qa_comu');
const QA = path.join(Q.ARREL, '.qa');
require('fs').mkdirSync(QA, { recursive:true });

(async () => {
  const srv = Q.servidor();
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const ctx = await b.newContext({ viewport:{ width:1280, height:1000 } });
  const T = Q.comptador();
  const pg = await Q.obre(ctx, port);

  const obreSeccio = async (nom) => {
    await pg.locator('#homeBtn').click(); await pg.waitForTimeout(250);
    const t = pg.locator('#bento .tile, #bento .tile-pill').filter({ hasText: nom }).first();
    if (!await t.count()) return false;
    await t.click(); await pg.waitForTimeout(500);
    return true;
  };
  const buit = async () => (await pg.locator('#section').innerText()).trim().length < 20;

  T.bloc('A. La portada');
  T.cal(await pg.locator('#app').isVisible(), 'l’app es veu');
  T.igual((await pg.locator('#meName').textContent()).trim(), 'Pol', 'ha entrat com a Pol');
  T.cal(await pg.locator('#bento .tile').count() >= 11, 'les rajoles hi són');
  T.cal(await pg.locator('.hpanel').count() >= 1, 'hi ha panells d’avís');
  T.cal(await pg.locator('.avis-panel').count() === 1, 'la targeta d’avisos');
  await pg.screenshot({ path: path.join(QA, 'qa-portada.png'), fullPage:true });

  /* --- totes les seccions del bento --- */
  for (const [nom, sel, què] of [
    ['Aspectes generals', '.entry-card, .composer-wrap', 'targetes o compositor'],
    ['Tasques',           '.todo, .composer-wrap',       'llista de tasques'],
    ['Calendari',         '.cal-tab',                    'pestanyes de vista'],
    ['Projectes',         '.subtheme-card, .composer-wrap', 'subtemes'],
    ['Excursions',        '.subtheme-card',              'subtemes'],
    ['Activitats i festes', '.subtheme-card',            'subtemes'],
    ['Correus',           '.correu-card, .btn',          'correus'],
    ['Eines',             '.subtheme-card',              'llista d’eines'],
    ['Comandes',          '.btn, .empty-feed',           'alguna cosa'],
    ['Enllaços',          '.link-card, .composer-wrap',  'enllaços'],
    ['Avaluació',         '.btn, .av-tab, .prog-segbtn', 'avaluació'],
  ]) {
    T.bloc('B. Secció «' + nom + '»');
    const obert = await obreSeccio(nom);
    T.cal(obert, 'la rajola existeix i s’obre');
    if (!obert) continue;
    T.cal(!(await buit()), 'la pantalla no es queda en blanc');
    T.cal(await pg.locator(sel).count() > 0, 'hi surt ' + què);
    T.cal(await pg.locator('.sec-hero, .hero-sec, h2').count() > 0, 'amb capçalera');
    T.igual(await pg.locator('.sec-hero').count() <= 1, true, 'i NOMÉS una capçalera (regla §6)');
  }

  T.bloc('C. Programació (la part més gran)');
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(250);
  await pg.locator('.tile-pill').filter({ hasText:'Programació' }).click();
  await pg.waitForTimeout(900);
  T.cal(!(await buit()), 'es pinta');
  const tabs = await pg.locator('.prog-tab, .prog-segbtn').count();
  T.cal(tabs >= 3, 'amb pestanyes d’assignatura (' + tabs + ')');
  const txt = await pg.locator('#section').innerText();
  T.cal(/\d+ \/ \d+ setmanes programades/.test(txt), 'la barra de progrés: «'
    + (txt.match(/\d+ \/ \d+ setmanes programades/) || ['NO HI ÉS'])[0] + '»');
  T.cal(/[Ss]etmana/.test(txt), 'parla de setmanes');
  await pg.screenshot({ path: path.join(QA, 'qa-programacio.png') });

  T.bloc('D. Carpeta viatgera');
  const cv = pg.locator('.prog-tab, .prog-segbtn, .btn').filter({ hasText:/[Cc]arpeta/ }).first();
  if (await cv.count()) {
    await cv.click(); await pg.waitForTimeout(700);
    T.cal(!(await buit()), 'es pinta');
    T.cal(/[Cc]arpeta/.test(await pg.locator('#section').innerText()), 'parla de la carpeta');
    await pg.screenshot({ path: path.join(QA, 'qa-carpeta.png') });
  } else T.cal(false, 'NO he trobat la pestanya de la carpeta viatgera');

  T.bloc('E. Gestió de grups');
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(250);
  await pg.locator('.tile-pill').filter({ hasText:'Gestió de grups' }).click();
  await pg.waitForTimeout(700);
  T.cal(!(await buit()), 'es pinta');
  T.cal(await pg.locator('.aut-fila:not(.aut-cap)').count() === 25, 'els 25 alumnes de 2nC');

  T.bloc('F. Les 4 eines de dins d’Eines');
  for (const [eina, clau, sel] of [
    ['El racó dels reptes', 'racó',      '.rept-card, .prog-segbtn, .empty-feed, .rept-tema'],
    ['Registre llibres a casa', 'llibres','.llib-ciclesel, .empty-feed'],
    ['Generador de grups', 'Generador',  '.btn, .grp-card, .grp-size'],
    ['Assistència', 'Assistència',       '.att-tab, .att-classsel, .btn'],
  ]) {
    /* tornar a la LLISTA d'eines, no a l'última eina oberta */
    await pg.evaluate(() => { EINA = null; openSection('eines'); });
    await pg.waitForTimeout(500);
    const c = pg.locator('.subtheme-card').filter({ hasText: clau }).first();
    if (!await c.count()) { T.cal(false, 'l’eina «' + eina + '» no hi és a la llista'); continue; }
    await c.click(); await pg.waitForTimeout(900);
    T.cal(!(await buit()), '«' + eina + '» es pinta');
    T.cal(await pg.locator(sel).count() > 0, '  amb el seu contingut');
  }

  T.bloc('F2. Tornar a Eines des de la portada: què es veu?');
  await pg.evaluate(() => { EINA = null; openSection('eines'); });
  await pg.waitForTimeout(400);
  await pg.locator('.subtheme-card').filter({ hasText:'racó' }).first().click();
  await pg.waitForTimeout(700);
  const dinsRepte = /[Rr]acó dels reptes/.test(await pg.locator('#section').innerText());
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(400);
  await pg.locator('#bento .tile').filter({ hasText:'Eines' }).first().click();
  await pg.waitForTimeout(700);
  const llistaEines = await pg.locator('.subtheme-card').count();
  T.cal(dinsRepte, 'des de la llista s’entra a una eina');
  T.cal(llistaEines >= 4, 'i en tornar-hi des de la portada es torna a veure la LLISTA ('
    + llistaEines + ' eines); si és 0, t’ha deixat dins de l’última eina');
  await pg.screenshot({ path: path.join(QA, 'qa-eines.png') });

  T.bloc('G. Autoritzacions i pícnics (dins d’Excursions)');
  await obreSeccio('Excursions');
  const sub = pg.locator('.subtheme-card').first();
  if (await sub.count()) {
    await sub.click(); await pg.waitForTimeout(600);
    const bots = await pg.locator('#section .sec-action').allTextContents();
    T.cal(bots.some(b => /[Aa]utoritzacions/.test(b)), 'hi ha el botó d’autoritzacions: ' + bots.join(' · '));
    T.cal(bots.some(b => /[Pp]ícnic/.test(b)), 'i el de pícnics');
    const aut = pg.locator('#section .sec-action').filter({ hasText:/[Aa]utoritzacions/ }).first();
    if (await aut.count()) {
      await aut.click(); await pg.waitForTimeout(700);
      T.cal(await pg.locator('.aut-fila').count() > 0, 'les autoritzacions es pinten');
      T.cal(await pg.locator('.att-tab, .att-classsel button').count() >= 3, 'amb les pestanyes de classe');
    }
  } else T.cal(false, 'cap subtema a Excursions');

  T.bloc('H. Cerca');
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(250);
  await pg.locator('#searchBtn').click(); await pg.waitForTimeout(400);
  const camp = pg.locator('#searchInput');
  T.cal(await camp.isVisible(), 'la capa de cerca s’obre');
  await camp.fill('claustre'); await pg.waitForTimeout(600);
  const res = () => pg.locator('#searchOv, .search-ov, body').innerText();
  T.cal(/[Aa]cord de claustre/.test(await res()), 'troba l’entrada');
  await camp.fill('zzzznoexisteix'); await pg.waitForTimeout(600);
  T.cal((await res()).length > 50, 'i sense resultats no es queda en blanc');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  T.cal(!(await camp.isVisible()), 'Escape la tanca');

  T.bloc('I. Res no ha petat en tot el recorregut');
  T.igual(pg.__errs, [], 'cap error ni avís de JavaScript');
  T.igual(pg.__xarxa, [], 'cap petició local fallida');

  await b.close(); srv.close();
  process.exit(T.fi('recorregut de seccions'));
})();
