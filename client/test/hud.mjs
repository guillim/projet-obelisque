import { lancer } from './navigateur.mjs';
// Interface tactile (T27) : iPhone en paysage, encoches simulées. Chaque bouton visible doit recevoir le toucher qui commence dessus
// (la zone du joystick ne doit rien recouvrir), le ⚙ ouvre les réglages, et un glissement dans la zone du joystick fait toujours marcher.
// Usage : node test/hud.mjs [suffixe]  → qa/hud-<suffixe>-pied.jpg, qa/hud-<suffixe>-voiture.jpg
// T63 : scène du banc chaud (test/chaud.mjs, page en #test déjà chargée, à 844 × 390) ou script autonome ; captures seulement si vues.
import { pathToFileURL } from 'node:url';
export async function hud({ p, check, vues = true, tag = 'apres' }) {
  // Encoche / Dynamic Island en paysage : environ 47 px de chaque côté, 21 px en bas (barre d'accueil)
  await p.addStyleTag({ content: ':root{--sl:47px!important;--sr:47px!important;--sb:21px!important}' });
  await p.evaluate(() => { const g = window.__game; g.begin(); window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); }; window.__tick(30); });
  // Tous les boutons visibles : le point central et les quatre points à 30 % du bord doivent tomber sur le bouton lui-même
  const hits = () => p.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.getClientRects().length && getComputedStyle(x).display !== 'none' && !x.closest('.overlay')).map(x => {
    const r = x.getBoundingClientRect(), pts = [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]];
    const bad = pts.filter(([u, v]) => { const e = document.elementFromPoint(r.left + r.width * u, r.top + r.height * v); return !e || !x.contains(e); }).map(([u, v]) => { const e = document.elementFromPoint(r.left + r.width * u, r.top + r.height * v); return e ? e.id || e.tagName : 'rien'; });
    return { id: x.id, bad, r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] };
  }));
  // Chevauchements entre boutons visibles (rectangles)
  const overlaps = list => { const o = []; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i].r, c = list[j].r; if (a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3]) o.push(list[i].id + '/' + list[j].id); } return o; };
  // À pied : on force l'affichage de tous les boutons contextuels
  await p.evaluate(() => { document.body.classList.add('near', 'canhug', 'cantake', 'canballoon'); });
  let h = await hits();
  for (const x of h) check(`à pied : « ${x.id} » reçoit le toucher`, x.bad.length === 0, x.bad.join(','));
  check('à pied : aucun bouton ne se chevauche', overlaps(h).length === 0, overlaps(h).join(' '));
  // T93 : un seul verre au repos, disque visible plus petit que la zone de toucher, icône au trait et libellé dans le disque
  const verre = () => p.evaluate(() => [...document.querySelectorAll('button.pedal')].filter(x => getComputedStyle(x).display !== 'none').map(x => {
    const r = x.getBoundingClientRect(), av = getComputedStyle(x, '::before'), d = parseFloat(av.width), b = x.querySelector('b'), rb = b ? b.getBoundingClientRect() : null, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const coin = rb ? Math.max(...[[rb.left, rb.top], [rb.right, rb.top], [rb.left, rb.bottom], [rb.right, rb.bottom]].map(([u, v]) => Math.hypot(u - cx, v - cy))) : 0;
    return { id: x.id, w: r.width, d, fond: av.backgroundColor, svg: x.querySelectorAll('svg path').length, deb: coin - d / 2, texte: getComputedStyle(x).color };
  }));
  const repos = await verre(), fonds = [...new Set(repos.map(x => x.fond))];
  check('T93 à pied : au repos, tous les boutons ont le même verre sombre translucide', repos.length >= 6 && fonds.length === 1 && /^rgba\(\d+, \d+, \d+, 0\.[45]\d*\)$/.test(fonds[0]), fonds.join(' '));
  check('T93 à pied : disque visible de 46 à 64 px, plus petit que la zone de toucher ; une icône au trait par bouton ; libellé blanc dans le disque', repos.every(x => x.d >= 46 && x.d <= 64 && x.d < x.w && x.svg === 1 && x.deb <= 0.5 && x.texte === 'rgb(255, 255, 255)'), repos.filter(x => !(x.d >= 46 && x.d <= 64 && x.d < x.w && x.svg === 1 && x.deb <= 0.5)).map(x => `${x.id} ${x.w}/${x.d} svg${x.svg} lib${x.deb.toFixed(1)}`).join(' '));
  if (vues) await p.screenshot({ path: `../qa/hud-${tag}-pied.jpg`, type: 'jpeg', quality: 80 });
  // T54 : plus de bouton ⚙ ni de panneau de réglages dans la page
  check('T54 : ni ⚙ ni panneau de réglages', await p.evaluate(() => !document.getElementById('gear') && !document.getElementById('panel') && !document.getElementById('pRows')));
  check('le joystick ne s\'est pas déclenché', await p.evaluate(() => getComputedStyle(document.getElementById('joy')).display === 'none'));
  // Glissement dans la zone du joystick : le personnage marche
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const drag = async (x0, y0, dx, dy, ticks) => { await touch('touchStart', x0, y0); for (let k = 1; k <= 6; k++) await touch('touchMove', x0 + dx * k / 6, y0 + dy * k / 6); await p.evaluate(n => window.__tick(n), ticks); await touch('touchEnd'); };
  await p.evaluate(() => window.__game.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }));
  const w0 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
  await drag(140, 260, 0, -60, 60);
  const w1 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
  check('glisser dans la zone du joystick fait marcher', Math.hypot(w1.x - w0.x, w1.y - w0.y) > 1, JSON.stringify(w1));
  // Glissement qui commence sous le ⚙, près du bord haut-gauche : joystick aussi
  await p.evaluate(() => window.__game.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }));
  await drag(97, 118, 0, -60, 40);
  const w2 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
  check('glisser depuis sous le ⚙ fait aussi marcher', Math.hypot(w2.x + 70, w2.y - 40) > 0.5, JSON.stringify(w2));
  // T93 : la couleur de l'action ne paraît que sous le doigt, et part au relâcher
  {
    const fond = id => p.evaluate(i => { const x = document.getElementById(i); return { appui: x.classList.contains('appui'), fond: getComputedStyle(x, '::before').backgroundColor }; }, id);
    const c = h.find(x => x.id === 'kick').r, avant = await fond('kick');
    await touch('touchStart', (c[0] + c[2]) / 2, (c[1] + c[3]) / 2); const tenu = await fond('kick'), voisin = await fond('punch');
    await touch('touchEnd'); await p.waitForTimeout(450); const apres = await fond('kick');
    // le coup de pied parti de cet appui se termine avant la suite
    await p.evaluate(() => window.__tick(90));
    check('T93 : PIED prend sa couleur sous le doigt (lui seul), et retrouve le verre 0,45 s après le relâcher', !avant.appui && tenu.appui && tenu.fond !== avant.fond && voisin.fond === avant.fond && !apres.appui && apres.fond === avant.fond, JSON.stringify({ avant, tenu, voisin, apres }));
  }
  // En voiture
  await p.evaluate(() => { const g = window.__game, c = g.cars[0]; g.setWalker({ x: c.x - 2, y: c.y, vx: 0, vy: 0, h: 0 }); window.__tick(5); g.enter(0); window.__tick(40); });
  check('en voiture', await p.evaluate(() => window.__game.mode() === 'car'));
  await p.evaluate(() => document.getElementById('exit').classList.add('ok'));
  h = await hits();
  check('T93 : le chrono des tours se voit en voiture, pas à pied', await p.evaluate(() => { const l = document.getElementById('lap'), b = document.body, vu = () => getComputedStyle(l).display !== 'none'; const enVoiture = vu(); b.classList.replace('car', 'foot'); const aPied = vu(); b.classList.replace('foot', 'car'); return enVoiture && !aPied; }));
  for (const x of h) check(`en voiture : « ${x.id} » reçoit le toucher`, x.bad.length === 0, x.bad.join(','));
  check('en voiture : aucun bouton ne se chevauche', overlaps(h).length === 0, overlaps(h).join(' '));
  if (vues) await p.screenshot({ path: `../qa/hud-${tag}-voiture.jpg`, type: 'jpeg', quality: 80 });
  const v0 = await p.evaluate(() => { const s = window.__game.cars[window.__game.driving()]; return { x: s.x, y: s.y }; });
  await drag(140, 260, 0, -60, 90);
  const v1 = await p.evaluate(() => { const s = window.__game.cars[window.__game.driving()]; return { x: s.x, y: s.y }; });
  check('glisser dans la zone du joystick fait rouler', Math.hypot(v1.x - v0.x, v1.y - v0.y) > 1, JSON.stringify(v1));
  // Roue des émoticônes (T23) : s'ouvre au toucher du bouton, chaque émoji reçoit le toucher (au-dessus des autres boutons), hors encoche
  const eb = await p.evaluate(() => { const r = document.getElementById('emote').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.touchscreen.tap(eb.x, eb.y);
  check('le bouton émoticônes ouvre la roue', await p.evaluate(() => document.getElementById('emowheel').classList.contains('open')));
  const wheel = await p.evaluate(() => [...document.querySelectorAll('#emowheel button')].map(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { id: x.id, ok: !!e && x.contains(e) && r.left >= 47 && r.right <= innerWidth - 47 && r.top >= 0 && r.bottom <= innerHeight - 21 }; }));
  check('roue : chaque émoji reçoit le toucher, hors encoche', wheel.length === 10 && wheel.every(x => x.ok), wheel.filter(x => !x.ok).map(x => x.id).join(','));
  if (vues) await p.screenshot({ path: `../qa/hud-${tag}-emotes.jpg`, type: 'jpeg', quality: 80 });
  await p.touchscreen.tap(420, 330);
  check('toucher hors de la roue la ferme', await p.evaluate(() => !document.getElementById('emowheel').classList.contains('open')));
  // T53 : plus de mini-carte ni de pastilles en haut à droite ; la cadence est cachée, visible avec ?debug seulement
  check('T53 : ni mini-carte ni pastille de réseau dans la page', await p.evaluate(() => !document.getElementById('map') && !document.getElementById('netbox')));
  check('T53/T54 : le relevé de cadence est caché sans ?debug, visible avec', await p.evaluate(() => { const s = document.getElementById('stats'); const off = getComputedStyle(s).display === 'none'; document.body.classList.add('debug'); const on = getComputedStyle(s).display === 'block' && !!s.querySelector('#fps'); document.body.classList.remove('debug'); return off && on; }));
  // Dispositions de bouton : POING et PIED au bord droit, tout dans la zone sûre, du plus petit au plus grand iPhone en paysage
  for (const [w, hh] of [[568, 320], [667, 375], [844, 390], [932, 430]]) {
    await p.setViewportSize({ width: w, height: hh });
    for (const mode of ['pied', 'voiture']) {
      await p.evaluate(m => { document.body.className = m === 'pied' ? 'foot near canhug cantake canballoon' : 'car'; document.getElementById('exit').classList.toggle('ok', m === 'voiture'); }, mode);
      const lst = await hits(), W = w, H = hh;
      const out = lst.filter(x => x.r[2] > W - 47 || x.r[0] < 47 || x.r[3] > H - 21 || x.r[1] < 0).map(x => x.id);
      check(`${w}×${hh} ${mode} : tout reçoit le toucher, rien sous l'encoche, rien ne se chevauche`, lst.every(x => !x.bad.length) && out.length === 0 && overlaps(lst).length === 0, out.join(',') + ' ' + overlaps(lst).join(' '));
      if (mode === 'pied') {
        const e = id => lst.find(x => x.id === id).r;
        check(`${w}×${hh} : POING et PIED à moins de 24 px du bord sûr`, W - 47 - e('punch')[2] <= 24 && W - 47 - e('kick')[2] <= 24 && W - 47 - e('punch')[2] >= 0, `${W - 47 - e('punch')[2]}/${W - 47 - e('kick')[2]}`);
        check(`${w}×${hh} : POING, PIED, PLAQUER, CÂLIN restent à droite de la zone du joystick (46 %)`, ['punch', 'kick', 'take', 'hug'].every(id => e(id)[0] > W * 0.46), '');
      }
    }
  }
  // Un toucher sur SORTIR ne doit jamais tomber sur un bouton du mode à pied (double toucher : SORTIR puis le même endroit)
  for (const [w, hh] of [[568, 320], [844, 390], [932, 430]]) {
    await p.setViewportSize({ width: w, height: hh });
    await p.evaluate(() => { document.body.className = 'foot near canhug cantake canballoon'; });
    const foot = await hits();
    await p.evaluate(() => { document.body.className = 'car'; document.getElementById('exit').classList.add('ok'); });
    const ex = (await hits()).find(x => x.id === 'exit').r;
    const clash = foot.filter(x => ex[0] < x.r[2] && x.r[0] < ex[2] && ex[1] < x.r[3] && x.r[1] < ex[3]).map(x => x.id);
    check(`${w}×${hh} : SORTIR ne recouvre aucun bouton du mode à pied`, clash.length === 0, clash.join(','));
  }
  // Zones d'information (chrono, étoiles, chat) avec les textes les plus longs : aucun chevauchement, rien sous l'encoche ;
  // en voiture, puisque le chrono ne se voit que là (T93)
  for (const [w, hh] of [[568, 320], [667, 375], [812, 375], [844, 390], [932, 430]]) {
    await p.setViewportSize({ width: w, height: hh });
    await p.evaluate(() => {
      document.body.className = 'car'; document.getElementById('exit').classList.add('ok');
      document.getElementById('coins').textContent = '★ 12:34.56 · record 12:20.00'; document.getElementById('coins').classList.add('done');
      document.getElementById('lapBest').textContent = 'Meilleur tour 12:34.56'; document.getElementById('lapTime').textContent = '12:34.56';
      const t = document.getElementById('tag'); t.textContent = 'Tu es le chat : touche quelqu\'un !'; t.classList.add('on');
    });
    const boxes = await p.evaluate(() => ['lap', 'coins', 'tag', 'emote', 'exit'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return { id, r: [r.left, r.top, r.right, r.bottom] }; }));
    const ov = overlaps(boxes);
    const bx = Object.fromEntries(boxes.map(x => [x.id, x.r]));
    check(`${w}×${hh} : le chrono est une pastille sous les étoiles, même taille de texte, même bord gauche`, bx.lap[1] >= bx.coins[3] && Math.abs(bx.lap[0] - bx.coins[0]) < 1 && bx.lap[3] - bx.lap[1] < 34 && bx.lap[1] >= bx.emote[3], JSON.stringify(bx));
    check(`${w}×${hh} : chrono, étoiles, chat, émoticônes et SORTIR ne se chevauchent pas (textes longs)`, ov.length === 0 && boxes.every(x => x.r[0] >= 47 - 1 && x.r[2] <= w - 47 + 1), ov.join(' ') + ' ' + boxes.map(x => x.id + ':' + Math.round(x.r[0]) + '-' + Math.round(x.r[2])).join(' '));
  }
  if (vues) await p.screenshot({ path: `../qa/hud-${tag}-long.jpg`, type: 'jpeg', quality: 80 });
  await p.setViewportSize({ width: 844, height: 390 });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const b = await lancer();
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
  let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
  await hud({ p, check, tag: process.argv[2] || 'apres' });
  check('aucune erreur de page', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fail ? `${fail} échec(s)` : 'tout est bon');
  process.exit(fail ? 1 : 0);
}
