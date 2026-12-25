// T190 : sonde des zones au-delà de la place (docs/domaines/zones.md), rendu logiciel. Pas dans `npm run check` : elle se lance
// à la main, seule, sous le verrou de mesure, quand le propriétaire a accepté une mesure de rendu.
//   node test/zones.mjs [--avant=<dist du commit parent>] [--parts=depart,defaut,charge,porte,vues,temple,fermeture] [--n=4]
// Sert `dist/` en HTTP (une zone ne se charge pas depuis une page ouverte en fichier). `?zones=1` : charge sans attendre la
// finesse ni les paquets photo (SwiftShader tient la finesse au minimum, où les zones ne chargent jamais) ; `hd=0` : pas de
// paquet photo, dont le décodage en rendu logiciel fait des images de 300 à 800 ms sans rapport avec les zones.
// Écrit les captures dans ../qa/zones/ (hors Git) et les nombres sur la sortie.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const arg = n => { const a = process.argv.find(x => x.startsWith('--' + n)); return a ? (a.split('=')[1] ?? true) : null; };
const PORT = +(process.env.ZONES_PORT || 2880), DIST = path.resolve('dist'), AVANT = arg('avant') ? path.resolve(String(arg('avant'))) : null;
const QA = path.resolve('../qa/zones'), N = +(arg('n') || 4), PARTS = String(arg('parts') || 'depart,defaut,charge,porte,vues,temple,fermeture').split(',');
fs.mkdirSync(QA, { recursive: true });
// `regle` : ce que le serveur fait d'un paquet de zone (retard en ms, ou absent) ; `demandes` : les paquets demandés
const regle = { retard: 0, absent: false }, demandes = [];
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, racine = u.startsWith('/avant/') ? AVANT : DIST, rel = u.replace(/^\/avant/, '');
  const f = rel === '/' ? path.join(racine, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(rel) ? path.join(racine, rel) : null, zone = rel.startsWith('/zones/');
  if (zone) demandes.push(rel);
  if (!f || !fs.existsSync(f) || (zone && regle.absent)) { r.writeHead(404); r.end('absent'); return; }
  const envoi = () => { r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8', 'Content-Length': fs.statSync(f).size, 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r); };
  if (zone && regle.retard) setTimeout(envoi, regle.retard); else envoi();
});
await new Promise(ok => srv.listen(PORT, '127.0.0.1', ok));
// T195 : la sonde finissait sur un délai de 120 s non rattrapé quand la machine est chargée ; 4 min, et un chargement raté du
// démarrage est dit et recommencé une fois au lieu d'arrêter la sonde
const DELAI = 240000;
const ROOT = `http://127.0.0.1:${PORT}`, b = await lancer({ logiciel: true }), errs = [];
let ok = 0, ko = 0;
const check = (nom, cond, detail = '') => { if (cond) ok++; else ko++; console.log((cond ? 'ok   ' : 'ÉCHEC ') + nom + (detail !== '' ? ' — ' + detail : '')); };
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }, f1 = v => Math.round(v * 10) / 10;
const contexte = () => b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
async function ouvrir(ctx, url, debit) {
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => window.__game, null, { timeout: DELAI });
  // bridage du paquet seulement (la page est déjà là) : [octets/s, latence ms]
  if (debit) { const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: debit[1], downloadThroughput: debit[0], uploadThroughput: debit[0] / 4 }); }
  return p;
}
const partir = async p => { await p.evaluate(() => window.__game.garde(false)); await p.evaluate(() => document.getElementById('go').click()); await p.waitForFunction(() => window.__game.started(), null, { timeout: DELAI }); };
const zone = p => p.evaluate(() => window.__game.zones().zones[0]);
/** Pose mon joueur (à pied) et son regard ; cap 90° = vers la rue Royale. */
const poser = (p, x, y, cap = Math.PI / 2) => p.evaluate(([x, y, c]) => window.__game.setWalker({ x, y, h: c, vx: 0, vy: 0 }, c), [x, y, cap]);
/** Médiane et pire durée de n images, puis appels de dessin et triangles de la dernière. */
const images = (p, n = 30) => p.evaluate(n => new Promise(fin => { const d = []; let t0 = 0; const tour = t => { if (t0) d.push(t - t0); t0 = t;
  if (d.length < n) requestAnimationFrame(tour); else { const s = [...d].sort((a, b) => a - b), r = window.__game.renderer.info; fin({ med: s[s.length >> 1], pire: s[s.length - 1], dc: r.render.calls, tri: r.render.triangles, tex: r.memory.textures, geo: r.memory.geometries, prog: r.programs.length }); } };
  requestAnimationFrame(tour); }), n);
const etat = (p, e, ms = 60000) => p.waitForFunction(e => e.includes(window.__game.zones().zones[0].etat), e, { timeout: ms, polling: 16 }).catch(async () => { throw new Error(`état ${e.join('/')} jamais atteint : ${JSON.stringify(await p.evaluate(() => window.__game.zones()))}`); });
const photo = async (p, nom) => { await p.screenshot({ path: path.join(QA, nom + '.jpg'), type: 'jpeg', quality: 88 }); return path.join(QA, nom + '.jpg'); };

if (PARTS.includes('depart')) {
  // (a) Démarrage : même page, mêmes jalons, avec et sans les zones ; aucun paquet de zone demandé avant ni pendant le jeu loin des sorties
  const mesure = async base => { const ctx = await contexte(), p = await ouvrir(ctx, `${ROOT}${base}?proches=0#boucle`);
    await p.waitForFunction(() => performance.getEntriesByName('obelisque:pret').length > 0, null, { timeout: DELAI });
    const m = await p.evaluate(() => { const t = n => performance.getEntriesByName(n)[0]?.startTime ?? -1; return { lue: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd, fin: t('obelisque:fin'), pret: t('obelisque:pret') }; });
    await ctx.close(); return m; };
  const R = { apres: [], avant: [] };
  const sure = async base => { for (let k = 0; k < 2; k++) { try { return await mesure(base); } catch (e) { console.log(`démarrage ${base} : chargement raté (${String(e.message).split('\n')[0]})`); } } return null; };
  for (let k = 0; k < N; k++) { if (AVANT) { const m = await sure('/avant/'); if (m) R.avant.push(m); } const m = await sure('/'); if (m) R.apres.push(m); }
  check('démarrage : chaque chargement a abouti', R.apres.length === N && (!AVANT || R.avant.length === N), `${R.apres.length}/${N}`);
  for (const c of ['avant', 'apres']) if (R[c].length) console.log(`démarrage ${c} (${R[c].length} chargements, médianes) : page lue ${f1(med(R[c].map(m => m.lue)))} ms, jeu monté ${f1(med(R[c].map(m => m.fin)))} ms, prêt ${f1(med(R[c].map(m => m.pret)))} ms ; prêt : ${R[c].map(m => Math.round(m.pret)).join(' ')}`);
  const tailles = [DIST, AVANT].filter(Boolean).map(d => fs.statSync(path.join(d, 'index.html')).size); console.log(`page : ${tailles[0]} octets${AVANT ? `, parent ${tailles[1]} (écart ${tailles[0] - tailles[1]})` : ''}`);
  demandes.length = 0; const ctx = await contexte(), p = await ouvrir(ctx, `${ROOT}/?zones=1&proches=0&hd=0#boucle`); await partir(p);
  const z0 = await p.evaluate(() => ({ z: window.__game.zones().zones[0], n: window.__game.statics.length, noms: window.__game.scene.children.filter(o => o.name.startsWith('zone-royale-')).length }));
  await p.waitForTimeout(5000); const z1 = await zone(p);
  check('au départ et 5 s de jeu au point de départ : aucun paquet de zone demandé, zone au repos, aucun objet de zone dans la scène', demandes.length === 0 && z0.z.etat === 'repos' && z1.etat === 'repos' && z0.noms === 0 && z1.mailles === 0, `${demandes.length} demande(s), ${z1.etat}`);
  await ctx.close();
}

if (PARTS.includes('charge')) {
  // (b, f) De la règle d'approche à « ouverte » : à froid et du cache, sans bridage et à 10 Mbit/s (40 ms de latence)
  const lignes = [];
  for (const [nom, debit] of [['sans bridage', null], ['10 Mbit/s', [10e6 / 8, 40]]]) {
    const ctx = await contexte();
    for (const tour of ['à froid', 'du cache']) {
      const p = await ouvrir(ctx, `${ROOT}/?zones=1&proches=0&hd=0#boucle`, debit); await partir(p);
      await poser(p, 0, 100); await p.waitForTimeout(6000); const avant = await images(p, 40), s0 = await p.evaluate(() => window.__game.statics.length);
      check(`${nom}, ${tour} : à 70 m de la porte, à l'arrêt, rien ne charge`, (await zone(p)).etat === 'repos');
      // l'approche joue sans déplacer le joueur (un saut de caméra coûte des images à lui seul) : une vitesse qui met la porte à
      // moins de 6 s ; durée de chaque image jusqu'à l'ouverture, relevée dans la page
      const r = await p.evaluate(() => new Promise(fin => { const G = window.__game, d = []; let t0 = 0, t = performance.now(); G.setWalker({ vy: 12 });
        const tour = now => { if (t0) d.push(now - t0); t0 = now; const z = G.zones().zones[0];
          if (z.etat === 'ouverte' || z.etat === 'echec' || now - t > 30000) fin({ z, ms: performance.now() - t, pire: Math.max(...d), n: d.length, }); else requestAnimationFrame(tour); };
        requestAnimationFrame(tour); }));
      await p.waitForTimeout(1500); const m = r.z.mesures, apres = await images(p, 40), s1 = await p.evaluate(() => ({ n: window.__game.statics.length, sol: window.__game.sol(8, 300) }));
      check(`${nom}, ${tour} : zone ouverte, solides inscrits, trottoir lu dans la rue`, r.z.etat === 'ouverte' && s1.n > s0 && s1.sol === 'walk', `${r.z.etat} ${r.z.raison}`);
      check(`${nom}, ${tour} : paquet ${tour === 'du cache' ? 'lu du cache' : 'pris au réseau'}`, m.cache === (tour === 'du cache'));
      check(`${nom}, ${tour} : aucune image du chargement ne dépasse de 30 ms la médiane d'avant (${f1(avant.med)} ms)`, r.pire < avant.med + 30, `pire image ${f1(r.pire)} ms sur ${r.n}`);
      // T191 : un paquet porte ses textures (budget : 24 Mo en mémoire graphique) ; ses matériaux gardent les programmes de la place
      check(`${nom}, ${tour} : aucun programme de plus, textures du paquet sous 24 Mo, ${apres.geo - avant.geo} géométrie(s)`, apres.prog === avant.prog && m.textures <= 24 * 1048576, `programmes ${avant.prog}→${apres.prog}, textures ${avant.tex}→${apres.tex} (${f1(m.textures / 1048576)} Mo)`);
      lignes.push(`${nom}, ${tour} : ouverte ${Math.round(r.ms)} ms après l'approche (paquet ${Math.round(m.reseau)} ms, décodage ${f1(m.decodage)} ms, chantier ${Math.round(m.chantier)} ms, plus longue tranche ${f1(m.tranche)} ms) ; la moto à 62 m/s parcourt ${Math.round(r.ms * 0.062)} m, la règle joue à 260 m ; image médiane ${f1(avant.med)} → ${f1(apres.med)} ms, appels ${avant.dc} → ${apres.dc}, triangles ${avant.tri} → ${apres.tri}`);
      await p.close();
    }
    await ctx.close();
  }
  for (const l of lignes) console.log(l);
}

if (PARTS.includes('porte')) {
  // Paquet lent (15 s : le temps des captures du signe) : la porte reste fermée et ses lisses battent ; paquet absent : fermée pour de bon, sans erreur de page
  const ctx = await contexte(); regle.retard = 15000;
  let p = await ouvrir(ctx, `${ROOT}/?zones=1&proches=0&hd=0#boucle`); await partir(p); await poser(p, 3, 100); await p.waitForTimeout(6000);
  // levée des lisses à chaque image pendant le chargement (déclenché sans saut de caméra) ; au-dessus de 0,3 c'est une voiture
  // automatique qui passe la porte, pas le signe : ces images-là ne comptent pas
  const leve = (await p.evaluate(() => new Promise(fin => { const G = window.__game, d = []; G.setWalker({ vy: 12 });
    const tour = () => { const z = G.zones(); if (z.zones[0].etat === 'charge') d.push(z.lisses[0]); if (d.length < 45 && z.zones[0].etat !== 'ouverte') requestAnimationFrame(tour); else fin(d); };
    requestAnimationFrame(tour); }))).filter(v => v < 0.3);
  check('pendant le chargement : les lisses battent sans s\'ouvrir (signe d\'ouverture)', leve.length >= 8 && Math.max(...leve) - Math.min(...leve) > 0.03 && Math.min(...leve) > 0, `${leve.length} images, levée de ${Math.min(...leve).toFixed(2)} à ${Math.max(...leve).toFixed(2)} (1 = ouverte)`);
  // T195 : captures du signe prises seulement quand aucune voiture automatique ne lève une lisse (les deux sous 0,3), l'une lisses
  // hautes (au-dessus de 0,19), l'autre basses (sous 0,09) : c'est le battement seul qu'on y voit
  const calme = (p, a, b) => p.waitForFunction(([a, b]) => { const z = window.__game.zones(); return z.zones[0].etat !== 'charge' || (z.lisses[0] < 0.3 && z.lisses[1] < 0.3 && z.lisses[0] >= a && z.lisses[0] <= b); }, [a, b], { timeout: 9000, polling: 'raf' }).catch(() => null);
  await poser(p, 3, 158); await p.waitForTimeout(300);
  await calme(p, 0.19, 0.3); const l1 = await p.evaluate(() => window.__game.zones()); await photo(p, 'porte-en-chargement-1');
  await calme(p, 0, 0.09); const l2 = await p.evaluate(() => window.__game.zones()); await photo(p, 'porte-en-chargement-2');
  check('captures du signe : en chargement, sans voiture automatique sous les lisses', [l1, l2].every(z => z.zones[0].etat === 'charge' && z.lisses[0] < 0.3 && z.lisses[1] < 0.3), JSON.stringify([l1, l2].map(z => [z.zones[0].etat, ...z.lisses.map(v => +v.toFixed(2))])));
  await etat(p, ['ouverte']); await p.waitForTimeout(1500); await photo(p, 'porte-ouverte'); await p.close();
  // contexte neuf : dans le premier, le paquet est déjà dans le cache du navigateur et la zone s'ouvrirait sans le réseau
  regle.retard = 0; regle.absent = true; const n0 = errs.length, ctx2 = await contexte();
  p = await ouvrir(ctx2, `${ROOT}/?zones=1&proches=0&hd=0#boucle`); await partir(p); await poser(p, 3, 163); await etat(p, ['echec']);
  const z = await zone(p), y = await p.evaluate(() => { const G = window.__game; G.setWalker({ x: 3, y: 169.4, vx: 0, vy: 0 }); G.step(30); return G.walker.y; });
  await p.waitForTimeout(1500); const repos = await p.evaluate(() => window.__game.zones().lisses[0]);
  check('paquet absent : échec dit, porte fermée, lisses immobiles et baissées, aucune erreur de page', z.etat === 'echec' && /absent/.test(z.raison) && y < 170.3 && repos === 0 && errs.length === n0, `${z.etat} (${z.raison}), y = ${f1(y)}`);
  await poser(p, 3, 158); await p.waitForFunction(() => window.__game.zones().lisses[0] === 0 && window.__game.zones().lisses[1] === 0, null, { timeout: 40000, polling: 'raf' }).catch(() => null); await photo(p, 'porte-fermee'); regle.absent = false; await ctx.close(); await ctx2.close();
}

if (PARTS.includes('vues')) {
  // (c, e) Passage de témoin : les mêmes vues, zone fermée (?zones=0) puis ouverte ; puis la rue, et le regard en arrière à la ligne de veille
  const VUES = [['obelisque', 0, 12, 1], ['porte', 3, 150, 1], ['seuil', 3, 169, 1]];
  // une page à la fois : deux pages en rendu logiciel se disputent le processeur et la seconde ne démarre pas en 2 min
  const vue = async (p, nom, x, y, s, fichier) => { await poser(p, x, y, s * Math.PI / 2); await p.waitForTimeout(900); const m = await images(p, 30); await photo(p, fichier);
    console.log(`vue ${nom} : image médiane ${f1(m.med)} ms, ${m.dc} appels, ${m.tri} triangles`); return m; };
  const c0 = await contexte(), p0 = await ouvrir(c0, `${ROOT}/?zones=0&proches=0&hd=0#boucle`); await partir(p0); await p0.waitForTimeout(4000);
  for (const [nom, x, y, s] of VUES) await vue(p0, `${nom}, zone fermée`, x, y, s, `temoin-${nom}-fermee`);
  // repère d'aujourd'hui pour le regard en arrière depuis la rue : toute la place vue de son bout nord, sans zone
  const repere = await vue(p0, 'place vue de son bout nord (sans zone)', 3, 165, -1, 'repere-place-du-nord');
  await c0.close();
  const c1 = await contexte(), p1 = await ouvrir(c1, `${ROOT}/?zones=1&proches=0&hd=0#boucle`); await partir(p1);
  await poser(p1, 3, 150); await etat(p1, ['ouverte']); await p1.waitForTimeout(4000);
  for (const [nom, x, y, s] of VUES) await vue(p1, `${nom}, zone ouverte`, x, y, s, `temoin-${nom}-ouverte`);
  const course = (p, y1) => p.evaluate(y1 => new Promise(fin => { const G = window.__game, d = []; let t0 = 0, y = 20;
    const tour = now => { if (t0) { d.push(now - t0); y += 62 * Math.min(0.05, (now - t0) / 1000); } t0 = now; G.setWalker({ x: 3, y, vx: 0, vy: 62 });
      if (y < y1) requestAnimationFrame(tour); else fin({ pire: Math.max(...d), n: d.length, etat: G.zones().zones[0].etat, veille: G.zones().veille }); };
    requestAnimationFrame(tour); }), y1);
  // témoin : la même course arrêtée avant la porte (y = 20 à 168), deux fois ; puis à travers la porte jusqu'à 62 m dans la rue
  const temoin = []; for (let k = 0; k < 2; k++) { await poser(p1, 3, 20); await p1.waitForTimeout(2500); temoin.push((await course(p1, 168)).pire); }
  await poser(p1, 3, 20); await p1.waitForTimeout(2500); const tr = await course(p1, 232);
  // Limite de cette mesure : la zone est déjà ouverte avant la course (son ouverture est chronométrée dans la partie « charge », joueur
  // à l'arrêt) ; et le témoin varie beaucoup d'une course à l'autre en rendu logiciel (sauts de caméra), donc ce contrôle ne
  // verrait pas un à-coup plus petit que le pire témoin. L'ouverture pendant une approche rapide n'est mesurée nulle part.
  console.log(`traversée à 62 m/s, zone déjà ouverte : pire image ${f1(tr.pire)} ms sur ${tr.n} (y = 20 à 232, à travers la porte) ; témoin, même course arrêtée avant la porte (y = 20 à 168), deux fois : ${temoin.map(f1).join(' et ')} ms`);
  check('traversée à 62 m/s, zone déjà ouverte : pire image au plus 30 ms au-dessus du pire témoin ; passé la ligne, la zone se dit « dedans »', tr.pire < Math.max(...temoin) + 30 && tr.etat === 'dedans' && tr.veille, `traversée ${f1(tr.pire)} ms, témoins ${temoin.map(f1).join(' et ')} ms, ${tr.etat}`);
  // la ligne de veille (30 m au-delà de la porte, y = 200,3) : regard vers la place juste avant et juste après. Rien ne doit
  // sauter : mêmes objets visibles dans la scène de part et d'autre (les appels de dessin, eux, bougent avec la circulation)
  // (trois essais : un effet ou un ballon peut paraître au même instant sans rapport avec la ligne ; un objet caché PAR la ligne
  // manquerait aux trois)
  const visibles = p => p.evaluate(() => window.__game.scene.children.map((o, i) => `${i}:${o.name || o.type}:${o.visible}`));
  let dos = null, memes = false, ecart = '';
  for (let k = 0; k < 3 && !memes; k++) { dos = {}; await poser(p1, 3, 185, -Math.PI / 2); await p1.waitForTimeout(1200);
    for (const [nom, y] of [['avant', 199.9], ['apres', 200.7]]) { await poser(p1, 3, y, -Math.PI / 2); await p1.waitForTimeout(900); dos[nom] = { ...await images(p1, 30), z: (await zone(p1)).etat, v: await visibles(p1), f: await photo(p1, `ligne-regard-arriere-${nom}`) }; }
    ecart = dos.apres.v.filter((v, i) => v !== dos.avant.v[i]).join(' '); memes = ecart === ''; }
  console.log(`ligne de veille, regard vers la place : avant (${dos.avant.z}) ${f1(dos.avant.med)} ms, ${dos.avant.dc} appels, ${dos.avant.tri} triangles ; après (${dos.apres.z}) ${f1(dos.apres.med)} ms, ${dos.apres.dc} appels, ${dos.apres.tri} triangles ; repère d'aujourd'hui (place vue de son bout nord, sans zone) ${f1(repere.med)} ms, ${repere.dc} appels, ${repere.tri} triangles`);
  check('ligne de veille : l\'état change (ouverte → dedans), aucun objet de la scène n\'apparaît ni ne disparaît', dos.avant.z === 'ouverte' && dos.apres.z === 'dedans' && memes && dos.avant.v.length > 50, `${dos.avant.v.length} objets ${ecart}`);
  // T193 : la place s'efface par la distance. Même page, même endroit (la ligne de veille), règle coupée puis remise : l'écart
  // est celui de la règle seule (le plafond se déduit de la scène du jour, pas d'un nombre figé). Trois relevés de chaque,
  // alternés : la circulation fait bouger les appels de dessin.
  const regle = async on => { await p1.evaluate(on => window.__game.placeLoin(on), on); await p1.waitForTimeout(700); return images(p1, 12); };
  const sans = [], avec = []; for (let k = 0; k < 3; k++) { sans.push(await regle(false)); if (!k) await photo(p1, 'ligne-regard-arriere-sans-regle'); avec.push(await regle(true)); }
  const m3 = (l, c) => med(l.map(m => m[c]));
  console.log(`ligne de veille, regard vers la place, règle de distance coupée puis remise (médianes de 3) : ${m3(sans, 'dc')} → ${m3(avec, 'dc')} appels, ${m3(sans, 'tri')} → ${m3(avec, 'tri')} triangles, ${f1(m3(sans, 'med'))} → ${f1(m3(avec, 'med'))} ms ; inscrits : ${(await p1.evaluate(() => window.__game.zones().loin)).map(e => `${e.nom || 'mobilier'}×${e.n} ${Math.round(e.portee)} m`).join(', ')}`);
  check('regard en arrière à la ligne : la règle retire au moins 50 000 triangles et 5 appels à la même vue', m3(sans, 'tri') - m3(avec, 'tri') >= 50000 && m3(sans, 'dc') - m3(avec, 'dc') >= 5, `${m3(sans, 'tri') - m3(avec, 'tri')} triangles, ${m3(sans, 'dc') - m3(avec, 'dc')} appels`);
  check('regard en arrière à la ligne : au plus 125 appels de dessin et 260 000 triangles', m3(avec, 'dc') <= 125 && m3(avec, 'tri') <= 260000, `${m3(avec, 'dc')} appels, ${m3(avec, 'tri')} triangles`);
  // descente de portée : du bord de la place à la ligne, regard vers la place ; une capture par étape (paires avant/après)
  const desc = [];
  for (const y of [171, 173.5, 178, 184, 190, 198, 204]) { await poser(p1, 3, y, -Math.PI / 2); await p1.waitForTimeout(900); const m = await images(p1, 12), recul = await p1.evaluate(() => window.__game.zones().recul);
    desc.push({ y, recul, ...m }); await photo(p1, `descente-y${y}`); console.log(`descente, y = ${y} (recul ${f1(recul)} m) : ${m.dc} appels, ${m.tri} triangles, ${f1(m.med)} ms`); }
  const fin = desc.filter(d => d.y >= 198);
  check('descente : recul nul sur la place (y = 171), positif dès la sortie ; descente finie (y = 198 et 204) : au plus 125 appels et 260 000 triangles', desc[0].recul === 0 && desc[1].recul > 0 && fin.length === 2 && fin.every(d => d.dc <= 125 && d.tri <= 260000), desc.map(d => `${d.dc}/${d.tri}`).join(' '));
  for (const [nom, x, y, s] of [['rue-sud', 3, 215, 1], ['rue-milieu', -4, 290, 1], ['carrefour', 2, 352, 1], ['rue-nord', 0, 415, 1], ['madeleine', 30, 470, 1], ['retour-vers-la-place', 2, 300, -1], ['retour-du-fond', 0, 440, -1]]) {
    const m = await vue(p1, nom, x, y, s, `zone-${nom}`);
    check(`vue ${nom} : au plus 140 appels de dessin`, m.dc <= 140, String(m.dc));
    if (s < 0) check(`vue ${nom} : regard vers la place, au plus 125 appels et 260 000 triangles`, m.dc <= 125 && m.tri <= 260000, `${m.dc} appels, ${m.tri} triangles`);
  }
  await c1.close();
}

if (PARTS.includes('defaut')) {
  // T195, T196 : la page telle qu'elle est publiée (aucun paramètre), joueur posé à 20 m de la porte dès le départ (le pire cas d'une
  // course droit vers la sortie). Trois pages par débit : le commit d'avant (--avant), cette page, et le témoin sans zone
  // (?zones=0). Relevés : départ → zone ouverte ; départ → paquets photo et personnes arrivés ; pire image et médiane jusque-là ;
  // ce que la porte montre pendant l'attente. Le garde-fou de finesse est coupé (le rendu logiciel le tiendrait au minimum pour
  // toujours : ce cas-là, sortie fermée, est celui d'un téléphone qui peine).
  const course = async (base, debit) => {
    const ctx = await contexte(), p = await ouvrir(ctx, `${ROOT}${base}#boucle`, debit); await partir(p); await poser(p, 3, 150);
    const r = await p.evaluate(() => new Promise(fin => { const G = window.__game, t = performance.now(), vus = [], d = []; let der = null, t0 = 0, paquets = -1, ouverte = -1, signe = 0, repos = 0;
      const tour = now => { const z = G.zones(), e = z.zones[0].etat, dt = performance.now() - t; if (t0) d.push(now - t0); t0 = now;
        const a = `${e} | ${z.attente}`; if (a !== der) { vus.push([Math.round(dt), a]); der = a; }
        if (e === 'repos') { repos++; if (z.lisses[0] > 0.05 && z.lisses[0] < 0.3) signe++; }
        if (ouverte < 0 && e === 'ouverte') ouverte = dt;
        // page d'avant T196 : pas de `paquets` dans le crochet ; ils sont arrivés quand plus rien n'interdit de charger
        if (paquets < 0 && (z.paquets ?? (z.attente === '' && dt > 100))) paquets = dt;
        if (paquets >= 0 && (ouverte >= 0 || z.attente.startsWith('coupées')) || dt > 200000) { const s = [...d].sort((x, y) => x - y); fin({ vus, paquets, ouverte, signe, repos, pire: s[s.length - 1], med: s[s.length >> 1], n: d.length }); } else requestAnimationFrame(tour); };
      requestAnimationFrame(tour); }));
    await ctx.close(); return r; };
  // --debit=10 : le seul débit bridé (passes alternées avec et sans zone, pour que le bruit de la machine tombe sur les deux)
  for (const [nom, debit] of [['sans bridage', null], ['10 Mbit/s', [10e6 / 8, 40]]].filter(d => !arg('debit') || d[1])) {
    for (let k = 0; k < N; k++) for (const [quoi, base] of [['avant', AVANT ? '/avant/' : null], ['apres', '/'], ['sans zone', '/?zones=0']]) {
      if (!base) continue;
      const r = await course(base, debit);
      console.log(`page par défaut, ${nom}, ${quoi} (${k + 1}/${N}) : zone ouverte ${r.ouverte < 0 ? 'jamais' : Math.round(r.ouverte) + ' ms'} après le départ ; paquets photo et personnes arrivés ${Math.round(r.paquets)} ms ; images jusque-là : médiane ${f1(r.med)} ms, pire ${f1(r.pire)} ms sur ${r.n} ; au repos ${r.repos} images dont ${r.signe} avec le signe à la porte ; suite : ${r.vus.map(v => `${v[0]} ms ${v[1]}`).join(' → ')}`);
      if (quoi === 'apres') check(`page par défaut, ${nom} (${k + 1}/${N}) : la sortie ouvre sans attendre les paquets photo et personnes`, r.ouverte >= 0 && r.ouverte < r.paquets, `${Math.round(r.ouverte)} ms, paquets ${Math.round(r.paquets)} ms`);
    }
  }
}

if (PARTS.includes('temple')) {
  // T195 (constat 6) : les murs lointains de la rue s'arrêtent à y = 455,5 depuis T190, devant le temple (494) : la même vue
  // oblique depuis la place, zones coupées, sur le parent de T190 (--avant) et sur cette branche
  for (const [nom, base] of [['avant', '/avant/'], ['apres', '/']]) {
    if (nom === 'avant' && !AVANT) continue;
    const ctx = await contexte(), p = await ouvrir(ctx, `${ROOT}${base}?zones=0&proches=0&hd=0#boucle`); await partir(p); await p.waitForTimeout(3000);
    // depuis (±37, 0) vers la porte, le regard bute sur le mur de la rue avant le carrefour ; les côtés du temple (y = 455 à 494,
    // |x| = 21 à 26) ne se voient que de près de l'axe : depuis (∓17, 0), par la porte, le long du mur opposé
    for (const [v, x, y, vx, vy] of [['ouest', -37, 0, 0, 170], ['est', 37, 0, 0, 170], ['axe-ouest', -17, 0, 24, 475], ['axe-est', 17, 0, -24, 475], ['axe-sud', -28, -120, 24, 475]]) { await poser(p, x, y, Math.atan2(vy - y, vx - x)); await p.waitForTimeout(1500); await photo(p, `temple-${v}-${nom}`); }
    await ctx.close();
  }
}

if (PARTS.includes('fermeture')) {
  // Fermeture : 20 s loin de la porte, puis tout est rendu, sans attendre les lisses (T195) ; nuit : le passage ne part pas d'une zone (zones-cycle.test.ts)
  const ctx = await contexte(), p = await ouvrir(ctx, `${ROOT}/?zones=1&proches=0&hd=0#boucle`); await partir(p);
  const n0 = await p.evaluate(() => ({ s: window.__game.statics.length, geo: window.__game.renderer.info.memory.geometries }));
  await poser(p, 3, 150); await etat(p, ['ouverte']); const visible = await p.evaluate(() => window.__game.scene.getObjectByName('royale-chaussee').visible);
  // T195 : une voiture partagée laissée dans la rue (sa place de départ en vue du joueur) : la zone reste ouverte, la voiture ne bouge pas
  const slot = await p.evaluate(() => { const c = window.__game.cars[0]; const s = [c.x, c.y, c.h]; window.__game.setCar(0, { x: 3, y: 300, h: Math.PI / 2, vx: 0, vy: 0 }); return s; });
  await poser(p, 3, -70); const tOcc = Date.now(); await p.waitForTimeout(32000); const occ = await p.evaluate(() => ({ e: window.__game.zones().zones[0].etat, y: window.__game.cars[0].y }));
  check('voiture laissée dans la rue : 32 s après s\'être éloigné, zone encore ouverte, voiture à sa place dans la rue', occ.e === 'ouverte' && Math.abs(occ.y - 300) < 0.5, JSON.stringify(occ));
  await p.evaluate(s => window.__game.setCar(0, { x: s[0], y: s[1], h: s[2] }), slot); const t0 = Date.now(); await p.waitForTimeout(12000); const tient = (await zone(p)).etat;
  await etat(p, ['repos'], 60000); const duree = (Date.now() - t0) / 1000; await p.waitForTimeout(300);
  const n1 = await p.evaluate(() => ({ s: window.__game.statics.length, geo: window.__game.renderer.info.memory.geometries, ch: window.__game.scene.getObjectByName('royale-chaussee').visible, sol: !!window.__game.scene.getObjectByName('zone-royale-royale-sol'), aires: window.__game.zones().zones[0].mailles }));
  check('fermeture : encore ouverte 12 s après le départ de la voiture, libérée ensuite ; solides, géométries et chaussée du lointain comme avant, aucun maillage de zone', tient === 'ouverte' && !visible && n1.s === n0.s && n1.geo === n0.geo && n1.ch && !n1.sol && n1.aires === 0, JSON.stringify({ tient, duree, ...n1, avant: n0, attente: (Date.now() - tOcc) / 1000 }));
  console.log(`fermeture : libérée ${duree.toFixed(1)} s d'horloge murale après que la zone s'est vidée (règle : 20 s de jeu ; l'émulateur tourne plus lentement que l'horloge)`);
  await ctx.close();
}

check('aucune erreur de page', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`zones : ${ok} ok, ${ko} échec(s)`);
await b.close(); srv.close(); process.exit(ko ? 1 : 0);
