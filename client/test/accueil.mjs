// Écran d'accueil (T35), iPhone en paysage (844 × 390, encoches simulées) : deux boutons, JOUER (solo, aucune connexion) et SE CONNECTER
// (pseudo tapé, validé, puis connexion). Ici aucun serveur de jeu ne répond : un petit serveur HTTP sert la page seule et, selon le cas,
// coupe la demande de WebSocket tout de suite ou la laisse sans réponse. On vérifie le message, le retour, le solo, le clavier (émulé par
// visualViewport : le vrai clavier d'iOS ne s'émule pas). Le parcours avec un vrai serveur est dans test/multi.mjs.
// Images : qa/accueil-1-accueil.jpg, -2-pseudo.jpg, -3-refus.jpg, -4-clavier.jpg, -5-connexion.jpg, -6-echec.jpg
import { chromium } from 'playwright';
import http from 'node:http';
import { readFileSync } from 'node:fs';
const html = readFileSync(process.cwd() + '/dist/index.html');
let hang = false, upgrades = 0; const held = [];
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(html); });
srv.on('upgrade', (q, sock) => { upgrades++; if (hang) held.push(sock); else sock.destroy(); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const URL = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errs = []; let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SAFE = ':root{--sl:47px!important;--sr:47px!important;--sb:21px!important}';
const page = async (hash = '') => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.ws = 0; p.on('websocket', () => p.ws++); await p.goto(URL + hash); await p.addStyleTag({ content: SAFE }); return p; };
// Éléments visibles de l'accueil : rectangle, et le point central reçoit-il le toucher ?
const boxes = (p, top = 0, bottom = 390) => p.evaluate(([top, bottom]) => [...document.querySelectorAll('#start h1, #start li, #start button, #start input, #start .msg, #start .tag, #start label')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => {
  const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { id: e.id || e.tagName, x0: Math.round(r.left), x1: Math.round(r.right), y0: Math.round(r.top), y1: Math.round(r.bottom), hit: !!h && (h === e || e.contains(h)), inside: r.left >= 47 && r.right <= 844 - 47 && r.top >= top && r.bottom <= bottom - (bottom === 390 ? 21 : 0) };
}), [top, bottom]);
const step = p => p.evaluate(() => document.getElementById('start').dataset.step);
const shown = p => p.evaluate(() => getComputedStyle(document.getElementById('start')).display !== 'none');
const shot = (p, n, clip) => p.screenshot({ path: `../qa/accueil-${n}.jpg`, type: 'jpeg', quality: 82, ...(clip ? { clip } : {}) });

// 1. Page réelle (sans #test) : l'accueil tel que le joueur le voit
const P = await page(); await P.waitForSelector('#go', { state: 'visible' }); await sleep(300);
{ const bx = await boxes(P), go = bx.find(e => e.id === 'go'), co = bx.find(e => e.id === 'connect');
  check('accueil : deux boutons JOUER et SE CONNECTER, grands (≥ 60 px de haut, ≥ 200 px de large), touchables', !!go && !!co && [go, co].every(e => e.hit && e.y1 - e.y0 >= 60 && e.x1 - e.x0 >= 200) && bx.filter(e => e.id === 'go' || e.id === 'connect' || e.id === 'BUTTON' || /^(solo|annuler|retour|reroll|valider)$/.test(e.id)).length === 2, JSON.stringify([go, co]));
  check('accueil : aucun champ de pseudo à ce stade, tout tient dans l\'écran hors encoches', !bx.some(e => e.id === 'pseudo') && bx.every(e => e.inside), JSON.stringify(bx.filter(e => !e.inside)));
  const t = await P.evaluate(() => ({ go: document.getElementById('go').textContent, co: document.getElementById('connect').textContent, tag: document.querySelector('#start .tag').textContent, h1: document.querySelector('#start h1').textContent }));
  check('accueil : titre, libellés, crédit OpenStreetMap et Ville de Paris', t.h1 === 'PROJET OBÉLISQUE' && t.go.startsWith('JOUER') && t.co.startsWith('SE CONNECTER') && t.tag.includes('© les contributeurs d\'OpenStreetMap') && t.tag.includes('Ville de Paris (Licence Ouverte)'), JSON.stringify(t)); }
await shot(P, '1-accueil');
// 2. JOUER : la partie commence, aucune demande de WebSocket
await P.tap('#go'); await sleep(2500);
check('JOUER : la partie commence tout de suite, aucune tentative de connexion (0 WebSocket)', !(await shown(P)) && P.ws === 0 && upgrades === 0, `ws ${P.ws}, demandes reçues ${upgrades}`);
await P.close();

// 3. SE CONNECTER (mode test pour lire l'état du jeu ; l'accueil, caché dans ce mode, est affiché)
const Q = await page('#test'); await Q.waitForFunction(() => window.__game); await Q.evaluate(() => { document.getElementById('start').style.display = 'flex'; });
await Q.tap('#connect');
{ const bx = await boxes(Q), a = await Q.evaluate(() => { const i = document.getElementById('pseudo'); return { v: i.value, fs: parseFloat(getComputedStyle(i).fontSize), max: i.maxLength, hint: i.enterKeyHint, ac: i.getAttribute('autocorrect'), sp: i.spellcheck, cap: i.getAttribute('autocapitalize'), us: getComputedStyle(i).userSelect, focus: document.activeElement === i }; });
  check('pseudo : champ prérempli par une suggestion valable, ↻ et REJOINDRE touchables, tout dans l\'écran', await step(Q) === 'pseudo' && /^\p{L}+ \p{L}+$/u.test(a.v) && a.v.length <= 16 && ['pseudo', 'reroll', 'valider', 'retour'].every(id => { const e = bx.find(q => q.id === id); return e && e.hit && e.inside && e.y1 - e.y0 >= 44; }) && bx.every(e => e.inside), JSON.stringify({ a, out: bx.filter(e => !e.inside) }));
  check('pseudo : champ réglé pour iOS (police ≥ 16 px, 16 caractères, touche « aller », sans correction ni majuscule automatiques, texte sélectionnable)', a.fs >= 16 && a.max === 16 && a.hint === 'go' && a.ac === 'off' && a.sp === false && a.cap === 'off' && a.us === 'text', JSON.stringify(a));
  await shot(Q, '2-pseudo');
  await Q.tap('#reroll'); const v2 = await Q.evaluate(() => document.getElementById('pseudo').value);
  check('pseudo : ↻ propose un autre nom valable', v2 !== a.v && /^\p{L}+ \p{L}+$/u.test(v2) && v2.length <= 16, `${a.v} → ${v2}`); }
// 4. Pseudos refusés : message, on reste sur l'étape, rien ne part
{ const out = [];
  for (const bad of ['a', '<b>Zoé</b>', 'Zoé 😀', '   ']) { await Q.fill('#pseudo', bad); await Q.tap('#valider'); await sleep(150); out.push({ bad, msg: await Q.evaluate(() => document.getElementById('pseudoMsg').textContent), step: await step(Q) }); if (bad === '<b>Zoé</b>') await shot(Q, '3-refus'); }
  check('pseudo non valable : refusé avec un message, on reste sur l\'étape, aucune connexion', out.every(o => o.step === 'pseudo') && /au moins 2/.test(out[0].msg) && /refusé/.test(out[1].msg) && /refusé/.test(out[2].msg) && /au moins 2/.test(out[3].msg) && Q.ws === 0 && await shown(Q), JSON.stringify(out));
  await Q.fill('#pseudo', 'Zo'); await Q.evaluate(() => document.getElementById('pseudo').dispatchEvent(new Event('input')));
  check('pseudo : le message s\'efface dès qu\'on retape, et rien ne s\'affiche en HTML (texte seulement)', await Q.evaluate(() => document.getElementById('pseudoMsg').textContent === '' && document.querySelectorAll('#start b').length === 3 && !document.querySelector('#start .msg *'))); }
// 5. Clavier (émulé : zone visible réduite à 170 px de haut, décalée de 12 px) : champ, ↻, REJOINDRE et message restent visibles
{ await Q.evaluate(() => { const vv = window.visualViewport; window.__vv = { h: 170, t: 12 }; Object.defineProperty(vv, 'height', { configurable: true, get: () => window.__vv ? window.__vv.h : window.innerHeight }); Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => window.__vv ? window.__vv.t : 0 }); document.getElementById('pseudo').focus(); vv.dispatchEvent(new Event('resize')); });
  await Q.fill('#pseudo', '!'); await Q.evaluate(() => document.getElementById('pseudoForm').requestSubmit()); await sleep(100);
  const bx = await boxes(Q, 12, 182), need = ['pseudo', 'reroll', 'valider', 'pseudoMsg'].map(id => bx.find(e => e.id === id));
  check('clavier ouvert (émulé, 170 px visibles) : champ, ↻, REJOINDRE et message tiennent dans la zone visible', need.every(e => e && e.y0 >= 12 && e.y1 <= 182 && e.x0 >= 47 && e.x1 <= 797) && need.slice(0, 3).every(e => e.hit), JSON.stringify(need));
  await shot(Q, '4-clavier', { x: 0, y: 0, width: 844, height: 194 });
  await Q.evaluate(() => { window.__vv = null; window.visualViewport.dispatchEvent(new Event('resize')); });
  const back = await boxes(Q); check('clavier refermé : l\'étape reprend toute la hauteur (titre et retour revenus)', back.some(e => e.id === 'H1') && back.some(e => e.id === 'retour') && back.every(e => e.inside), JSON.stringify(back.filter(e => !e.inside))); }
// 6. Aucun serveur : la demande est coupée tout de suite → message en quelques secondes, JOUER EN SOLO et RETOUR
await Q.fill('#pseudo', "  Zoé   d'Été-2 "); let t0 = Date.now(); await Q.press('#pseudo', 'Enter'); await sleep(120);
{ const s0 = { step: await step(Q), msg: await Q.evaluate(() => document.getElementById('lienMsg').textContent), solo: await Q.isVisible('#solo'), ann: await Q.isVisible('#annuler') };
  await shot(Q, '5-connexion');
  await Q.waitForFunction(() => document.getElementById('start').classList.contains('echec'), null, { timeout: 9000 }).catch(() => {}); const dt = Date.now() - t0;
  const s1 = { msg: await Q.evaluate(() => document.getElementById('lienMsg').textContent), solo: await Q.isVisible('#solo'), ann: await Q.isVisible('#annuler'), shown: await shown(Q), saved: await Q.evaluate(() => localStorage.getItem('obelisque.name')), on: await Q.evaluate(() => window.__game.net.online) };
  const bx = await boxes(Q);
  check('Entrée valide le pseudo nettoyé ; « Connexion… » avec un RETOUR tout de suite', s0.step === 'lien' && s0.msg === 'Connexion…' && !s0.solo && s0.ann && s1.saved === "Zoé d'Été-2", JSON.stringify({ s0, saved: s1.saved }));
  check('serveur absent : message clair en moins de 6 s, JOUER EN SOLO et RETOUR proposés, touchables, dans l\'écran', /Aucun serveur ne répond/.test(s1.msg) && dt < 6000 && s1.solo && s1.ann && s1.shown && !s1.on && Q.ws >= 1 && bx.every(e => e.inside) && ['solo', 'annuler'].every(id => bx.find(e => e.id === id)?.hit), JSON.stringify({ dt, ws: Q.ws, s1, out: bx.filter(e => !e.inside) }));
  await shot(Q, '6-echec'); }
// 7. RETOUR : le pseudo est gardé ; serveur muet (demande laissée sans réponse) : le délai de 5 s donne le même message
await Q.tap('#annuler');
check('RETOUR : retour au pseudo, valeur gardée', await step(Q) === 'pseudo' && await Q.evaluate(() => document.getElementById('pseudo').value) === "Zoé d'Été-2");
hang = true; t0 = Date.now(); await Q.tap('#valider');
await sleep(2500); const mid = { echec: await Q.evaluate(() => document.getElementById('start').classList.contains('echec')), msg: await Q.evaluate(() => document.getElementById('lienMsg').textContent) };
await Q.waitForFunction(() => document.getElementById('start').classList.contains('echec'), null, { timeout: 9000 }).catch(() => {});
{ const dt = Date.now() - t0; check('serveur muet : « Connexion… » puis le même message au bout de 5 s (± 0,6 s), jamais d\'attente sans fin', !mid.echec && mid.msg === 'Connexion…' && dt > 4700 && dt < 5600 && /Aucun serveur ne répond/.test(await Q.evaluate(() => document.getElementById('lienMsg').textContent)), JSON.stringify({ dt, mid })); }
// 8. JOUER EN SOLO après l'échec : la partie tourne hors ligne, plus aucune tentative ensuite
{ const ws0 = Q.ws, up0 = upgrades; await Q.tap('#solo');
  const r = await Q.evaluate(() => { const g = window.__game, x0 = g.walker.x, y0 = g.walker.y; for (let i = 0; i < 60; i++) { g.walker.vx = 3; g.run(1); } g.render(); return { d: Math.hypot(g.walker.x - x0, g.walker.y - y0), on: g.net.online, mode: g.mode() }; });
  hang = false; await sleep(3500);
  check('JOUER EN SOLO après l\'échec : l\'accueil se ferme, on marche hors ligne, plus aucune tentative de connexion', !(await shown(Q)) && r.d > 1 && !r.on && r.mode === 'foot' && Q.ws === ws0 && upgrades === up0, JSON.stringify({ r, ws: [ws0, Q.ws], up: [up0, upgrades] })); }
// 9. Au retour sur la page, le dernier pseudo est proposé
await Q.reload(); await Q.waitForFunction(() => window.__game);
check('le dernier pseudo validé est proposé à la visite suivante', await Q.evaluate(() => document.getElementById('pseudo').value) === "Zoé d'Été-2" && await step(Q) === 'accueil');
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); for (const s of held) s.destroy(); srv.close(); process.exit(fail ? 1 : 0);
