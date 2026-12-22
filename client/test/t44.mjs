// T44 : coups variés. 1) Expressions : chaque coup (attaque) fronce les sourcils de celui qui frappe, chaque réaction fait grimacer la cible
// (people.ts : atk, hurt), anciens gestes comme nouveaux. 2) Planches à la caméra de jeu, une par variante (qa/t44/jeu-*.jpg), une image
// toutes les 67 ms (4 pas de 1/60 s) : en haut le joueur frappe un promeneur tenu (vu de derrière le joueur), en bas le promeneur frappe
// le joueur avec la même variante (réaction vue de derrière le joueur).
import { chromium } from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('../qa/t44', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => window.__game.npcCalm(true));
let fail = 0; const check = (label, ok, info) => { console.log(ok ? 'OK ' : 'ÉCHEC', label, info ?? ''); if (!ok) fail++; };

// 1. Expressions : la personne 0 posée seule, geste au milieu de son déroulé ; poids [clignement, sourire, grimace, colère]
const ATK = [0, 1, 7, 10, 11, 12, 13, 14], HURT = [2, 3, 15, 16, 17, 18, 19];
const ex = await p.evaluate(acts => { const P = window.__game.people, out = {}; let t = 100;
  for (const act of acts) { t += 10; for (let k = 0; k < 15; k++) P.pose(0, { x: 70, y: -45, h: 0, phase: 0, speed: 0, tilt: 0, act, actT: 0.06 + k * 0.012 }, t + k * 0.012); out[act] = P.expr(0).map(v => +v.toFixed(2)); }
  return out; }, [...ATK, ...HURT]);
check('chaque coup, ancien ou varié, fronce les sourcils de celui qui frappe', ATK.every(a => ex[a][3] > 0.5 && ex[a][2] < 0.2), JSON.stringify(ATK.map(a => [a, ex[a]])));
check('chaque réaction, ancienne ou variée, fait grimacer la cible', HURT.every(a => ex[a][2] > 0.5), JSON.stringify(HURT.map(a => [a, ex[a]])));

// 2. Planches à la caméra de jeu
await p.evaluate(() => { const g = window.__game; window.__t = 1e6; window.__tick = (n, draw = true) => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); if (draw) g.render(); g.step(1); } g.render(); }; });
// B119 : les attentes (mise en place 90 images, retour au calme 60) avancent la simulation sans dessiner chaque image ;
// seules les 6 images avant le geste et les images des planches sont dessinées (3,4 fois moins de rendus SwiftShader).
const tick = (n, draw = true) => p.evaluate(([n, draw]) => window.__tick(n, draw), [n, draw]);
const I = 1, HX = -68.9, HY = 40, YAW = 0.9, N = 11, CLIP = { x: 322, y: 145, width: 180, height: 160 };
const place = () => p.evaluate(([I, HX, HY, YAW]) => { const g = window.__game; g.setWalker({ x: HX - 1.1, y: HY, vx: 0, vy: 0, h: 0 }, YAW); g.holdPed(I, HX, HY, Math.PI);
  g.meBody.pc.n = 0; g.meBody.safe = 0; g.meBody.stag = 0; g.peds[I].pc.n = 0; }, [I, HX, HY, YAW]);
const row = async (kind, c, byMe) => {
  await place(); await tick(90, false); await place(); await tick(6);
  const ok = await p.evaluate(([I, kind, c, byMe]) => { const g = window.__game; if (byMe) { g[kind](c); return g.myAct(); } return g.pedDo(I, kind, c) ? g.pedAct[I] : -1; }, [I, kind, c, byMe]);
  const imgs = [];
  for (let f = 0; f < N; f++) { imgs.push((await p.screenshot({ type: 'jpeg', quality: 85, clip: CLIP })).toString('base64')); await tick(4); }
  await tick(60, false); return { ok, imgs }; };
const NAMES = { punch: ['direct', 'bras-arriere', 'crochet', 'uppercut', 'corps'], kick: ['pied-face', 'pied-circulaire', 'pied-bas'] };
const acts = [];
for (const kind of ['punch', 'kick']) for (let c = 0; c < NAMES[kind].length; c++) {
  const a = await row(kind, c, true), d = await row(kind, c, false); acts.push([kind, c, a.ok, d.ok]);
  const url = await p.evaluate(async ([rows, n]) => {
    const load = s => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/jpeg;base64,' + s; });
    const W = 216, H = 192, cv = document.createElement('canvas'); cv.width = W * n; cv.height = H * rows.length; const x = cv.getContext('2d');
    for (let r = 0; r < rows.length; r++) for (let i = 0; i < n; i++) { x.drawImage(await load(rows[r][i]), i * W, r * H, W, H); x.fillStyle = '#fff'; x.font = '12px sans-serif'; x.fillText(`${Math.round(i * 1000 / 15)} ms`, i * W + 4, r * H + 14); }
    return cv.toDataURL('image/jpeg', 0.85); }, [[a.imgs, d.imgs], N]);
  fs.writeFileSync(`../qa/t44/jeu-${NAMES[kind][c]}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log('qa/t44/jeu-' + NAMES[kind][c] + '.jpg');
}
const WANT = { punch: [0, 1, 10, 11, 12], kick: [7, 13, 14] };
check('chaque variante jouée telle quelle, par le joueur et par un promeneur', acts.every(([k, c, a, d]) => a === WANT[k][c] && d === WANT[k][c]), JSON.stringify(acts));
console.log('erreurs page :', JSON.stringify(errs)); if (errs.length) fail++;
await b.close(); process.exit(fail ? 1 : 0);
