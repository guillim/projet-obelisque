// Écran d'accueil (T35), iPhone en paysage (844 × 390, encoches simulées) : deux boutons, JOUER (solo, aucune connexion) et SE CONNECTER
// (pseudo tapé, validé, puis connexion). Ici aucun serveur de jeu ne répond : un petit serveur HTTP sert la page seule et, selon le cas,
// coupe la demande de WebSocket tout de suite ou la laisse sans réponse. On vérifie le message, le retour, le solo, le clavier (émulé par
// visualViewport : le vrai clavier d'iOS ne s'émule pas). Le parcours avec un vrai serveur est dans test/multi.mjs.
// Revue T35 : vraies touches (espace, flèches), champ vide avec suggestion en filigrane, frappe jamais bloquée en silence, petites tailles
// d'écran (jusqu'à 568 × 320), étape du pseudo en haut de l'écran sans l'aide de visualViewport, connexion vraiment fermée après l'échec.
// Images : qa/accueil-1-accueil.jpg, -2-pseudo.jpg, -3-refus.jpg, -4-clavier.jpg, -5-connexion.jpg, -6-echec.jpg, -7-568-accueil.jpg, -8-568-pseudo.jpg, -9-568-echec.jpg
import { lancer } from './navigateur.mjs';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
// T63 : scène du banc chaud (test/chaud.mjs) ou script autonome. ctx : contexte du navigateur (844 × 390, tactile) ;
// init : crochet posé avant les scripts de la page JOUER, qui est alors chargée en « #boucle » (vraie boucle et window.__game) ;
// suite(P) : appelée sur cette page une fois la partie partie, avant sa fermeture ; garder : la page #test reste ouverte et est rendue.
export async function accueil({ ctx, check, vues = true, init = null, suite = null, garder = false }) {
  const html = readFileSync(process.cwd() + '/dist/index.html');
  let hang = false, upgrades = 0; const held = [];
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(html); });
  // 'end' : le joueur a fermé sa demande (http.Server garde sinon la moitié de la connexion ouverte) ; resume : pour que la fin soit lue
  srv.on('upgrade', (q, sock) => { upgrades++; sock.on('error', () => {}); sock.on('end', () => sock.destroy()); sock.resume(); if (hang) held.push(sock); else sock.destroy(); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const URL = `http://127.0.0.1:${srv.address().port}/`;
  const errs = [];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Taille d'écran et encoches simulées (iPhone à encoche : 47 px de chaque côté, 21 px en bas ; iPhone SE : aucune)
  let W = 844, H = 390, SL = 47, SB = 21;
  const safeCss = () => `:root{--sl:${SL}px!important;--sr:${SL}px!important;--sb:${SB}px!important}`;
  const page = async (hash = '') => { const p = await ctx.newPage(); if (init) await p.addInitScript(init.f, init.arg); p.on('pageerror', e => errs.push(String(e))); p.ws = 0; p.on('websocket', () => p.ws++); await p.goto(URL + hash); await p.addStyleTag({ content: safeCss() }); await p.evaluate(() => { document.head.lastElementChild.id = 'safeT'; }); return p; };
  const resize = async (p, w, h, sl, sb) => { W = w; H = h; SL = sl; SB = sb; await p.setViewportSize({ width: w, height: h }); await p.evaluate(c => { document.getElementById('safeT').textContent = c; }, safeCss()); await sleep(120); };
  // Éléments visibles de l'accueil : rectangle, et le point central reçoit-il le toucher ?
  const boxes = (p, top = 0, bottom = H) => p.evaluate(([top, bottom, W, H, SL, SB]) => [...document.querySelectorAll('#start h1, #start li, #start button, #start input, #start .msg, #start .tag, #start label')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => {
    const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { id: e.id || e.tagName, x0: Math.round(r.left), x1: Math.round(r.right), y0: Math.round(r.top), y1: Math.round(r.bottom), hit: !!h && (h === e || e.contains(h)), inside: r.left >= SL && r.right <= W - SL && r.top >= top && r.bottom <= bottom - (bottom === H ? SB : 0) };
  }), [top, bottom, W, H, SL, SB]);
  const step = p => p.evaluate(() => document.getElementById('start').dataset.step);
  const shown = p => p.evaluate(() => getComputedStyle(document.getElementById('start')).display !== 'none');
  const shot = (p, n, clip) => !vues ? null : p.screenshot({ path: `../qa/accueil-${n}.jpg`, type: 'jpeg', quality: 82, ...(clip ? { clip } : {}) });

  // 1. Page réelle (sans #test) : l'accueil tel que le joueur le voit
  const P = await page(init ? '#boucle' : ''); await P.waitForSelector('#go', { state: 'visible' });
  // T94 : l'écran de chargement s'efface en 0,35 s sur l'accueil, puis est retiré : les mesures et la capture attendent ce retrait
  await P.waitForFunction(() => getComputedStyle(document.getElementById('charge')).display === 'none'); await sleep(300);
  { const bx = await boxes(P), go = bx.find(e => e.id === 'go'), co = bx.find(e => e.id === 'connect');
    check('accueil : deux boutons JOUER et SE CONNECTER, très grands (≥ 90 px de haut, ≥ 230 px de large), touchables', !!go && !!co && [go, co].every(e => e.hit && e.y1 - e.y0 >= 90 && e.x1 - e.x0 >= 230) && bx.filter(e => e.id === 'go' || e.id === 'connect' || e.id === 'BUTTON' || /^(solo|annuler|retour|reroll|valider)$/.test(e.id)).length === 2, JSON.stringify([go, co]));
    check('accueil : aucun champ de pseudo à ce stade, tout tient dans l\'écran hors encoches', !bx.some(e => e.id === 'pseudo') && bx.every(e => e.inside), JSON.stringify(bx.filter(e => !e.inside)));
    const t = await P.evaluate(() => ({ go: document.getElementById('go').textContent, co: document.getElementById('connect').textContent, tag: document.querySelector('#start .tag').textContent, h1: document.querySelector('#start h1').textContent, how: document.querySelectorAll('#start .how').length }));
    check('accueil : titre, libellés, crédit OpenStreetMap et Ville de Paris', t.h1 === 'PROJET OBÉLISQUE' && t.go.startsWith('JOUER') && t.co.startsWith('SE CONNECTER') && t.tag.includes('© les contributeurs d\'OpenStreetMap') && t.tag.includes('Guillaume Lancrenon') && !/prototype/i.test(t.tag) && t.how === 0 && t.tag.includes('Ville de Paris, opendata.paris.fr (licence ODbL)'), JSON.stringify(t)); }
  await shot(P, '1-accueil');
  // 2. JOUER : la partie commence, aucune demande de WebSocket
  // T34 : si la place n'est pas encore chargée (préchauffage), le toucher montre l'indicateur de chargement et la partie commence dès que c'est prêt
  // les deux états sont notés dans la tâche du toucher (écouteur posé après celui du jeu) : lus en deux allers-retours, le jeu pouvait
  // devenir prêt entre les deux et n'offrir ni « parti » ni « indicateur » (T82)
  await P.evaluate(() => document.getElementById('go').addEventListener('click', () => { const e = document.getElementById('charge');
    window.__tot = { parti: getComputedStyle(document.getElementById('start')).display === 'none', indicateur: !!e && getComputedStyle(e).display !== 'none' }; }, { once: true }));
  await P.tap('#go'); await P.waitForFunction(() => window.__tot); const tot = await P.evaluate(() => window.__tot);
  await P.waitForFunction(() => getComputedStyle(document.getElementById('start')).display === 'none', null, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  check('JOUER : la partie commence tout de suite, ou derrière l\'indicateur de chargement si la place n\'est pas prête ; aucune tentative de connexion (0 WebSocket)', (tot.parti || tot.indicateur) && !(await shown(P)) && P.ws === 0 && upgrades === 0, `au toucher ${JSON.stringify(tot)}, ws ${P.ws}, demandes reçues ${upgrades}`);
  if (suite) await suite(P); await P.close();

  // 3. SE CONNECTER (mode test pour lire l'état du jeu ; l'accueil, caché dans ce mode, est affiché)
  const Q = await page('#test'); await Q.waitForFunction(() => window.__game); await Q.evaluate(() => { document.getElementById('start').style.display = 'flex'; });
  await Q.tap('#connect');
  const fld = (p = Q) => p.evaluate(() => { const i = document.getElementById('pseudo'); return { v: i.value, ph: i.placeholder, msg: document.getElementById('pseudoMsg').textContent, focus: document.activeElement === i, sel: [i.selectionStart, i.selectionEnd] }; });
  { const bx = await boxes(Q), a = await Q.evaluate(() => { const i = document.getElementById('pseudo'); return { v: i.value, ph: i.placeholder, phOp: parseFloat(getComputedStyle(i, '::placeholder').opacity), fs: parseFloat(getComputedStyle(i).fontSize), max: i.maxLength, hint: i.enterKeyHint, ac: i.getAttribute('autocorrect'), sp: i.spellcheck, cap: i.getAttribute('autocapitalize'), us: getComputedStyle(i).userSelect }; });
    check('pseudo : champ vide, suggestion valable en filigrane (placeholder), ↻ et REJOINDRE touchables, tout dans l\'écran', await step(Q) === 'pseudo' && a.v === '' && /^\p{L}+ \p{L}+$/u.test(a.ph) && a.ph.length <= 16 && a.phOp > 0.3 && a.phOp < 0.7 && ['pseudo', 'reroll', 'valider', 'retour'].every(id => { const e = bx.find(q => q.id === id); return e && e.hit && e.inside && e.y1 - e.y0 >= 44; }) && bx.every(e => e.inside), JSON.stringify({ a, out: bx.filter(e => !e.inside) }));
    check('pseudo : champ réglé pour iOS (police ≥ 16 px, maxlength large : 40, la règle des 16 est dans le nettoyage ; touche « aller », sans correction ni majuscule automatiques, texte sélectionnable)', a.fs >= 16 && a.max === 40 && a.hint === 'go' && a.ac === 'off' && a.sp === false && a.cap === 'off' && a.us === 'text', JSON.stringify(a));
    await shot(Q, '2-pseudo');
    // ↻ touché pendant la saisie : le champ garde la main (le clavier resterait ouvert), le texte tapé est effacé, une autre suggestion paraît
    await Q.tap('#pseudo'); await Q.keyboard.type('abc'); const f0 = await fld(); await Q.tap('#reroll'); const f1 = await fld();
    check('pseudo : ↻ propose un autre nom valable en filigrane, vide le champ, et le champ garde la main', f0.focus && f0.v === 'abc' && f1.focus && f1.v === '' && f1.ph !== a.ph && /^\p{L}+ \p{L}+$/u.test(f1.ph) && f1.ph.length <= 16, JSON.stringify({ ph0: a.ph, f0, f1 })); }
  // 3b. Vraies touches (revue, constat 1) : l'espace et les flèches arrivent dans le champ, et ne comptent pas comme touches du jeu
  { await Q.tap('#pseudo'); await Q.keyboard.type('Jean Luc'); const t1 = await fld();
    for (let i = 0; i < 3; i++) await Q.keyboard.press('ArrowLeft'); await Q.keyboard.type('X'); const t2 = await fld();
    await Q.keyboard.down('Space'); const held = await Q.evaluate(() => window.__game.keys()); await Q.keyboard.up('Space');
    check('pseudo tapé par de vraies touches : « Jean Luc » (espace compris), la flèche gauche déplace le curseur, rien n\'entre dans les touches du jeu', t1.v === 'Jean Luc' && t2.v === 'Jean XLuc' && held.length === 0, JSON.stringify({ t1: t1.v, t2: t2.v, held }));
    // hors d'un champ, l'espace reste une touche du jeu (annulée : la page ne défile pas)
    await Q.evaluate(() => document.getElementById('pseudo').blur()); await Q.keyboard.down('Space'); const out = await Q.evaluate(() => window.__game.keys()); await Q.keyboard.up('Space');
    check('hors du champ : l\'espace reste une touche du jeu', out.length === 1 && out[0] === 'Space', JSON.stringify(out)); }
  // 3c. Frappe jamais bloquée en silence (constat 2) : après un pseudo de 16 caractères, curseur en fin, la touche passe et la limite est dite
  { await Q.fill('#pseudo', 'Sardine Curieuse'); await Q.tap('#pseudo'); await Q.evaluate(() => document.getElementById('pseudo').setSelectionRange(16, 16));
    await Q.keyboard.type('7'); const l1 = await fld(); await Q.tap('#valider'); await sleep(150); const l2 = { ...(await fld()), step: await step(Q) };
    if (l2.step !== 'pseudo') { await Q.tap('#annuler'); await sleep(1600); }   // (ne doit pas arriver : le pseudo trop long est parti)
    await Q.tap('#pseudo'); await Q.evaluate(() => document.getElementById('pseudo').setSelectionRange(17, 17)); await Q.keyboard.press('Backspace'); const l3 = await fld();
    check('pseudo de 16 caractères sans sélection : la 17e touche passe, « Trop long : 16 caractères au plus. » s\'affiche, REJOINDRE refuse, effacer une lettre retire le message', l1.v === 'Sardine Curieuse7' && l1.msg === 'Trop long : 16 caractères au plus.' && l2.step === 'pseudo' && l2.msg === l1.msg && l3.v === 'Sardine Curieuse' && l3.msg === '' && Q.ws === 0, JSON.stringify({ l1, l2, l3 })); }
  // 4. Pseudos refusés : message, on reste sur l'étape, rien ne part
  { const out = [];
    for (const bad of ['a', '<b>Zoé</b>', 'Zoé 😀', '\u3164\u3164']) { await Q.fill('#pseudo', bad); await Q.tap('#valider'); await sleep(150); out.push({ bad, msg: await Q.evaluate(() => document.getElementById('pseudoMsg').textContent), step: await step(Q) }); if (bad === '<b>Zoé</b>') await shot(Q, '3-refus'); }
    check('pseudo non valable (trop court, balise, émoji, lettres invisibles) : refusé avec un message, on reste sur l\'étape, aucune connexion', out.every(o => o.step === 'pseudo') && /au moins 2/.test(out[0].msg) && /refusé/.test(out[1].msg) && /refusé/.test(out[2].msg) && /refusé/.test(out[3].msg) && Q.ws === 0 && await shown(Q), JSON.stringify(out));
    await Q.fill('#pseudo', 'Zo');
    check('pseudo : le message s\'efface dès qu\'on retape, et rien ne s\'affiche en HTML (texte seulement)', await Q.evaluate(() => document.getElementById('pseudoMsg').textContent === '' && document.querySelectorAll('#start b').length === 0 && !document.querySelector('#start .msg *'))); }
  // 5. Clavier signalé par visualViewport (émulé : zone visible réduite à 170 px de haut, décalée de 12 px) : champ, ↻, REJOINDRE et message restent visibles
  { await Q.evaluate(() => { const vv = window.visualViewport; window.__vv = { h: 170, t: 12 }; Object.defineProperty(vv, 'height', { configurable: true, get: () => window.__vv ? window.__vv.h : window.innerHeight }); Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => window.__vv ? window.__vv.t : 0 }); document.getElementById('pseudo').focus(); vv.dispatchEvent(new Event('resize')); });
    await Q.fill('#pseudo', '!'); await Q.evaluate(() => document.getElementById('pseudoForm').requestSubmit()); await sleep(100);
    const bx = await boxes(Q, 12, 182), need = ['pseudo', 'reroll', 'valider', 'pseudoMsg'].map(id => bx.find(e => e.id === id));
    check('clavier ouvert (émulé, 170 px visibles, page décalée de 12 px) : champ, ↻, REJOINDRE et message tiennent dans la zone visible', need.every(e => e && e.y0 >= 12 && e.y1 <= 182 && e.x0 >= 47 && e.x1 <= 797) && need.slice(0, 3).every(e => e.hit), JSON.stringify(need));
    await shot(Q, '4-clavier', { x: 0, y: 0, width: 844, height: 194 });
    await Q.evaluate(() => { window.__vv = null; window.visualViewport.dispatchEvent(new Event('resize')); });
    const back = await boxes(Q); check('clavier refermé : le décalage est retiré, tout tient dans l\'écran, retour et crédit visibles', back.find(e => e.id === 'pseudo').y0 < need[0].y0 && back.some(e => e.id === 'retour') && back.some(e => e.id === 'DIV' && e.y1 > 300) && back.every(e => e.inside), JSON.stringify(back.filter(e => !e.inside))); }
  // 5b. Champ vide validé : la suggestion en filigrane devient le pseudo (aucune sélection, aucune frappe nécessaire)
  { await Q.fill('#pseudo', '  '); const ph = (await fld()).ph; await Q.tap('#valider'); await sleep(120);
    const r = { step: await step(Q), saved: await Q.evaluate(() => localStorage.getItem('obelisque.name')), ws: Q.ws };
    if (r.step === 'lien') await Q.tap('#annuler'); const v = (await fld()).v;
    check('champ vide + REJOINDRE : on rejoint avec la suggestion affichée ; RETOUR la laisse dans le champ', r.step === 'lien' && r.saved === ph && ph.length >= 2 && v === ph, JSON.stringify({ ph, r, v })); }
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
  // 7b. Après l'échec la connexion est vraiment fermée (disconnect) : la demande laissée en attente est coupée côté joueur, aucune nouvelle demande en 3 s
  { const up0 = upgrades, n = held.length; await sleep(3000); const open = held.filter(k => !k.destroyed).length;
    check('après « Aucun serveur ne répond » : la demande en attente est fermée par le jeu, aucune nouvelle tentative en 3 s', n >= 1 && open === 0 && upgrades === up0, JSON.stringify({ gardees: n, ouvertes: open, demandes: [up0, upgrades] })); }
  // 8. JOUER EN SOLO après l'échec : la partie tourne hors ligne, plus aucune tentative ensuite
  { const ws0 = Q.ws, up0 = upgrades; await Q.tap('#solo');
    const r = await Q.evaluate(() => { const g = window.__game, x0 = g.walker.x, y0 = g.walker.y; for (let i = 0; i < 60; i++) { g.walker.vx = 3; g.run(1); } g.render(); return { d: Math.hypot(g.walker.x - x0, g.walker.y - y0), on: g.net.online, mode: g.mode() }; });
    hang = false; await sleep(3500);
    check('JOUER EN SOLO après l\'échec : l\'accueil se ferme, on marche hors ligne, plus aucune tentative de connexion', !(await shown(Q)) && r.d > 1 && !r.on && r.mode === 'foot' && Q.ws === ws0 && upgrades === up0, JSON.stringify({ r, ws: [ws0, Q.ws], up: [up0, upgrades] })); }
  // 9. Au retour sur la page, le dernier pseudo est proposé
  await Q.reload(); await Q.waitForFunction(() => window.__game);
  check('le dernier pseudo validé est proposé à la visite suivante', await Q.evaluate(() => document.getElementById('pseudo').value) === "Zoé d'Été-2" && await step(Q) === 'accueil');
  // 10. Tailles d'écran (revue, constat 3) : accueil et étape du pseudo à chaque taille ; le crédit OpenStreetMap reste sur l'écran d'accueil.
  // Sans visualViewport (cadre de l'artefact) : champ pris en main, la ligne du champ et le message restent dans la moitié haute de l'écran.
  // T63 : la même page (rechargée en 9), pas une nouvelle
  { const S = Q; await S.addStyleTag({ content: safeCss() }); await S.evaluate(() => { document.head.lastElementChild.id = 'safeT'; }); await S.evaluate(() => { localStorage.removeItem('obelisque.name'); document.getElementById('start').style.display = 'flex'; });
    const sizes = [[844, 390, 47, 21], [844, 340, 47, 21], [932, 430, 59, 21], [740, 360, 47, 21], [667, 375, 0, 0], [667, 325, 0, 0], [568, 320, 0, 0], [568, 320, 20, 0]], bad1 = [], bad2 = [], bad3 = [];
    for (const [w, h, sl, sb] of sizes) {
      await resize(S, w, h, sl, sb); const k = `${w}×${h}/${sl}`;
      const bx = await boxes(S), tag = bx.find(e => e.id === 'DIV'), go = bx.find(e => e.id === 'go'), co = bx.find(e => e.id === 'connect'), h1 = bx.find(e => e.id === 'H1');
      if (!(bx.every(e => e.inside) && tag && h1 && go && co && go.hit && co.hit && go.y0 === co.y0 && go.y1 - go.y0 >= 90 && co.y1 - co.y0 >= 90 && go.x1 - go.x0 >= 230 && bx.filter(e => e.id === 'LI').length === 0)) bad1.push({ k, out: bx.filter(e => !e.inside), go, co, tag });
      if (w === 568 && sl === 0) await shot(S, '7-568-accueil');
      await S.tap('#connect'); await S.tap('#pseudo'); await S.fill('#pseudo', '<b>'); await S.keyboard.press('Enter'); await sleep(100);
      const px = await boxes(S), need = ['pseudo', 'reroll', 'valider', 'pseudoMsg'].map(id => px.find(e => e.id === id)), foc = (await fld(S)).focus;
      if (!(px.every(e => e.inside) && px.some(e => e.id === 'DIV') && px.find(e => e.id === 'retour')?.hit && need.slice(0, 3).every(e => e && e.hit && e.y1 - e.y0 >= 44))) bad2.push({ k, out: px.filter(e => !e.inside), need });
      if (!(foc && need.every(e => e && e.y1 <= h / 2) && /refusé/.test((await fld(S)).msg))) bad3.push({ k, foc, bas: need.map(e => e && e.y1), moitie: h / 2 });
      if (w === 568 && sl === 0) await shot(S, '8-568-pseudo');
      await S.fill('#pseudo', ''); await S.tap('#retour');
    }
    check('accueil à 844 × 390, 844 × 340, 932 × 430, 740 × 360, 667 × 375, 667 × 325 et 568 × 320 : titre, aucune carte de consignes, deux grands boutons sur une ligne (≥ 90 px de haut), crédit, tout dans l\'écran', bad1.length === 0, JSON.stringify(bad1));
    check('étape du pseudo aux mêmes tailles : tout dans l\'écran, crédit visible, boutons ≥ 44 px touchables', bad2.length === 0, JSON.stringify(bad2));
    check('sans visualViewport (cadre de l\'artefact), champ pris en main : champ, ↻, REJOINDRE et message dans la moitié haute de l\'écran à chaque taille', bad3.length === 0, JSON.stringify(bad3));
    // échec de connexion à 568 × 320 : message, JOUER EN SOLO et RETOUR dans l'écran
    await resize(S, 568, 320, 0, 0); await S.tap('#connect'); await S.fill('#pseudo', 'Zoé'); await S.tap('#valider');
    await S.waitForFunction(() => document.getElementById('start').classList.contains('echec'), null, { timeout: 9000 }).catch(() => {});
    const ex = await boxes(S); await shot(S, '9-568-echec');
    check('échec de connexion à 568 × 320 : message, JOUER EN SOLO et RETOUR touchables, crédit, tout dans l\'écran', ex.every(e => e.inside) && ['solo', 'annuler'].every(id => ex.find(e => e.id === id)?.hit) && ex.some(e => e.id === 'DIV') && /Aucun serveur/.test(await S.evaluate(() => document.getElementById('lienMsg').textContent)), JSON.stringify(ex.filter(e => !e.inside)));
  }
check('aucune erreur de page (accueil)', errs.length === 0, JSON.stringify(errs));
  for (const s of held) s.destroy(); srv.close(); if (!garder) await Q.close();
  return Q;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const b = await lancer();
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
  await accueil({ ctx, check });
  await b.close(); process.exit(fail ? 1 : 0);
}
