// Régression visuelle (T58) : six vues fixes à la caméra du jeu, rendues par la page courante et par une page de référence, avec
// le paquet de textures photo comme sur le téléphone (pages servies en http). Sorties : qa/regression/planche.jpg (avant | après |
// écart amplifié ×8, une ligne par vue) et, par vue, la netteté (variance du laplacien de la luminance) sur des bandes de sol,
// la couleur moyenne et la luminance moyenne. Échec si une bande perd plus de 8 % de netteté, ou si la couleur ou l'exposition
// bougent au-delà des seuils (calibrés sur le bruit d'une page contre elle-même : voir PROGRESS T58).
// Déterminisme : Math.random graine fixe (avant tout script de la page), horloge des tests figée (vent, nuages, eau, foule), même
// nombre de pas ; les mesures se font sur une seconde image de la même caméra sans personnes ni voitures en circulation.
// Usage : node test/regression.mjs [--base=<index.html> | --base-ref=<rév. git>] [--cur=<index.html>] [--accept="raison"] [--sans-hd]
//   défaut : --base-ref = point de départ de la branche (merge-base avec origin/claude/great-faraday-lhth7x), --cur = dist/index.html.
//   La référence d'une révision est construite une fois dans un worktree temporaire hors du dépôt et gardée par commit dans
//   $REGRESSION_CACHE (défaut : <tmp>/obelisque-regression). --accept : changement voulu, noté dans qa/regression/accepte.json
//   (référence, page, raison, écarts) ; une exécution suivante avec la même référence et la même page passe.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TOP = path.resolve(CLIENT, '..');
const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const OUT = path.join(TOP, 'qa', 'regression'); fs.mkdirSync(OUT, { recursive: true });
const git = (...a) => execFileSync('git', a, { cwd: TOP, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// Seuils (bruit mesuré d'une page contre elle-même : PROGRESS T58)
const PERTE_NETTETE = 0.08, ECART_CANAL = 1.5, ECART_LUMA = 1.0;

// ---- page de référence
function reference() {
  if (typeof opt.base === 'string') return { html: path.resolve(opt.base), nom: path.basename(path.dirname(path.resolve(opt.base))) + '/' + path.basename(opt.base) };
  const ref = typeof opt['base-ref'] === 'string' ? opt['base-ref'] : git('merge-base', 'HEAD', 'origin/claude/great-faraday-lhth7x');
  const sha = git('rev-parse', ref + '^{commit}'), cache = process.env.REGRESSION_CACHE || path.join(os.tmpdir(), 'obelisque-regression');
  const dist = path.join(cache, sha, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.log(`construction de la référence ${sha.slice(0, 7)} (${ref}) dans ${cache}`);
    fs.mkdirSync(cache, { recursive: true });
    const wt = fs.mkdtempSync(path.join(cache, 'wt-'));
    try {
      git('worktree', 'add', '--detach', wt, sha);
      fs.symlinkSync(fs.realpathSync(path.join(CLIENT, 'node_modules')), path.join(wt, 'client', 'node_modules'));
      execFileSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: path.join(wt, 'client'), stdio: 'inherit' });
      const tmp = path.join(cache, sha + '.part'); fs.rmSync(tmp, { recursive: true, force: true });
      fs.cpSync(path.join(wt, 'client', 'dist'), path.join(tmp, 'dist'), { recursive: true });
      fs.rmSync(path.join(cache, sha), { recursive: true, force: true }); fs.renameSync(tmp, path.join(cache, sha));
    } finally { try { git('worktree', 'remove', '--force', wt); } catch { fs.rmSync(wt, { recursive: true, force: true }); git('worktree', 'prune'); } }
  }
  return { html: path.join(dist, 'index.html'), nom: `${ref} (${sha.slice(0, 7)})` };
}
const base = reference(), cur = { html: path.resolve(typeof opt.cur === 'string' ? opt.cur : path.join(CLIENT, 'dist', 'index.html')), nom: 'page courante' };
if (!fs.existsSync(cur.html)) { console.error('page courante absente :', cur.html, '(npx vite build)'); process.exit(2); }

// ---- service http des deux pages (le paquet tex/ se charge à côté de index.html, comme en ligne)
const racines = { a: path.dirname(base.html), b: path.dirname(cur.html) }, pages = { a: path.basename(base.html), b: path.basename(cur.html) };
const srv = http.createServer((q, r) => {
  const [, k, ...reste] = new URL(q.url, 'http://x').pathname.split('/'), rel = reste.join('/') || pages[k];
  const f = racines[k] && path.join(racines[k], path.normalize(rel));
  if (!f || !f.startsWith(racines[k]) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r);
});
const PORT = +(process.env.REG_PORT || 2658);
await new Promise((ok, ko) => { srv.once('error', ko); srv.listen(PORT, '127.0.0.1', ok); });

// ---- vues : [x, y, cap] caméra du jeu derrière le marcheur ; 7 nombres : caméra fixe (x, y, h, cible x, y, h, champ) ;
// bandes de sol [x0, x1, y0, y1] en fractions de l'image (origine en haut à gauche), choisies là où il n'y a que du sol
const VUES = {
  depart: { v: [24.5, -45, 2.3], sol: [[0.05, 0.95, 0.80, 0.97], [0.15, 0.85, 0.66, 0.78]] },
  'ile-oeil': { v: [-6, -34, 1.2], sol: [[0.05, 0.95, 0.80, 0.97], [0.15, 0.85, 0.66, 0.78]] },
  marine: { v: [92, 148, 2.6], sol: [[0.05, 0.95, 0.80, 0.97], [0.15, 0.85, 0.66, 0.78]] },
  'fontaine-paves': { v: [5, 56.5, 2.2], sol: [[0.05, 0.95, 0.80, 0.97], [0.15, 0.85, 0.66, 0.78]] },
  oblique: { v: [-40, 24, 75, 5, 0, 0, 50], sol: [[0.05, 0.95, 0.75, 0.97], [0.2, 0.8, 0.5, 0.7]] },
  jardins: { v: [-103, 70, 3.0], sol: [[0.05, 0.95, 0.80, 0.97], [0.15, 0.85, 0.66, 0.78]] },
};
const T = 1e6, PAS = 40, SEED = 12345;

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
async function rendre(k) {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(s => { let a = s >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, SEED);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(`${k}: ${e.message}`));
  await p.goto(`http://127.0.0.1:${PORT}/${k}/${pages[k]}${opt['sans-hd'] ? '' : '?hd=1'}#test`);
  await p.waitForFunction(() => window.__game, null, { timeout: 120000 });
  await p.evaluate(() => Promise.all([window.__game.world?.ready, window.__game.people?.ready]));
  const hd = await p.waitForFunction(() => { const h = window.__game.hd, e = h && h.etat(); return !e ? 'sans objet' : e.etat === 'ignore' || e.raison ? `${e.etat} ${e.raison}` : e.poses.length === (h.n ?? 2) ? 'posé' : false; }, null, { timeout: 90000 }).then(h => h.jsonValue(), () => 'délai');
  await p.waitForTimeout(1500);
  const out = {};
  for (const [n, { v, sol }] of Object.entries(VUES)) out[n] = await p.evaluate(([v, sol, T, PAS]) => {
    const g = window.__game, gl = document.querySelector('canvas').getContext('webgl2');
    const lire = () => { const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return { W, H, px }; };
    g.clock(T);
    if (v.length === 7) { g.setWalker({ x: 200, y: 0, vx: 0, vy: 0 }); g.step(PAS); g.render(); g.shot(v[0], v[2], -v[1], v[3], v[5], -v[4], v[6]); }
    else { g.setWalker({ x: v[0], y: v[1], h: v[2], vx: 0, vy: 0 }, v[2]); g.step(PAS); g.render(); }
    const vue = lire();
    // image de mesure : même caméra, sans promeneurs, foule, voitures en circulation ni joueur (poussés à 5 km puis remis)
    const c = g.camera, e = c.matrixWorld.elements, pos = [c.position.x, c.position.y, c.position.z], fov = c.fov;
    const cible = [pos[0] - e[8] * 10, pos[1] - e[9] * 10, pos[2] - e[10] * 10];
    const corps = [...(g.peds ?? []).map(q => q.st), ...(g.ai ?? []).map(q => q.st)];
    const spec = g.specShown?.(), amb = g.ambShown?.(); g.specShown?.(0); g.ambShown?.(0);
    for (const s of corps) s.x += 5000;
    g.setWalker({ x: pos[0] + e[8] * 3, y: -(pos[2] + e[10] * 3) }); g.render(); g.shot(...pos, ...cible, fov);
    const m = lire();
    for (const s of corps) s.x -= 5000; g.specShown?.(spec); g.ambShown?.(amb);
    // mesures : luminance (ligne 0 en haut), couleur moyenne, variance du laplacien par bande
    const { W, H, px } = m, L = new Float32Array(W * H), moy = [0, 0, 0];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((H - 1 - y) * W + x) * 4; L[y * W + x] = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; moy[0] += px[i]; moy[1] += px[i + 1]; moy[2] += px[i + 2]; }
    const nettete = sol.map(([x0, x1, y0, y1]) => { let s = 0, s2 = 0, n = 0;
      for (let y = Math.max(1, Math.round(y0 * H)); y < Math.min(H - 1, Math.round(y1 * H)); y++) for (let x = Math.max(1, Math.round(x0 * W)); x < Math.min(W - 1, Math.round(x1 * W)); x++) {
        const k = y * W + x, l = 4 * L[k] - L[k - 1] - L[k + 1] - L[k - W] - L[k + W]; s += l; s2 += l * l; n++; }
      return s2 / n - (s / n) ** 2; });
    let luma = 0; for (const l of L) luma += l;
    const img = (q, cadre) => { const cv = document.createElement('canvas'); cv.width = q.W; cv.height = q.H; const cx = cv.getContext('2d'), d = cx.createImageData(q.W, q.H);
      for (let y = 0; y < q.H; y++) d.data.set(q.px.subarray((q.H - 1 - y) * q.W * 4, (q.H - y) * q.W * 4), y * q.W * 4);
      cx.putImageData(d, 0, 0); if (cadre) { cx.strokeStyle = '#0f0'; cx.lineWidth = 3; for (const [x0, x1, y0, y1] of cadre) cx.strokeRect(x0 * q.W, y0 * q.H, (x1 - x0) * q.W, (y1 - y0) * q.H); }
      return cv.toDataURL('image/png'); };
    return { nettete, moy: moy.map(c => c / (W * H)), luma: luma / (W * H), vue: img(vue), mesure: img(m, sol) };
  }, [v, sol, T, PAS]);
  await ctx.close(); return { hd, out };
}
const A = await rendre('a'), B = await rendre('b');
srv.close();

// ---- verdict
const ecarts = [], lignes = [];
for (const n of Object.keys(VUES)) {
  const a = A.out[n], bb = B.out[n];
  const net = a.nettete.map((x, i) => bb.nettete[i] / x - 1), dc = bb.moy.map((c, i) => c - a.moy[i]), dl = bb.luma - a.luma;
  const l = `${n.padEnd(15)} netteté ${net.map(x => (x * 100).toFixed(1).padStart(6) + ' %').join(' ')}  couleur ${dc.map(x => x.toFixed(2).padStart(6)).join(' ')}  luminance ${dl.toFixed(2).padStart(6)}  (réf. ${a.nettete.map(x => x.toFixed(0)).join('/')}, luma ${a.luma.toFixed(1)})`;
  lignes.push(l); console.log(l);
  net.forEach((x, i) => { if (x < -PERTE_NETTETE) ecarts.push(`${n} bande ${i + 1} netteté ${(x * 100).toFixed(1)} %`); });
  dc.forEach((x, i) => { if (Math.abs(x) > ECART_CANAL) ecarts.push(`${n} ${'RVB'[i]} ${x.toFixed(2)}`); });
  if (Math.abs(dl) > ECART_LUMA) ecarts.push(`${n} luminance ${dl.toFixed(2)}`);
}
console.log('textures photo : référence', A.hd, '— courante', B.hd);

// ---- planche : avant | après | écart amplifié, une ligne par vue (et les bandes de mesure sur l'image de mesure de la référence)
const pg = await b.newPage({ viewport: { width: 1700, height: 400 }, deviceScaleFactor: 1 });
const rangs = Object.keys(VUES).map(n => ({ n, a: A.out[n].vue, b: B.out[n].vue, m: A.out[n].mesure }));
await pg.setContent('<body style="margin:0;background:#1b1b1b;font:13px sans-serif;color:#eee"><div id="g"></div></body>');
await pg.evaluate(async ([rangs, lignes, titre]) => {
  const g = document.getElementById('g'), cw = 400, charger = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
  const t = document.createElement('div'); t.style.padding = '4px'; t.textContent = titre; g.appendChild(t);
  for (const [k, r] of rangs.entries()) {
    const [ia, ib, im] = await Promise.all([charger(r.a), charger(r.b), charger(r.m)]), W = ia.width, H = ia.height, ch = Math.round(H * cw / W);
    const pix = i => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, W, H); };
    const pa = pix(ia), pb = pix(ib), d = new ImageData(W, H);
    for (let i = 0; i < pa.data.length; i += 4) { for (let c = 0; c < 3; c++) d.data[i + c] = Math.min(255, Math.abs(pa.data[i + c] - pb.data[i + c]) * 8); d.data[i + 3] = 255; }
    const dc = document.createElement('canvas'); dc.width = W; dc.height = H; dc.getContext('2d').putImageData(d, 0, 0);
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:4px;padding:2px 4px';
    for (const src of [ia, ib, dc, im]) { const c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d').drawImage(src, 0, 0, cw, ch); row.appendChild(c); }
    const lab = document.createElement('div'); lab.style.cssText = 'padding:2px 4px;font:12px monospace;white-space:pre'; lab.textContent = lignes[k];
    g.appendChild(lab); g.appendChild(row);
  }
}, [rangs, lignes, `avant : ${base.nom} | après : ${cur.nom} | écart ×8 | image de mesure (référence, bandes de sol en vert)`]);
const sz = await pg.evaluate(() => { const r = document.getElementById('g').getBoundingClientRect(); return [Math.ceil(r.width), Math.ceil(r.height)]; });
await pg.setViewportSize({ width: sz[0], height: sz[1] });
const planche = path.join(OUT, 'planche.jpg');
await pg.screenshot({ path: planche, type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: sz[0], height: sz[1] } });
await b.close();
console.log('planche', path.relative(process.cwd(), planche));

// ---- changements voulus : qa/regression/accepte.json
const fAcc = path.join(OUT, 'accepte.json'), acc = fs.existsSync(fAcc) ? JSON.parse(fs.readFileSync(fAcc, 'utf8')) : [];
const cle = { base: sha256(base.html), page: sha256(cur.html) };
if (ecarts.length && typeof opt.accept === 'string') {
  acc.push({ ...cle, reference: base.nom, raison: opt.accept, date: new Date().toISOString().slice(0, 10), ecarts });
  fs.writeFileSync(fAcc, JSON.stringify(acc, null, 1) + '\n'); console.log('écarts acceptés :', opt.accept);
}
const accepte = acc.find(e => e.base === cle.base && e.page === cle.page);
console.log('erreurs page :', JSON.stringify(errs));
if (ecarts.length) console.log((accepte ? 'accepté (' + accepte.raison + ') : ' : 'ÉCHEC : ') + ecarts.join(' ; '));
else console.log('ok : aucun écart au-delà des seuils');
process.exit(errs.length || (ecarts.length && !accepte) ? 1 : 0);
