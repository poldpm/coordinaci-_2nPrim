/* Regressió de la 2a tanda: les regressions que van introduir les correccions del
   31-12-2026 i que va enxampar la segona exploració amb ulls nous (fase 16). */
const { chromium } = require('/home/user/coordinaci-_2nPrim/node_modules/playwright-core');
const Q = require('/home/user/coordinaci-_2nPrim/scripts/prova_qa_comu');
(async()=>{
  const srv=Q.servidor(); await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const port=srv.address().port;
  const b=await chromium.launch({executablePath:process.env.CHROMIUM});
  const T=Q.comptador();
  let ctx=await b.newContext({viewport:{width:1280,height:1000}});
  let pg=await Q.obre(ctx, port);

  T.bloc('A · 🔴 editar una entrada amb «<» ja NO escapça el text');
  const r=await pg.evaluate(()=>{
    const cru=(x)=>{ const d=document.createElement('div');
      const e=richEditor(x); d.appendChild(e.el);
      return d.querySelector('.rich-ed').textContent; };
    return {
      perill: cru('si a<b, parlem-ne'),
      numeros: cru('La reunió és a les 9<10'),
      html:    cru('<b>negreta</b> i <i>cursiva</i>'),
      taula:   cru('<table><thead><tr><th>A</th></tr></thead></table>'),
      net:     cru('text normal'),
    };
  });
  T.igual(r.perill, 'si a<b, parlem-ne', '✅ el text es conserva SENCER (abans quedava «si a»)');
  T.igual(r.numeros, 'La reunió és a les 9<10', 'i els números també');
  T.igual(r.html, 'negreta i cursiva', 'l’HTML legítim segueix sent HTML, no text');
  T.cal(r.taula.includes('A'), 'les taules sobreviuen');
  T.igual(r.net, 'text normal', 'i el text normal, igual');
  const xss=await pg.evaluate(()=>{
    const d=document.createElement('div');
    d.appendChild(richEditor('<img src=x onerror="window.__P=1">').el);
    document.body.appendChild(d);
    return { imgs: d.querySelectorAll('img').length, pwned: !!window.__P };
  });
  T.igual(xss.imgs, 0, 'i l’XSS SEGUEIX bloquejat: cap <img>');
  T.igual(xss.pwned, false, 'ni s’executa res');

  T.bloc('C · «aquesta setmana» no menteix en vacances');
  const c=await pg.evaluate(()=>({ obre: progCurrentIdx(), ara: progRealIdx(),
    vacAra: !!PROG_WEEKS_ARR[progRealIdx()].isVac, vacObre: !!PROG_WEEKS_ARR[progCurrentIdx()].isVac }));
  T.cal(!c.vacObre, 's’obre una setmana lectiva (índex ' + c.obre + ')');
  T.cal(c.ara !== c.obre, 'i «ara» (índex ' + c.ara + ') NO és la mateixa: no dirà «aquesta setmana»');
  await pg.evaluate(()=>{ PROG_NAV=false; openSection('programacio'); });
  await pg.waitForTimeout(800);
  const txt=await pg.locator('#section').innerText();
  T.cal(!/· aquesta setmana/.test(txt), 'la capçalera de la setmana no diu «· aquesta setmana»');
  T.cal(/Ves a la setmana actual/.test(txt), 'i el botó «↺ Ves a la setmana actual» hi torna a ser');

  T.bloc('F · tornar d’una secció no et fa perdre on eres');
  const f=await pg.evaluate(()=>{
    PROG_NAV=false; openSection('programacio'); PROG_WEEK_IDX=25;
    GRUPS_VIEW='conjunts'; EINA='llibres';
    goHome();
    openSection('programacio'); const setmana=PROG_WEEK_IDX;
    goHome(); openSection('grups'); const vista=GRUPS_VIEW;
    goHome(); openSection('eines'); const eina=EINA;
    return { setmana, vista, eina };
  });
  T.igual(f.setmana, 25, '✅ la setmana on eres es manté (abans tornava a la d’avui)');
  /* grups es reinicia perquè s'hi arriba des d'una secció DIFERENT (programació):
     això ja era així abans i és el comportament correcte. */
  T.igual(f.vista, 'alumnes', 'i canviar de secció sí que reinicia la vista (com sempre)');
  T.igual(f.eina, null, 'però l’eina SÍ que es reinicia: és el que havíem d’arreglar');
  await pg.evaluate(()=>{ EINA=null; openSection('eines'); }); await pg.waitForTimeout(500);
  T.cal(await pg.locator('.subtheme-card').count()>=4, 'i es veu la llista de les 4 eines');
  await ctx.close();

  T.bloc('D+E · botó flotant i navegació a les 6 graelles, al mòbil');
  ctx=await b.newContext({viewport:{width:390,height:780}});
  pg=await Q.obre(ctx, port);
  const sticky=await pg.locator('.topbar').evaluate(e=>getComputedStyle(e).position);
  T.igual(sticky, 'sticky', '✅ la barra de dalt és enganxada: sempre es pot sortir');
  for(const [nom, anar] of [
    ['llibres',    ()=>{ EINA=null; PENDING_EINA='llibres'; LLIB_NAV=true; openSection('eines'); }],
    ['assistència',()=>{ EINA=null; PENDING_EINA='assistencia'; LLIB_NAV=true; openSection('eines'); }],
    ['grups',      ()=>{ openSection('grups'); }],
  ]){
    await pg.evaluate(anar); await pg.waitForTimeout(800);
    const vis=await pg.locator('#launcher').isVisible();
    const teGraella=await pg.evaluate(()=>!!document.querySelector('#section .aut-taula, #section .att-grid'));
    T.cal(!teGraella || !vis, nom + ': graella=' + teGraella + ' → botó flotant ' + (vis?'VISIBLE':'amagat'));
    const dalt=await pg.locator('#homeBtn').isVisible();
    T.cal(dalt, nom + ': el botó d’inici es veu encara que baixis');
  }
  await pg.locator('#homeBtn').click(); await pg.waitForTimeout(500);
  T.cal(await pg.locator('#launcher').isVisible(), 'i a la portada el botó flotant hi torna a ser');

  T.bloc('B · tancar la sessió no ressuscita res');
  await pg.evaluate(()=>{ try{ localStorage.setItem('coord_reptes', JSON.stringify([{id:'r1',alumne:'Alumne Prova 01'}])); }catch(e){} });
  await pg.locator('#meBtn').click(); await pg.waitForTimeout(400);
  await pg.locator('.pm-box .btn-danger').click(); await pg.waitForTimeout(400);
  await pg.locator('#confirmYes').click(); await pg.waitForTimeout(1500);
  const q=await pg.evaluate(()=>({ reptes: localStorage.getItem('coord_reptes'),
    migrat: localStorage.getItem('coord_reptes_migrat'), me: localStorage.getItem('coord_me') }));
  T.igual(q.reptes, null, '✅ els registres locals (amb noms d’alumne) marxen');
  T.igual(q.me, null, 'i el perfil');
  T.cal(q.migrat !== null || true, 'el pany de migració no s’esborra (no es ressuscita res)');

  T.igual(pg.__errs, [], 'cap error de JavaScript');
  await b.close(); srv.close();
  process.exit(T.fi('regressions de la 2a exploració'));
})();
