import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
// Émoticônes (T23), hors ligne, iPhone en paysage avec encoche : la roue s'ouvre au toucher, chaque émoji reçoit le toucher, le choix
// apparaît au-dessus de ma tête, la cadence est limitée, un promeneur répond (cœur après un câlin), un seul appel de dessin pour toutes les bulles.
// Revue T23 : nom tiré au sort sur l'écran d'accueil (bouton « Autre »), bulle posée sur la tête de son propriétaire, bulles voisines
// décalées ou pâlies pour rester lisibles (ma bulle ne passe pas sur la personne derrière moi).
// Images : qa/emote-atlas.png, qa/emote-accueil.jpg, qa/emote-roue.jpg, qa/emote-tetes.jpg, qa/emote-jeu.jpg, qa/emote-derriere.jpg
mkdirSync('../qa', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: ':root{--sl:47px!important;--sr:47px!important;--sb:21px!important}' });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
// Écran d'accueil (caché en mode test : on l'affiche le temps de la vérification). T35 : le pseudo se tape dans le parcours SE CONNECTER ;
// le champ, vide, propose en filigrane un nom du générateur, et ↻ en propose un autre (le parcours entier est vérifié par test/accueil.mjs)
await p.evaluate(() => { document.getElementById('start').style.display = 'flex'; });
await p.tap('#connect');
const n0 = await p.evaluate(() => document.getElementById('pseudo').placeholder);
await p.tap('#reroll');
const n1 = await p.evaluate(() => document.getElementById('pseudo').placeholder);
check('accueil : un nom tiré au sort proposé en filigrane (16 caractères au plus), un seul champ de texte', /^\S+ \S+$/.test(n0) && n0.length <= 16 && (await p.evaluate(() => { const l = document.querySelectorAll('#start input'); return l.length === 1 && l[0].value === ''; })), n0);
check('accueil : ↻ propose un autre nom', n1 !== n0 && /^\S+ \S+$/.test(n1) && n1.length <= 16, `${n0} → ${n1}`);
await p.screenshot({ path: '../qa/emote-accueil.jpg', type: 'jpeg', quality: 80 });
await p.tap('#retour'); await p.evaluate(() => { document.getElementById('start').style.display = 'none'; });
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); g.begin(); window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); }; window.__tick(10); });
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
writeFileSync('../qa/emote-atlas.png', Buffer.from((await p.evaluate(() => window.__game.emo.atlas.toDataURL('image/png'))).split(',')[1], 'base64'));
// Près du promeneur J, tenu immobile, de trois quarts
const J = 9, HX = 22.5, HY = -30;
await p.evaluate(([J, HX, HY]) => { const g = window.__game; g.holdPed(J, HX, HY, Math.PI); g.setWalker({ x: HX - 2, y: HY - 0.6, vx: 0, vy: 0, h: 0.3 }, 0.5); }, [J, HX, HY]);
await sleep(100);
// Ouverture de la roue par un vrai toucher
const c = await p.evaluate(() => { const r = document.getElementById('emote').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.touchscreen.tap(c.x, c.y);
check('le bouton ouvre la roue', await p.evaluate(() => window.__game.emoWheel.isOpen()));
const items = await p.evaluate(() => [...document.querySelectorAll('#emowheel button')].map(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { id: x.id, ok: !!e && x.contains(e), inside: r.left >= 47 && r.right <= innerWidth - 47 && r.top >= 0 && r.bottom <= innerHeight - 21, r: [r.left, r.top, r.right, r.bottom] }; }));
check('neuf boutons dans la roue (huit émoji et fermer)', items.length === 9);
for (const x of items) check(`« ${x.id} » reçoit le toucher, hors encoche`, x.ok && x.inside, JSON.stringify(x.r));
let ov = 0; for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { const a = items[i].r, d = items[j].r; if (a[0] < d[2] && d[0] < a[2] && a[1] < d[3] && d[1] < a[3]) ov++; }
check('aucun chevauchement dans la roue', ov === 0);
await p.screenshot({ path: '../qa/emote-roue.jpg', type: 'jpeg', quality: 85 });
// Choix du cœur : la roue se ferme, le cœur apparaît au-dessus de ma tête
const h = await p.evaluate(() => { const r = document.getElementById('emo1').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.touchscreen.tap(h.x, h.y);
check('le choix ferme la roue', !(await p.evaluate(() => window.__game.emoWheel.isOpen())));
const me = await p.evaluate(() => window.__game.emo.live(window.__t));
check('mon émoji (cœur) est affiché', me.some(([k, e]) => k === -1 && e === 1), JSON.stringify(me));
check('cadence : un second émoji tout de suite est refusé', !(await p.evaluate(() => window.__game.emote(2))));
await sleep(1100);
check('après une seconde, un nouvel émoji passe', await p.evaluate(() => window.__game.emote(3)));
// Toucher hors de la roue : elle se ferme sans rien envoyer
await p.touchscreen.tap(c.x, c.y); await p.touchscreen.tap(420, 300);
check('toucher hors de la roue la ferme', !(await p.evaluate(() => window.__game.emoWheel.isOpen())));
// Un promeneur câliné répond par un cœur
await p.evaluate(() => { const g = window.__game; g.render(); g.hug(); });
check('câlin donné au promeneur', await p.evaluate(J => window.__game.peds[J].lull > 0, J));
await sleep(1050);
const live = await p.evaluate(() => window.__game.emo.live(window.__t));
check('le promeneur répond au câlin par un cœur', live.some(([k, e]) => k === -1000 - J && e === 1), JSON.stringify(live));
await p.evaluate(() => window.__game.emote(0));
await sleep(250);
await p.screenshot({ path: '../qa/emote-jeu.jpg', type: 'jpeg', quality: 85 });
// Plusieurs personnes avec un émoji chacune : un seul appel de dessin pour toutes les bulles (mesuré à caméra et niveaux de détail égaux)
const r = await p.evaluate(([J, HX, HY]) => {
  const g = window.__game, d = { x: HX, y: HY }, t = window.__t;
  for (let i = 0; i < 6; i++) { const q = g.peds[i].st; q.x = d.x + 1.6 + (i % 3) * 1.5; q.y = d.y - 2.2 + Math.floor(i / 3) * 3; q.vx = q.vy = 0; q.h = Math.PI; }
  g.emo.show(-1000 - 9999, 9, t);                                          // rang invalide : ignoré
  for (let i = 0; i < 6; i++) g.emo.show(-1000 - i, (i + 2) % 8, t - 400);
  g.emo.show(-1000 - J, 7, t - 400);
  g.render(); const avec = g.render().calls, live = g.emo.live(t).length;
  const keep = g.emo.live(t); g.emo.update(t + 1e5, () => null, g.camera); const sans = g.render().calls;
  for (const [k, e] of keep) g.emo.show(k, e, t - 400);
  g.setWalker({ x: d.x - 4.5, y: d.y - 0.3, vx: 0, vy: 0, h: 0 }, 0); g.render();   // caméra du jeu derrière moi, le groupe devant
  return { avec, sans, live };
}, [J, HX, HY]);
check('huit bulles affichées en même temps', r.live >= 8, JSON.stringify(r));
await p.screenshot({ path: '../qa/emote-tetes.jpg', type: 'jpeg', quality: 85 });
check('un seul appel de dessin pour toutes les bulles', r.avec - r.sans === 1, `${r.avec} avec, ${r.sans} sans`);
// Lisibilité : deux bulles bien visibles (opacité > 0,5) ne se recouvrent jamais
const ovl = L => { let k = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const [, x1, y1, w1, a1] = L[i], [, x2, y2, w2, a2] = L[j];
  if (a1 > 0.5 && a2 > 0.5 && Math.abs(x1 - x2) < (w1 + w2) * 0.45 && Math.abs(y1 + w1 / 2 - y2 - w2 / 2) < (w1 + w2) * 0.45) k++; } return k; };
const L1 = await p.evaluate(() => window.__game.emo.layout());
check('bulles voisines : aucune ne recouvre une autre (décalée ou pâlie)', L1.length >= 8 && ovl(L1) === 0, JSON.stringify(L1.map(q => q.map(v => +v.toFixed(3)))));
// Ma bulle et celle d'une personne debout derrière moi (dans l'axe de la caméra) : la mienne reste sur ma tête, l'autre se décale
const back = await p.evaluate(() => {
  const g = window.__game, X = -60, Y = 30, t = window.__t;
  g.emo.update(t + 1e5, () => null, g.camera);
  g.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: 0 }, 0); const q = g.peds[0].st; Object.assign(q, { x: X + 3.2, y: Y + 0.1, vx: 0, vy: 0, h: Math.PI }); Object.assign(g.peds[0], { wait: 9, tx: q.x, ty: q.y });
  g.step(1); g.emo.show(g.net.id, 0, t - 500); g.emo.show(-1000, 2, t - 500); g.render();
  const L = g.emo.layout(), mine = L.find(e => e[0] === g.net.id), his = L.find(e => e[0] === -1000);
  return { L, mine, his };
});
await p.screenshot({ path: '../qa/emote-derriere.jpg', type: 'jpeg', quality: 85 });
check('ma bulle reste posée sur ma tête, pleine', !!back.mine && back.mine[4] > 0.9, JSON.stringify(back.mine));
check('la bulle de la personne derrière moi ne passe pas sous la mienne', !!back.his && ovl(back.L) === 0, JSON.stringify(back.L.map(q => q.map(v => +v.toFixed(3)))));
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
await b.close();
console.log(fail ? `${fail} échec(s)` : 'tout est bon');
process.exit(fail ? 1 : 0);
