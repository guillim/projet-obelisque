// T74 : paquet facultatif des personnes proches (modèles Rocketbox, MIT). Sert la page en http (elle demande le paquet par
// adresse relative, tex/) et compare, même caméra et même lumière, les personnes d'aujourd'hui (?proches=0) et celles du paquet.
//   PROCHES_PAQUET=<dossier du paquet> node test/proches.mjs [--vues]      (PROCHES_PORT, défaut 2675 ; --vues : captures dans qa/t74/)
// PROCHES_PAQUET : dossier des fichiers p1-* tant que le paquet n'est pas commité dans client/public/tex/ (défaut : dist/tex/).
// Ne dit rien du GPU d'un iPhone (SwiftShader expose l'ASTC et le décode à l'envoi).
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = +(process.env.PROCHES_PORT || 2675), ROOT = `http://127.0.0.1:${PORT}`, DIST = path.resolve('dist'), QA = path.resolve('../qa/t74');
const VUES = process.argv.includes('--vues'), V = 'p1';
const PAQUET = process.env.PROCHES_PAQUET ? path.resolve(process.env.PROCHES_PAQUET) : path.join(DIST, 'tex');
if (!fs.existsSync(path.join(PAQUET, `${V}-manifeste.txt`))) { console.log(`ÉCHEC paquet ${V} absent de ${PAQUET} : le faire avec tools/humans/proches/pack.py`); process.exit(1); }
const MAN = JSON.parse(fs.readFileSync(path.join(PAQUET, `${V}-manifeste.txt`), 'utf8')), NM = MAN.modeles.length;
let retard = 0;
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, ROOT).pathname, h = { 'Cache-Control': 'no-store' };
  const f = u === '/' || u === '/index.html' ? path.join(DIST, 'index.html') : u.startsWith('/tex/') ? path.join(path.basename(u).startsWith(V + '-') ? PAQUET : path.join(DIST, 'tex'), path.basename(u)) : null;
  if (!f || !fs.existsSync(f)) { r.writeHead(404, h); r.end('absent'); return; }
  const envoi = () => { r.writeHead(200, { ...h, 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8', 'Content-Length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r); };
  if (retard && path.basename(f).startsWith(V + '-')) setTimeout(envoi, retard); else envoi();
});
await new Promise(ok => srv.listen(PORT, '127.0.0.1', ok));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ko = 0; const errs = [];
const check = (nom, cond, detail = '') => { if (!cond) ko++; console.log((cond ? 'ok   ' : 'ÉCHEC ') + nom + (detail !== '' ? ' — ' + detail : '')); };
async function ouvrir(query, hash, vp = { width: 844, height: 390 }, dsf = 2) {
  const p = await (await b.newContext({ viewport: vp, deviceScaleFactor: dsf, hasTouch: true, isMobile: true })).newPage(), reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('request', q => { const n = q.url().split('/').pop(); if (n.startsWith(V + '-')) reqs.push(n); });
  await p.goto(`${ROOT}/${query}${hash}`); await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
  return { p, reqs };
}
const fini = p => p.waitForFunction(n => { const e = window.__game.proches.etat(); return e.etat === 'ignore' || e.raison !== '' || e.modeles.length === n; }, NM, { timeout: 120000 });
// Les dix profils d'aujourd'hui en ligne, de face, au soleil sur le terre-plein (comme cast.mjs) ; les mêmes couleurs de haut
const ligne = () => { const g = window.__game; g.setWalker({ x: -70, y: 50 }); g.step(1);
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; if (i < 10) { g.people.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); pd.st.x = 70 - 6.3 + i * 1.4; pd.st.y = -45; pd.st.h = -Math.PI / 2; pd.phase = i * 0.7; pd.amp = 0; pd.tilt = 0; pd.z = 0; } else { pd.st.x = -70; pd.st.y = 112; } }
  g.render(); };
const CAMS = { jeu: [70, 2.6, 45 + 8.5, 70, 1.0, 45, 50], m3: [70.7, 1.55, 45 + 3, 70.7, 1.2, 45, 50], pres: [69.3, 1.6, 45 + 1.25, 69.3, 1.5, 45, 40], dos: [70, 2.6, 45 - 8.5, 70, 1.0, 45, 50], loin: [70, 2.6, 45 + 33, 70, 1.0, 45, 50] };
const mesure = (p, cam) => p.evaluate(c => { const g = window.__game; g.shot(...c); const i = g.renderer.info.render; return { appels: i.calls, triangles: i.triangles }; }, cam);

// ---- A. Sans boucle : paquet posé d'un coup, vues côte à côte, budgets
const T = await ouvrir('?hd=1&proches=0', '#test'), N = await ouvrir('?hd=1', '#test');
await fini(N.p); await fini(T.p).catch(() => {});
const eN = await N.p.evaluate(() => window.__game.proches.etat()), eT = await T.p.evaluate(() => window.__game.proches.etat());
check('A1 ?proches=0 : rien demandé, personnes d\'aujourd\'hui', T.reqs.length === 0 && eT.etat === 'ignore', `${T.reqs.length} demande(s), ${eT.etat} ${eT.raison}`);
check(`A2 paquet posé : ${NM} modèles, ${NM * 4 + 1} fichiers`, eN.etat === 'actif' && eN.modeles.length === NM && N.reqs.length === NM * 4 + 1 && eN.raison === '', `${eN.etat} ${eN.modeles} ${N.reqs.length} demandes ${eN.raison}`);
const attendu = MAN.modeles.reduce((s, m) => s + Object.values(m.fichiers).reduce((t, f) => t + f.octets, 0), 0);
check('A3 octets reçus = ceux du manifeste', eN.recus === attendu, `${eN.recus} reçus, ${attendu} attendus, ${eN.octetsGpu} octets de textures sur le GPU`);
for (const { p } of [T, N]) { await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' }); await p.evaluate(src => { eval('(' + src + ')')(); }, ligne.toString()); }
const vN = await N.p.evaluate(() => window.__game.proches.vus()), vT = await T.p.evaluate(() => window.__game.proches.vus());
check('A4 les dix promeneurs alignés portent un modèle du paquet, personne n\'attend', vN.poses >= 10 && vN.attente === 0 && vT.poses === 0, `paquet ${JSON.stringify(vN)}, aujourd'hui ${JSON.stringify(vT)}`);
if (VUES) fs.mkdirSync(QA, { recursive: true });
for (const [nom, cam] of Object.entries(CAMS)) {
  const mT = await mesure(T.p, cam), mN = await mesure(N.p, cam);
  // budget tiré de la même scène sans le paquet : pas plus de 12 appels de dessin de plus (cheveux découpés à part), triangles sous 400 000
  check(`A5 ${nom} : appels et triangles`, mN.appels <= mT.appels + 12 && mN.triangles < 400000, `aujourd'hui ${mT.appels} appels ${mT.triangles} triangles, paquet ${mN.appels} appels ${mN.triangles} triangles`);
  if (VUES) { await T.p.screenshot({ path: path.join(QA, `${nom}-aujourdhui.jpg`), type: 'jpeg', quality: 88 }); await N.p.screenshot({ path: path.join(QA, `${nom}-paquet.jpg`), type: 'jpeg', quality: 88 }); }
}
// ---- B. Paquet absent : les personnes d'aujourd'hui restent, aucune erreur
{ const { p } = await ouvrir('?hd=1&hdbase=/nulle-part/', '#test'); await fini(p); const e = await p.evaluate(() => window.__game.proches.etat());
  await p.evaluate(src => { eval('(' + src + ')')(); }, ligne.toString()); const v = await p.evaluate(() => window.__game.proches.vus());
  check('B1 paquet absent (404) : ignoré, personnes d\'aujourd\'hui', e.etat === 'ignore' && /404/.test(e.raison) && v.poses === 0, `${e.etat} ${e.raison} ${JSON.stringify(v)}`); await p.close(); }
// ---- C. Vraie boucle, paquet lent (1,5 s par fichier) : rien avant le départ, aucun programme nouveau, le joueur visible attend
{ retard = 1500; const { p, reqs } = await ouvrir('?hd=0', '#boucle', { width: 844, height: 390 }, 1); await p.waitForTimeout(2500);
  check('C1 aucune demande avant le départ', reqs.length === 0, `${reqs.length}`);
  await p.evaluate(() => { window.__game.garde(false); window.__game.hd.sansGarde(true); document.getElementById('go').click(); }); await p.waitForFunction(() => window.__game.started(), null, { timeout: 90000 });
  await p.waitForTimeout(500); const noms = () => p.evaluate(() => window.__game.renderer.info.programs.map(q => q.name + ' ' + q.cacheKey.length + ' ' + q.cacheKey.slice(-60))), progA = await noms(), prog0 = progA.length;
  await fini(p); await p.waitForTimeout(1500);
  const e = await p.evaluate(() => window.__game.proches.etat()), v = await p.evaluate(() => window.__game.proches.vus()), progB = await noms(), prog1 = progB.length;
  check('C2 paquet posé en jeu', e.etat === 'actif' && e.modeles.length === NM, `${e.etat} ${e.modeles} ${e.raison} en ${e.ms} ms`);
  check('C3 aucun programme de nuanceur nouveau après le départ', prog1 === prog0, `${prog0} → ${prog1} ${progB.filter(x => !progA.includes(x)).join(' | ')}${prog1 === prog0 ? '' : ' ; avant : ' + progA.filter(x => x.includes('proche')).join(' | ')}`);
  check('C4 le joueur, devant la caméra, garde son corps ; des promeneurs hors champ ont changé', v.attente >= 1 && v.poses >= 1, JSON.stringify(v));
  retard = 0; await p.close(); }
check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close(); srv.close();
console.log(ko ? `${ko} ÉCHEC(S)` : 'proches : tout est vert');
process.exit(ko ? 1 : 0);
