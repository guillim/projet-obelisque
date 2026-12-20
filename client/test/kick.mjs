import { chromium } from 'playwright';
import fs from 'node:fs';
// Coup de pied en jeu (T20), hors ligne, caméra du jeu presque de profil (revue T20 : la cible reste dans le cadre pendant le recul,
// la chute et le relevé). Séquences assemblées en planches, temps en ms depuis l'appui :
//  qa/k-seq-coup.jpg : je donne un coup de pied à un promeneur tenu immobile par le test (pied à hauteur de ventre, il recule de ~1,8 m en titubant) ;
//  qa/k-seq-chute.jpg : un coup de poing puis un coup de pied pendant qu'il titube : il tombe, puis se relève ;
//  qa/k-seq-promeneur.jpg : un promeneur me rend un coup de pied (mêmes fonctions, mêmes effets sur moi).
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };
// Horloge des tests ; __watch (si posé) note les instants où le délai d'initiative d'un promeneur s'arme puis retombe à zéro
await p.evaluate(() => {
  const g = window.__game; window.__t = 1e6;
  window.__tick = n => {
    for (let i = 0; i < n; i++) {
      window.__t += 1000 / 60; g.clock(window.__t); if (i % 6 === 5 || n < 12) g.render(); g.step(1);
      const w = window.__watch; if (w) { const cd = g.minds[w.i].cd; if (w.on < 0 && cd > 0) { w.on = window.__t; w.cd0 = cd; } else if (w.on >= 0 && w.off < 0 && cd <= 0) w.off = window.__t; }
    }
    g.render();
  };
});
const sleep = ms => p.evaluate(n => window.__tick(n), Math.round(ms * 0.06));
const frames = async (name, times, probe) => { const out = []; let t = 0; for (const at of times) { await sleep(at - t); t = at; const f = `../qa/k-${name}-${out.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push([f, at]); if (probe) await probe(); } return out; };
const J = 5, HX = -68.8, HY = 40;   // promeneur visé, tenu immobile en (HX, HY)
const dum = () => p.evaluate(J => { const d = window.__game.peds[J]; return { x: d.st.x, y: d.st.y, stag: d.stag, down: d.down, tilt: d.tilt }; }, J);
const YAW = 1.3;   // caméra presque de profil : on voit la hauteur du pied et la cible qui recule vers la droite de l'image
const face = gap => p.evaluate(([gap, YAW, J, HX, HY]) => { const g = window.__game; g.holdPed(J, HX, HY, Math.PI); g.setWalker({ x: HX - gap, y: HY, vx: 0, vy: 0, h: 0 }, YAW); }, [gap, YAW, J, HX, HY]);
const sheets = {};
// 1. Coup de pied sur le promeneur, depuis 1,5 m (il fait un pas jusqu'à 1,1 m)
await face(1.5); await sleep(200);
const d0 = await dum();
await p.evaluate(() => window.__game.kick());
sheets.coup = await frames('coup', [0, 100, 200, 300, 400, 550, 700, 900, 1150, 1400]);
const d1 = await dum();
check('coup de pied : le promeneur recule d\'environ 1,8 m sans tomber', d1.down === 0 && d1.x - d0.x > 1.4 && d1.x - d0.x < 2.2, JSON.stringify({ dx: d1.x - d0.x, ...d1 }));
check('délai : pas de second coup de pied immédiat', await p.evaluate(() => { const g = window.__game; g.kick(); g.step(1); return !g.kickReady(); }));
await sleep(1500);
// 2. Coup de poing puis coup de pied pendant qu'il titube : il tombe, puis se relève (dans le cadre jusqu'au bout)
await face(1.1); await sleep(200);
await p.evaluate(() => window.__game.punch()); await sleep(450);
const st = await dum(); check('il titube après le coup de poing', st.stag > 0, JSON.stringify(st));
await p.evaluate(() => window.__game.kick());
let fellAt = -1, k2 = 0; const T2 = [0, 200, 400, 600, 900, 1300, 1900, 2700, 3600, 4500, 5400];
sheets.chute = await frames('chute', T2, async () => { const d = await dum(); if (fellAt < 0 && (d.down > 0 || d.tilt > 0.5)) fellAt = T2[k2]; k2++; });
check('coup de pied sur une cible qui titube : elle tombe', fellAt >= 0 && fellAt <= 900, 'au sol dès ' + fellAt + ' ms');
await sleep(1000);
const d3 = await dum(); check('le promeneur se relève (dans le cadre)', d3.down === 0 && d3.tilt < 0.2, JSON.stringify(d3));
// 3. Un promeneur me donne un coup de pied (comme s'il ripostait) : je recule, comme lui
const X = -70, Y = 40, I = 3;
await p.evaluate(([X, Y, I, YAW]) => { const g = window.__game, q = g.peds[I]; g.setWalker({ x: X, y: Y, vx: 0, vy: 0, h: 0 }, YAW); Object.assign(q.st, { x: X + 2.2, y: Y, h: Math.PI, vx: 0, vy: 0 }); Object.assign(q, { wait: 3, tx: X + 2.2, ty: Y }); }, [X, Y, I, YAW]);
await sleep(150);
await p.evaluate(([I]) => { const g = window.__game; g.minds[I].calm = false; window.__watch = { i: I, on: -1, off: -1, cd0: 0 }; g.npcAct(I, g.A_KICK, -2); }, [I]);
const m0 = await p.evaluate(() => ({ x: window.__game.walker.x, y: window.__game.walker.y }));
sheets.promeneur = await frames('promeneur', [0, 150, 300, 450, 600, 800, 1000, 1250, 1500, 1800]);
await sleep(900);   // fin du titubement
const m1 = await p.evaluate(() => { const g = window.__game; return { x: g.walker.x, y: g.walker.y, stag: g.meBody.stag, down: g.meBody.down }; });
check('le promeneur m\'a donné un coup de pied : je recule d\'environ 1,8 m', Math.hypot(m1.x - m0.x, m1.y - m0.y) > 1.2, JSON.stringify({ m0, m1 }));
// Règle des 10 s : du coup de pied jusqu'à ce que le promeneur puisse reprendre une initiative, au moins NPC_CD = 10 s (plus un tirage de 0 à 6 s)
for (let k = 0; k < 40 && await p.evaluate(() => window.__watch.off < 0); k++) await sleep(500);
const w = await p.evaluate(() => window.__watch);
const gap = (w.off - w.on) / 1000;
check('il ne recommence pas avant 10 s (délai mesuré entre son coup de pied et sa prochaine initiative possible)', w.on > 0 && w.off > 0 && gap >= 10 - 1 / 60 && gap <= 16 + 0.1, JSON.stringify({ gap, cd0: w.cd0 }));
// Planches : fenêtre large décalée vers la droite (la cible y recule)
// T44 : coups de pied variés, caméra de jeu. Le promeneur tenu donne six coups de pied au joueur (série du joueur remise à zéro : il ne tombe
// pas ; le sens joueur → promeneur est couvert plus haut et par les séries ci-dessous) : jamais deux fois le même de suite, les trois variantes
// servent, réaction assortie chez le joueur (de face : plié ; circulaire : recul du buste ; bas : genou qui cède), même recul à chaque fois.
// Puis le joueur donne un coup de poing suivi vite d'un coup de pied : celui-ci part bas ou circulaire (série).
const KREACT = { 7: 18, 13: 3, 14: 19 }, kv = [], kshots = [];
await p.evaluate(I => { const g = window.__game; g.minds[I].calm = true; g.holdPed(I, -60, 46, 0); window.__watch = null; }, I);   // le promeneur du test précédent s'écarte
for (let k = 0; k < 6; k++) {
  await face(1.2); await sleep(200);
  const ok = await p.evaluate(J => { const g = window.__game; g.meBody.pc.n = 0; g.meBody.safe = 0; return g.pedDo(J, 'kick'); }, J); const w0 = await p.evaluate(() => window.__game.walker.x);
  await sleep(480); const f = `../qa/k-var-${k}.jpg`;   // le contact tombe entre 300 et 400 ms (horloge du test : rendu toutes les 6 images)
  await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); kshots.push([f, 0]);
  kv.push(await p.evaluate(([J, ok]) => { const g = window.__game; return { ok, a: g.pedAct[J], r: g.myAct(), stag: g.meBody.stag > 0, down: g.meBody.down }; }, [J, ok]));
  await sleep(1000); kv[k].dx = +(w0 - await p.evaluate(() => window.__game.walker.x)).toFixed(2);
}
const ka = kv.map(v => v.a);
check('coups de pied variés : jamais deux fois le même de suite, les trois variantes', new Set(ka).size === 3 && !ka.some((a, i) => i > 0 && a === ka[i - 1]), JSON.stringify(ka));
check('coups de pied variés : réaction assortie, même effet (recule de 1,4 à 2,2 m, debout)', kv.every(v => v.ok && KREACT[v.a] === v.r && v.stag && v.down === 0 && v.dx > 1.4 && v.dx < 2.2), JSON.stringify(kv));
const ck = [];
for (let k = 0; k < 3; k++) {
  await face(1.0); await p.evaluate(J => { const g = window.__game; g.peds[J].pc.n = 0; g.punch(); }, J); await sleep(850);
  await face(1.2); ck.push(await p.evaluate(J => { const g = window.__game; g.peds[J].pc.n = 0; g.kick(); return g.myAct(); }, J)); await sleep(2600);
}
check('un coup de pied juste après un coup de poing part bas ou circulaire', ck.every(a => a === 13 || a === 14), JSON.stringify(ck));
sheets['t44-pieds'] = kshots;
const W = 460, OFF = 120;
for (const [nm, fsl] of Object.entries(sheets)) {
  const imgs = fsl.map(([f]) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  const q = await b.newPage({ viewport: { width: W * imgs.length, height: 440 } });
  await q.setContent(`<body style="margin:0;display:flex;background:#000">${imgs.map((s, i) => `<div style="width:${W}px;height:440px;overflow:hidden;position:relative"><img src="${s}" style="position:absolute;left:${-(844 + OFF - W / 2)}px;top:-210px;width:1688px"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${fsl[i][1]} ms</b></div>`).join('')}</body>`);
  await q.screenshot({ path: nm.startsWith('t44') ? `../qa/t44/k-seq-${nm}.jpg` : `../qa/k-seq-${nm}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 }); await q.close();
  for (const [f] of fsl) fs.unlinkSync(f);
}
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
