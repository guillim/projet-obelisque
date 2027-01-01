// Stade de biathlon des Tuileries (règles : shared/stade.ts) : menu, mass start entière jouée au stick et au bouton, tir, anneau, schuss, bosses,
// classement ; un tour de sprint image par image pour les budgets ; le scooter des neiges passe la double boucle.
// Usage : node test/stade.mjs → ../qa/stade-*.jpg ; environ deux minutes.
import { lancer } from './navigateur.mjs';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const img = async n => { await p.evaluate(() => { const g = window.__game; g.renderer.setPixelRatio(2); g.render(true); }); await p.screenshot({ path: `../qa/stade-${n}.jpg`, type: 'jpeg', quality: 88 }); await p.evaluate(() => window.__game.renderer.setPixelRatio(0.5)); };
await p.evaluate(() => { const g = window.__game; let t = performance.now(); g.npcCalm(true); g.prechauffer(); g.renderer.setPixelRatio(0.5);
  window.pas = n => { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); } };
  window.film = (n, f) => { for (let i = 0; i < n; i++) { pas(1); g.render(true); if (f && f(i)) return i; } return n; };
  window.touche = (c, bas) => dispatchEvent(new KeyboardEvent(bas ? 'keydown' : 'keyup', { code: c }));
  // un joueur : stick en avant, une tape au vert, POUSSER tenu en descente ; au tir, `manque` plaques restent debout
  let tenu = false; window.skier = manque => { const s = g.stade(), w = g.tirBrut, F = g.foulee, h = s.descend && s.moi.ph === 'ski'; if (h !== tenu) { touche('Space', h); tenu = h; }
    if (w.on) { if (w.t > 6 && w.balles > 0) { w.balles = 0; for (let j = 0; j < 5; j++) w.touche[j] = j >= manque; } } else if (!h && ((F.s >= 0.8 && !F.suivante) || F.s >= 1)) g.pousser(); return s; };
  const c = g.cabines[4], q = g.devantPorte(c, 0.66); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); film(12); g.enter(); film(400, () => g.passage().monde === 'noel'); film(400, () => g.passage().e === null); film(8); });

const me = await p.evaluate(() => { window.__game.menuStade(); film(8); const e = document.getElementById('epreuves'); return { on: e.classList.contains('on'), titres: [...e.querySelectorAll('b')].map(x => x.textContent), pistes: new Set([...e.querySelectorAll('i')].map(x => x.textContent)).size }; });
ok('le menu propose sprint, individuelle et mass start, chacune sa piste, et l’entraînement au tir', me.on && me.titres.join() === 'SPRINT,INDIVIDUELLE,MASS START,ENTRAÎNEMENT AU TIR' && me.pistes === 4, me); await img('1-menu');

// mass start entière
const d = await p.evaluate(() => { const g = window.__game; document.querySelector('#epreuves button[data-k="2"]').click(); film(40); const s = g.stade(), x0 = g.walker.x; touche('KeyW', true); pas(120); const bouge = Math.abs(g.walker.x - x0); return { ph: s.moi.ph, rivaux: s.rivaux.length, corps: s.corps, bouge }; });
ok('huit au départ, personne ne part avant le signal, du public', d.ph === 'decompte' && d.rivaux === 7 && d.corps > 12 && d.bouge < 0.05, d); await img('2-depart');
const m = await p.evaluate(() => { const g = window.__game, r = { vmax: 0, sauts: 0, haut: 0, schuss: 0, aspi: 0, loin: 0, tirs: 0, anneau: 0, serie: 0 }; let air = 0, ph = ''; for (let i = 0; i < 60 * 420; i++) { const s = skier(1); if (s.moi.ph === 'fini') break; if (i % 90 === 0) g.render(true);
    if (s.moi.ph !== ph) { if (s.moi.ph === 'tir') r.tirs++; if (s.moi.ph === 'anneau') r.anneau++; ph = s.moi.ph; } if (s.air > 0.05 && air <= 0.05) r.sauts++; air = s.air; r.haut = Math.max(r.haut, s.air); r.vmax = Math.max(r.vmax, s.v * 3.6); if (s.schuss > 0.9) r.schuss++; if (s.aspi > 0.3) r.aspi++; if (s.moi.ph === 'ski' && !g.tirBrut.on && s.moi.s > 45) r.loin = Math.max(r.loin, Math.abs(s.ecart)); r.serie = Math.max(r.serie, g.foulee.serie); pas(1); }
  touche('KeyW', false); touche('Space', false); const s = g.stade(); return { ...r, ph: s.moi.ph, t: s.moi.total, fautes: s.moi.fautes, place: s.classe, tours: s.moi.passages.length }; });
ok('la course se court au stick et au bouton : cinq tours, quatre tirs, quatre anneaux', m.ph === 'fini' && m.tours === 5 && m.tirs === 4 && m.anneau === 4 && m.fautes === 4 && m.t > 120 && m.t < 300, m);
ok('schuss, bosses et séries : 50 km/h passés, des sauts mesurés, la piste tenue', m.vmax > 50 && m.vmax < 75 && m.sauts >= 4 && m.haut < 1.8 && m.schuss > 120 && m.serie === 8 && m.loin < 5.5, m);
const f = await p.evaluate(() => { const g = window.__game; pas(60 * 110); film(20); const s = g.stade(), L = [...document.querySelectorAll('.cr-liste li')].length; return { finis: s.rivaux.filter(r => r.ph === 'fini').length, temps: s.rivaux.map(r => +r.total.toFixed(1)), lignes: L, record: s.records.groupe }; });
ok('les sept autres finissent, le tableau les montre, la place est gardée', f.finis === 7 && f.lignes === 8 && f.temps.every(t => t > 155 && t < 320) && f.record?.place === m.place, f); await img('3-arrivee');

// budgets : un tour de chaque piste, vu par la caméra du jeu
for (const k of [0, 1, 2]) {
  const c = await p.evaluate(k => { const g = window.__game, R = g.renderer.info, a = R.programs.length; let appels = 0, tris = 0; g.lancerStade(k); pas(310); touche('KeyW', true); for (let i = 0; i < 60 * 60; i++) { const s = skier(0); if (s.moi.tour > 0) break; pas(1); if (i % 40 === 0) { g.render(true); if (R.render.calls > appels) appels = R.render.calls; if (R.render.triangles > tris) tris = R.render.triangles; } } touche('KeyW', false); touche('Space', false); return { appels, tris, progs: R.programs.length - a, tour: g.stade().moi.tour }; }, k);
  ok(`piste ${k} : un tour sous 140 appels et 350 000 triangles, aucun programme lié`, c.tour === 1 && c.appels <= 140 && c.tris <= 350000 && c.progs === 0, c); await img(`4-piste${k}`);
}
const q = await p.evaluate(() => { const g = window.__game; document.getElementById('abandon').click(); film(10); return { ph: g.stade().moi.ph, corps: g.stade().corps, parc: g.trott?.().trotts.filter(t => t.genre > 0 && t.genre < 5 && !t.absente).length ?? 0 }; });
ok('QUITTER rend les patineurs à la place ; aucun engin du parc dans la neige', q.ph === 'non' && q.corps === 0 && q.parc === 0, q);

// patinage de vitesse sur la patinoire de la place : départ, quatre tours au stick et au bouton, classement, budgets ; les scooters garés sont pris dans la glace
const v = await p.evaluate(() => { const g = window.__game, R = g.renderer.info, a = R.programs.length; let appels = 0, tris = 0, vmax = 0, loin = 0, aspi = 0; g.chausser(1); g.setWalker({ x: 15, y: -6, vx: 0, vy: 0, h: 1.3 }, 1.3); film(10); const offre = getComputedStyle(document.getElementById('vitesse')).display !== 'none';
  document.getElementById('vitesse').click(); film(60); const n = g.stade().rivaux.length, equip = g.glisse().equip; pas(250); touche('KeyW', true); for (let i = 0; i < 60 * 100; i++) { const s = skier(0); if (s.moi.ph === 'fini') break; pas(1); vmax = Math.max(vmax, s.v * 3.6); loin = Math.max(loin, Math.abs(s.ecart)); if (s.aspi > 0.3) aspi++; if (i % 60 === 0) { g.render(true); appels = Math.max(appels, R.render.calls); tris = Math.max(tris, R.render.triangles); } }
  touche('KeyW', false); touche('Space', false); pas(240); film(10); const s = g.stade(); return { offre, n, equip, ph: s.moi.ph, t: s.moi.total, tours: s.moi.passages.length, vmax, loin, aspi, appels, tris, progs: R.programs.length - a, lignes: document.querySelectorAll('.cr-liste li').length }; });
ok('patinage de vitesse : offert sur la glace, cinq au départ, quatre tours tenus dans le couloir, classement, budgets', v.offre && v.n === 4 && v.equip === 1 && v.ph === 'fini' && v.tours === 4 && v.t > 40 && v.t < 75 && v.vmax > 38 && v.vmax < 60 && v.loin < 2.5 && v.lignes === 5 && v.appels <= 140 && v.tris <= 350000 && v.progs === 0, v); await img('5-vitesse');
await p.evaluate(() => { document.querySelector('.cr-boutons button:last-child')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); document.getElementById('abandon').click(); film(10); });

// scooter des neiges : 50 km/h suffisent pour la double boucle
await p.evaluate(() => { const g = window.__game, c = g.cars[7]; g.chausser(0); g.setWalker({ x: c.x - Math.sin(c.h) * 1.2, y: c.y + Math.cos(c.h) * 1.2, vx: 0, vy: 0, h: 0 }, 0); film(10); g.enter(); });
await p.waitForTimeout(400);
const sc = await p.evaluate(() => { const g = window.__game; film(6); const va = v => { g.setCar(7, { x: 94.1, y: -86, h: Math.PI / 2, vf: v, vx: 0, vy: v, r: 0 }); let haut = 0, dedans = false, dit = ''; for (let i = 0; i < 60 * 14; i++) { pas(1); if (i % 6 === 0) g.render(true); const t = g.tour(7); if (i === 12) dit = document.getElementById('boucle')?.textContent ?? ''; if (t.dedans) { dedans = true; haut = Math.max(haut, t.z); } else if (dedans) break; } return { dedans, haut, y: g.cars[7].y, dit }; };
  touche('KeyW', false); const lent = va(8); touche('KeyW', true); const vite = va(13.9); touche('KeyW', false); return { mode: g.mode(), lent, vite }; });
ok('scooter : le panneau prévient, la double boucle passe à 50 km/h', sc.mode === 'car' && sc.lent.dit.includes('50 km/h') && sc.vite.dedans && sc.vite.haut > 14 && sc.vite.y > -48, sc);

ok('aucune erreur de page', errs.length === 0, errs.slice(0, 3));
console.log(bad ? `${bad} échec(s)` : 'tout est bon'); await b.close(); process.exit(bad ? 1 : 0);
