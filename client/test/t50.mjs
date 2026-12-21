// T50 : appui des pieds, départs, arrêts et demi-tour sur place, en images. La personne 0 suit une trajectoire posée image par image
// (1/60 s, comme test/anim.mjs), vue à la caméra de jeu à pied (6 m derrière, 2,9 m de haut, regard 2 m devant à 1,5 m, champ 60°)
// et de côté au ras du sol. Planches qa/t50/<cas>.jpg : par profil, rangées caméra de jeu avant / après puis côté avant / après.
//   node test/t50.mjs <avant.html> [après.html]     (après : dist/index.html par défaut)
import { chromium } from 'playwright';
import fs from 'node:fs';
const AV = process.argv[2], AP = process.argv[3] ?? process.cwd() + '/dist/index.html';
if (!AV) { console.log('usage : node test/t50.mjs <avant.html> [après.html]'); process.exit(2); }
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
const open = async f => { const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + f + '#test'); await p.waitForFunction(() => window.__game); await p.addStyleTag({ content: '#hud,#gear,#joyhint,#joyzone,.pedal,#vig,#accueil{display:none!important}' }); return p; };
const pages = [await open(AV), await open(AP)];
const HX = -68.9, HY = 40, PROFS = [0, 6], CW = 120;
const GAME = { x: 362, y: 185, width: 120, height: 120 }, SIDE = { x: 297, y: 70, width: 250, height: 250 };
// trajectoires (vitesse et cap comme shared/walker.ts) et instants montrés (s)
const CASES = {
  'marche-depart-arret': { n: 200, f: '(s, t) => to(s, t > 0.3 && t < 1.8 ? 1.4 : 0, 4)', at: [0.3, 0.42, 0.54, 0.66, 0.78, 0.9, 1.8, 1.95, 2.1, 2.25, 2.4, 2.55] },
  'sprint-depart-arret': { n: 170, f: '(s, t) => to(s, t > 0.3 && t < 1.6 ? 6.2 : 0, 34)', at: [0.3, 0.37, 0.44, 0.51, 0.58, 0.65, 1.6, 1.67, 1.74, 1.81, 1.95, 2.2] },
  'demi-tour': { n: 140, f: '(s, t) => { if (t > 0.3) s.h += (Math.PI - s.h) * 14 / 60; }', at: [0.3, 0.37, 0.44, 0.55, 0.7, 0.85, 1.0, 1.15, 1.3, 1.45, 1.6, 2.2] },
};
for (const [name, c] of Object.entries(CASES)) {
  const rows = [];
  for (const pf of PROFS) for (const cam of ['game', 'side']) for (const p of pages) {
    const imgs = [];
    await p.evaluate(([pf, HX, HY, n, f]) => { const P = window.__game.people; P.look(0, pf, 0x4060a0);
      const to = (s, tv, acc) => { s.v += Math.max(-acc / 60, Math.min(acc / 60, tv - s.v)); }, fn = eval(f), s = { x: HX, y: HY, h: 0, v: 0 }; window.__traj = [];
      for (let k = 0; k < n; k++) { fn(s, k / 60); s.x += s.v * Math.cos(s.h) / 60; s.y += s.v * Math.sin(s.h) / 60; window.__traj.push({ ...s }); }
      window.__k = 0; window.__T = 900 + Math.random(); P.debug(0, 0); }, [pf, HX, HY, c.n, c.f]);
    for (const t of c.at) {
      await p.evaluate(([t, side]) => { const g = window.__game, P = g.people, tr = window.__traj, k1 = Math.round(t * 60);
        for (; window.__k <= k1; window.__k++) { const s = tr[window.__k]; P.pose(0, { x: s.x, y: s.y, h: s.h, phase: 0, speed: s.v }, window.__T + window.__k / 60); }
        const s = tr[k1];
        if (side) g.shot(s.x, 0.7, -s.y + 2.6, s.x, 0.5, -s.y, 40); else g.shot(s.x - 6, 2.9, -s.y, s.x + 2, 1.5, -s.y, 60); }, [t, cam === 'side']);
      imgs.push((await p.screenshot({ type: 'jpeg', quality: 85, clip: cam === 'side' ? SIDE : GAME })).toString('base64'));
    }
    rows.push({ label: `profil ${pf} · ${cam === 'game' ? 'caméra de jeu' : 'côté'} · ${p === pages[0] ? 'avant' : 'après'}`, imgs });
  }
  const url = await pages[1].evaluate(async ([rows, CW, at]) => {
    const load = s => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/jpeg;base64,' + s; });
    const n = rows[0].imgs.length, cv = document.createElement('canvas'); cv.width = CW * n; cv.height = (CW + 14) * rows.length + 14; const x = cv.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, cv.height); x.font = '11px sans-serif'; x.fillStyle = '#ddd';
    at.forEach((t, i) => x.fillText(t.toFixed(2) + ' s', i * CW + 4, 11));
    for (let r = 0; r < rows.length; r++) { const y = 14 + r * (CW + 14); x.fillStyle = '#ddd'; x.fillText(rows[r].label, 4, y + 11);
      for (let i = 0; i < n; i++) x.drawImage(await load(rows[r].imgs[i]), i * CW, y + 14, CW, CW); }
    return cv.toDataURL('image/jpeg', 0.82); }, [rows, CW, c.at]);
  fs.mkdirSync('../qa/t50', { recursive: true }); fs.writeFileSync(`../qa/t50/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  console.log('planche', `qa/t50/${name}.jpg`);
}
console.log(errs.length ? 'ERREURS ' + errs.join(' | ') : 'aucune erreur de page'); await b.close(); process.exit(errs.length ? 1 : 0);
