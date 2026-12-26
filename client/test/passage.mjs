import { lancer } from './navigateur.mjs';
import fs from 'node:fs';
// Passage secret (T64a), hors ligne, caméra du jeu : les toilettes au pied du pavillon de Lyon ; près de la porte de la cabine du
// passage, MONTER devient ENTRER (et seulement là) ; MONTER inchangé près d'une voiture ; séquence complète (porte, noir, lueur,
// titre), arrivée de nuit devant la même porte avec RETOUR À PARIS, retour de jour ; commandes gelées ; annulation par un coup.
// Images : qa/t64a/planche.jpg (planche de la séquence), qa/t64a/cabines.jpg (les cabines à la caméra du jeu, depuis la demi-place).
// puce graphique sur Mac, rendu logiciel sous Linux (navigateur.mjs, T86)
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test', { timeout: 600000, waitUntil: 'commit' }); await p.waitForFunction(() => window.__game, null, { timeout: 600000, polling: 1000 });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
fs.mkdirSync('../qa/t64a', { recursive: true });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); window.__t = 1e6;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } g.render(); }; });
const tick = n => p.evaluate(k => window.__tick(k), n);
const etat = () => p.evaluate(() => { const g = window.__game, e = g.passage(), b = document.getElementById('enter');
  return { ...e, x: +g.walker.x.toFixed(2), y: +g.walker.y.toFixed(2), mode: g.mode(), bouton: getComputedStyle(b).display !== 'none' ? b.textContent : '', expo: +g.renderer.toneMappingExposure.toFixed(3), titre: getComputedStyle(document.getElementById('passage')).opacity }; });
// Debout à d m devant la porte de la cabine i, face à elle
const devant = (i, d) => p.evaluate(([i, d]) => { const g = window.__game, c = g.cabines[i], q = g.devantPorte(c, d); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); }, [i, d]);
const S = await p.evaluate(() => window.__game.secrete), N = await p.evaluate(() => window.__game.cabines.length);
const shots = []; const snap = async (label) => { const f = `../qa/t64a/tmp-${shots.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80, timeout: 180000 }); shots.push([f, label]); };

// Vue d'ensemble depuis la demi-place, caméra du jeu derrière un joueur qui arrive
await devant(S, 7); await tick(20);
let s = await etat(); check('à 7 m de la porte : pas d\'invite', s.bouton === '' && !s.pret, JSON.stringify(s));
await p.screenshot({ path: '../qa/t64a/cabines.jpg', type: 'jpeg', quality: 82, timeout: 180000 }); await snap('à 7 m');
// Devant une autre cabine : rien
const G = 4;   // la cabine au flocon mène au monde de Noël (noel.mjs) : elle aussi invite à entrer
await devant(G, 0.66); await tick(4); s = await etat(); check('devant la cabine au flocon : invite à entrer', s.bouton === 'ENTRER', JSON.stringify(s));
for (let i = 0; i < N; i++) if (i !== S && i !== G) { await devant(i, 0.66); await tick(4); s = await etat(); check(`devant la cabine ${i} : pas d'invite`, s.bouton === '' && !s.pret, JSON.stringify(s)); }
// Près d'une voiture : MONTER, inchangé
const car = await p.evaluate(() => { const g = window.__game, c = g.cars[0]; g.setWalker({ x: c.x + 1.6, y: c.y + 0.4, vx: 0, vy: 0 }); g.step(3); g.render(); return [c.x, c.y]; });
s = await etat(); check('près d\'une voiture : MONTER', s.bouton === 'MONTER', JSON.stringify(s));
await p.evaluate(() => { const g = window.__game; g.enter(); g.step(2); }); s = await etat(); check('MONTER prend la voiture', s.mode === 'car');
await p.evaluate(() => { const g = window.__game; g.exit(); g.step(2); }); s = await etat(); check('et l\'on en ressort', s.mode === 'foot', JSON.stringify(car));
// Devant la porte du passage : ENTRER
await devant(S, 0.66); await tick(4); s = await etat();
check('devant la porte du passage : ENTRER', s.bouton === 'ENTRER' && s.pret, JSON.stringify(s));
check('titre pas encore écrit dans la page', await p.evaluate(() => document.getElementById('passage').textContent === ''));
await snap('ENTRER');
// Annulation : un coup reçu avant d'avoir franchi le seuil
await p.evaluate(() => { const g = window.__game; g.enter(); g.step(10); g.meBody.stag = 0.5; g.step(2); g.render(); });
s = await etat(); check('un coup avant le seuil annule le passage, de jour', s.e === null && s.monde === 'jour' && s.expo === await p.evaluate(() => window.__game.reglagesTons.expo), JSON.stringify(s));
await p.evaluate(() => { const g = window.__game; g.meBody.stag = 0; g.step(2); });
// Séquence complète, avec le joystick poussé tout du long : il ne doit rien changer
await devant(S, 0.66); await tick(4);
const x0 = await etat();
await p.evaluate(() => window.__game.enter()); await p.keyboard.down('KeyW');
const vu = {}; let maxT = 0, apres = null, titreVu = null;
for (let i = 0; i < 60 * 14 && !apres; i++) {
  await tick(3); s = await etat();
  if (s.e && !vu[s.e]) { vu[s.e] = s;
    // le titre apparaît par des fondus CSS en temps réel (2,2 s) : attendus avant sa capture
    if (['ouvre', 'entre', 'noir', 'titre', 'revele', 'sort'].includes(s.e)) { await tick(s.e === 'titre' ? 50 : 18); if (s.e === 'titre') { await p.waitForTimeout(2400); titreVu = await p.evaluate(() => { const e = document.getElementById('passage');
      return { fond: +getComputedStyle(e).opacity, texte: +getComputedStyle(e.querySelector('b')).opacity }; }); } await snap(s.e); } }
  if (s.e) maxT = s.t; else apres = s;
}
await p.keyboard.up('KeyW');
check('toutes les étapes, dans l\'ordre', Object.keys(vu).join(',') === 'approche,ouvre,entre,ferme,noir,titre,revele,rouvre,sort,referme', Object.keys(vu).join(','));
check('séquence bornée (moins de 13 s)', maxT > 8 && maxT < 13, String(maxT));
check('écran assombri pendant le noir', (vu.titre?.expo ?? 9) < 0.1, JSON.stringify(vu.titre));
check('titre affiché', titreVu?.fond > 0.9 && titreVu?.texte > 0.9 && await p.evaluate(() => document.getElementById('passage').textContent.includes('CONCORDE PLAYA')), JSON.stringify(titreVu));
check('arrivée de nuit', apres?.monde === 'nuit', JSON.stringify(apres));
check('ressorti devant la même porte, joystick tenu tout du long sans effet', Math.hypot(apres.x - x0.x, apres.y - x0.y) < 0.1, `${JSON.stringify(x0)} → ${JSON.stringify(apres)}`);
await tick(4); s = await etat(); check('de nuit, devant la porte : RETOUR À PARIS', s.bouton === 'RETOUR À PARIS', JSON.stringify(s));
check('de nuit, l\'exposition est basse', s.expo < 0.5, String(s.expo));
await p.keyboard.down('KeyS'); await tick(40); await p.keyboard.up('KeyS');   // la caméra regarde le long des cabines : on recule pour s'en éloigner
s = await etat(); check('les commandes reviennent après le passage', Math.hypot(s.x - x0.x, s.y - x0.y) > 0.5, JSON.stringify(s));
await snap('de nuit, commandes rendues');
// Retour à Paris, de jour
await devant(S, 0.66); await tick(4);
await p.evaluate(() => window.__game.enter()); for (let i = 0; i < 60 * 14; i++) { await tick(6); s = await etat(); if (!s.e) break; }
check('retour de jour', s.monde === 'jour' && s.expo > 1, JSON.stringify(s));
await snap('retour de jour');

// Embrasure : la cabine du passage est creuse, aucun triangle du mobilier fixe, où sont les cabines (T390), dans le volume où l'on entre (porte ouverte)
const dedansVide = await p.evaluate(() => { const g = window.__game, c = g.cabines[g.secrete], m = g.scene.getObjectByName('mobilier-fixe'), a = m.geometry.attributes.position, ix = m.geometry.index;
  const z0 = g.scene.getObjectByName('t64-porte').parent.position.y, co = Math.cos(c.h), si = Math.sin(c.h), n = ix ? ix.count : a.count; let dans = 0;
  for (let t = 0; t < n; t += 3) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let k = 0; k < 3; k++) { const i = ix ? ix.getX(t + k) : t + k, dx = a.getX(i) - c.x, dn = -a.getZ(i) - c.y;
      const q = [dx * co + dn * si, a.getY(i) - z0, dn * co - dx * si]; q.forEach((v, j) => { lo[j] = Math.min(lo[j], v); hi[j] = Math.max(hi[j], v); }); }
    // volume (repère de la cabine) : de l'arrière du corps jusqu'au seuil, largeur et hauteur d'un corps
    if (hi[0] > -0.3 && lo[0] < 0.62 && hi[1] > 0.1 && lo[1] < 1.95 && hi[2] > -0.36 && lo[2] < 0.36) dans++; }
  return dans; });
check('cabine du passage creuse : rien dans l\'embrasure ni à l\'intérieur', dedansVide === 0, `${dedansVide} triangle(s)`);

// Voiture et passage s'excluent. Voiture d'abord : la prise est en attente quand on arrive à la porte
const raz = () => p.evaluate(() => { const g = window.__game; if (g.mode() === 'car') { g.cars[0].vf = 0; g.exit(); } Object.assign(g.meBody, { down: 0, stag: 0, tilt: 0, lull: 0, safe: 0, duo: 0 }); window.__tick(5); });
const garer = () => p.evaluate(() => { const g = window.__game, S = g.cabines[g.secrete], q = g.devantPorte(S, 5.2); g.setCar(0, { x: q.x, y: q.y, h: S.h + Math.PI / 2, vx: 0, vy: 0, vf: 0 }); });
const retirer = () => p.evaluate(c => window.__game.setCar(0, { x: c[0], y: c[1] }), car);
await raz(); await garer(); await devant(S, 2.1); await tick(3);
s = await etat(); check('voiture à portée près de la porte : MONTER', s.bouton === 'MONTER', JSON.stringify(s));
await p.evaluate(() => { const g = window.__game, c = g.cabines[g.secrete], q = g.devantPorte(c, 0.9); g.enter(); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); g.step(1); g.enter(); });
await tick(60 * 15); s = await etat(); const cls = () => p.evaluate(() => document.body.className);
check('voiture demandée puis porte : au volant, aucun passage', s.mode === 'car' && s.e === null && !(await cls()).includes('passage'), `${JSON.stringify(s)} ${await cls()}`);
await p.evaluate(() => { window.__game.exit(); window.__tick(3); }); s = await etat(); check('et l\'on peut sortir de la voiture', s.mode === 'foot', JSON.stringify(s));
// Passage d'abord : MONTER ne prend plus de voiture
await raz(); await retirer(); await devant(S, 0.66); await tick(4);
await p.evaluate(() => { window.__game.enter(); window.__tick(3); }); await garer();
await p.evaluate(() => { window.__tick(3); window.__game.enter(); window.__tick(3); }); s = await etat();
check('passage commencé : MONTER ne prend pas la voiture', s.mode === 'foot' && s.e !== null, JSON.stringify(s));
// Mode voiture forcé en plein passage, quelle qu'en soit la cause : le passage s'arrête, les commandes reviennent
await p.evaluate(() => { window.__game.auVolant(0); window.__tick(2); }); s = await etat();
check('mode voiture en plein passage : le passage s\'arrête', s.mode === 'car' && s.e === null && !(await cls()).includes('passage'), `${JSON.stringify(s)} ${await cls()}`);
await p.evaluate(() => { window.__game.exit(); window.__tick(3); }); s = await etat(); check('et la sortie marche', s.mode === 'foot', JSON.stringify(s));
await retirer();

// À l'abri passé le seuil : choc de voiture, coup et prise d'un autre joueur, câlin et coup d'un promeneur. Témoin : les mêmes,
// avant la porte, portent
const attaques = {
  'choc de voiture': () => { window.__game.net.onHit(8, 0); },
  'coup d\'un joueur': () => { const g = window.__game; g.net.onPunch(99, g.net.id, 2, 1, 0, 0); },
  'prise d\'un joueur': () => { const g = window.__game, w = g.walker; g.net.onTake(99, g.net.id, { ox: w.x, oy: w.y, h: 0, sx: w.x - 0.6, sy: w.y, dh: 0 }); },
  'câlin d\'un promeneur': () => { const g = window.__game; g.npcAct(0, g.A_HUG, g.K_ME); },
  'coup d\'un promeneur': () => { window.__game.pedDo(0, 'punch'); },
};
// hors ligne je n'ai pas d'identifiant : les coups « d'un joueur » en demandent un
await p.evaluate(() => { window.__game.net.id = 1; });
// sans rendu : seule la simulation compte ici
const pas = n => p.evaluate(k => { const g = window.__game; for (let i = 0; i < k; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.sync(); g.step(1); } }, n);
for (const [nom, fn] of Object.entries(attaques)) for (const abri of [false, true]) {
  await raz(); await pas(600); await devant(S, 0.66); await pas(4);
  if (abri) { await p.evaluate(() => window.__game.enter()); for (let i = 0; i < 60; i++) { await pas(3); s = await etat(); if (s.e === 'ferme') break; } }
  await p.evaluate(() => { const g = window.__game, q = g.devantPorte(g.cabines[g.secrete], 1.2); g.npcCalm(false); Object.assign(g.pedSt[0], { x: q.x, y: q.y, vx: 0, vy: 0 }); Object.assign(g.peds[0], { down: 0, stag: 0, tilt: 0, lull: 0, safe: 0, tk: 0, wait: 30, tx: q.x, ty: q.y }); });
  await p.evaluate(fn);
  let touche = false, d = 0;
  for (let i = 0; i < 60; i++) { await pas(3); const r = await p.evaluate(() => { const g = window.__game, m = g.meBody, q = g.devantPorte(g.cabines[g.secrete], -0.68); return { t: m.down > 0 || m.stag > 0 || m.duo > 0 || m.tilt > 0.3 || g.lulled(), e: g.passage().e, d: Math.hypot(g.walker.x - q.x, g.walker.y - q.y) }; });
    if (!abri) { touche ||= r.t; continue; }
    if (['ferme', 'noir', 'titre', 'revele', 'rouvre'].includes(r.e)) { touche ||= r.t; d = Math.max(d, r.d); } }
  await p.evaluate(() => window.__game.npcCalm(true));
  if (!abri) check(`témoin : ${nom} porte hors de la cabine`, touche);
  else { check(`${nom} : sans effet dans la cabine, qu'on ne quitte pas`, !touche && d < 0.05, `écart ${d.toFixed(3)} m`);
    for (let i = 0; i < 200; i++) { await pas(6); s = await etat(); if (!s.e) break; }
    check(`${nom} : debout à la sortie`, await p.evaluate(() => { const m = window.__game.meBody; return m.down <= 0 && !m.duo && m.tilt < 0.1; })); }
}
// Planche : 2 rangées
const cols = 5, rows = Math.ceil(shots.length / cols);
const imgs = shots.map(([f, l]) => ['data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'), l]);
const q = await b.newPage({ viewport: { width: cols * 420, height: rows * 194 } });
await q.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${imgs.map(([s, l]) => `<div style="width:420px;height:194px;position:relative"><img src="${s}" style="width:420px;height:194px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:600 15px sans-serif;text-shadow:0 0 3px #000">${l}</b></div>`).join('')}</body>`);
await q.screenshot({ path: '../qa/t64a/planche.jpg', type: 'jpeg', quality: 82 }); await q.close();
for (const [f] of shots) fs.unlinkSync(f);
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); console.log(fail ? `${fail} échec(s)` : 'tout est bon'); process.exit(fail ? 1 : 0);
