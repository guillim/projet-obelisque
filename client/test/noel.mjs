// Monde de Noël (règles : shared/noel.ts, glisse.ts, biathlon.ts) : la cabine au flocon y mène ; patins et skis se chaussent et glissent, les promeneurs
// patinent, les voitures sont prises dans la glace, le scooter roule, on tire au stand des Tuileries, on patine parmi les animaux et le traîneau emmène le joueur ; le retour rend Paris intact.
// Usage : node test/noel.mjs → ../qa/noel-*.jpg ; environ une minute.
import { lancer } from './navigateur.mjs';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const img = async n => { await p.evaluate(() => { const g = window.__game; g.renderer.setPixelRatio(2); if (window.vue) g.shot(...window.vue); else g.render(true); }); await p.screenshot({ path: `../qa/noel-${n}.jpg`, type: 'jpeg', quality: 88 }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); };
await p.evaluate(() => { const g = window.__game; let t = performance.now(); g.npcCalm(true); g.prechauffer(); g.renderer.setPixelRatio(0.5);
  window.film = (n, f) => { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); if (i % 2 || f) g.render(true); if (f && f(i)) return i; } return n; };
  window.pas = n => { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); } };
  window.touche = (c, bas) => dispatchEvent(new KeyboardEvent(bas ? 'keydown' : 'keyup', { code: c })); window.taper = id => { const e = document.getElementById(id), vu = getComputedStyle(e).display !== 'none'; if (vu) e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return vu; };
  window.devant = d => { const c = g.cabines[4], q = g.devantPorte(c, d); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); }; film(4); });
ok('de jour : rien n’est construit', await p.evaluate(() => { const e = window.__game.noel(); return !e.construit && e.solides === 0 && e.neige === 0; }));
const sources = () => p.evaluate(() => { const R = window.__game.renderer, gl = R.getContext(); return R.info.programs.filter(q => [q.vertexShader, q.fragmentShader].some(s => /uNeige|solNeige|nBr\s*\(|uniform vec4 neige/.test((gl.getShaderSource(s) ?? '').replace(/#ifdef NEIGE[\s\S]*?#endif/g, m => q.cacheKey.includes('NEIGE') ? m : '').replace(/#if defined\( NEIGE \)[\s\S]*/, m => q.cacheKey.includes('NEIGE') ? m : '')))).length; });
ok('de jour : aucun programme de la carte graphique ne contient la neige', await sources() === 0);

// la cabine au flocon
const v = await p.evaluate(() => { const g = window.__game, pr = g.renderer.info.programs.length, tx = g.renderer.info.memory.textures; devant(0.66); film(12); const bouton = document.getElementById('enter').textContent; g.enter(); let prets = 0; film(330, () => { if (g.passage().monde === 'noel') return true; prets = g.renderer.info.programs.length; return false; });
  const titre = document.querySelector('#passage b').textContent; film(400, () => g.passage().e === null); film(8); return { bouton, titre, monde: g.passage().monde, fini: g.passage().e === null, noel: g.noel(), neufs: prets - pr, progs: g.renderer.info.programs.length - prets, tex: g.renderer.info.memory.textures - tx, choix: g.glisse().choix, vus: ['patins', 'skis'].map(i => getComputedStyle(document.getElementById(i)).display) }; });
ok('la cabine au flocon mène au monde de Noël', v.bouton.includes('ENTRER') && v.titre === 'CONCORDE ON ICE' && v.monde === 'noel' && v.fini && v.noel.actif && v.noel.solides > 20 && v.noel.neige === 1, v);
ok('les matériaux enneigés sont compilés pendant le noir : plus aucun après', v.neufs > 5 && v.progs === 0, { neufs: v.neufs, progs: v.progs, textures: v.tex });
const fo = await p.evaluate(() => { const g = window.__game, e = g.glisse(); return { absents: e.absents, genants: e.genants }; });
ok('personne de la foule sur la patinoire ni dans un objet du décor', fo.absents >= 8 && fo.genants === 0, fo);
ok('en sortant, patins ou skis au choix', v.choix && v.vus.every(x => x === 'flex'), v.vus);
await img('1-sortie');

// patins : élan, glisse, arrêt de côté
const pa = await p.evaluate(() => { const g = window.__game, w = g.walker, vit = () => Math.hypot(w.vx, w.vy); const vu = taper('patins'); g.setWalker({ x: -52, y: 30, h: -1.57, vx: 0, vy: 0 }, -1.57); film(2); touche('ArrowUp', true); pas(150); film(20); const pointe = vit(), o = g.glisse(); const d = Math.hypot(w.x + 52, w.y - 30);
  window.vue = [w.x + 2.7, 1.1, -w.y + 1.1, w.x, 0.9, -w.y, 42]; return { vu, pointe, d, equip: o.equip, patins: o.outils['noel-patin'], bonnets: o.outils['noel-bonnet'] }; });
await img('2-patins');
const gl = await p.evaluate(() => { const g = window.__game, w = g.walker, vit = () => Math.hypot(w.vx, w.vy); window.vue = null; touche('ArrowUp', false); const x = w.x, y = w.y; pas(60); const loin = Math.hypot(w.x - x, w.y - y), reste = vit(); touche('ArrowDown', true); let fr = 0; for (let i = 0; i < 70; i++) { pas(1); fr = Math.max(fr, g.glisse().freine); } touche('ArrowDown', false); return { loin, reste, fr, apres: vit() }; });
ok('patins : pointe, longue glisse une fois lâché, freinage de côté', pa.vu && pa.equip === 1 && pa.pointe > 7.5 && pa.patins >= 2 && gl.loin > 6 && gl.fr > 0.5 && gl.apres < 3, { ...pa, ...gl });

// les promeneurs
// Paul, 23 déc. : « ça rebondit » (la tête montait et descendait de 26 à 36 cm). Hauteur de ma tête, image par image, à allure établie, suivie par mon écharpe (mon bonnet est dessiné avec mon corps, T437) : le dernier posé (renderNoel). Le plus proche de moi pouvait être celui d'un patineur qui me croise.
for (const [eq, nom] of [[1, 'patins'], [2, 'skis']]) {
  const re = await p.evaluate(eq => { const g = window.__game, w = g.walker, y = []; window.vue = null; g.chausser(eq); g.setWalker({ x: -52, y: 32, h: -1.57, vx: 0, vy: -7 }, -1.57); touche('ArrowUp', true);
    for (let i = 0; i < 200; i++) { if (eq === 2 && g.foulee.s >= 0.8 && !g.foulee.suivante) g.pousser(); pas(1); if (i < 60) continue; g.render(); if (i < 95) continue; const b = g.scene.getObjectByName('noel-echarpe'), M = b.instanceMatrix.array; const k = b.count - 1; y.push(M[k * 16 + 13]); }
    touche('ArrowUp', false); return { ampleur: Math.max(...y) - Math.min(...y), secousse: Math.max(...y.slice(2).map((v, i) => Math.abs(v - 2 * y[i + 1] + y[i]) * 3600)) }; }, eq);
  ok(`${nom} : ça glisse sans rebondir (tête à 8 cm près, aucune secousse)`, re.ampleur < 0.08 && re.secousse < 6, re);
}
await p.evaluate(() => { const g = window.__game; g.chausser(1); pas(30); });
const pr = await p.evaluate(() => { const g = window.__game; pas(240); const s = g.pedSt.slice(0, 36), v = s.map(q => Math.hypot(q.vx, q.vy)); return { roulent: v.filter(x => x > 1).length, vite: Math.max(...v), perdus: s.filter(q => !(Math.abs(q.x) < 120 && Math.abs(q.y) < 180)).length, circulation: g.ai.filter(a => Math.abs(a.st.x) < 200).length }; });
ok('les promeneurs patinent partout, plus aucune circulation', pr.roulent >= 14 && pr.vite > 4 && pr.perdus === 0 && pr.circulation === 0, pr);

// voitures prises, scooter
const vo = await p.evaluate(() => { const g = window.__game, c = g.cars[1], x = c.x, y = c.y; g.chausser(0); g.setWalker({ x: c.x + 1.7, y: c.y + 1.7, h: 0, vx: 0, vy: 0 }, 0); film(6); g.enter(); film(12); const refuse = g.mode() === 'foot', dit = document.getElementById('gelee').classList.contains('on');
  g.setCar(7, { x: -52, y: 34, h: -1.57, vx: 0, vy: 0 }); g.setWalker({ x: -50.4, y: 34, h: 0, vx: 0, vy: 0 }, 0); film(4); g.enter(); return { refuse, dit, x, y }; });
await p.waitForTimeout(400);
const sc = await p.evaluate(({ x, y }) => { const g = window.__game, s = g.cars[7]; const conduit = g.mode() === 'car'; touche('ArrowUp', true); film(50); const v = s.vf; window.vue = [s.x + 3, 1.5, -s.y + 2.2, s.x, 0.8, -s.y, 45]; g.setCar(7, { x: x - 6, y, h: 0, vx: 9, vy: 0 }); return { conduit, v, x, y, sx: s.x }; }, vo);
await p.evaluate(() => { const g = window.__game; g.setCar(7, { x: -52, y: 20, h: -1.57, vx: 0, vy: -9 }); film(12); const s = g.cars[7]; window.vue = [s.x + 3, 1.5, -s.y + 2.2, s.x, 0.8, -s.y, 45]; }); await img('3-scooter');
const ch = await p.evaluate(({ x, y }) => { const g = window.__game; window.vue = null; g.setCar(7, { x: x - 6, y, h: 0, vx: 9, vy: 0 }); film(50); touche('ArrowUp', false); return { bouge: Math.hypot(g.cars[1].x - x, g.cars[1].y - y) }; }, vo);
ok('voitures prises dans la glace : ni conduites, ni poussées', vo.refuse && vo.dit && ch.bouge < 0.01, { ...vo, ...ch });
ok('le scooter des neiges roule, mon personnage au guidon', sc.conduit && sc.v > 6, sc);

// tir : du menu du stade, l'entraînement
await p.evaluate(() => { const g = window.__game; if (g.mode() === 'car') g.exit(); film(30); }); await p.waitForTimeout(400);
const ti = await p.evaluate(() => { const g = window.__game; g.chausser(0); g.setWalker({ x: -52, y: 30, vx: 0, vy: 0 }, 0); film(4); taper('glisser'); film(6); const m = document.getElementById('mcourse'), menu = getComputedStyle(m).display === 'flex'; m.click(); film(4); document.querySelector('#epreuves [data-k="3"]').click(); film(40);
  const T = g.tirBrut, on = T.on, f = g.biathlon().tir.flot; T.az = -f[0]; T.el = (1.05 - (T.p === 1 ? 0.52 : 1.52)) / 32 - f[1]; const b2 = taper('tirer'); film(40); return { menu, on, b2, libre: getComputedStyle(document.getElementById('posture')).display === 'flex', touche: [...T.touche] }; });
ok('entraînement au stand des Tuileries, par le menu : épauler, viser, toucher', ti.menu && ti.on && ti.b2 && ti.libre && ti.touche[2] === true && ti.touche.filter(Boolean).length === 1, ti);
await img('4-tir');
const en = await p.evaluate(() => { const g = window.__game, T = g.tirBrut, serie = () => { while (T.balles > 0) { while (T.cd > 0) pas(1); const f = g.biathlon().tir.flot; T.az = -f[0]; T.el = 0.05 - f[1]; g.tirer(); } }; serie(); pas(120); const releve = T.on && T.balles === 5 && !T.touche.some(Boolean); const p0 = T.p; document.getElementById('posture').click(); const p1 = T.p; document.getElementById('souffle').click(); pas(240); const c1 = g.biathlon().pouls; document.getElementById('souffle').click(); pas(240); return { releve, p0, p1, c1, c2: g.biathlon().pouls, ecole: { ...g.ecole } }; });
ok('entraînement : plaques relevées après la série, posture et souffle au choix', en.releve && en.p0 !== en.p1 && en.c1 > 150 && en.c2 < 110 && en.ecole.tirs === 5, en);
// couché : petit point noir dans une bague claire ; debout : tout le disque ; gâchette : un appui un peu en avance part tout seul
const po = await p.evaluate(() => { const g = window.__game, T = g.tirBrut, h = document.getElementById('biathlon'), bt = () => document.getElementById('posture').click(), vise = (p, r = 0) => { if (T.p !== p) bt(); else { bt(); bt(); } film(60); T.az = r; T.el = (1.05 - (p === 1 ? 0.52 : 1.52)) / 32; film(1); }, o = {};
  vise(1); film(20); o.couche = h.classList.contains('couche'); o.pret = h.classList.contains('pret');
  const t0 = T.balles; taper('tirer'); pas(3); taper('tirer'); pas(8); const rebond = T.balles; taper('tirer'); const avant = T.balles; pas(16); o.gachette = [t0, rebond, avant, T.balles]; return o; });
ok('couché : petites cibles, anneau vert sur la plaque ; gâchette : rebond ignoré, appui en avance retenu', po.couche && po.pret && po.gachette[0] - po.gachette[1] === 1 && po.gachette[2] === po.gachette[1] && po.gachette[3] === po.gachette[1] - 1, po);
for (const [q, n] of [[1, 'couche'], [2, 'debout']]) { await p.evaluate(q => { const g = window.__game, T = g.tirBrut, bt = () => document.getElementById('posture').click(); bt(); if (T.p !== q) bt(); film(150); T.az = 0; T.el = (1.05 - (q === 1 ? 0.52 : 1.52)) / 32; film(2); taper('tirer'); film(30); T.az = 0.46 / 32; film(2); }, q); await img('4-tir-' + n); }
const li = await p.evaluate(() => { const g = window.__game; document.getElementById('abandon').click(); film(6); const range = !g.tirBrut.on && [...document.querySelectorAll('#biathlon .impacts u')].every(x => x.getClientRects().length === 0), libre = taper('epauler'), on = g.tirBrut.on; document.getElementById('abandon').click(); film(6); return { range, libre, on }; });
ok('carabine rangée, les impacts disparaissent ; devant le tapis, TIR LIBRE la reprend', li.range && li.libre && li.on, li);

// patinoire : la ronde des animaux, un pingouin bousculé, le bonhomme qui éclate, puis un tour de traîneau
const be = await p.evaluate(() => { const g = window.__game; g.chausser(1); g.setWalker({ x: 6, y: -8, vx: 0, vy: 0 }, 0); film(10); const vus = ['pingouin', 'bonhomme', 'lapin', 'renard', 'ours'].filter(e => { const m = g.scene.getObjectByName('noel-' + e); return m.visible && m.count > 0; }), q = g.patinoire().pingouins[4]; g.setWalker({ x: q.x, y: q.y, vx: 7, vy: 0 }, 0); film(3); const b = g.patinoire().bouscules; pas(60); const r = g.patinoire().pingouins; const o = r.find(z => z.libre === 1) ?? r[4]; g.setWalker({ x: 0, y: 14, vx: 0, vy: 0 }, 0); window.vue = [o.x + 5, 1.8, -o.y + 5, o.x, 0.4, -o.y, 50]; film(2); return { vus, b, patins: g.glisse().outils['noel-patin'] }; });
await img('6-patinoire'); ok('patinoire : des patineurs, cinq espèces d’animaux, un pingouin bousculé part en glissade', be.vus.length === 5 && be.b > 0 && be.patins > 6, be);
// les fondus durent 160 ms de temps réel : on attend leur effet, pas une durée (une machine chargée les rend plus tard)
const mo = await p.evaluate(() => { const g = window.__game; window.vue = null; g.chausser(0); g.setWalker({ x: -52, y: 30, vx: 0, vy: 0 }, 0); film(4); taper('glisser'); film(4); const m = document.getElementById('mtraineau'), menu = getComputedStyle(m).display === 'flex'; m.click(); return menu; }); await p.waitForFunction(() => Math.abs(window.__game.walker.x + 35) < 1, null, { timeout: 120000, polling: 100 }).catch(() => 0);
const vo2 = await p.evaluate(() => { const g = window.__game; film(420, () => g.traineau().quai && g.traineau().u > 1); const e = document.getElementById('enter'), quai = g.traineau().quai, texte = e.textContent, vu = getComputedStyle(e).display !== 'none'; g.enter(); return { quai, texte, vu }; }); await p.waitForFunction(() => window.__game.traineau().abord, null, { timeout: 120000, polling: 100 }).catch(() => 0);
const vt = await p.evaluate(() => { const g = window.__game; film(60); const abord = g.traineau().abord, desc = getComputedStyle(document.getElementById('descendre')).display; let haut = 0; pas(500); film(4); haut = g.traineau().z; return { abord, desc, haut }; });
await img('7-traineau');
const fi = await p.evaluate(() => { const g = window.__game; let n = 0; while (n < 3000 && !(g.traineau().parti && g.traineau().u < 18 && g.traineau().u > 0.5)) { pas(1); n++; } film(4); return { n }; }); await p.waitForFunction(() => !window.__game.traineau().abord, null, { timeout: 120000, polling: 100 }).catch(() => 0);
const ar = await p.evaluate(() => { film(10); const g = window.__game, t = g.traineau(); return { abord: t.abord, d: t.d, pied: g.mode() }; });
ok('traîneau : appelé du menu, il se pose, m’emmène au-dessus de la place et me rend à sa halte', mo && vo2.quai && vo2.vu && vo2.texte.includes('TRAÎNEAU') && vt.abord && vt.desc !== 'none' && vt.haut > 6 && !ar.abord && ar.d < 6, { mo, ...vo2, ...vt, ...fi, ...ar });

// coût, traîneau
const cout = await p.evaluate(() => { const g = window.__game, V = { sapin: [8, 5, 34, 34, 6, -4, 55], glace: [24, 3, -34, 0, 2, 0, 60], marche: [0, 40, 48, 0, 0, 0, 60], place: [-30, 3, -34, 0, 1, 0, 60] }, o = {}; for (const [n, v] of Object.entries(V)) { g.shot(...v); const r = g.renderer.info.render; o[n] = [r.calls, r.triangles]; } return o; });
ok('coût : au plus 150 appels et 350 000 triangles, ombres comprises', Object.values(cout).every(([c, t]) => c <= 150 && t <= 350000), cout);
await p.evaluate(() => { window.vue = [8, 5, 34, 34, 6, -4, 55]; }); await img('5-place');
const tr = await p.evaluate(() => { const g = window.__game, m = g.scene.getObjectByName('noel-traineau'); window.vue = null; const l = []; for (let i = 0; i < 9; i++) { pas(400); g.render(true); l.push(m.getWorldPosition(m.position.clone()).toArray().map(x => Math.round(x))); } return l; });
ok('le traîneau fait le tour de la place, au-dessus des toits', tr.every(q => q.every(Number.isFinite)) && Math.max(...tr.map(q => q[0])) - Math.min(...tr.map(q => q[0])) > 30, tr);

// retour par la vraie cabine, en pleine course : rien ne suit sur la place de jour
const av = await p.evaluate(() => { const g = window.__game; g.lancerStade(3); pas(310); film(4); return { ph: g.stade().moi.ph, hud: document.getElementById('stade').classList.contains('on') }; });
const r = await p.evaluate(() => { const g = window.__game; devant(0.66); film(12); const bouton = document.getElementById('enter').textContent; g.enter(); film(620, () => g.passage().monde === 'jour' && g.passage().e === null); film(8); const e = g.noel(); return { bouton, monde: g.passage().monde, solides: e.solides, neige: e.neige, equip: g.glisse().equip, restes: g.scene.getObjectByName('noel-lisses').visible, circulation: g.ai.filter(a => Math.abs(a.st.x) < 200).length, outils: Object.values(g.glisse().outils).reduce((a, x) => a + x, 0) }; });
ok('retour à Paris : plus rien de Noël, la circulation reprend', r.bouton.includes('QUITTER') && r.monde === 'jour' && r.solides === 0 && r.neige === 0 && r.equip === 0 && !r.restes && r.circulation > 5 && r.outils === 0, r);
const ap = await p.evaluate(() => ({ hud: getComputedStyle(document.getElementById('biathlon')).display, anneau: getComputedStyle(document.getElementById('anneau')).display, corps: [...document.body.classList].filter(c => ['vise', 'courseski', 'skieur', 'noel', 'ecole', 'manege'].includes(c)), genants: window.__game.glisse().absents }));
ok('quitter Noël efface son affichage', ap.hud === 'none' && ap.anneau === 'none' && !ap.corps.length && ap.genants === 0, ap);
const st = await p.evaluate(() => ({ ph: window.__game.stade().moi.ph, hud: document.getElementById('stade').classList.contains('on'), corps: document.body.classList.contains('stade') }));
ok('quitter Noël en pleine course arrête la course et efface son affichage', av.ph === 'ski' && av.hud && st.ph === 'non' && !st.hud && !st.corps, { av, st });
ok('retour : les matériaux ont repris leur programme de jour', await p.evaluate(() => { let n = 0; window.__game.scene.traverse(o => { for (const m of [o.material].flat()) if (m?.defines?.NEIGE) n++; }); return n === 0; }));
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
