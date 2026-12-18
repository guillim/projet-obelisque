import { chromium } from 'playwright';
import { writeFileSync } from 'fs';
// Émoticônes (T23), hors ligne, iPhone en paysage avec encoche : la roue s'ouvre au toucher, chaque émoji reçoit le toucher, le choix
// apparaît au-dessus de ma tête, la cadence est limitée, le mannequin répond (cœur après un câlin), un seul appel de dessin pour toutes les bulles.
// Images : qa/emote-atlas.png, qa/emote-roue.jpg, qa/emote-tetes.jpg, qa/emote-jeu.jpg
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: ':root{--sl:47px!important;--sr:47px!important;--sb:21px!important}' });
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); g.begin('Test'); window.__t = 1e6; window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.render(); g.step(1); } g.render(); }; window.__tick(10); });
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
writeFileSync('../qa/emote-atlas.png', Buffer.from((await p.evaluate(() => window.__game.emo.atlas.toDataURL('image/png'))).split(',')[1], 'base64'));
// Près du mannequin, de trois quarts
await p.evaluate(() => { const g = window.__game, d = g.dummyBody.st; g.setWalker({ x: d.x - 2, y: d.y - 0.6, vx: 0, vy: 0, h: 0.3 }, 0.5); d.h = Math.PI; });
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
// Le mannequin répond au câlin par un cœur
await p.evaluate(() => { const g = window.__game; g.render(); g.hug(); });
check('câlin donné au mannequin', await p.evaluate(() => (window.__game.hugged.get(-99) ?? 0) > window.__t));
await sleep(1050);
const live = await p.evaluate(() => window.__game.emo.live(window.__t));
check('le mannequin répond au câlin par un cœur', live.some(([k, e]) => k === -99 && e === 1), JSON.stringify(live));
await p.evaluate(() => window.__game.emote(0));
await sleep(250);
await p.screenshot({ path: '../qa/emote-jeu.jpg', type: 'jpeg', quality: 85 });
// Plusieurs personnes avec un émoji chacune : un seul appel de dessin pour toutes les bulles
const r = await p.evaluate(() => {
  const g = window.__game, d = g.dummyBody.st, t = window.__t;
  for (let i = 0; i < 6; i++) { const q = g.peds[i].st; q.x = d.x + 1.6 + (i % 3) * 1.5; q.y = d.y - 2.2 + Math.floor(i / 3) * 3; q.vx = q.vy = 0; q.h = Math.PI; }
  g.emo.show(-99, 9, t);                                                   // rang invalide : ignoré
  for (let i = 0; i < 6; i++) g.emo.show(-1000 - i, (i + 2) % 8, t - 400);
  g.emo.show(-99, 7, t - 400);
  const avec = g.render().calls, live = g.emo.live(t).length;
  g.shot(d.x - 7.5, 1.7, -(d.y - 0.3), d.x + 2.2, 1.9, -(d.y - 0.3), 50);
  return { avec, live };
});
check('huit bulles affichées en même temps', r.live >= 8, JSON.stringify(r));
await p.screenshot({ path: '../qa/emote-tetes.jpg', type: 'jpeg', quality: 85 });
const sans = await p.evaluate(() => { const g = window.__game; g.emo.update(window.__t + 1e5, () => null); return g.render().calls; });
check('un seul appel de dessin pour toutes les bulles', r.avec - sans === 1, `${r.avec} avec, ${sans} sans`);
check('aucune erreur de page', errs.length === 0, errs.join(' | '));
await b.close();
console.log(fail ? `${fail} échec(s)` : 'tout est bon');
process.exit(fail ? 1 : 0);
