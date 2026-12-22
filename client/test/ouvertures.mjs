// Ouvertures fermées (T33a) : les quatre bouts de rue (rue Royale, pont, grille des Tuileries, avenue) à la caméra du jeu
// à pied puis au volant, et le nombre de maillages ajoutés. Les essais de collision (marcheur et voiture à 16 m/s sur chaque obstacle,
// barrière levante de la rue Royale) sont vérifiés dans test/ouvertures.test.ts (T62b). Sort en erreur si une vérification échoue.
// Usage : node test/ouvertures.mjs [suffixe]  → ../qa/ouv-*.jpg   (PAGE=<fichier.html> pour une autre page ; VUES=1 : vues seules)
import { chromium } from 'playwright';
const suf = process.argv[2] ? '-' + process.argv[2] : '', page = process.env.PAGE || process.cwd() + '/dist/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('console', m => { if (!m.text().includes('GPU stall') && (m.type() === 'error' || m.type() === 'warning')) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + page + '#test');
await p.waitForFunction(() => window.__game);
await p.evaluate(() => { for (const e of document.body.children) if (e.clientWidth < innerWidth - 4 || e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; });
const snap = async n => { await p.screenshot({ path: `../qa/ouv-${n}${suf}.jpg`, type: 'jpeg', quality: 85 }); };
// [nom, x, y, cap] : le marcheur (puis la voiture) regarde l'ouverture, à la distance où on la découvre en arrivant
const bouts = [['nord', 3, 152, Math.PI / 2], ['sud', 2, -150, -Math.PI / 2], ['est', 88, 2, 0], ['ouest', -89, -2, Math.PI]];
const cout = {};
for (const [n, x, y, h] of bouts) {
  cout[n] = await p.evaluate(([x, y, h]) => { const g = window.__game; g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); g.step(2); let r; for (let i = 0; i < 6; i++) r = g.render(); return [r.calls, r.triangles]; }, [x, y, h]);
  await snap(n + '-pied');
}
await p.evaluate(async () => { const g = window.__game; g.setCar(0, { x: 0, y: 140, h: Math.PI / 2, vx: 0, vy: 0, vf: 0 }); g.setWalker({ x: 2.2, y: 140, vx: 0, vy: 0 }); g.step(2); g.enter(); await new Promise(r => setTimeout(r, 400)); });
for (const [n, x, y, h] of bouts) {
  const back = 9, r = await p.evaluate(([x, y, h, back]) => { const g = window.__game; g.setCar(0, { x: x - Math.cos(h) * back, y: y - Math.sin(h) * back, h, vx: 0, vy: 0, vf: 0 }); g.step(2); let r; for (let i = 0; i < 6; i++) r = g.render(); return [g.mode(), r.calls, r.triangles]; }, [x, y, h, back]);
  if (r[0] !== 'car') errs.push('vue au volant : mode ' + r[0]);
  cout[n + '-volant'] = r.slice(1);
  await snap(n + '-volant');
}
console.log('appels de dessin / triangles :', JSON.stringify(cout));
const meshes = await p.evaluate(() => { const out = {}; window.__game.world.scene.traverse(m => { if (m.name && (m.name.startsWith('d6') || m.name.startsWith('ouv'))) out[m.name] = (m.geometry.index.count / 3) * (m.count ?? 1); }); return out; });
console.log(JSON.stringify(meshes));
const chk = []; const ok = (name, cond) => { chk.push(cond); console.log((cond ? 'OK   ' : 'ÉCHEC') + ' ' + name); };
ok('un seul maillage de plus (lisses), décor temporaire toujours en deux maillages', Object.keys(meshes).sort().join() === 'd6-nord,d6-sud,ouv-lisses');
console.log(`${chk.filter(Boolean).length}/${chk.length} vérifications`);
if (chk.some(c => !c)) errs.push('vérifications en échec');
if (errs.length) { console.log('ERREURS', errs.slice(0, 8)); await b.close(); process.exit(1); }
await b.close();
