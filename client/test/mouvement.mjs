// Mouvement et vie (T49) : champ de vision selon la vitesse, fumée et poussière des roues (un seul maillage instancié, toutes
// les voitures), feuillage dans le vent, secousse de caméra aux chocs. Contrôles chiffrés, images à la caméra de jeu.
// Usage : node test/mouvement.mjs [suffixe] [chemin de index.html]  → ../qa/mv-*.jpg ; sort en erreur si un contrôle échoue.
import { lancer } from './navigateur.mjs';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const file = process.argv[3] ?? process.cwd() + '/dist/index.html';
const b = await lancer();
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test');
await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
let bad = 0;
const ok = (c, nom, d = '') => { console.log((c ? 'ok   ' : 'ÉCHEC') + ' ' + nom + (d !== '' ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : '')); if (!c) bad++; };
const img = async n => { await p.evaluate(() => { const g = window.__game; g.renderer.setPixelRatio(2); g.render(); }); await p.screenshot({ path: `../qa/mv-${n}${suf}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); };
const r2 = v => Math.round(v * 100) / 100;

await p.evaluate(() => {
  const g = window.__game; window.__T = 20000; g.clock(window.__T); g.renderer.setPixelRatio(0.5);
  // n images : horloge avancée d'un pas, simulation (ou non), rendu libre (caméra et champ lissés comme en jeu)
  window.__fr = (n, pas = true, libre = true) => { let r; for (let i = 0; i < n; i++) { window.__T += 1000 / 60; g.clock(window.__T); if (pas) g.step(1); r = g.render(libre); } return { calls: r.calls, tris: r.triangles }; };
  window.__saut = ms => { window.__T += ms; g.clock(window.__T); const r = g.render(true); return { calls: r.calls, tris: r.triangles }; };
  window.__viv = () => g.fx.stats ? g.fx.stats(window.__T) : { vivantes: g.scene.children.filter(c => c.isSprite && c.visible).length, poussiere: 0, max: 36, traces: -1 };
  window.__cam = () => { const c = g.camera; c.updateMatrixWorld(); return { fov: c.fov, x: c.position.x, y: c.position.y, z: c.position.z, roulis: Math.asin(c.matrixWorld.elements[1]) * 180 / Math.PI }; };
  // voiture i posée en (x, y), cap h, vitesse d'avance vf et latérale vl (repère de la voiture)
  window.__pose = (i, x, y, h, vf = 0, vl = 0) => g.setCar(i, { x, y, h, vx: vf * Math.cos(h) - vl * Math.sin(h), vy: vf * Math.sin(h) + vl * Math.cos(h), vf, slip: vl, steer: 0, hit: 0 });
  // glissade imposée de n images, sans la simulation : la voiture avance selon sa vitesse (sur un build d'avant T49, la fumée du joueur est
  // demandée comme le faisait main.ts, pour une image « avant » fidèle)
  window.__glisse = (i, n, vf, vl) => { const c = g.cars[i]; let r; for (let k = 0; k < n; k++) { window.__pose(i, c.x + c.vx / 60, c.y + c.vy / 60, c.h, vf, vl); if (!g.fx.car && i === 0 && Math.abs(vl) > 3.2) g.fx.skid(c.x, c.y, c.h, Math.min(1, Math.abs(vl) / 9 + 0.3), window.__T); r = window.__fr(1, false); } return r; };
  // voiture conduite par un autre joueur : comme le fait le réseau (main.ts), seule la position suit, l'état ne porte aucune vitesse
  window.__glisseNet = (i, n, vf, vl) => { const c = g.cars[i]; for (let k = 0; k < n; k++) { g.setCar(i, { x: c.x + (vf * Math.cos(c.h) - vl * Math.sin(c.h)) / 60, y: c.y + (vf * Math.sin(c.h) + vl * Math.cos(c.h)) / 60, vx: 0, vy: 0, vf: 0, slip: 0 }); window.__fr(1, false); } };
  window.__grab = () => { const c = document.createElement('canvas'); c.width = 422; c.height = 195; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g.renderer.domElement, 0, 0, 422, 195); return x.getImageData(0, 0, 422, 195).data; };
  window.__diff = (a, c, seuil = 10) => { let n = 0, bas = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - c[i]) > seuil || Math.abs(a[i + 1] - c[i + 1]) > seuil || Math.abs(a[i + 2] - c[i + 2]) > seuil) { n++; if (i / 4 / 422 > 195 * 0.75) bas++; } return { part: n / (a.length / 4), bas: bas / (a.length / 4) }; };
  window.__vue = (t, v) => { g.clock(t); g.sync(); g.shot(...v); return window.__grab(); };
  g.setWalker({ x: -70, y: 50, vx: 0, vy: 0 }); g.step(1); g.render();
});
const sol = await p.evaluate(() => { const g = window.__game; return g.sol ? [g.sol(-40, -70), g.sol(-40, 0), g.sol(-40, 70), g.sol(22, -34), g.sol(22, 20)] : null; });
ok(!sol || (sol.slice(0, 3).every(v => v === 'road') && sol[3] === 'plaza' && sol[4] === 'plaza'), 'terrain du test : chaussée ouest (x = -40), demi-place piétonne (x = 22)', sol);

// ---------- 1. Feuillage dans le vent (à pied, caméras fixes) ----------
// [x, hauteur, -y, cible x, hauteur, -y, fov] : alignement ouest à hauteur d'œil (couronnes proches et lointaines), herbes au pied d'une balustrade
const V_ARBRES = [-96, 1.65, 34, -135, 7, 50, 60], V_LOIN = [-40, 1.65, 60, -135, 9, 50, 40], V_HERBES = [-82, 1.2, -25, -84.5, 0.1, -31, 40];
const vent = await p.evaluate(([va, vl, vh]) => {
  const a0 = window.__vue(30000, va), a1 = window.__vue(31400, va), a0b = window.__vue(30000, va);
  const l0 = window.__vue(30000, vl), l1 = window.__vue(31400, vl), h0 = window.__vue(30000, vh), h1 = window.__vue(30700, vh);
  return { pres: window.__diff(a0, a1), meme: window.__diff(a0, a0b), loin: window.__diff(l0, l1), herbes: window.__diff(h0, h1, 10) };
}, [V_ARBRES, V_LOIN, V_HERBES]);
ok(vent.pres.part > 0.01 && vent.pres.part < 0.3, 'les couronnes proches bougent en 1,4 s, sans tout bouleverser (1 à 30 % des pixels)', r2(vent.pres.part * 100) + ' %');
ok(vent.meme.part === 0, 'même horloge, même image (le vent ne dépend que de l\'horloge)', vent.meme.part);
ok(vent.pres.bas < 0.002, 'le pied des troncs et le sol ne bougent pas (quart bas de l\'image)', r2(vent.pres.bas * 100) + ' %');
ok(vent.loin.part > 0.002 && vent.loin.part < 0.2, 'les couronnes lointaines (niveau simplifié, 55 à 100 m) bougent aussi', r2(vent.loin.part * 100) + ' %');
ok(vent.herbes.part > 0.0005 && vent.herbes.part < 0.1, 'les touffes d\'herbe plient', r2(vent.herbes.part * 100) + ' %');
for (const [n, t, v] of [['vent-a', 30000, V_ARBRES], ['vent-b', 31400, V_ARBRES], ['vent-loin-a', 30000, V_LOIN], ['vent-loin-b', 31400, V_LOIN]]) {
  await p.evaluate(([t, v]) => { const g = window.__game; g.renderer.setPixelRatio(2); g.clock(t); g.sync(); g.shot(...v); }, [t, v]);
  await p.screenshot({ path: `../qa/mv-${n}${suf}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 });
  await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5));
}
await p.evaluate(() => { const g = window.__game; window.__T = 40000; g.clock(window.__T); g.sync(); g.render(); });

// ---------- 2. Fumée des autres voitures (à pied) : automatique qui pile, voiture d'un autre qui glisse ----------
const autres = await p.evaluate(() => {
  const g = window.__game, a = g.ai[0], o = {};
  o.repos = window.__viv().vivantes;
  for (let i = 0; i < 12; i++) { a.v = 13; window.__fr(1); }
  o.croisiere = window.__viv().vivantes;
  let v = 13; for (let i = 0; i < 26; i++) { v = Math.max(0, v - 26 / 60); a.v = v; window.__fr(1); }
  o.pile = window.__viv().vivantes;
  for (let i = 0; i < 4; i++) window.__saut(900);
  o.apres = window.__viv().vivantes;
  // voiture 1 (libre ou conduite par un autre) : glissade imposée sur la chaussée, vue de 20 m par le piéton
  g.setWalker({ x: -36, y: -88, vx: 0, vy: 0, h: Math.PI / 2 }, Math.PI / 2); g.step(1); window.__fr(2, false);
  window.__pose(1, -40, -76, Math.PI / 2); window.__fr(2, false); window.__glisseNet(1, 50, 12, 6);
  o.glisse = window.__viv(); const c = g.cars[1]; window.__pose(1, c.x, c.y, c.h, 0); o.a = window.__saut(300); o.viv = window.__viv().vivantes; for (let i = 0; i < 4; i++) o.b = window.__saut(900);
  return o;
});
ok(autres.repos === 0 && autres.croisiere === 0, 'aucune particule au repos ni en croisière', autres);
ok(autres.pile >= 3, 'une voiture automatique qui pile (26 m/s²) fume', autres.pile);
ok(autres.apres === 0, 'la fumée s\'éteint (3,6 s après)', autres.apres);
ok(autres.glisse.vivantes >= 8 && autres.glisse.poussiere === 0 && autres.glisse.traces > 10, 'la voiture d\'un autre joueur (état sans vitesse, position seule) qui glisse fume aussi', autres.glisse);
ok(autres.viv >= 8 && autres.a.calls - autres.b.calls === 1 && autres.a.tris - autres.b.tris === 2 * autres.glisse.max, 'toute la fumée en un seul draw call (2 triangles par place du tampon), aucun une fois éteinte', [autres.viv, autres.a, autres.b]);
await p.evaluate(() => { window.__pose(1, -40, -76, Math.PI / 2); window.__fr(2, false); window.__glisseNet(1, 50, 12, 6); });
await img('fumee-autre');
await p.evaluate(() => { const g = window.__game; window.__pose(1, -47, -95, Math.PI / 2); for (let i = 0; i < 4; i++) window.__saut(900); });

// ---------- 3. Au volant : champ de vision ----------
await p.evaluate(async () => { const g = window.__game; window.__pose(0, -40, -70, Math.PI / 2); g.setWalker({ x: -37.6, y: -71, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 300)); g.step(2);
  // la voie est libre : les automatiques sont mises de côté (comme une voiture retirée)
  g.ai.forEach((a, i) => { a.gone = 1e9; a.v = 0; a.st.x = 5000 + i * 40; a.st.y = 5000; a.st.vx = a.st.vy = 0; }); window.__fr(2); });
ok(await p.evaluate(() => window.__game.mode()) === 'car', 'au volant');
const fov = await p.evaluate(() => {
  const g = window.__game, o = { v: {} };
  for (const v of [0, 3, 8.5, 17, 25, 34, 60]) { window.__pose(0, -40, -70, Math.PI / 2, v); g.render(); g.render(); o.v[v] = window.__cam().fov; }
  // lissage : de l'arrêt à la vitesse de pointe d'un coup, 20 images libres
  window.__pose(0, -40, -70, Math.PI / 2, 0); g.render(); g.render(); const f0 = window.__cam().fov; let pas = 0, prev = f0;
  window.__pose(0, -40, -70, Math.PI / 2, 34);
  for (let i = 0; i < 20; i++) { window.__fr(1, false); const f = window.__cam().fov; pas = Math.max(pas, Math.abs(f - prev)); prev = f; }
  o.f0 = f0; o.pas = pas; o.part20 = (prev - f0) / (o.v[34] - f0);
  // retour : arrêt net (choc), 20 images
  window.__pose(0, -40, -70, Math.PI / 2, 0); let pas2 = 0; const f1 = prev;
  for (let i = 0; i < 20; i++) { window.__fr(1, false); const f = window.__cam().fov; pas2 = Math.max(pas2, Math.abs(f - prev)); prev = f; }
  o.pas2 = pas2; o.retour20 = (f1 - prev) / (f1 - f0);
  for (let i = 0; i < 150; i++) window.__fr(1, false); o.fin = window.__cam().fov;
  return o;
});
const F = fov.v, base = F[0];
ok(Math.abs(F[3] - base) < 0.3, 'champ inchangé à l\'allure de manœuvre (3 m/s)', r2(F[3] - base));
ok(F[25] - base >= 7 && F[25] - base <= 7.8, 'à 90 km/h le champ s\'ouvre comme avant T49 (7 à 7,8° : cadrage inchangé)', r2(F[25] - base));
ok(F[8.5] > F[3] && F[17] > F[8.5] + 2 && F[25] > F[17] + 3 && F[34] > F[25] + 5, 'le champ croît avec la vitesse', Object.values(F).map(r2));
ok(F[34] - base <= 14.01 && F[60] === F[34], 'plafonné (+14° par défaut), y compris au-delà de la vitesse de pointe', [r2(F[34] - base), r2(F[60] - base)]);
ok(fov.pas < 1 && fov.pas2 < 1, 'jamais de saut : moins de 1° par image, à l\'accélération comme à l\'arrêt net', [r2(fov.pas), r2(fov.pas2)]);
ok(fov.part20 > 0.55 && fov.part20 < 0.8 && fov.retour20 > 0.55 && fov.retour20 < 0.8, 'lissé : 55 à 80 % du chemin en 1/3 s', [r2(fov.part20), r2(fov.retour20)]);
ok(fov.fin === base, 'revenu exactement au champ de base en 3 s', fov.fin - base);
for (const [n, v] of [['fov-lent', 5], ['fov-vite', 25]]) { await p.evaluate(v => { window.__pose(0, 22, -40, Math.PI / 2, v); window.__game.render(); }, v); await img(n); }

// ---------- 4. Au volant : démarrage en trombe, freinage appuyé, dérapage, poussière ----------
await p.evaluate(() => { window.__pose(0, -40, -70, Math.PI / 2); for (let i = 0; i < 5; i++) window.__saut(900); window.__fr(3); });
const z0 = await p.evaluate(() => ({ v: window.__viv(), r: window.__fr(1) }));
await p.keyboard.down('ArrowUp');
const dem = await p.evaluate(() => { window.__fr(28); return { v: window.__viv(), vf: window.__game.cars[0].vf, r: window.__fr(1) }; });
await img('demarrage');
const dem2 = await p.evaluate(() => { window.__fr(50); const vf = window.__game.cars[0].vf, n = window.__viv().vivantes; window.__fr(105); return { vf, n, vf2: window.__game.cars[0].vf, n2: window.__viv().vivantes }; });
await p.keyboard.up('ArrowUp');
ok(z0.v.vivantes === 0, 'rien avant le départ', z0.v);
ok(dem.v.vivantes >= 3 && dem.v.poussiere === 0, 'démarrage en trombe sur la chaussée : bouffées claires aux roues arrière', { ...dem.v, vf: r2(dem.vf) });
ok(dem2.vf2 > 20 && dem2.n2 === 0, 'lancée (au-delà de 9 m/s), la voiture ne fume plus', { vf: r2(dem2.vf), n: dem2.n, vf2: r2(dem2.vf2), n2: dem2.n2 });
// freinage appuyé depuis 22 m/s
await p.evaluate(() => { window.__pose(0, -40, -70, Math.PI / 2, 22); window.__fr(1, false); window.__fr(6); });
await p.keyboard.down('ArrowDown');
const fr = await p.evaluate(() => { const g = window.__game, o = {}; window.__fr(22); o.v = window.__viv(); o.vf = g.cars[0].vf; return o; });
await img('freinage');
await p.keyboard.up('ArrowDown');
const fr2 = await p.evaluate(() => { const g = window.__game; window.__pose(0, g.cars[0].x, g.cars[0].y, Math.PI / 2, 0); for (let i = 0; i < 4; i++) window.__saut(900); return { v: window.__viv(), r: window.__fr(1, false) }; });
ok(fr.v.vivantes >= 4 && fr.v.traces >= 4, 'freinage appuyé depuis 22 m/s : fumée et traces', { ...fr.v, vf: r2(fr.vf) });
ok(fr2.v.vivantes === 0, 'tout est retombé 3,6 s après l\'arrêt', fr2.v);
// dérapage imposé (glissement latéral de 7 m/s) sur la chaussée, puis sur le dallage de la demi-place
const der = await p.evaluate(() => { const g = window.__game, o = {}; window.__pose(0, -40, -70, Math.PI / 2, 14, 5); window.__fr(1, false); o.r = window.__glisse(0, 60, 14, 5); o.v = window.__viv(); return o; });
await img('derapage');
const der2 = await p.evaluate(() => { const g = window.__game, o = {}; window.__glisse(0, 90, 14, -5); o.long = window.__viv(); window.__pose(0, g.cars[0].x, g.cars[0].y, Math.PI / 2, 0); window.__saut(600); o.mi = window.__viv().vivantes; o.ca = g.render().calls; for (let i = 0; i < 4; i++) window.__saut(700); o.fin = window.__viv().vivantes; o.cb = g.render().calls; return o; });
ok(der.v.vivantes >= 15 && der.v.poussiere === 0, 'dérapage sur la chaussée : fumée blanche nourrie', der.v);
ok(der2.long.vivantes <= 80, 'une seule voiture ne remplit jamais le tampon (2,5 s de glissade)', der2.long);
ok(der2.mi > 0 && der2.mi < der2.long.vivantes && der2.fin === 0, 'la fumée se dissipe peu à peu puis disparaît', [der2.long.vivantes, der2.mi, der2.fin]);
ok(der2.ca - der2.cb === 1, 'fumée éteinte : un draw call de moins, même pose et même caméra (restent les traces)', [der2.ca, der2.cb]);
const dal = await p.evaluate(() => { const g = window.__game, o = {}; o.sol = g.sol ? g.sol(22, -34) : '?';
  window.__pose(0, 22, -50, Math.PI / 2, 14, 0); window.__fr(1, false); window.__glisse(0, 50, 14, 0); o.roule = window.__viv(); return o; });
await img('poussiere');
const dal2 = await p.evaluate(() => { const g = window.__game, o = {}; window.__glisse(0, 30, 14, 5); o.derape = window.__viv(); window.__pose(0, g.cars[0].x, g.cars[0].y, Math.PI / 2, 0); for (let i = 0; i < 5; i++) window.__saut(800);
  // contrôle : la même allure sans glisser, sur la chaussée, ne soulève rien
  window.__pose(0, -40, -70, Math.PI / 2, 14, 0); window.__fr(1, false); window.__glisse(0, 40, 14, 0); o.route = window.__viv().vivantes; return o; });
ok(dal.sol !== 'road' && dal.roule.vivantes >= 4 && dal.roule.poussiere === dal.roule.vivantes, 'hors chaussée, rouler à 50 km/h soulève de la poussière beige', dal);
ok(dal2.derape.poussiere >= 10, 'déraper sur le dallage : poussière', dal2.derape);
ok(dal2.route === 0, 'contrôle : même allure sur la chaussée, rien', dal2.route);
// six voitures qui glissent ensemble : le tampon plafonne, toujours un seul draw call
const six = await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 6; i++) window.__pose(i, -48 + i * 3.2, -75, Math.PI / 2, 14, -7); window.__fr(1, false);
  let r; for (let k = 0; k < 100; k++) { for (let i = 0; i < 6; i++) { const c = g.cars[i]; window.__pose(i, c.x + c.vx / 60, c.y + c.vy / 60, c.h, 14, -7); } r = window.__fr(1, false); }
  const v = window.__viv(), part = g.scene.getObjectByName('t49-particules');
  // même image, fumée cachée : 2,5 s plus tard, un passant proche a pu changer de niveau de détail (un draw call aussi)
  r = window.__saut(0); const mat = part.material.visible; part.material.visible = false; const r1 = window.__saut(0); part.material.visible = mat; for (let i = 0; i < 6; i++) window.__pose(i, g.cars[i].x, g.cars[i].y, Math.PI / 2, 0); window.__saut(2500); return { v, r, r1 }; });
ok(six.v.vivantes > 60 && six.v.vivantes <= six.v.max && six.r.calls - six.r1.calls === 1, 'six voitures en glissade : plafond du tampon tenu, un seul draw call de fumée', six);
// voiture replacée d'un coup (remplaçante, correction du réseau) : rien ; horloge décalée de quelques ms ou revenue en arrière : rien de dessiné
const bord = await p.evaluate(() => { const g = window.__game, o = {}; for (let i = 0; i < 4; i++) window.__saut(900);
  window.__pose(0, -40, -70, Math.PI / 2, 0); window.__fr(2, false); window.__pose(0, -40, 10, Math.PI / 2, 20); window.__fr(1, false); window.__pose(0, -40, -70, Math.PI / 2, 0); window.__fr(1, false); o.saut = window.__viv().vivantes;
  window.__pose(0, -40, -70, Math.PI / 2, 14, 5); window.__fr(1, false); window.__glisse(0, 20, 14, 5); window.__T += 3.7; window.__glisse(0, 10, 14, 5); o.decale = window.__viv().vivantes;
  window.__pose(0, -40, -60, Math.PI / 2, 0); window.__T -= 15000; g.clock(window.__T); const r = g.render(true); o.arriere = window.__viv(); o.calls = r.calls; window.__T += 15000; o.calls2 = window.__saut(100).calls; o.retour = window.__viv().vivantes; return o; });
ok(bord.saut === 0, 'voiture replacée à 80 m puis ramenée : pas de fumée', bord.saut);
ok(bord.decale >= 8 && bord.arriere.vivantes === 0 && bord.arriere.dessine === false && bord.retour === 0 && bord.calls === bord.calls2, 'horloge décalée de 3,7 ms : la fumée continue ; horloge en arrière : tout s\'éteint, rien n\'est dessiné', bord);

// ---------- 5. Secousse au choc : un vrai choc contre l'obélisque, voiture figée ensuite ----------
const choc = await p.evaluate(() => {
  const g = window.__game, c = g.cars[0], o = { hit: 0 };
  window.__pose(0, 0, -30, Math.PI / 2, 20); window.__fr(1, false);
  for (let i = 0; i < 140 && o.hit <= 3; i++) { window.__T += 1000 / 60; g.clock(window.__T); g.step(1); o.hit = Math.max(o.hit, c.hit); }
  o.y = c.y; window.__pose(0, c.x, c.y, c.h, 0);
  const P = []; for (let i = 0; i < 90; i++) { window.__T += 1000 / 60; g.clock(window.__T); g.render(); P.push(window.__cam()); }
  const R = P[89], d = P.map(q => Math.hypot(q.x - R.x, q.y - R.y, q.z - R.z));
  o.max = Math.max(...d); o.roulis = Math.max(...P.map(q => Math.abs(q.roulis))); o.a30 = Math.max(...d.slice(29)); o.roulis30 = Math.max(...P.slice(29).map(q => Math.abs(q.roulis)));
  let saut = 0; for (let i = 1; i < 30; i++) saut = Math.max(saut, Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y, P[i].z - P[i - 1].z)); o.saut = saut;
  o.duree = d.findIndex((v, i) => d.slice(i).every(w => w < 1e-9)) / 60;
  // choc moyen (voiture contre du mobilier : 0,5), posé à la main sur la voiture figée
  if (g.choc) { g.choc(0.5); let m = 0; for (let i = 0; i < 40; i++) { window.__T += 1000 / 60; g.clock(window.__T); g.render(); const q = window.__cam(); m = Math.max(m, Math.hypot(q.x - R.x, q.y - R.y, q.z - R.z)); } o.mobilier = m; }
  return o;
});
ok(choc.hit > 3, 'la voiture heurte l\'obélisque', [r2(choc.hit), r2(choc.y)]);
ok(choc.max > 0.08 && choc.max < 0.13, 'choc violent : secousse sensible mais petite (8 à 13 cm à 9 m de la voiture)', r2(choc.max * 100) + ' cm');
ok(choc.roulis > 0.2 && choc.roulis < 1.5, 'léger roulis (0,2 à 1,5°)', r2(choc.roulis) + '°');
ok(choc.saut < choc.max * 0.7, 'onde amortie, pas un tirage par image : écart d\'une image à l\'autre sous 70 % de l\'amplitude', [r2(choc.saut * 100), r2(choc.max * 100)]);
ok(choc.mobilier > 0.06 && choc.mobilier < 0.09, 'voiture contre du mobilier (0,5) : 6 à 9 cm', r2((choc.mobilier ?? 0) * 100) + ' cm');
ok(choc.a30 < 1e-9 && choc.roulis30 < 1e-9 && choc.duree <= 0.5, 'éteinte en 0,5 s au plus, caméra exactement au repos', { a30: choc.a30, duree: r2(choc.duree) });
// à pied, choc posé à la main : petit coup à peine sensible, chocs répétés bornés, horloge décalée
const pied = await p.evaluate(async () => {
  const g = window.__game, o = {}; if (!g.choc) return null;
  g.exit(); await new Promise(r => setTimeout(r, 300)); window.__fr(3); g.setWalker({ x: 22, y: -30, vx: 0, vy: 0, h: 0 }, 0); window.__fr(40, true);
  const mes = (k, n, rep = 1, dt = 0) => { const R = window.__cam(); g.choc(k); window.__T += dt; let m = 0, ro = 0, fin = -1; for (let i = 0; i < n; i++) { if (i < rep) g.choc(k); window.__fr(1, false); const q = window.__cam(), d = Math.hypot(q.x - R.x, q.y - R.y, q.z - R.z); m = Math.max(m, d); ro = Math.max(ro, Math.abs(q.roulis)); if (d > 1e-9) fin = i; } return { m, ro, fin: (fin + 1) / 60, s: g.camEtat().shake }; };
  o.repos = mes(0, 10); o.fort = mes(1, 60); o.petit = mes(0.3, 60); o.decale = mes(1, 60, 1, 4.3); o.repete = mes(1, 160, 120);
  return o;
});
ok(pied && pied.repos.m === 0 && pied.repos.ro < 1e-9, 'à pied, sans choc : caméra immobile', pied?.repos);
ok(pied && pied.fort.m > 0.05 && pied.fort.m < 0.08 && pied.fort.fin <= 0.5 && pied.fort.s === 0, 'à pied, choc fort : 5 à 8 cm, fini en 0,5 s', pied?.fort);
ok(pied && pied.petit.m > 0.02 && pied.petit.m < 0.035 && pied.petit.fin <= 0.2, 'coup de poing porté (0,3) : 2 à 3,5 cm, fini en 0,2 s', pied?.petit);
ok(pied && pied.decale.m < 0.1 && pied.decale.fin <= 0.5, 'horloge décalée de 4,3 ms : même borne', pied?.decale);
ok(pied && pied.repete.m < 0.1 && pied.repete.ro < 1 && pied.repete.fin <= 2.5 && pied.repete.s === 0, 'chocs répétés pendant 2 s : amplitude bornée, fini 0,5 s après le dernier', pied?.repete);

ok(errs.length === 0, 'aucune erreur de page', errs.slice(0, 3));
console.log(bad ? `mouvement : ${bad} contrôle(s) en échec` : 'mouvement : tout est bon');
await b.close();
process.exit(bad ? 1 : 0);
