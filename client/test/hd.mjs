// T52 : textures photo chargées en arrière-plan. Le rendu logiciel des tests (SwiftShader) expose l'extension ASTC :
// le vrai paquet est donc lu ici (C0 le vérifie). N'utilise que des fichiers commités (dist/tex/, copie de client/public/tex/).
// reste pour un Chrome de bureau sans ASTC (G3). Ni l'un ni l'autre ne dit ce que fait le GPU d'un iPhone.
// Le test sert lui-même la page (http, pas file:// : la page demande le paquet par adresse relative).
//   node test/hd.mjs [--base=<index.html de référence>] [--vues] [--rendu] [--serve] [--ext=.ktx2.txt]     (HD_PORT, défaut 2671)
// --ext : extension du paquet de la page construite (VITE_HD_EXT ; `.ktx2.txt` = variante base64).
// --vues : captures avant/après dans qa/t52/ ; --serve : ne fait que servir (pour ab.mjs et charge.mjs).
// rendu logiciel par défaut : ce script chronomètre (T79)
import { lancer } from './navigateur.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const arg = n => { const a = process.argv.find(x => x.startsWith('--' + n)); return a ? (a.split('=')[1] ?? true) : null; };
const PORT = +(process.env.HD_PORT || 2671), ROOT = `http://127.0.0.1:${PORT}`;
const DIST = path.resolve('dist'), QA = path.resolve('../qa/t52');
// T303 : manifeste le plus récent du paquet des personnes (p3 : huit modèles ; les cinq d'avant gardent leurs fichiers p2-)
const MANIFESTE = fs.readdirSync(path.join(DIST, 'tex')).filter(f => /^p\d+-manifeste\.txt$/.test(f)).sort((x, y) => parseInt(x.slice(1), 10) - parseInt(y.slice(1), 10)).pop(), NM_PAQUET = JSON.parse(fs.readFileSync(path.join(DIST, 'tex', MANIFESTE), 'utf8')).modeles.length;
const EXT = arg('ext') || '.ktx2.txt';
// T55 (v3) : bâtiments seulement, le sol (dalles, pavés) est retiré du paquet
const NOMS = ['pierre-c', 'pierre-n', 'calcaire-c'], V = 'v3', NF = NOMS.length, NM = 2;
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, ROOT).pathname, h = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
  const f = u === '/' || u === '/index.html' ? path.join(DIST, 'index.html') : u.startsWith('/tex/') ? path.join(DIST, 'tex', path.basename(u)) : null;
  // (une requête CORS d'un autre hôte, G3, porte un Origin et n'a pas le cookie : elle passe)
  // T52 (23 déc.) : comme l'artefact, la page reçoit un cookie HttpOnly et tex/ refuse les requêtes qui n'en portent pas (HTTP 403 sur l'iPhone)
  if (u === '/' || u === '/index.html') h['Set-Cookie'] = 'sid=1; HttpOnly; Path=/';
  if (u.startsWith('/tex/') && !q.headers.origin && !String(q.headers.cookie || '').includes('sid=1')) { r.writeHead(403, h); r.end('refusé sans cookie'); return; }
  if (u.startsWith('/faux/')) { r.writeHead(200, { ...h, 'Content-Type': 'text/html' }); r.end('<!doctype html><title>page d\'erreur</title>'.padEnd(400, ' ')); return; }
  if (!f || !fs.existsSync(f)) { r.writeHead(404, h); r.end('absent'); return; }
  r.writeHead(200, { ...h, 'Content-Type': f.endsWith('.html') ? 'text/html' : f.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'image/ktx2', 'Content-Length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => srv.listen(PORT, '127.0.0.1', ok));
if (arg('serve')) { console.log('sert sur', ROOT, '(pid', process.pid + ')'); await new Promise(() => {}); }

const b = await lancer({ logiciel: true });
let ok = 0, ko = 0; const errs = [];
const check = (nom, cond, detail = '') => { if (cond) ok++; else ko++; console.log((cond ? 'ok   ' : 'ÉCHEC ') + nom + (detail !== '' ? ' — ' + detail : '')); };
/** Ouvre la page ; `reqs` : demandes .ktx2 parties sur le réseau, dans l'ordre. */
async function ouvrir(ctx, query, hash, { init, debit, proches } = {}) {
  const p = await ctx.newPage(), reqs = [], tex = []; p.on('pageerror', e => errs.push(e.message));
  // `tex` : tout le dossier du paquet, ciel photo compris (T80)
  p.on('request', q => { const n = q.url().split('/').pop(); if (q.url().includes('.ktx2')) reqs.push(n); if (q.url().includes('/tex/')) tex.push(n); });
  if (init) await p.addInitScript(init);
  await p.goto(`${ROOT}/${query ? query + '&' : '?'}proches=${proches ? 1 : 0}${hash}`); await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
  // le bridage ne s'applique qu'au paquet (la page est déjà là) : [octets/s, latence ms]
  if (debit) { const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: debit[1], downloadThroughput: debit[0], uploadThroughput: debit[0] / 4 }); }
  return { p, reqs, tex };
}
const contexte = () => b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
/** Départ réel (bouton), garde-fou coupé (SwiftShader est lent : il retirerait les textures photo au bout de 2 s). */
const partir = async (p, garde = false, sansGarde = true) => { await p.evaluate(([g, s]) => { window.__game.garde(g); window.__game.hd.sansGarde(s); }, [garde, sansGarde]); await p.evaluate(() => document.getElementById('go').click()); await p.waitForFunction(() => window.__game.started(), null, { timeout: 90000 }); };
const etat = p => p.evaluate(() => { const e = window.__game.hd.etat(), U = window.__game.hd.U; return { ...e, prog: window.__game.renderer.info.programs.length, mur: U.hdMur.value, monu: U.hdMonu.value, tex: window.__game.renderer.info.memory.textures }; });
const fini = (p, ms = 90000) => p.waitForFunction(() => { const e = window.__game.hd.etat(); return e.etat === 'ignore' || e.poses.length === 2 || e.raison; }, null, { timeout: ms });
// (T85) Le fondu et la remontée de finesse se comptent en temps d'horloge : en rendu logiciel sur une machine chargée, une image de
// 0,5 à 2 s les rendait immesurables. Le fondu se mesure sur la puce (Mac ; Linux reste en logiciel). La courte remontée de finesse
// (E1b) se fait décor caché : la boucle et le chargeur tournent, rien n'est à charger.
async function fondu() {
  const bp = await lancer(), ctx = await bp.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), { p } = await ouvrir(ctx, RG, '#boucle');
  await p.evaluate(() => { window.__hdS = []; const f = () => { const U = window.__game.hd.U; window.__hdS.push([performance.now(), U.hdMur.value, U.hdMonu.value]); if (window.__hdS.length < 4000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await partir(p); await fini(p); await p.waitForTimeout(2500);
  const s = await p.evaluate(() => window.__hdS), duree = k => { const a = s.find(x => x[k] > 0), z = s.find(x => x[k] >= 1), m = s.filter(x => x[k] > 0 && x[k] < 1).length; return a && z ? [z[0] - a[0], m] : [-1, 0]; };
  const d = [1, 2].map(duree);
  // le fondu dure 1 s d'horloge réelle, à une image près
  check('A5 fondu progressif d\'environ 1 s par matériau', d.every(([t, m]) => m >= 1 && t > 700 && t < 1800), d.map(([t, m]) => `${Math.round(t)} ms/${m} images`).join(', '));
  await bp.close();
}
const decor = (p, vu) => p.evaluate(v => { window.__game.scene.visible = v; }, vu);
const CIEL = 'v1-ciel.jpg.txt';
const leCiel = p => p.evaluate(() => { const s = window.__game.scene, c = s.getObjectByName('ciel'), v = s.getObjectByName('ciel-photo'), n = s.getObjectByName('nuit-ciel');
  return { ...window.__game.ciel.etat(), recu: window.__game.hd.etat().ciel, carte: c.material.map.uuid, photo: !!c.material.map.isExternalTexture, jour: c.visible, voile: v.visible, nuit: !!n && n.visible }; });
const attendreCiel = (p, etats) => p.waitForFunction(e => e.includes(window.__game.ciel.etat().etat), etats, { timeout: 120000, polling: 100 }).catch(() => {});
// quelques images de la boucle
const images = p => p.evaluate(() => new Promise(o => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(o)))));
const RG = '';   // paquet ASTC, adresse relative (tex/)
const SANS_ASTC = () => { const ge = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return n === 'WEBGL_compressed_texture_astc' ? null : ge.call(this, n); }; };

// ---- E1 (T75, puis T74) : finesse au minimum au départ. Rien n'est chargé tant qu'elle y reste ; les deux paquets partent quand
// elle s'est tenue au-dessus 4 s de suite (jamais de refus définitif). Garde-fou éteint : la finesse est celle que fixe le test.
// `--seuls=attente` ne joue que ce bloc (mutants).
async function attente() {
  const ctx = await contexte(), { p, reqs } = await ouvrir(ctx, RG, '#boucle', { proches: true });
  await p.waitForFunction(() => performance.getEntriesByName('obelisque:pret').length > 0, null, { timeout: 120000 });
  const calib = await p.evaluate(() => window.__game.perfEtat().pixelRatio);
  await partir(p, false, false); const n0 = reqs.length, joueur = reqs.filter(n => /^p\d+-/.test(n))[0]?.split('-')[1] ?? '?';
  const lire = () => p.evaluate(() => { const g = window.__game; return { hd: g.hd.etat().etat, raison: g.hd.etat().raison, poses: g.hd.etat().poses.length, pp: g.proches.etat().etat, modeles: g.proches.etat().modeles.length, premier: g.proches.etat().modeles[0], r: g.perfEtat().pixelRatio }; });
  await p.waitForTimeout(9000); const a = await lire();
  check('E1a départ au minimum, 9 s au minimum : rien n\'est demandé, les deux paquets en attente', calib === 0.75 && a.r === 0.75 && a.hd === 'attente' && a.raison === 'finesse au minimum' && a.pp === 'attente' && reqs.length === n0,
    `calibrage x${calib}, finesse x${a.r}, photos ${a.hd} (${a.raison}), personnes ${a.pp}, ${reqs.length - n0} demande(s) depuis le départ`);
  // remontée d'une seconde seulement
  await decor(p, false); await p.waitForTimeout(500);
  await p.evaluate(() => window.__game.finesse(1)); await p.waitForTimeout(1000); await p.evaluate(() => window.__game.finesse(0.75)); await p.waitForTimeout(6000); const c = await lire();
  await decor(p, true);
  check('E1b remontée d\'une seconde seulement, puis 6 s au minimum : toujours rien', c.hd === 'attente' && c.pp === 'attente' && reqs.length === n0, `photos ${c.hd}, personnes ${c.pp}, ${reqs.length - n0} demande(s)`);
  // remontée pour de bon
  const t0 = Date.now(); let t1 = 0; p.on('request', q => { if (!t1 && q.url().includes('.ktx2')) t1 = Date.now(); });
  await p.evaluate(() => window.__game.finesse(1));
  await p.waitForFunction(n => { const g = window.__game; return g.hd.etat().poses.length === 2 && g.proches.etat().modeles.length === n; }, NM_PAQUET, { timeout: 120000 }).catch(() => {});
  await p.waitForFunction(() => window.__game.proches.vus(42).tenue !== '', null, { timeout: 5000 }).catch(() => {});
  const d = await lire(), apres = reqs.slice(n0), pers = apres.filter(n => /^p\d+-/.test(n)), moi = await p.evaluate(() => window.__game.proches.vus(42));
  check('E1c remontée tenue : les deux paquets arrivent, pas avant 4 s, le modèle du joueur, demandé d\'avance et gardé, posé le premier sans être redemandé, le joueur en vue prend son nouveau corps', d.hd === 'actif' && d.poses === 2 && d.pp === 'actif' && d.modeles === 5 && t1 - t0 >= 3900 && apres.filter(n => n.startsWith('v3-')).length === NF && pers.length === 12 && reqs.filter(n => n.startsWith(`p2-${joueur}-`)).length === 3 && pers.every(n => n.split('-')[1] !== joueur) && new Set(reqs).size === reqs.length && d.premier === joueur && moi.tenue !== '' && moi.poses >= 1,
    `photos ${d.hd} ${d.poses}/2, personnes ${d.pp} ${d.modeles}/5, première demande ${t1 - t0} ms après la remontée, ${apres.length} fichiers, modèle du joueur ${joueur}, premier demandé ${pers[0]}, premier posé ${d.premier}, ${reqs.length - new Set(reqs).size} en double, joueur ${JSON.stringify(moi)}`);
  await ctx.close();
}

async function logique() {
// ---- A. Démarrage inchangé, ordre des fichiers, fondu, variantes posées
{ const ctx = await contexte(), { p, reqs, tex } = await ouvrir(ctx, RG, '#boucle');
  await p.evaluate(async () => { await caches.open('obelisque-tex-v0'); });
  await p.waitForTimeout(2500);
  const av = await etat(p);
  check('A1 aucune demande avant le départ', reqs.length === 0 && av.etat === 'repos', `${reqs.length} demande(s), état ${av.etat}`);
  await p.evaluate(() => { window.__hdS = []; const f = () => { const U = window.__game.hd.U; window.__hdS.push([performance.now(), U.hdMur.value, U.hdMonu.value]); if (window.__hdS.length < 4000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await partir(p); await fini(p); await p.waitForTimeout(2500);
  const e = await etat(p), attendu = NOMS.map(n => `${V}-${n}${EXT}`);
  check('A2 trois fichiers, les bâtiments seulement (pas de sol)', JSON.stringify(reqs) === JSON.stringify(attendu), reqs.join(' '));
  check('A3 deux matériaux posés', e.etat === 'actif' && e.poses.join() === 'pierre,calcaire' && e.raison === '', `${e.etat} ${e.poses} ${e.raison}`);
  check('A4 fondus arrivés à 1', e.mur === 1 && e.monu === 1, `${e.mur} ${e.monu}`);
  const s = await p.evaluate(() => window.__hdS);
  await fondu();
  const mats = await p.evaluate(() => { const o = []; window.__game.scene.traverse(m => { if (m.isMesh && m.material.defines && m.material.defines.HD) o.push(m.material.type); }); return o; });
  const lam = mats.filter(t => t === 'MeshLambertMaterial').length;
  check('A6 variantes posées sur les façades et les monuments', mats.filter(t => t === 'MeshStandardMaterial').length >= 2 && lam >= 10, `${mats.length} maillages, ${lam} Lambert`);
  check('A7 ancien cache effacé, version courante gardée', (await p.evaluate(() => caches.keys())).join() === 'obelisque-tex-' + V);
  console.log('     fichiers :', e.fichiers.map(f => `${f.nom} ${f.octets} o ${f.ms} ms`).join(' ; '), '| compilation', e.compileMs.join('/'), 'ms | GPU', (e.octetsGpu / 2 ** 20).toFixed(1), 'Mo');
  check('A8 mémoire graphique = contenu des fichiers (ASTC resté compressé)', e.octetsGpu > 1.0e6 && e.octetsGpu < 1.1e6 && e.textures === NF && e.tex === av.tex, `${e.octetsGpu} octets, ${e.textures} textures du paquet, textures de Three ${av.tex} → ${e.tex}`);
  // ---- A9–A10. Règles de T34 après la pose : les seuls programmes neufs sont ceux des variantes compilées en arrière-plan ;
  // un tour de la place ensuite (matériaux posés vus de partout) n'en crée aucun, ni texture, ni tampon
  const variantes = await p.evaluate(() => { const s = new Set(); window.__game.scene.traverse(m => { if (m.isMesh && m.material.defines && m.material.defines.HD) s.add(m.material.uuid + (m.isInstancedMesh ? 'i' : '')); }); return s.size; });
  const g0 = await p.evaluate(() => { const r = window.__game.renderer.info; return [r.programs.length, r.memory.textures, r.memory.geometries]; });
  for (let y = -150; y <= 150; y += 50) for (const x of [-80, 0, 80]) { await p.evaluate(([x, y]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h: y > 0 ? 1.57 : -1.57 }, y > 0 ? 1.57 : -1.57), [x, y]); await p.waitForTimeout(350); }
  const g1 = await p.evaluate(() => { const r = window.__game.renderer.info; return [r.programs.length, r.memory.textures, r.memory.geometries]; });
  check('A9 programmes neufs à la pose : pas plus que de variantes compilées en arrière-plan', e.prog - av.prog > 0 && e.prog - av.prog <= variantes, `+${e.prog - av.prog} programme(s) pour ${variantes} variante(s) (matériau × instancié ou non)`);
  check('A10 tour de la place après la pose : aucun programme, texture ni tampon neuf', g1.join() === g0.join(), `${g0.join('/')} → ${g1.join('/')}`);
  // ---- A11. Envoi au GPU par morceaux : aucune image figée par un fichier (517 ms avant, en émulation)
  const im = s.map(x => x[0]).filter((t, i, a) => i > 0), dts = im.map((t, i) => i ? t - im[i - 1] : 0).slice(1).sort((x, y) => x - y);
  check('A11 pire image pendant le chargement sous 3 fois la médiane', e.pireImageMs <= 3 * dts[dts.length >> 1], `pire ${e.pireImageMs} ms (hdTick), médiane des images ${Math.round(dts[dts.length >> 1])} ms`);
  // ---- M. Ciel photo (T80) en http : demandé en dernier, une fois ; le fondu s'achève, même à travers la nuit du passage
  await attendreCiel(p, ['fondu', 'photo']); const m0 = await leCiel(p);
  check('M1 ciel photo demandé en dernier, une seule fois', JSON.stringify(tex) === JSON.stringify([...attendu, CIEL]), tex.join(' '));
  // un quart du fondu, puis la nuit (le temps du fondu est avancé à la main : 24 s de jeu seraient des minutes ici)
  await p.evaluate(() => window.__game.ciel.tick(6)); await images(p); const m1 = await leCiel(p);
  await p.evaluate(() => window.__game.basculerNuit(true)); await images(p); const m2 = await leCiel(p);
  check('M2 nuit pendant le fondu : ni ciel de jour ni photo, le ciel de nuit seul', m0.recu && m1.etat === 'fondu' && m1.voile && !m2.jour && !m2.voile && m2.nuit, JSON.stringify([m1, m2]));
  await p.evaluate(() => window.__game.basculerNuit(false)); await images(p); const m3 = await leCiel(p);
  check('M3 retour de jour : le fondu reprend où il en était', m3.etat === 'fondu' && m3.voile && m3.jour && !m3.nuit && m3.k >= m2.k, JSON.stringify(m3));
  await p.evaluate(() => window.__game.ciel.tick(30)); await images(p); const m4 = await leCiel(p);
  check('M4 fondu fini : la photo sur la voûte du jour, la voûte du fondu retirée', m4.etat === 'photo' && m4.photo && m4.jour && !m4.voile && !m4.nuit, JSON.stringify(m4));
  // ---- H. Garde-fou après chargement : retour aux textures actuelles, mémoire rendue
  await p.evaluate(() => window.__game.hd.couper('garde-fou')); await p.waitForTimeout(800);
  const h = await etat(p), rest = await p.evaluate(() => { let n = 0; window.__game.scene.traverse(m => { if (m.isMesh && m.material.defines && m.material.defines.HD) n++; }); return n; });
  check('H1 coupé : matériaux de base reposés, 3 textures libérées', h.etat === 'ignore' && h.raison === 'garde-fou' && rest === 0 && h.textures === 0 && h.octetsGpu === 0, `${h.etat} (${h.raison}), ${rest} variante(s), textures du paquet ${e.textures} → ${h.textures}`);
  await p.close();
  // ---- B. Seconde visite : tout vient du cache, aucune demande réseau
  const v2 = await ouvrir(ctx, RG, '#boucle'); await partir(v2.p); await fini(v2.p); const e2 = await etat(v2.p);
  await attendreCiel(v2.p, ['fondu', 'photo']);
  check('B1 seconde visite servie par le cache', e2.poses.length === NM && e2.fichiers.length === NF && e2.fichiers.every(f => f.cache) && v2.reqs.length === 0, `${v2.reqs.length} demande(s), ${e2.fichiers.filter(f => f.cache).length}/${NF} du cache`);
  // fondu achevé pendant la nuit : la photo est là au retour
  await v2.p.evaluate(() => { window.__game.basculerNuit(true); window.__game.ciel.tick(30); }); await images(v2.p); const n1 = await leCiel(v2.p);
  await v2.p.evaluate(() => window.__game.basculerNuit(false)); await images(v2.p); const n2 = await leCiel(v2.p);
  check('M5 ciel photo servi par le cache ; fondu fini de nuit, la photo au retour du jour', v2.tex.length === 0 && n1.etat === 'photo' && !n1.jour && !n1.voile && n1.nuit && n2.jour && n2.photo && !n2.nuit, `${v2.tex.length} demande(s) ${JSON.stringify([n1, n2])}`);
  await ctx.close(); }

// ---- M6 à M8. Ciel manquant ou abîmé : le ciel peint reste, les photos des bâtiments aussi, sans erreur de page
for (const [nom, reponse] of [['M6 ciel photo absent (404)', { status: 404, body: 'absent' }], ['M7 ciel photo : page d\'erreur en 200', { status: 200, body: '<!doctype html><title>erreur</title>' }],
  ['M8 ciel photo : base64 qui n\'est pas une image', { status: 200, body: Buffer.from('pas une image '.repeat(40)).toString('base64') }]]) {
  const ctx = await contexte(), { p, tex } = await ouvrir(ctx, RG, '#boucle'), avant = await leCiel(p), n = errs.length;
  await p.route('**/' + CIEL, r => r.fulfill({ contentType: 'text/plain', ...reponse }));
  await partir(p); await fini(p); await p.waitForFunction(() => window.__game.hd.etat().raison, null, { timeout: 60000 }).catch(() => {}); await images(p);
  const e = await etat(p), c = await leCiel(p);
  check(nom + ' : le ciel peint reste', tex.filter(f => f === CIEL).length === 1 && e.etat === 'actif' && e.poses.length === NM && e.raison.startsWith('incomplet : ') && !c.recu && c.etat === 'integre' && c.carte === avant.carte && c.jour && !c.voile && errs.length === n,
    `${e.etat} (${e.raison}), ciel ${c.etat}, ${errs.length - n} erreur(s)`);
  await ctx.close();
}

// ---- C à G. On reste sur les textures actuelles
async function reste(nom, query, raison, nReq, opt = {}, avant = null) {
  const ctx = await contexte(), { p, reqs } = await ouvrir(ctx, query, '#boucle', opt);
  await partir(p, false, opt.sansGarde ?? true); const t0 = Date.now(); if (avant) await avant(p);
  await fini(p).catch(() => {}); const e = await etat(p), dt = Date.now() - t0;
  const rest = await p.evaluate(() => { let n = 0; window.__game.scene.traverse(m => { if (m.isMesh && m.material.defines && m.material.defines.HD) n++; }); return n; });
  check(nom, e.etat === 'ignore' && e.raison === raison && reqs.length === nReq && rest === 0 && e.mur === 0, `${e.etat} (${e.raison}), ${reqs.length} demande(s), décidé en ${dt} ms`);
  await ctx.close(); return { e, dt };
}
{ const ctx = await contexte(), { p } = await ouvrir(ctx, '', '#boucle');
  check('C0 ce rendu de test a l\'ASTC (sinon A ne lit pas le vrai paquet)', await p.evaluate(() => window.__game.renderer.extensions.has('WEBGL_compressed_texture_astc'))); await ctx.close(); }
await reste('C1 ASTC absent (extension retirée)', '', 'ASTC absent', 0, { init: SANS_ASTC });
await reste('D1 Save-Data', RG, 'économie de données', 0, { init: () => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }) });
await attente();
await reste('E2 ?hd=0', '?hd=0', '?hd=0', 0);
const lent = await reste('F1 lien lent (400 kbit/s) : abandon sur le premier fichier', RG, 'débit trop faible', 1, { debit: [50e3, 100] });
check('F2 abandon rapide (moins de 4 s après le départ)', lent.dt < 4000, `${lent.dt} ms, débit mesuré ${Math.round(lent.e.debit / 1000)} ko/s`);
await reste('G1 réponse qui n\'est pas un KTX2 (page d\'erreur en 200)', '?hdbase=/faux/', 'réseau : pas un KTX2', 1);
await reste('G2 fichier absent (404)', '?hdbase=/nulle-part/', 'réseau : HTTP 404', 1);
{ const ctx = await contexte(), { p, reqs } = await ouvrir(ctx, `?hdbase=http://localhost:${PORT}/tex/`, '#boucle'); await partir(p); await fini(p); const e = await etat(p);
  check('G3 adresse absolue d\'un autre hôte (?hdbase=, CORS) : paquet posé', e.poses.length === NM && reqs.length === NF && reqs[0] === `${V}-pierre-c${EXT}` && e.octetsGpu > 1.0e6, `${e.etat} ${e.poses} ${e.raison}`); await ctx.close(); }
// ---- I. Coupé par le garde-fou en plein chargement (1,6 Mbit/s : le premier fichier met ~3 s ; coupé à 2 s)
await reste('I1 coupé pendant le chargement : la raison reste, plus rien n\'est demandé', RG, 'garde-fou', 1, { debit: [200e3, 20] }, async p => { await p.waitForTimeout(2000); await p.evaluate(() => window.__game.hd.couper('garde-fou')); await p.waitForTimeout(4000); });
// ---- I2. Le vrai garde-fou (rendu logiciel lent) retire les textures photo de lui-même après 10 s de lenteur au plus grossier, avant l'ombre
{ const ctx = await contexte(), { p } = await ouvrir(ctx, RG, '#boucle'); await partir(p, true, true);
  await p.waitForFunction(() => window.__game.hd.etat().etat === 'ignore', null, { timeout: 60000 }).catch(() => {});
  const e = await etat(p), pe = await p.evaluate(() => window.__game.perfEtat());
  check('I2 garde-fou réel : textures photo retirées avant l\'ombre', e.etat === 'ignore' && e.raison === 'garde-fou' && pe.shadowsOn, `${e.etat} (${e.raison}), ombre ${pe.shadowsOn}, finesse ${pe.pixelRatio}`); await ctx.close(); }

// ---- I3. Le paquet photo échoue pendant que le paquet des personnes (T74) envoie un modèle : le paquet des personnes finit
{ const ctx = await contexte(), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const man = JSON.parse(fs.readFileSync(path.join(DIST, 'tex', MANIFESTE), 'utf8')), nm = man.modeles.length;
  // le premier fichier photo est retenu jusqu'à ce qu'un modèle entier soit reçu (donc en file d'envoi), puis rendu illisible
  await p.route('**/v3-pierre-c*', async r => {
    await p.waitForFunction(() => window.__game.proches.etat().recus > 0, null, { timeout: 60000, polling: 20 });
    await p.waitForFunction(n => window.__game.proches.etat().recus >= n, Math.min(...man.modeles.map(m => Object.values(m.fichiers).reduce((s, f) => s + f.octets, 0))), { timeout: 60000, polling: 20 });
    await r.fulfill({ status: 200, contentType: 'text/plain', body: 'absent' }); });
  await p.goto(`${ROOT}/#boucle`); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await partir(p);
  await p.waitForFunction(n => window.__game.proches.etat().modeles.length === n, nm, { timeout: 120000 }).catch(() => {});
  const e = await etat(p), pr = await p.evaluate(() => window.__game.proches.etat());
  check('I3 paquet photo illisible pendant un envoi des personnes : les personnes arrivent quand même', e.etat === 'ignore' && pr.modeles.length === nm && pr.raison === '', `photo ${e.etat} (${e.raison}), personnes ${pr.etat} ${pr.modeles.length}/${nm} ${pr.raison}`); await ctx.close(); }

// ---- J. Temps du vrai chargeur sur un lien bridé (paquet ASTC de 3,39 Mo), du départ au dernier matériau posé
for (const [nom, debit] of [['4G (4 Mbit/s, 20 ms)', [500e3, 20]], ['4G lente (1,6 Mbit/s, 150 ms)', [200e3, 150]]]) {
  const ctx = await contexte(), { p } = await ouvrir(ctx, RG, '#boucle', { debit }); await partir(p); const t0 = Date.now(); await fini(p, 120000); const dt = Date.now() - t0, e = await etat(p);
  check(`J paquet complet, ${nom}`, e.poses.length === NM && e.fichiers.reduce((s, f) => s + f.octets, 0) === NOMS.reduce((s, x) => s + (EXT.endsWith('.txt') ? Buffer.from(fs.readFileSync(path.join(DIST, 'tex', `${V}-${x}${EXT}`), 'latin1'), 'base64').length : fs.statSync(path.join(DIST, 'tex', `${V}-${x}${EXT}`)).size), 0) && e.fichiers.reduce((s, f) => s + f.recus, 0) === NOMS.reduce((s, x) => s + fs.statSync(path.join(DIST, 'tex', `${V}-${x}${EXT}`)).size, 0),
    `${(dt / 1000).toFixed(1)} s après le départ ; bâtiments (3 fichiers) en ${(e.fichiers.slice(0, 3).reduce((s, f) => s + f.ms, 0) / 1000).toFixed(1)} s ; ${e.fichiers.reduce((s, f) => s + f.recus, 0)} octets reçus ; débit mesuré ${Math.round(e.debit / 1000)} ko/s`); await ctx.close();
}

}
if (arg('seuls') === 'attente') { await attente(); check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | ')); console.log(`\nhd : ${ok} vérifications passées, ${ko} en échec`); await b.close(); srv.close(); process.exit(ko ? 1 : 0); }
if (!arg('rendu')) await logique();   // --rendu : seulement les images (K, L)

// ---- K, L. Rendu : page T52 sans HD identique à la référence ; avec HD, mêmes draw calls et triangles ; captures
const c = ([x, y, h, tx, ty, th, fov]) => [x, h, -y, tx, th, -ty, fov];
const VUES = { 'jeu-dalles': [-6, -34, 1.2], 'jeu-paves': [-99, 62, -1.5708], 'pres-dalles': c([-14, -30, 1.65, -10, -38, 0, 50]), 'pres-paves': c([-99, 62, 1.2, -99, 54, 0, 50]),
  'facade': c([22, 140, 1.65, 62, 175, 11, 60]), 'facade-pres': c([46, 150, 1.65, 54, 170, 5, 45]), 'large': [-40, 24, 75, 5, 0, 0, 50], 'guerite': c([56, 104, 1.65, 67.51, 120.8, 4, 40]), 'colonnes': c([30, 160, 1.65, 40, 174.8, 8, 50]), 'ras-paves': c([-99, 62, 0.5, -99, 60.6, 0, 50]) };
async function rendu(url, hd) {
  const ctx = await contexte(), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
  if (hd) await p.waitForFunction(() => window.__game.hd.etat().poses.length === 2, null, { timeout: 90000 });
  await p.waitForTimeout(hd ? 6000 : 12000);   // constructions différées finies dans les deux cas (elles changent le nombre de triangles)
  await p.evaluate(() => { for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; });
  const out = {};
  for (const [n, v] of Object.entries(VUES)) {
    const info = await p.evaluate(v => { const g = window.__game; g.clock(1e6); if (v.length === 7) { g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); g.shot(...v); } else { g.setWalker({ x: v[0], y: v[1], vx: 0, vy: 0, h: v[2] }, v[2]); g.step(1); g.render(); }
      const i = g.renderer.info.render; return [i.calls, i.triangles]; }, v);
    out[n] = { info, png: await p.screenshot({ type: 'png' }) };
  }
  // même page, mêmes vues, textures photo coupées : seul témoin sûr pour les draw calls et les triangles (d'un chargement à
  // l'autre, l'état des voitures et des piétons change le compte de quelques centaines de triangles)
  // les deux séries à la suite, sans pas de simulation entre elles (un passant peut changer de niveau de détail d'une vue à l'autre)
  if (hd) { const compte = async cle => { for (const [n, v] of Object.entries(VUES)) if (v.length === 7) out[n][cle] = await p.evaluate(v => { const g = window.__game; g.clock(1e6); g.shot(...v); const i = g.renderer.info.render; return [i.calls, i.triangles]; }, v); };
    await compte('info'); await p.evaluate(() => window.__game.hd.couper('test')); await compte('coupe'); }
  await ctx.close(); return out;
}
const sans = await rendu(`${ROOT}/?proches=0#test`, false), avec = await rendu(`${ROOT}/?hd=1&proches=0#test`, true);
const base = arg('base');
if (base) { const u = 'file://' + path.resolve(base) + '#test', ref = await rendu(u, false), ref2 = await rendu(u, false);
  // vues stables : celles que la référence rend deux fois à l'identique (les vues avec des personnes animées ne le sont pas)
  const stables = Object.keys(VUES).filter(n => ref[n].png.equals(ref2[n].png)), diff = stables.filter(n => !ref[n].png.equals(sans[n].png));
  check('K1 sans paquet, image identique à la référence au pixel près sur les vues stables (au moins 5)', stables.length >= 5 && diff.length === 0, `stables : ${stables.join(',')} ; différentes : ${diff.join(',') || 'aucune'}`); } else console.log('     K1 non fait (pas de --base)');
{ const fixes = Object.keys(VUES).filter(n => VUES[n].length === 7);
  check('L1 mêmes draw calls et triangles avec et sans textures photo (même page, 8 caméras fixes)', fixes.length === 8 && fixes.every(n => avec[n].info.join() === avec[n].coupe.join()), fixes.map(n => `${n} ${avec[n].info.join('/')} → ${avec[n].coupe.join('/')}`).join(', ')); }
{ const pareil = Object.keys(VUES).filter(n => sans[n].png.equals(avec[n].png)); check('L2 avec HD : l\'image change sur les 10 vues', pareil.length === 0, pareil.join(',')); }
if (arg('vues')) { fs.mkdirSync(QA, { recursive: true }); for (const n of Object.keys(VUES)) { fs.writeFileSync(path.join(QA, `.${n}-avant.png`), sans[n].png); fs.writeFileSync(path.join(QA, `.${n}-apres.png`), avec[n].png); } console.log('     captures dans', QA); }

check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`\nhd : ${ok} vérifications passées, ${ko} en échec`);
await b.close(); srv.close(); process.exit(ko ? 1 : 0);
