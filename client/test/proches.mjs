// T74 : paquet facultatif des personnes proches (modèles Rocketbox, MIT). Sert la page en http (elle demande le paquet par
// adresse relative, tex/) et compare, même caméra et même lumière, les personnes d'aujourd'hui (?proches=0) et celles du paquet.
//   node test/proches.mjs [--vues]      (PROCHES_PORT, défaut 2675 ; --vues : captures dans qa/t74/)
// PROCHES_PAQUET : autre dossier des fichiers p2-* (essai d'un paquet avant de le commiter ; défaut : dist/tex/, copie de client/public/tex/).
// Ne dit rien du GPU d'un iPhone (SwiftShader expose l'ASTC et le décode à l'envoi).
import { lancer as lancerChrome } from './navigateur.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = +(process.env.PROCHES_PORT || 2675), ROOT = `http://127.0.0.1:${PORT}`, DIST = path.resolve('dist'), QA = path.resolve('../qa/t74');
const VUES = process.argv.includes('--vues'), V = 'p4';
const PAQUET = process.env.PROCHES_PAQUET ? path.resolve(process.env.PROCHES_PAQUET) : path.join(DIST, 'tex');
if (!fs.existsSync(path.join(PAQUET, `${V}-manifeste.txt`))) { console.log(`ÉCHEC paquet ${V} absent de ${PAQUET} : le faire avec tools/humans/proches/pack.py`); process.exit(1); }
const MAN = JSON.parse(fs.readFileSync(path.join(PAQUET, `${V}-manifeste.txt`), 'utf8')), NM = MAN.modeles.length;
let retard = 0, bloque = false; const retenus = [];
// bloque : les fichiers de modèle attendent `lacher()` (lien lent : le manifeste passe, le modèle du joueur n'arrive pas avant le départ)
const lacher = () => { bloque = false; for (const f of retenus.splice(0)) f(); };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, ROOT).pathname, h = { 'Cache-Control': 'no-store' };
  // comme l'artefact (23 déc.) : la page reçoit un cookie HttpOnly, et tex/ répond 403 sans lui
  if (u === '/' || u === '/index.html') h['Set-Cookie'] = 'sid=1; HttpOnly; Path=/';
  if (u.startsWith('/tex/') && !String(q.headers.cookie || '').includes('sid=1')) { r.writeHead(403, h); r.end('refusé sans cookie'); return; }
  const f = u === '/' || u === '/index.html' ? path.join(DIST, 'index.html') : u.startsWith('/tex/') ? path.join(path.basename(u).startsWith(V + '-') ? PAQUET : path.join(DIST, 'tex'), path.basename(u)) : null;
  if (!f || !fs.existsSync(f)) { r.writeHead(404, h); r.end('absent'); return; }
  const envoi = () => { r.writeHead(200, { ...h, 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8', 'Content-Length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r); };
  if (bloque && path.basename(f).startsWith(V + '-') && !f.includes('manifeste')) retenus.push(envoi); else if (retard && path.basename(f).startsWith(V + '-')) setTimeout(envoi, retard); else envoi();
});
await new Promise(ok => srv.listen(PORT, '127.0.0.1', ok));
const b = await lancerChrome({ logiciel: true });
let ko = 0; const errs = [];
const check = (nom, cond, detail = '') => { if (!cond) ko++; console.log((cond ? 'ok   ' : 'ÉCHEC ') + nom + (detail !== '' ? ' — ' + detail : '')); };
async function ouvrir(query, hash, vp = { width: 844, height: 390 }, dsf = 2) {
  const p = await (await b.newContext({ viewport: vp, deviceScaleFactor: dsf, hasTouch: true, isMobile: true })).newPage(), reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('request', q => { const n = q.url().split('/').pop(); if (n.startsWith(V + '-')) reqs.push(n); });
  // 120 s : la page ouverte juste après la fermeture des deux premières met 27 à 31 s à se charger sur une machine occupée (mesuré, avant comme après T83)
  await p.goto(`${ROOT}/${query}${hash}`, { timeout: 120000 }); await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
  return { p, reqs };
}
const fini = p => p.waitForFunction(n => { const e = window.__game.proches.etat(); return e.etat === 'ignore' || e.raison !== '' || e.modeles.length === n; }, NM, { timeout: 120000 });
// Les dix profils d'aujourd'hui en ligne, au soleil sur le terre-plein (comme cast.mjs), tournés vers +z (sens 1) ou −z (−1 : la
// scène du concert est à 31 m du côté +z, les vues lointaines se prennent donc de l'autre côté)
const ligne = sens => { const g = window.__game; g.clock(60000); g.setWalker({ x: -70, y: 50 }); g.step(1);
  for (let i = 0; i < g.peds.length; i++) { const pd = g.peds[i]; if (i < 10) { g.people.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); pd.st.x = 70 - 6.3 + i * 1.4; pd.st.y = -45; pd.st.h = -sens * Math.PI / 2; pd.phase = i * 0.7; pd.amp = 0; pd.tilt = 0; pd.z = 0; } else { pd.st.x = -70; pd.st.y = 112; } }
  g.render(); };
// Les promeneurs 10 à 41, avec leurs vrais profils et tenues, en groupe lâche devant la caméra de jeu
const groupe = () => { const g = window.__game;
  for (let i = 0; i < g.peds.length; i++) { const pd = g.peds[i], k = i - 10; if (k < 0) { pd.st.x = -70 + i * 3; pd.st.y = 112; continue; }
    pd.st.x = 70 - 6.3 + (k % 8) * 1.8 + ((k * 37) % 10) * 0.07; pd.st.y = -45 + Math.floor(k / 8) * 2.1 + ((k * 53) % 10) * 0.06; pd.st.h = -Math.PI / 2 + (((k * 29) % 9) - 4) * 0.12; pd.phase = k * 0.7; pd.amp = 0; pd.tilt = 0; pd.z = 0; }
  g.render(); };
const lancer = (p, f, a) => p.evaluate(([src, a]) => { eval('(' + src + ')')(a); }, [f.toString(), a]);
const FACE = { jeu: [70, 2.6, 45 + 8.5, 70, 1.0, 45, 50], m3: [70.7, 1.55, 45 + 3, 70.7, 1.2, 45, 50], pres: [69.3, 1.6, 45 + 1.25, 69.3, 1.5, 45, 40], dos: [70, 2.6, 45 - 8.5, 70, 1.0, 45, 50] };
// de l'autre côté, ligne retournée : niveau lointain (20 m) et très lointain (36 m), au champ du jeu puis au téléobjectif
const LOIN = { loin20: [70, 2.6, 45 - 20, 70, 1.0, 45, 50], loin36: [70, 2.6, 45 - 36, 70, 1.0, 45, 50], loin20z: [70, 2.6, 45 - 20, 70, 1.0, 45, 16], loin36z: [70, 2.6, 45 - 36, 70, 1.0, 45, 9] };
const mesure = (p, cam) => p.evaluate(c => { const g = window.__game; g.shot(...c); const i = g.renderer.info.render; return { appels: i.calls, triangles: i.triangles }; }, cam);
const cacher = p => p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });

// ---- A. Sans boucle : paquet posé d'un coup, vues côte à côte, budgets
const T = await ouvrir('?hd=1&proches=0', '#test'), N = await ouvrir('?hd=1', '#test');
await fini(N.p); await fini(T.p).catch(() => {});
const eN = await N.p.evaluate(() => window.__game.proches.etat()), eT = await T.p.evaluate(() => window.__game.proches.etat());
check('A1 ?proches=0 : rien demandé, personnes d\'aujourd\'hui', T.reqs.length === 0 && eT.etat === 'ignore', `${T.reqs.length} demande(s), ${eT.etat} ${eT.raison}`);
check(`A2 paquet posé : ${NM} modèles, ${NM * 4 + 1} fichiers`, eN.etat === 'actif' && eN.modeles.length === NM && N.reqs.length === NM * 4 + 1 && eN.raison === '', `${eN.etat} ${eN.modeles} ${N.reqs.length} demandes ${eN.raison}`);
check('A2b corps de foule : avec le paquet, ils lisent les textures de leur modèle (T96)', await N.p.evaluate(() => window.__game.foule.etat().texture) === true, 'foule.etat().texture faux');
const attendu = MAN.modeles.reduce((s, m) => s + Object.values(m.fichiers).reduce((t, f) => t + f.octets, 0), 0);
// la tenue et les têtes (T1155, T1230, T1231) viennent en plus : le manifeste ne les connaît pas
check('A3 octets reçus : ceux du manifeste, et moins de 4 Mo de tenues et de têtes en plus', eN.recus > attendu && eN.recus < attendu + 4e6, `${eN.recus} reçus, ${attendu} attendus, ${eN.octetsGpu} octets de textures sur le GPU`);
// tenues des vrais promeneurs (profils de monde.ts), avant que la ligne ne change les dix premiers
{ const t = await N.p.evaluate(() => { const g = window.__game; g.render(); return g.peds.map((_, i) => g.proches.vus(i).tenue); });
  const mh = t.map(x => x.split('/').slice(0, 2).join('/')), doubles = t.filter((x, i) => t.indexOf(x) !== i), memeHaut = mh.filter((x, i) => mh.indexOf(x) !== i);
  const hauts = new Set(t.map(x => x.split('/')[1])), origine = t.filter(x => x.split('/')[1] === '-1').length;
  check('A6 promeneurs : tous sur un modèle du paquet, pas deux tenues pareilles, pas deux fois le même haut sur le même modèle', t.length >= 36 && t.every(x => x !== '') && doubles.length === 0 && memeHaut.length === 0 && hauts.size >= 12,
    `${t.length} promeneurs, ${new Set(t).size} tenues, ${hauts.size} hauts dont ${origine} d'origine, doubles ${doubles.join(' ')} ${memeHaut.join(' ')}`);
  const moi = await N.p.evaluate(() => { const g = window.__game; return g.proches.vus(42).tenue.split('/')[0]; });
  const sosies = t.filter(x => x.split('/')[0] === moi && x.split('/')[3] === '0').length;
  check('A9 aucun promeneur sur le modèle du joueur avec ses cheveux d\'origine', moi !== '' && t.some(x => x.split('/')[0] === moi) && sosies === 0, `modèle ${moi}, sosies ${sosies}`);
  // relecture T74 : jamais deux fois le même modèle dans un groupe (peds.ts), parts égales, chaque haut vif (rangs 12 et plus) une seule fois
  const r = await N.p.evaluate(() => { const g = window.__game; return { amb: g.PED_AMB, grp: g.peds.map(p => p.grp) }; });
  const mod = t.map(x => +x.split('/')[0]), amb = mod.slice(0, r.amb), parts = Array.from({ length: NM }, (_, m) => amb.filter(x => x === m).length);
  const jumeaux = []; for (let i = 0; i < r.amb; i++) for (let j = i + 1; j < r.amb; j++) if (r.grp[i] >= 0 && r.grp[i] === r.grp[j] && mod[i] === mod[j]) jumeaux.push(i + '-' + j);
  const groupes = new Set(r.grp.slice(0, r.amb).filter(x => x >= 0)).size, vifs = t.slice(0, r.amb).map(x => +x.split('/')[1]).filter(x => x >= 12);
  check('A7 groupes : jamais deux fois le même modèle, modèles en parts égales, chaque haut vif une seule fois en ambiance', groupes >= 4 && jumeaux.length === 0 && Math.max(...parts) - Math.min(...parts) <= 1 && vifs.length >= 2 && new Set(vifs).size === vifs.length,
    `${groupes} groupes, même modèle dans un groupe : ${jumeaux.join(' ') || 'aucun'} ; parts ${parts.join(' ')} ; hauts vifs ${vifs.join(' ')}`); }
// A8. Jumeaux (relecture T74) : 5 min de simulation, promeneurs d'ambiance à moins de 2 m l'un de l'autre, une mesure par seconde.
// Seuils tirés de la scène : une paire « permanente » est celle d'un groupe (durée médiane des paires de groupe) ; la règle
// d'avant (modèle tiré du profil (i·7+3) mod 10) est rejouée sur les mêmes mesures et doit échouer.
{ const S = await ouvrir('?hd=1', '#test'); await fini(S.p);
  const r = await S.p.evaluate(() => { const g = window.__game; g.begin(); g.render(); const N = g.PED_AMB, ten = []; for (let i = 0; i < N; i++) ten.push(g.proches.vus(i).tenue.split('/'));
    const dur = new Map(); let t = 60000;
    for (let s = 0; s < 300; s++) { for (let k = 0; k < 60; k++) { t += 1000 / 60; g.clock(t); g.sync(); g.step(1); }
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = g.peds[i].st, c = g.peds[j].st; if (Math.hypot(a.x - c.x, a.y - c.y) < 2) dur.set(i * 100 + j, (dur.get(i * 100 + j) || 0) + 1); } }
    return { ten, grp: g.peds.slice(0, N).map(p => p.grp), dur: [...dur.entries()] }; });
  const AVANT = [0, 3, 1, 4, 2, 3, 1, 4, 2, 1], avant = i => AVANT[(i * 7 + 3) % 10];
  const bilan = (meme, memeTout) => { let paires = 0, pareils = 0, long = 0, qui = ''; const grp = [];
    for (const [k, n] of r.dur) { const i = Math.floor(k / 100), j = k % 100; paires += n; if (r.grp[i] >= 0 && r.grp[i] === r.grp[j]) grp.push(n);
      if (memeTout(i, j)) pareils += n; if (meme(i, j) && n > long) { long = n; qui = i + '-' + j; } }
    grp.sort((a, c) => a - c); return { paires, part: pareils / Math.max(paires, 1), long, qui, groupe: grp[grp.length >> 1] || 0 }; };
  const m = i => r.ten[i][0], mc = i => r.ten[i][0] + '/' + r.ten[i][3];
  const B = bilan((i, j) => m(i) === m(j), (i, j) => mc(i) === mc(j)), A = bilan((i, j) => avant(i) === avant(j), (i, j) => avant(i) === avant(j));
  check('A8 jumeaux : aucune paire permanente du même modèle, moins de 5 % des paires proches ont même modèle et mêmes cheveux', B.paires > 500 && B.groupe > 100 && B.long < 0.25 * B.groupe && B.part < 0.05,
    `${B.paires} paires proches en 300 s ; même modèle et cheveux ${(B.part * 100).toFixed(1)} % ; plus longue paire du même modèle ${B.qui} ${B.long} s (paire de groupe médiane ${B.groupe} s)`);
  check('A8 la règle d\'avant échoue aux mêmes seuils', A.long >= 0.25 * A.groupe && A.part >= 0.05, `même modèle ${(A.part * 100).toFixed(1)} % ; plus longue paire ${A.qui} ${A.long} s`);
  await S.p.close(); }
for (const { p } of [T, N]) await cacher(p);
if (VUES) fs.mkdirSync(QA, { recursive: true });
// avant la ligne (qui entasse les autres promeneurs au loin, où ils se bousculent) : le groupe, dans son état de départ
if (VUES) { for (const { p } of [T, N]) await lancer(p, groupe); for (const [nom, cam] of [['groupe', [76.3, 2.6, 45 + 9, 76.3, 1.0, 43, 50]], ['groupe-pres', [76.3, 1.7, 45 + 4, 76.3, 1.2, 43, 50]]]) { await mesure(T.p, cam); await mesure(N.p, cam);
  await T.p.screenshot({ path: path.join(QA, `${nom}-aujourdhui.jpg`), type: 'jpeg', quality: 88 }); await N.p.screenshot({ path: path.join(QA, `${nom}-paquet.jpg`), type: 'jpeg', quality: 88 }); } }
for (const { p } of [T, N]) await lancer(p, ligne, 1);
const vN = await N.p.evaluate(() => window.__game.proches.vus()), vT = await T.p.evaluate(() => window.__game.proches.vus());
check('A4 les dix promeneurs alignés portent un modèle du paquet, personne n\'attend', vN.poses >= 10 && vN.attente === 0 && vT.poses === 0, `paquet ${JSON.stringify(vN)}, aujourd'hui ${JSON.stringify(vT)}`);
const vues = async cams => { for (const [nom, cam] of Object.entries(cams)) {
  const mT = await mesure(T.p, cam), mN = await mesure(N.p, cam);
  // budget tiré de la même scène sans le paquet : pas plus de 12 appels de dessin de plus (cheveux découpés à part), triangles sous 400 000
  check(`A5 ${nom} : appels et triangles`, mN.appels <= mT.appels + 12 && mN.triangles < 400000, `aujourd'hui ${mT.appels} appels ${mT.triangles} triangles, paquet ${mN.appels} appels ${mN.triangles} triangles`);
  if (VUES) { await T.p.screenshot({ path: path.join(QA, `${nom}-aujourdhui.jpg`), type: 'jpeg', quality: 88 }); await N.p.screenshot({ path: path.join(QA, `${nom}-paquet.jpg`), type: 'jpeg', quality: 88 }); }
} };
await vues(FACE);
// ---- E. Clignement : au sommet du clignement du promeneur 4, seuls ses yeux changent dans le gros plan
{ const img = (clin) => N.p.evaluate(([c, clin]) => { const g = window.__game; g.people.blinkAt(4, clin ? 59.95 : 70); g.render(); g.shot(...c);
    const gl = g.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    window.__img ??= []; window.__img.push(px); return { w, h, poids: g.people.expr(4)[0] }; }, [FACE.pres, clin]);
  const o = await img(false), f = await img(true); if (VUES) await N.p.screenshot({ path: path.join(QA, 'pres-paquet-clin.jpg'), type: 'jpeg', quality: 88 });
  const d = await N.p.evaluate(() => { const [a, b] = window.__img.splice(0), gl = window.__game.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; let n = 0, y0 = h, y1 = 0, x0 = w, x1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 45) { n++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
    return { n, haut: (y1 - y0 + 1) / h, large: (x1 - x0 + 1) / w }; });
  check('E1 clignement : poids envoyé, deux yeux fermés et rien d\'autre ne change', o.poids === 0 && f.poids > 0.95 && d.n > 40 && d.haut < 0.06 && d.large < 0.12, `poids ${o.poids} → ${f.poids.toFixed(2)}, ${d.n} px changés dans ${(d.large * 100).toFixed(1)} % × ${(d.haut * 100).toFixed(1)} % de l'image`); }
for (const { p } of [T, N]) await lancer(p, ligne, -1);
await vues(LOIN);
// ---- D. Niveaux de détail du promeneur 4, seul, vu de face à D m (caméra de jeu, champ de 50°)
{ const seul = () => { const g = window.__game; for (let i = 0; i < 10; i++) if (i !== 4) { g.peds[i].st.x = -70; g.peds[i].st.y = 112; } g.render(); };
  for (const { p } of [T, N]) await lancer(p, seul);
  // niveau dessiné (0 proche, 1 lointain, 2 très lointain) : les autres personnes sont à plus de 100 m, toujours au niveau 2
  const voir = (p, D, lire = false, sans = false) => p.evaluate(([D, lire, sans]) => { const g = window.__game, pd = g.peds[4], x = pd.st.x; if (sans) { pd.st.x = -70; g.render(); }
    g.shot(x, 1.5, 45 - D, x, 1.0, 45, 50); if (sans) { pd.st.x = x; g.render(); } const c = [0, 0, 0]; g.scene.traverse(o => { const m = /^proche-\d+-(\d)$/.exec(o.name); if (m) c[+m[1]] += o.count; });
    if (lire) { const gl = g.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); window.__img ??= []; window.__img.push(px); }
    return c[0] ? 0 : c[1] ? 1 : 2; }, [D, lire, sans]);
  // D1 : va-et-vient de ±0,2 m autour de chaque seuil (13 m, 13 + 2,5 m au retour, 18 m, 18 − 3 m au retour : le troisième niveau du
  // paquet vient à 18 m depuis T83, celui des personnes d'aujourd'hui reste à 30 m) : un seul changement
  await voir(N.p, 20); const suites = [];
  for (const [seuil, depart] of [[13, 13.6], [15.5, 14.9], [18, 17.4], [15, 15.6]]) { await voir(N.p, depart); const s = [await voir(N.p, depart)];
    for (let k = 0; k < 6; k++) s.push(await voir(N.p, seuil + (k % 2 ? -1 : 1) * (seuil > depart ? 0.2 : -0.2))); suites.push(s.join('')); }
  const changements = suites.map(s => [...s].filter((c, i) => i && c !== s[i - 1]).length);
  check('D1 seuils de niveau à ±0,2 m : un seul changement par seuil, aucun va-et-vient', changements.every(c => c === 1) && suites.join(' ') === '1000000 0111111 1222222 2111111', suites.join(' '));
  // D2 : même caméra dans la bande d'hystérésis, les deux niveaux l'un après l'autre, mesurés sur le corps seul (des genoux à la
  // tête : au sol, l'ombre portée laisse place à la tache d'ombre, pour tout le monde) : pixels qui changent (un saut de taille
  // change tout le contour) et écart de la couleur moyenne ; seuils tirés de la même mesure sur les personnes d'aujourd'hui
  const saut = async (p, D, pres, loin, nom) => { const photo = k => VUES ? p.screenshot({ path: path.join(QA, `niveau-${nom}-${k}.jpg`), type: 'jpeg', quality: 92 }) : null;
    await voir(p, pres); const a = await voir(p, D, true); await photo('a'); await voir(p, loin); const b = await voir(p, D, true); await photo('b');
    const m = await p.evaluate(D => { const [a, b] = window.__img.splice(0), gl = window.__game.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, s = h / (2 * D * Math.tan(25 * Math.PI / 180));
      let n = 0, np = 0; const c = [0, 0, 0];
      for (let y = Math.round(h / 2 - 0.5 * s); y < h / 2 + 0.78 * s; y++) for (let x = Math.round(w / 2 - 0.35 * s); x < w / 2 + 0.35 * s; x++) { const i = (y * w + x) * 4; np++;
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; for (let k = 0; k < 3; k++) c[k] += b[i + k] - a[i + k]; }
      return { n, np, dc: Math.max(...c.map(v => Math.abs(v) / np)) }; }, D);
    return { ...m, niveaux: `${a}${b}` }; };
  // le paquet change de troisième niveau à 18 m (T83), les personnes d'aujourd'hui à 30 m : chacun est mesuré dans sa bande, en part des pixels du corps
  for (const [nom, D, pres, loin, niv, Dt, prest, loint] of [['proche ↔ lointain à 14,2 m', 14.2, 12, 20, '01', 14.2, 12, 20], ["lointain ↔ très lointain à 16,5 m (aujourd'hui : 28,5 m)", 16.5, 15.8, 22, '12', 28.5, 20, 34]]) {
    const n = await saut(N.p, D, pres, loin, `paquet-${niv}`), t = await saut(T.p, Dt, prest, loint, `aujourdhui-${niv}`), pn = n.n / n.np, pt = t.n / t.np;
    check(`D2 ${nom} : ni saut de taille ni saut de couleur (pas plus qu'aujourd'hui, en part du corps)`, n.niveaux === niv && n.np > 500 && pn <= Math.max(pt * 1.5, pt + 0.02) && n.dc <= t.dc + 2,
      `paquet : ${n.n} px sur ${n.np} changent (${(100 * pn).toFixed(1)} %), couleur moyenne ±${n.dc.toFixed(2)} ; aujourd'hui : ${t.n} sur ${t.np} (${(100 * pt).toFixed(1)} %), ±${t.dc.toFixed(2)}`); } }
// T78 : les gens arrêtés de la foule d'ambiance les plus proches deviennent des personnages complets (modèle du paquet en place)
{ const r = await N.p.evaluate(() => { const g = window.__game, c = g.concertCrowd, f = g.foule, K = 13; let t = performance.now(); const tick = n => { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); } g.render(); };
    const arr = []; for (let i = g.AMB0; i < c.n; i++) if (!c.amb.kind[i]) arr.push(i);
    const pres = (i, d) => arr.filter(j => j !== i && Math.hypot(c.hx[j] - c.hx[i], c.hy[j] - c.hy[i]) < d).length;
    const amas = arr.slice().sort((a, b) => pres(b, 5) - pres(a, 5))[0], seul = arr.slice().sort((a, b) => pres(a, 16) - pres(b, 16))[0];
    g.setWalker({ x: c.hx[amas] - 5, y: c.hy[amas], h: 0, vx: 0, vy: 0 }, 0); tick(30);
    const places = f.pres().map((i, k) => [i, k]).filter(([i]) => i >= g.AMB0);
    const tenues = places.map(([i, k]) => { const v = g.proches.vus(g.SLOT_SPEC + k), att = [f.modeles[c.pf[i]].rang, ...f.tenues.t.subarray(i * K, i * K + 12)]; return !!v.foule && v.tenue !== '' && v.foule.length === 13 && v.foule.every((x, q) => Math.abs(x - att[q]) < 1e-6); });
    // seuil d'une personne isolée, caméra par pas de 0,2 m, aller et retour
    const x = c.hx[seul], y = c.hy[seul], h = c.h[seul], dedans = d => { g.shot(x + d * Math.cos(h), 1.7, -(y + d * Math.sin(h)), x, 1, -y, 50); return f.pres().includes(seul) ? 1 : 0; };
    const aller = [], retour = []; for (let d = 12; d < 18.01; d += 0.2) aller.push([+d.toFixed(1), dedans(d)]); for (let d = 18; d > 11.99; d -= 0.2) retour.push([+d.toFixed(1), dedans(d)]);
    return { places: places.length, marcheurs: places.filter(([i]) => c.amb.kind[i]).length, tenues, voisins: pres(seul, 16), aller, retour }; });
  const sauts = l => l.flatMap(([d, v], k) => k && v !== l[k - 1][1] ? [d] : []), sa = sauts(r.aller), sr = sauts(r.retour);
  check('T78, T83 : devant un groupe, des gens d\'ambiance prennent les places de détail (les marcheurs aussi depuis T83 : test/t83.mjs)', r.places >= 2, `${r.places} place(s), dont ${r.marcheurs} marcheur(s)`);
  check('T78 : chacun sur un corps du paquet, avec le rang du modèle de son corps de foule et ses douze nombres de tenue (teintes, hâle, taille, carrure)', r.tenues.length > 0 && r.tenues.every(Boolean), JSON.stringify(r.tenues));
  check('T78 : seuil des places de détail par pas de 0,2 m : un changement à l\'aller, un au retour, 1,8 à 2,4 m plus près (marge de 2 m depuis T83, lue par pas de 0,2 m aux deux bouts)', sa.length === 1 && sr.length === 1 && sa[0] - sr[0] > 1.79 && sa[0] - sr[0] < 2.41, `aller ${sa}, retour ${sr}, ${r.voisins} voisin(s) à moins de 16 m`);
  const sansPaquet = await T.p.evaluate(() => { const g = window.__game, c = g.concertCrowd; let i = g.AMB0; while (c.amb.kind[i]) i++; g.setWalker({ x: c.hx[i] - 3, y: c.hy[i], h: 0, vx: 0, vy: 0 }, 0); let t = performance.now(); for (let k = 0; k < 30; k++) { t += 1000 / 60; g.clock(t); g.step(1); } g.render(); return g.foule.pres().filter(j => j >= g.AMB0).length; });
  check('T78 : sans le paquet, aucune personne d\'ambiance ne quitte son corps de foule', sansPaquet === 0, `${sansPaquet}`); }
await T.p.close(); await N.p.close();
// ---- B. Paquet absent : les personnes d'aujourd'hui restent, aucune erreur
{ const { p } = await ouvrir('?hd=1&hdbase=/nulle-part/', '#test'); await fini(p); const e = await p.evaluate(() => window.__game.proches.etat());
  await lancer(p, ligne, 1); const v = await p.evaluate(() => window.__game.proches.vus());
  check('B1 paquet absent (404) : ignoré, personnes d\'aujourd\'hui', e.etat === 'ignore' && /404/.test(e.raison) && v.poses === 0, `${e.etat} ${e.raison} ${JSON.stringify(v)}`); await p.close(); }
// ---- C. Vraie boucle. Le modèle du joueur est demandé dès l'ouverture de la page, envoyé au GPU derrière l'écran d'accueil une fois
// le calibrage fini, et le départ attend sa pose (borné) ; le reste suit sans retenir le départ (T298 ; essais du chargeur : t298-chargement.test.ts).
const MOI = 42, progs = p => p.evaluate(() => window.__game.renderer.info.programs.length);
const boucle = async (impatient = false) => { const o = await ouvrir('?hd=0', '#boucle', { width: 844, height: 390 }, 1);
  await o.p.evaluate(() => { window.__game.garde(false); window.__game.hd.sansGarde(true); });
  // toucher impatient : JOUER avant que le jeu soit prêt
  if (impatient) { o.tot = await o.p.evaluate(() => { document.getElementById('go').click(); return performance.getEntriesByName('obelisque:pret').length === 0 && !window.__game.started(); }); return o; }
  await o.p.waitForFunction(() => performance.getEntriesByName('obelisque:pret').length > 0, null, { timeout: 120000 }); return o; };
const partir = async p => { await p.evaluate(() => document.getElementById('go').click()); await p.waitForFunction(() => window.__game.started(), null, { timeout: 30000 }); };
{ const { p, reqs } = await boucle(), prog0 = await progs(p);
  await p.waitForFunction(i => window.__game.proches.vus(i).tenue !== '', MOI, { timeout: 60000 }); await p.waitForTimeout(300);
  const t = await p.evaluate(() => ({ pret: performance.getEntriesByName('obelisque:pret')[0].startTime, envoi: performance.getEntriesByName('obelisque:proches-envoi')[0]?.startTime ?? -1, demandes: performance.getEntriesByType('resource').filter(r => /\/p2-/.test(r.name)).map(r => r.startTime), parti: window.__game.started() }));
  // T298 : les autres modèles suivent ceux du joueur dès l'ouverture, un à la fois ; seuls les cinq premiers fichiers sont jugés ici
  const cinq = [...t.demandes].sort((x, y) => x - y).slice(0, 5);
  check('C1 avant le départ : le manifeste puis les 4 fichiers du modèle du joueur en premier, demandés dès l\'ouverture, envoyés au GPU après le calibrage, départ retenu au plus 15 s (T444)', !t.parti && reqs.length >= 5 && new Set(reqs.slice(0, 5).map(n => n.split('-')[1])).size === 2 && Math.max(...cinq) < t.envoi && t.envoi <= t.pret && t.pret - t.envoi < 16000,
    `${reqs.join(' ')} ; demandes de ${Math.round(Math.min(...t.demandes))} à ${Math.round(Math.max(...t.demandes))} ms, envoi à ${Math.round(t.envoi)} ms, prêt à ${Math.round(t.pret)} ms (retenue ${Math.round(t.pret - t.envoi)} ms)`);
  const moi = await p.evaluate(i => window.__game.proches.vus(i), MOI);
  check('C2 le joueur a son nouveau corps avant le départ', /^\d\/j\/-1\/-1$/.test(moi.tenue), JSON.stringify(moi));
  await partir(p); const aussitot = await p.evaluate(i => window.__game.proches.vus(i).tenue, MOI); await fini(p); await p.waitForTimeout(1500);
  const e = await p.evaluate(() => window.__game.proches.etat()), prog1 = await progs(p);
  check('C3 après le départ : le reste du paquet, aucun fichier demandé deux fois, le joueur garde son nouveau corps', aussitot === moi.tenue && e.etat === 'actif' && e.modeles.length === NM && reqs.length === NM * 4 + 1 && new Set(reqs).size === reqs.length, `${e.etat} ${e.modeles} ${reqs.length} demandes ${e.raison}`);
  check('C4 aucun programme de nuanceur nouveau depuis la fin du calibrage', prog1 === prog0, `${prog0} → ${prog1}`);
  // relecture T74 : joueur immobile, 15 s après le paquet complet, ne gardent leur ancien corps que des promeneurs en vue à moins de 22 m
  const etatAttente = () => p.evaluate(() => { const g = window.__game, c = g.camEtat(), d = []; for (let i = 0; i < g.PED_AMB; i++) if (g.proches.vus(i).tenue === '') d.push(Math.hypot(g.peds[i].st.x - c.x, -g.peds[i].st.y - c.z)); return { attente: g.proches.vus().attente, d }; });
  const a0 = await etatAttente(); await p.waitForTimeout(15000); const a1 = await etatAttente();
  check('C7 immobile, 15 s après le paquet complet : plus aucun ancien corps au-delà de 22 m', a1.d.every(x => x < 22.5) && a1.attente <= a0.attente, `en attente ${a0.attente} → ${a1.attente} ; distances des anciens corps : ${a1.d.map(x => x.toFixed(0)).join(' ') || 'aucun'} m (au début : ${a0.d.map(x => x.toFixed(0)).join(' ')})`);
  await p.close(); }
// toucher impatient (relecture T74) : JOUER touché avant que le jeu soit prêt ; le joueur a son nouveau corps à la première image de jeu
{ const o = await boucle(true), { p, reqs } = o;
  await p.waitForFunction(() => window.__game.started(), null, { timeout: 120000 });
  const moi = await p.evaluate(i => ({ tenue: window.__game.proches.vus(i).tenue, t: performance.now() - performance.getEntriesByName('obelisque:pret')[0].startTime, retenue: performance.getEntriesByName('obelisque:pret')[0].startTime - performance.getEntriesByName('obelisque:proches-envoi')[0].startTime }), MOI);
  await fini(p);
  check('C8 toucher impatient : parti avec le nouveau corps du joueur, départ retenu au plus 15 s (T444), aucun fichier demandé deux fois', o.tot && /^\d\/j\/-1\/-1$/.test(moi.tenue) && moi.retenue < 16000 && new Set(reqs).size === reqs.length, `touché avant prêt : ${o.tot} ; tenue ${moi.tenue} lue ${Math.round(moi.t)} ms après prêt ; retenue ${Math.round(moi.retenue)} ms ; ${reqs.length} demandes`);
  await p.close(); }
// paquet lent (les fichiers de modèle n'arrivent qu'après le départ) : le départ n'est retenu que 15 s (T444), le modèle du joueur n'est pas redemandé, et le joueur, devant la caméra, attend
{ bloque = true; retard = 300; const { p, reqs } = await boucle(), prog0 = await progs(p); await partir(p);
  const aussitot = await p.evaluate(i => window.__game.proches.vus(i).tenue, MOI); lacher(); await fini(p); await p.waitForTimeout(1500);
  const e = await p.evaluate(() => window.__game.proches.etat()), v = await p.evaluate(i => window.__game.proches.vus(i), MOI), prog1 = await progs(p);
  check('C5 paquet lent : posé en jeu, aucun fichier demandé deux fois, aucun programme nouveau', e.etat === 'actif' && e.modeles.length === NM && reqs.length === NM * 4 + 1 && new Set(reqs).size === reqs.length && prog1 === prog0, `${e.etat} ${e.modeles} ${e.raison} ${reqs.length} demandes, programmes ${prog0} → ${prog1}`);
  check('C6 paquet lent : au départ le joueur a encore son ancien corps (devant la caméra)', aussitot === '', aussitot);
  retard = 0; await p.close(); }
// relecture du 22 déc. : un modèle arrivé en cours de partie est pris en 5 s par le joueur, pourtant toujours à l'écran, en un
// fondu tramé : les deux corps le temps du fondu (un appel de dessin de plus au moins), puis un seul, avec le pantalon gardé
{ bloque = true; const { p } = await boucle(); await partir(p); await p.waitForTimeout(500);
  const suivi = p.evaluate(i => new Promise(res => { const g = window.__game, r = { t0: performance.now(), vus: [], change: -1, apres: 0 };
    const pas = () => { const t = performance.now() - r.t0, f = g.proches.fondu(), v = g.proches.vus(i).tenue;
      if (f && f.i === i) r.vus.push([+f.k.toFixed(3), g.proches.corps(i)]);
      if (v !== '' && !(f && f.i === i)) { if (r.change < 0) r.change = t; if (++r.apres === 30) return res({ ...r, corpsFin: g.proches.corps(i) }); }
      if (t > 30000) return res(r); requestAnimationFrame(pas); };
    requestAnimationFrame(pas); }), MOI);
  const t0 = Date.now(); lacher(); await p.waitForFunction(() => window.__game.proches.etat().modeles.length > 0, null, { timeout: 60000 }); const tPose = Date.now() - t0;
  const r = await suivi, ks = r.vus.map(x => x[0]);
  check('C10 modèle arrivé en jeu : le joueur, à l\'écran, a son nouveau corps en moins de 5 s après lui', r.change >= 0 && r.change - tPose < 5000, `modèle posé à ${tPose} ms, corps changé à ${Math.round(r.change)} ms`);
  check('C11 fondu : les deux corps du joueur dessinés ensemble, avancement croissant de 0 à 1, puis un seul', ks.length >= 2 && ks.every((k, j) => !j || k >= ks[j - 1]) && ks[0] < 0.5 && r.vus.every(x => x[1] === 2) && r.corpsFin === 1, `avancement ${ks.join(' ')} ; corps ${r.vus.map(x => x[1]).join('')} puis ${r.corpsFin}`);
  await p.close(); }
// toucher pendant le départ retenu (T82) : les fichiers de modèle bloqués, la retenue dure ses 15 s (T444) et le toucher tombe dedans à coup sûr ;
// l'indicateur est là dans la tâche même du toucher
{ bloque = true; const { p } = await ouvrir('?hd=0', '#boucle', { width: 844, height: 390 }, 1);
  await p.evaluate(() => { window.__game.garde(false); window.__game.hd.sansGarde(true); });
  const t = await (await p.waitForFunction(() => { const n = x => performance.getEntriesByName(x).length; if (!n('obelisque:proches-envoi') || !window.__game) return false;
    const avant = !n('obelisque:pret'); document.getElementById('go').click(); const e = document.getElementById('charge');
    return { avant, parti: window.__game.started(), indicateur: !!e && getComputedStyle(e).display !== 'none' && !e.classList.contains('fini') }; }, null, { polling: 5, timeout: 120000 })).jsonValue();
  await p.waitForFunction(() => window.__game.started(), null, { timeout: 30000 });
  const fini1 = await p.evaluate(() => { const e = document.getElementById('charge'); return !e || getComputedStyle(e).display === 'none'; });
  check('C9 toucher pendant le départ retenu : indicateur dans la tâche du toucher, puis le jeu part et l\'indicateur disparaît', t.avant && !t.parti && t.indicateur && fini1, JSON.stringify(t));
  lacher(); await p.close(); }
check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close(); srv.close();
console.log(ko ? `${ko} ÉCHEC(S)` : 'proches : tout est vert');
process.exit(ko ? 1 : 0);
