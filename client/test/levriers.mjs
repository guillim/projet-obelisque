// Les courses de lévriers en jeu : on ouvre l'esplanade, on parie au guichet par les vrais boutons, on suit une course entière plan par
// plan, on lit le résultat, on part. Usage : node test/levriers.mjs [secondes du cycle à photographier] → ../qa/levriers/*.jpg.
import { lancer } from './navigateur.mjs';
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const D = path.resolve('dist'), QA = path.resolve('../qa/levriers'); fs.mkdirSync(QA, { recursive: true });
const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(D, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(D, u) : null; if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const N = Number(process.env.COURSE ?? 17000003), demande = process.argv[2]?.split(',').map(Number);
const b = await lancer({ logiciel: true }), p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: Number(process.env.ECHELLE ?? 1), hasTouch: true, isMobile: true, locale: 'fr-FR' })).newPage(); p.setDefaultTimeout(100000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const O = [-379, -510], a = -68.6 * Math.PI / 180, jeu = (x, y) => [O[0] + x * Math.sin(a) + y * Math.cos(a), O[1] - x * Math.cos(a) + y * Math.sin(a)], [gx, gy] = jeu(-14.4, 391);
// la partie reprend devant le guichet, dans l'allée : l'esplanade s'ouvre pendant le chargement ; en petit, pour aller vite
await p.addInitScript(l => localStorage.setItem('obelisque.lieu', l), JSON.stringify({ v: 1, x: gx, y: gy, h: 0 })); await p.setViewportSize({ width: 200, height: 92 });
await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1&hd=0&proches=0#boucle`); await p.waitForFunction(() => window.__game);
await p.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); }); await p.waitForFunction(() => window.__game.started());
await p.waitForFunction(() => window.__game.levriers().montree, null, { polling: 300 }); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300);
await p.evaluate(([x, y]) => {
  const g = window.__game; let t = performance.now(); g.npcCalm?.(true); window.requestAnimationFrame = () => 0; g.setWalker({ x, y, vx: 0, vy: 0, h: 0 }, 0);
  window.pas = n => { let dc = 0, tri = 0; for (let i = 0; i < n; i++) { t += 1000 / 60; g.clock(t); g.step(1); g.render(true); dc = Math.max(dc, g.renderer.info.render.calls); tri = Math.max(tri, g.renderer.info.render.triangles); } return { dc, tri }; };
  window.aller = (n, cy) => { const l = g.levriers(); l.decaler(l.decale + n * 100 + cy - l.heure); };
}, [gx, gy]);
const pas = n => p.evaluate(n => window.pas(n), n), photo = n => p.screenshot({ path: `${QA}/${n}.jpg`, type: 'jpeg', quality: 88 }), aller = (n, cy) => p.evaluate(([n, cy]) => window.aller(n, cy), [n, cy]);
const guichet = () => p.evaluate(() => { const g = window.__game.levriers(), v = g.guichet; return { dedans: v.dedans, ecran: v.ecran, plan: v.plan, solde: v.bourse.solde, paris: v.bourse.paris.length, regles: v.regles.length, n: g.piste.n, cy: g.piste.cy, arrivee: g.piste.course.arrivee }; });
const toucher = (sel, n = 0) => p.evaluate(([s, n]) => { document.querySelectorAll(s)[n].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }, [sel, n]);
const max = { dc: 0, tri: 0 }, voir = r => { max.dc = Math.max(max.dc, r.dc); max.tri = Math.max(max.tri, r.tri); };

await aller(N, 12); voir(await pas(3)); await photo('00-guichet');
await p.evaluate(() => window.__game.enter()); await pas(2); let v = await guichet(); ok('PARIER ouvre l’écran des paris', v.dedans && v.ecran === 'paris' && v.solde === 200, v);
// T1490 : la règle s'ouvre d'elle-même à qui n'a jamais parié, tient à l'écran, et revient par le « ? »
const regle = () => p.evaluate(() => { const i = document.querySelector('#lev .lv-i'), q = i.querySelector('button'), r = q?.getBoundingClientRect(); return { la: getComputedStyle(i).display !== 'none', tient: i.scrollHeight <= i.clientHeight && [...i.querySelectorAll('p,h3')].every(x => x.scrollWidth <= x.clientWidth + 1), bouton: !!r && q.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), lignes: i.querySelectorAll('p').length }; });
let a0 = await regle(); ok('au premier pari, la règle est à l’écran', a0.la && a0.tient && a0.bouton && a0.lignes === 5, a0);
for (const [width, height] of [[844, 310], [667, 320], [568, 270]]) { await p.setViewportSize({ width, height }); a0 = await regle(); ok(`la règle tient en ${width} × ${height}`, a0.la && a0.tient && a0.bouton, a0); await photo(`00-regle-${width}`); }
await p.setViewportSize({ width: 844, height: 390 }); await pas(1); await photo('00-regle');
await toucher('#lev .lv-i button'); ok('J’AI COMPRIS la ferme', !(await regle()).la); await toucher('#lev .lv-q0'); ok('le « ? » la rouvre', (await regle()).la); await toucher('#lev .lv-i button');
await p.evaluate(() => { const g = window.__game.levriers().guichet; g.quitter(); g.entrer(); }); await pas(2); ok('compris : elle ne revient plus seule', !(await regle()).la);
await aller(N, 20); await pas(2); await toucher('#lev .lv-c button', v.arrivee[0]); await pas(20); voir(await pas(1)); await photo('01-gagnant');
await toucher('#lev .lv-m .lv-v'); v = await guichet(); ok('la mise est prise', v.paris === 1 && v.solde === 190, v);
// chaque chien se touche d'un coin à l'autre et son nom se lit, même sur un téléphone peu haut : les deux du bas passaient sous les mises
for (const [width, height] of [[844, 390], [844, 310], [667, 320], [568, 270]]) {
  await p.setViewportSize({ width, height }); const rates = await p.evaluate(() => [...document.querySelectorAll('#lev .lv-p button')].filter(b => {
    const r = b.getBoundingClientRect(), s = b.querySelector('span:not(.lv-n)');
    return [[0.5, 0.5], [0.1, 0.12], [0.9, 0.12], [0.1, 0.88], [0.9, 0.88]].some(([u, v]) => !b.contains(document.elementFromPoint(r.x + r.width * u, r.y + r.height * v))) || s && (r.height < 36 || s.getBoundingClientRect().height > r.height - 2);
  }).map(b => b.textContent)); ok(`en ${width} × ${height}, tout se touche et se lit`, !rates.length, rates);
}
await p.setViewportSize({ width: 844, height: 390 });
await toucher('#lev .lv-g button', 2); for (const i of v.arrivee.slice(0, 3)) await toucher('#lev .lv-c button', i); await toucher('#lev .lv-m button', 1); await pas(20); await photo('02-tierce');
const cotes = await p.evaluate(() => [...document.querySelectorAll('#lev .lv-c button')].map(b => `${b.querySelector('strong').textContent} ${b.querySelector('small').textContent}`)); ok('au tiercé, chaque chien montre sa cote et sa chance de finir dans les trois', cotes.every(c => /^[\d,]+ .*\d+ %$/.test(c)), cotes); await toucher('#lev .lv-m .lv-v'); v = await guichet(); ok('le tiercé aussi', v.paris === 2 && v.solde === 140, v);
for (const cy of demande ?? [47, 50.6, 53, 55.5, 59, 63, 66, 69, 72, 75, 77.2, 78.2, 80.5]) { await aller(N, cy - 0.25); voir(await pas(15)); v = await guichet(); console.log('   ', cy, v.plan, v.ecran); await photo(`c${cy.toFixed(1).padStart(5, '0')}`); }
await aller(N, 84); voir(await pas(20)); v = await guichet(); ok('le résultat paie les deux paris', v.ecran === 'fini' && v.regles === 2 && v.paris === 0 && v.solde > 140, v); await photo('90-resultat');
// la caméra n'entre pas dans la tente avec les chiens : elle les y regarde rentrer, de dehors
const loin = await p.evaluate(n => { const g = window.__game; let min = 1e9; const plans = new Set(); for (let cy = 91.5; cy < 99.8; cy += 0.12) { window.aller(n, cy); window.pas(1); const l = g.levriers(); if (cy < 92.2) continue; plans.add(l.guichet.plan); for (const q of l.piste.poses) if (q.visible) min = Math.min(min, Math.hypot(q.x - g.camera.position.x, q.z - g.camera.position.z)); } return { min, plans: [...plans], cy: g.levriers().piste.cy }; }, N);
ok('la meute rentre sous les yeux, sans frôler la caméra', loin.min > 2.5 && loin.plans.join() === 'rentree', loin); await aller(N + 1, 2); await pas(2); v = await guichet(); ok('la course suivante rouvre les paris', v.ecran === 'paris', v);
await toucher('#lev .lv-f'); await pas(2); v = await guichet(); ok('QUITTER me rend la main', !v.dedans && await p.evaluate(() => !document.body.classList.contains('levriers')), v); await aller(N, 60); await pas(3); await photo('91-dehors');
ok('budgets d’une vue : 150 appels de dessin, 350 000 triangles', max.dc <= 150 && max.tri <= 350000, max);
ok('aucune erreur de page', errs.length === 0, errs.slice(0, 3)); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
