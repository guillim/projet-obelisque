// Nuit de fête (règles : shared/playa.ts) : les éléphants courent, crachent du feu, bousculent qui se trouve devant et arrêtent une voiture ;
// le feu d'artifice éclaire le ciel ; rien de tout cela de jour. Usage : node test/playa.mjs → ../qa/playa-*.jpg ; environ trente secondes.
import { lancer } from './navigateur.mjs';
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const img = n => p.screenshot({ path: `../qa/playa-${n}.jpg`, type: 'jpeg', quality: 88 });
await p.evaluate(() => { const g = window.__game; let t = performance.now(); g.npcCalm(true); g.ai.forEach((a, k) => { a.gone = 1e9; a.st.x = 5000 + k * 40; a.st.y = 5000; }); g.renderer.setPixelRatio(0.5);
  // comme en jeu : un pas, une image ; l'horloge de la nuit avance avec les images
  window.film = (n, f) => { for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); g.render(true); if (f && f(i)) return i; } return n; };
  // attendre un moment : l'horloge avance par dixièmes de seconde, un seul pas à chaque fois
  window.attendre = f => { g.renderer.setPixelRatio(0.1); for (let i = 0; i < 900; i++) { t += 100; g.clock(t); g.render(true); g.step(1); if (f()) break; } g.renderer.setPixelRatio(0.5); };
  window.net = async (v, f) => { g.renderer.setPixelRatio(2); if (v) g.shot(...v); else g.render(true); }; window.flou = () => g.renderer.setPixelRatio(0.5);
  /** Devant l'éléphant i, à d m (place où il sera). */
  window.devant = (i, d) => { const e = g.elephants()[i]; return { x: e.x + Math.cos(e.h) * d, y: e.y + Math.sin(e.h) * d, h: e.h }; }; });
ok('de jour : ni éléphant ni fusée', await p.evaluate(() => { film(3); return window.__game.elephants().length === 0; }));
const c = await p.evaluate(() => { const g = window.__game; g.basculerNuit(true); g.setWalker({ x: 28, y: 4, h: 0, vx: 0, vy: 0 }, 0); film(2); const a = g.elephants(); let feux = 0; film(150, () => { feux = Math.max(feux, g.elephants().filter(e => e.feu > 0.9).length); }); const z = g.elephants(); return { n: a.length, court: a.map((e, i) => +Math.hypot(e.x - z[i].x, e.y - z[i].y).toFixed(1)), feux }; });
ok('de nuit : quatre éléphants courent et crachent du feu', c.n === 4 && Math.max(...c.court) > 14 && c.feux >= 1, c);
// un éléphant de près, en pleine salve
await p.evaluate(() => { const g = window.__game; attendre(() => g.elephants()[0].feu > 0.95); film(20); const e = g.elephants()[0], a = e.h - 1.0, d = 8; net([e.x + 3 * Math.cos(e.h) + Math.cos(a) * d, 1.8, -(e.y + 3 * Math.sin(e.h) + Math.sin(a) * d), e.x + 2.5 * Math.cos(e.h), 2.3, -(e.y + 2.5 * Math.sin(e.h)), 58]); }); await img('1-elephant');
// à pied sur la piste, en ligne droite : bousculé, puis il se relève
const h = await p.evaluate(() => { flou(); const g = window.__game; attendre(() => { const e = g.elephants()[1]; return Math.abs(Math.abs(e.h % Math.PI) - Math.PI / 2) < 0.01 && Math.abs(e.y) < 6; }); const d = devant(1, 6); g.setWalker({ x: d.x + 0.3, y: d.y, h: d.h + Math.PI, vx: 0, vy: 0 }, d.h + Math.PI); let pire = 9;
  const k = film(120, () => g.meBody.down > 0); film(30, () => { for (const e of g.elephants()) pire = Math.min(pire, Math.hypot(g.walker.x - e.x, g.walker.y - e.y)); }); return { k, tombe: g.meBody.down > 0, pire: +pire.toFixed(2) }; });
await p.evaluate(() => net()); await img('2-bouscule'); ok('à pied devant lui : bousculé, jamais traversé', h.tombe && h.k < 90 && h.pire > 1, h);
ok('on se relève', await p.evaluate(() => { flou(); const g = window.__game; g.setWalker({ x: 28, y: 4, vx: 0, vy: 0 }); film(420); return g.meBody.down <= 0 && g.meBody.tilt < 0.3; }));
// un promeneur sur leur route, debout puis couché, et moi pris dans un geste à deux : mêmes règles que pour moi seul (relecture du 23 déc.)
await p.evaluate(() => { const g = window.__game;
  window.droit = () => attendre(() => { const e = g.elephants()[1]; return Math.abs(Math.abs(e.h % Math.PI) - Math.PI / 2) < 0.01 && Math.abs(e.y) < 6; });
  // plus grand enfoncement (m) du corps, trois cercles de 0,27 m le long de son axe, dans les deux cercles de chaque bête
  window.dedans = q => { let m = -9; const k = Math.sin(q.tilt) * (q.av ? -1 : 1); for (const e of g.elephants()) for (const s of [-1, 1]) for (const a of [-0.55, 0.05, 0.65]) m = Math.max(m, e.r + 0.27 - Math.hypot(q.st.x + Math.cos(q.st.h) * k * a - e.x - Math.cos(e.h) * e.r * s, q.st.y + Math.sin(q.st.h) * k * a - e.y - Math.sin(e.h) * e.r * s)); return m; }; });
const pd = await p.evaluate(() => { flou(); const g = window.__game, q = g.peds[3], o = {}; g.setWalker({ x: 20, y: 40, vx: 0, vy: 0 });
  for (const [nom, couche] of [['debout', false], ['couche', true]]) { droit(); const d = devant(1, couche ? 6 : 3.1); Object.assign(q.st, { x: d.x + 0.3, y: d.y, h: d.h + 1.2, vx: 0, vy: 0 }); Object.assign(q, { down: couche ? 9 : 0, tilt: couche ? Math.PI / 2 : 0, z: 0, vz: 0, stag: 0, roue: false });
    let tombe = false, pire = -9; film(110, () => { tombe ||= q.down > 0; pire = Math.max(pire, dedans(q)); }); o[nom] = { tombe, pire: +pire.toFixed(2) }; } return o; });
ok('promeneur debout juste devant : renversé ; couché : poussé, jamais traversé', pd.debout.tombe && pd.debout.pire < 0.12 && pd.couche.pire < 0.12, pd);
// en voiture, arrêtée en travers de la piste
const v = await p.evaluate(async () => { const g = window.__game; g.setCar(0, { x: 28, y: 0, h: 0, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: 28, y: 2.3, vx: 0, vy: 0 }); film(2); g.enter(); await new Promise(r => setTimeout(r, 200)); film(2);
  attendre(() => { const e = g.elephants()[1]; return Math.abs(Math.abs(e.h % Math.PI) - Math.PI / 2) < 0.01 && Math.abs(e.y) < 6; }); const d = devant(1, 9); g.setCar(0, { x: d.x, y: d.y, h: 0, vx: 0, vy: 0, vf: 0 }); let pire = 9, vit = 0;
  film(110, () => { const q = g.cars[0]; vit = Math.max(vit, Math.hypot(q.vx, q.vy)); for (const e of g.elephants()) for (const s of [-1, 1]) pire = Math.min(pire, Math.hypot(q.x - e.x - Math.cos(e.h) * 1.25 * s, q.y - e.y - Math.sin(e.h) * 1.25 * s) - e.r); }); return { conduit: g.driving(), pire: +pire.toFixed(2), vit: +vit.toFixed(1) }; });
await p.evaluate(() => net()); await img('3-voiture'); ok('en voiture sur sa route : elle est poussée, jamais traversée ni lancée au loin', v.conduit === 0 && v.pire > 0.4 && v.vit > 2 && v.vit < 16, v);
// feu d'artifice : dans le ciel, vu de la place, au bouquet
const f = await p.evaluate(() => { flou(); const g = window.__game, H = () => g.nuit().horloge % 42; attendre(() => H() > 35.5 && H() < 36); const cv = document.querySelector('canvas'), gl = cv.getContext('webgl2'), geo = g.scene.getObjectByName('festival-feux'); let mieux = 0, vue = 0;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, lire = () => { g.shot(12, 2, 0, 12 + Math.cos(a) * 100, 30, Math.sin(a) * 100, 60); const n = cv.width * cv.height * 4, q = new Uint8Array(n); gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, q); return q; };
    const avec = lire(); geo.visible = false; const sans = lire(); geo.visible = true; let n = 0; for (let i = Math.floor(avec.length * 0.5 / 4) * 4; i < avec.length; i += 4) if (avec[i] + avec[i + 1] + avec[i + 2] - sans[i] - sans[i + 1] - sans[i + 2] > 90) n++; const part = n / (avec.length / 8) * 100; if (part > mieux) { mieux = part; vue = a; } }
  net([12, 2, 0, 12 + Math.cos(vue) * 100, 30, Math.sin(vue) * 100, 60]); return +mieux.toFixed(2); });
await img('4-artifice'); ok('le bouquet éclaire le ciel (part du haut de l’image qui change nettement)', f > 1.5, f);
ok('retour de jour : plus rien', await p.evaluate(() => { flou(); const g = window.__game; g.basculerNuit(false); film(3); return g.elephants().length === 0 && !g.scene.getObjectByName('festival-feux').visible; }));
ok('aucune erreur de page', errs.length === 0, errs);
await b.close(); process.exit(bad ? 1 : 0);
