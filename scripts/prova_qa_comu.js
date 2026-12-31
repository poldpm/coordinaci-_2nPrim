/* Bastida compartida de la QA: servidor local + llavor d'estat realista.
   127.0.0.1 → l'app fa servir SEMPRE coord_proves, mai la de producció. */
const fs = require('fs'), http = require('http'), path = require('path');
const ARREL = '/home/user/coordinaci-_2nPrim';
const MIME = { '.html':'text/html;charset=utf-8', '.js':'text/javascript', '.json':'application/json',
  '.webmanifest':'application/manifest+json', '.png':'image/png', '.webp':'image/webp',
  '.svg':'image/svg+xml', '.ico':'image/x-icon', '.pdf':'application/pdf' };

function servidor() {
  return http.createServer((rq, rs) => {
    let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ARREL, p);
    if (!f.startsWith(ARREL) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); return rs.end('no'); }
    rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    rs.end(fs.readFileSync(f));
  });
}

const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fa = n => iso(new Date(Date.now() - n * 864e5));
const dins = n => iso(new Date(Date.now() + n * 864e5));
const ara = new Date().toISOString();

/* Noms INVENTATS: mai cap alumne de debò (regla del protocol). */
const CLASSE = n => Array.from({ length: n }, (_, i) => 'Alumne Prova ' + String(i + 1).padStart(2, '0'));

function llavor(extra) {
  const S = {
    entries: [
      { id:'av1', section:'avisos', author:'cristina', title:'', body:'Demà la sortida surt a les 9, no a les 9.30',
        rich:false, url:'', date:ara, createdAt:ara, updatedAt:ara, readBy:['cristina'] },
      { id:'e1', section:'general', author:'cristina', title:'Acord de claustre', body:'Cos de prova',
        rich:false, url:'', date:ara, createdAt:ara, updatedAt:ara, readBy:['cristina'] },
      { id:'c1', section:'calendari', author:'pol', title:'Sortida al MEV', body:'Tot el matí',
        eventDate:dins(10), time:'09:00', rich:false, url:'', date:ara, createdAt:ara, updatedAt:ara, readBy:['pol'] },
      { id:'c2', section:'calendari', author:'pol', title:'Per agendar: xerrada', body:'Falta data',
        rich:false, url:'', date:ara, createdAt:ara, updatedAt:ara, readBy:['pol'] },
      { id:'l1', section:'enllacos', author:'pol', title:'Clickedu', body:'', url:'https://exemple.cat',
        rich:false, date:ara, createdAt:ara, updatedAt:ara, readBy:['pol'] },
    ],
    tasks: [
      { id:'t1', title:'Portar els permisos a direcció', owner:'pol', status:'pendent',
        author:'pol', date:ara, createdAt:ara, updatedAt:ara, readBy:['pol'] },
      { id:'t2', title:'Dossier de magimat', owner:'general', status:'proces',
        author:'cristina', date:ara, createdAt:ara, updatedAt:ara, readBy:['cristina'] },
      { id:'t3', title:'Ja fet', owner:'mireia', status:'acabada',
        author:'mireia', date:ara, createdAt:ara, updatedAt:ara, readBy:['mireia'] },
    ],
    subthemes: [
      { id:'s1', section:'excursions', name:'Colònies', createdAt:ara, by:'pol' },
      { id:'s2', section:'projectes', name:'El cos humà', createdAt:ara, by:'pol' },
      { id:'s3', section:'activitats', name:'Castanyada', createdAt:ara, by:'pol' },
    ],
    avaluacio: {}, programacio: {}, correus: [
      { id:'co1', title:'Reunió de famílies', body:'Bon dia!\nUs convoquem...', date:dins(3),
        sent:{ cristina:true }, author:'pol', createdAt:ara },
    ],
    emailReminders: {}, comments: {}, cvLliurat: {},
    autoritzacions: {},
    llibres: { titols:[], cicles:[{ id:'lc1', nom:'Llibres 1 · La tardor', dona:fa(20), recull:fa(6),
      alumnes:{ ' 2nC|Alumne Prova 01':{} } }] },
    grups: { etiquetes:[], marques:{}, notes:{}, noms:{}, conjunts:[] },
    reptes: { caixes:[], registres:[], v:0 },
    students: { '2nA': CLASSE(24), '2nB': CLASSE(25), '2nC': CLASSE(25) },
    flags: {},
  };
  /* el cicle de llibres, amb claus ben formades */
  S.llibres.cicles[0].alumnes = {};
  S.students['2nC'].forEach((n, i) => {
    S.llibres.cicles[0].alumnes['2nC|' + n] = i < 20 ? { llibre:'l0' + ((i % 9) + 1), tornat: i < 15 ? fa(6) : undefined } : { llibre:'l01' };
  });
  Object.values(S.llibres.cicles[0].alumnes).forEach(a => { if (a.tornat === undefined) delete a.tornat; });
  return Object.assign(S, extra || {});
}

const CLAU = 'coordinacio_2n_demo_v17';

/* Obre una pàgina amb l'estat sembrat, sense cap sortida a internet. */
async function obre(ctx, port, estat, perfil) {
  const pg = await ctx.newPage();
  const errs = [], xarxa = [];
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message));
  pg.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const t = m.text();
    if (/net::ERR_FAILED|Failed to load resource|ERR_BLOCKED/.test(t)) return;   // el NOSTRE tall d'internet
    errs.push(m.type() + ': ' + t);
  });
  pg.on('requestfailed', r => { if (r.url().startsWith('http://127.0.0.1')) xarxa.push(r.url() + ' — ' + (r.failure() || {}).errorText); });
  await pg.route('**', r => { const u = r.request().url(); r[u.startsWith('http://127.0.0.1') ? 'continue' : 'abort'](); });
  /* ⚠️ Sembrar NOMÉS la primera càrrega. Si se sembra a cada navegació, un
     location.reload() torna a posar l'estat i sembla que l'app no l'hagi esborrat. */
  await pg.addInitScript(([k, s, me]) => {
    if (sessionStorage.getItem('__sembrat')) return;
    sessionStorage.setItem('__sembrat', '1');
    localStorage.setItem(k, JSON.stringify(s));
    if (me) localStorage.setItem('coord_me', me);
  }, [CLAU, estat || llavor(), perfil || 'pol']);
  await pg.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil:'domcontentloaded' });
  await pg.waitForSelector('#bento .tile', { timeout:20000 });
  await pg.waitForTimeout(1200);
  pg.__errs = errs; pg.__xarxa = xarxa;
  return pg;
}

function comptador() {
  let ok = 0, mal = 0; const errors = [];
  return {
    get ok(){ return ok; }, get mal(){ return mal; }, get errors(){ return errors; },
    bloc(t){ console.log('\n' + t); },
    cal(c, q){ if (c) { ok++; console.log('   ok  ' + q); } else { mal++; errors.push(q); console.log('   XX  ' + q); } },
    igual(a, b, q){ const x = JSON.stringify(a), y = JSON.stringify(b);
      if (x === y) { ok++; console.log('   ok  ' + q); }
      else { mal++; errors.push(q + ' | tenim ' + x + ' volem ' + y); console.log('   XX  ' + q + '\n          tenim: ' + x + '\n          volem: ' + y); } },
    fi(titol){
      console.log('\n' + (mal ? '❌ ' + mal + ' FALLADES' : '✅ tot correcte') + ' (' + (ok + mal) + ' comprovacions) · ' + titol);
      return mal;
    },
  };
}

module.exports = { ARREL, servidor, llavor, obre, comptador, CLAU, fa, dins, iso, CLASSE };
