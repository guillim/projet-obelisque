// Ombres de contact et occlusion ambiante cuite (T45) : pied des murs, des bassins, des bornes, des candélabres, sous les voitures
// et les personnes. Vues à la caméra de jeu (`jeu-…`) puis de près (`pres-…`), et contrôles qui échouent sans l'occlusion.
// Usage : node test/contact.mjs [suffixe] [chemin de index.html]  → ../qa/t45/*.jpg ; sort en erreur sur erreur de page ou contrôle.
import { chromium } from 'playwright';
import fs from 'node:fs';
const suf = process.argv[2] ? '-' + process.argv[2] : '';
const file = process.argv[3] ?? process.cwd() + '/dist/index.html';
fs.mkdirSync('../qa/t45', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
p.setDefaultTimeout(240000);
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + file + '#test');
await p.waitForFunction(() => window.__game);
await p.waitForTimeout(4000);   // figures sculptées différées
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; const g = window.__game; g.setProfile(0); g.setColor(0x2a6fdb); g.clock(4000); g.step(1); });   // même joueur d'une capture à l'autre
const cap = n => p.screenshot({ path: `../qa/t45/${n}${suf}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 });
// Caméra de jeu : [x, y, cap] du joueur
const jeu = { depart: [24.5, -45, 2.3], voiture: [19.5, -47.5, 1.5708], bornes: [88.5, -13.3, 0], palais: [40, 158, 1.5708], fontaine: [8, -52, 2.2], guerite: [58, 111, 0.75] };
const budget = {};
for (const [n, [x, y, yaw]] of Object.entries(jeu)) {
  budget[n] = await p.evaluate(([x, y, yaw]) => { const g = window.__game; g.setWalker({ x, y, h: yaw, vx: 0, vy: 0 }, yaw); g.step(1); const r = g.render(); return [r.calls, r.triangles]; }, [x, y, yaw]);
  await cap('jeu-' + n);
}
// De près : [x, y, hauteur œil, cible x, cible y, cible hauteur, fov], joueur écarté
const pres = { palais: [40, 163, 1.65, 46, 176, 1.2, 60], bassin: [-14, -55, 1.6, -6, -63, 0.3, 55], voiture: [23.5, -43.5, 1.3, 19.5, -40, 0.3, 45], bornes: [91, -10.5, 1.5, 95.5, -13.3, 0.3, 50],
  obelisque: [9, 7, 1.65, 0, 0, 0.8, 55], guerite: [60, 112, 1.65, 67.5, 120.8, 0.8, 55] };
await p.evaluate(() => { const g = window.__game; g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(1); });
for (const [n, [x, y, h, tx, ty, th, fov]] of Object.entries(pres)) {
  await p.evaluate(([x, y, h, tx, ty, th, fov]) => window.__game.shot(x, h, -y, tx, th, -ty, fov), [x, y, h, tx, ty, th, fov]);
  await cap('pres-' + n);
}
// --- Contrôles : chacun échoue sur un build sans l'occlusion (lancer avec le build du parent en 2e argument pour le vérifier) ---
let bad = 0; const check = (nom, ok, detail = '') => { console.log(`${ok ? 'ok ' : 'ÉCHEC'} ${nom}${detail ? ' — ' + detail : ''}`); if (!ok) bad++; };
const SH = [0.92, 0.39], lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], med = l => [...l].sort((u, v) => u - v)[l.length >> 1];
// luminance du pixel central d'une vue : [x, hauteur, y] de l'œil → [x, hauteur, y] visé (repère de simulation)
const vise = (e, t) => p.evaluate(([e, t]) => { const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4); g.shot(e[0], e[1], -e[2], t[0], t[1], -t[2], 8);
  gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; }, [e, t]).then(lum);
const sol = (x, y, h = 9) => vise([x, h, y - 0.05], [x, 0, y]);
// 9 bornes debout, côté Tuileries (une est dans l'ombre cuite d'un arbre : sans tache portée)
const bornes = await p.evaluate(() => window.__game.world.props.map((q, i) => ({ i, k: q.kind, x: q.x, y: q.y })).filter(q => q.k === 2 && Math.hypot(q.x - 95.5, q.y + 13.3) < 8).slice(0, 9));
const rapports = async f => { const r = []; for (const q of bornes) { const [a, c] = f(q); r.push(await sol(...a) / await sol(...c)); } return med(r); };
// 1. sol : pied d'une borne, côté soleil (hors de sa tache d'ombre), contre le sol 1,3 m plus loin du même côté
const pied = await rapports(q => [[q.x - SH[0] * 0.25, q.y - SH[1] * 0.25], [q.x - SH[0] * 1.3, q.y - SH[1] * 1.3]]);
check('sol assombri au pied des bornes (médiane de 9 : au plus 88 % du sol voisin)', bornes.length === 9 && pied < 0.88, `rapport ${pied.toFixed(2)}`);
// 2. tache d'ombre portée d'une borne : 0,8 m à l'opposé du soleil contre 0,8 m de côté ; effacée quand la borne est renversée (de côté)
const cote = q => [[q.x + SH[0] * 0.8, q.y + SH[1] * 0.8], [q.x + SH[1] * 0.8, q.y - SH[0] * 0.8]];
const portee = await rapports(cote);
const mob = () => p.evaluate(() => { const m = window.__game.scene.getObjectByName('ombres-mobilier'); if (!m) return null; const a = m.instanceMatrix.array; let vides = 0; for (let k = 0; k < m.count; k++) if (Math.hypot(a[k * 16], a[k * 16 + 2]) === 0) vides++;
  const tr = m.userData.tronquees ?? [];
  return { n: m.count, vides, dansOmbre: tr.filter(t => t[2] === 0).length, sansTache: tr.filter(t => t[2] === 0).map(t => t[0]), tronquees: tr.length, debout: window.__game.world.props.filter(q => !q.down && (q.kind === 0 || q.kind === 2 || q.kind === 3)).length }; });
const m0 = await mob();
check('bornes et potelets : une tache d\'ombre portée par objet debout au soleil (plus 2 bandes de palais), un seul maillage', !!m0 && m0.n === m0.debout + 2 && m0.vides === m0.dansOmbre && portee < 0.8, `${JSON.stringify({ ...m0, sansTache: undefined })}, rapport ${portee.toFixed(2)}`);
// 2b. dans l'ombre cuite, la tache s'arrête : le sol n'y est pas assombri une seconde fois (maillage affiché contre caché, 12 objets,
// points de l'axe hors du tronçon gardé) ; au soleil, elle assombrit toujours (témoin)
const axe = await p.evaluate(() => { const g = window.__game, m = g.scene.getObjectByName('ombres-mobilier'), P = g.world.props, out = [];
  for (const [i, ta, tb] of (m.userData.tronquees ?? []).slice(0, 12)) { const q = P[i], L = (q.kind === 3 ? 0.95 : 0.9) * 1.732;
    for (const t of [0.25 * L, 0.5 * L, 0.75 * L]) if (t < ta - 0.12 || t > tb + 0.12) out.push([q.x, q.y, t]); }
  return out; });
const rapAxe = async pts => { const r = []; for (const [x, y, t] of pts) { const u = [x + SH[0] * t, y + SH[1] * t];
  const vu = await sol(...u); await p.evaluate(() => { window.__game.scene.getObjectByName('ombres-mobilier').visible = false; });
  const cache = await sol(...u); await p.evaluate(() => { window.__game.scene.getObjectByName('ombres-mobilier').visible = true; }); r.push(vu / cache); } return r; };
const rOmbre = await rapAxe(axe), rSoleil = await rapAxe(bornes.slice(0, 4).map(q => [q.x, q.y, 0.8]));
check('tache d\'un objet dans l\'ombre cuite : pas de second assombrissement (pire point à 97 % au moins), au soleil oui (médiane sous 80 %)',
  axe.length >= 8 && Math.min(...rOmbre) > 0.97 && med(rSoleil) < 0.8, `${axe.length} points, pire ${Math.min(...rOmbre).toFixed(2)}, soleil ${med(rSoleil).toFixed(2)}`);
await p.evaluate(ids => { const g = window.__game; for (const i of ids) g.world.knockProp(i, 0.39, -0.92, 4000); g.clock(6000); g.step(60); }, bornes.map(q => q.i));
const m1 = await mob(), apres = await rapports(q => [[q.x + SH[0] * 0.8, q.y + SH[1] * 0.8], [q.x - SH[1] * 0.8, q.y + SH[0] * 0.8]]);   // témoin de l'autre côté : la borne est couchée du premier
check('borne renversée : sa tache d\'ombre disparaît (toutes celles des 9 bornes effacées, sol redevenu clair à plus de 92 %)', !!m1 && m1.vides - m0.vides === bornes.filter(q => !m0.sansTache.includes(q.i)).length && m1.n === m0.n && apres > 0.92, `${JSON.stringify({ ...m1, sansTache: undefined })}, rapport ${apres.toFixed(2)}`);
// 3. pied d'un potelet blanc (matériau du décor) : à 20 cm du sol contre 60 cm, vu du côté du soleil
const pot = await p.evaluate(() => window.__game.world.props.find(q => q.kind === 0 && !q.down));
const fut = h => vise([pot.x - SH[0] * 3, h, pot.y - SH[1] * 3], [pot.x, h, pot.y]), rPot = await fut(0.2) / await fut(0.6);
check('pied d\'un potelet assombri par le sol (à 20 cm : au plus 92 % de la clarté affichée du fût à 60 cm)', rPot < 0.92, `rapport ${rPot.toFixed(2)}`);
// 4. pied des murs : mur des Tuileries (cuit dans le sol) et palais du nord (bande, hors de la texture du sol)
const murs = []; for (const y of [-30, -45, -60, -75, -90]) murs.push(await sol(106.5 - 0.3, y) / await sol(106.5 - 2.6, y));
check('sol assombri au pied du mur des Tuileries (médiane de 5 points : au plus 70 %)', med(murs) < 0.7, `rapport ${med(murs).toFixed(2)}`);
const pal = []; for (const x of [30, 45, 60, 75, 90]) pal.push(await sol(x, 174.84 - 0.25, 5) / await sol(x, 174.84 - 2.4, 5));   // œil à 5 m : sous le bandeau de l'entresol, en saillie
check('sol assombri au pied du palais du nord (médiane de 5 points : au plus 80 %)', med(pal) < 0.8, `rapport ${med(pal).toFixed(2)}`);
// 5. voitures : un contact sous la caisse, toujours ; il suit la voiture ; l'ombre portée s'y ajoute sans ombre dynamique
const taches = (nom, off) => p.evaluate(([nom, off]) => { const g = window.__game; g.world.setShadows(!off); g.step(1); g.render();
  const m = g.scene.getObjectByName(nom), a = m.instanceMatrix.array, t = m.geometry.getAttribute('aTuile'), out = [];
  for (let k = 0; k < m.count; k++) out.push({ t: t ? t.array[k] : -1, x: a[k * 16 + 12], y: -a[k * 16 + 14], l: Math.hypot(a[k * 16], a[k * 16 + 2]) });
  g.world.setShadows(true); return out; }, [nom, off]);
const autour = (l, t, x, y, d) => l.filter(o => o.t === t && Math.hypot(o.x - x, o.y - y) < d).length;
const pose = (x, y) => p.evaluate(([x, y]) => { const g = window.__game; g.setCar(0, { x, y, h: 0.6, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: x + 5, y: y - 4, h: 0, vx: 0, vy: 0 }, 0); g.step(1); }, [x, y]);
await pose(40, -20); const v1 = await taches('ombres-voitures', false), v1off = await taches('ombres-voitures', true);
check('voiture proche : un contact sous la caisse et pas de tache portée tant que l\'ombre dynamique est là ; les deux quand elle est coupée',
  autour(v1, 2, 40, -20, 0.6) === 1 && autour(v1, 0, 40, -20, 4) === 0 && autour(v1off, 2, 40, -20, 0.6) === 1 && autour(v1off, 0, 40, -20, 4) === 1, `${v1.length} taches, ${v1off.length} sans ombre dynamique`);
check('chaque voiture affichée a son contact (une tuile de caisse par voiture, au plus une tache portée)', v1off.filter(o => o.t === 2).length === v1off.filter(o => o.t === 0).length && v1.filter(o => o.t === 2).length === v1off.filter(o => o.t === 2).length && v1.filter(o => o.t === 2).length >= 1, `${v1.filter(o => o.t === 2).length} contact(s), ${v1off.filter(o => o.t === 0).length} tache(s) portée(s) sans ombre dynamique`);
await pose(-30, 60); const v2 = await taches('ombres-voitures', false);
check('le contact suit la voiture déplacée (aucun reste à l\'ancienne place)', autour(v2, 2, -30, 60, 0.6) === 1 && autour(v2, 2, 40, -20, 3) === 0);
// 6. personnes : contact doux sous les pieds du joueur avec l'ombre dynamique, tache portée sans elle
const moi = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y })), p1 = await taches('ombres-personnes', false), p2 = await taches('ombres-personnes', true);
const aMoi = l => l.filter(o => Math.hypot(o.x - moi.x, o.y - moi.y) < 0.2 || (o.t === 0 && Math.hypot(o.x - moi.x, o.y - moi.y) < 2.2));
check('joueur : disque de contact doux sous les pieds (0,6 à 0,8 m), tache portée allongée quand l\'ombre dynamique est coupée',
  aMoi(p1).length === 1 && aMoi(p1)[0].t === 1 && aMoi(p1)[0].l > 0.6 && aMoi(p1)[0].l < 0.8 && aMoi(p2).length === 1 && aMoi(p2)[0].t === 0 && aMoi(p2)[0].l > 2.5, JSON.stringify([aMoi(p1), aMoi(p2)]).slice(0, 160));
console.log(JSON.stringify(budget), errs.length ? errs : 'sans erreur', bad ? `${bad} contrôle(s) en échec` : '11 contrôles ok');
await b.close();
if (errs.length || bad) process.exit(1);
