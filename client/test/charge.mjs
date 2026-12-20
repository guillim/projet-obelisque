// T11 : mesure du chargement et de la mémoire des textures (SwiftShader : temps relatifs seulement).
// Usage : node test/charge.mjs [chemin de index.html] [--profil] [--n=3] [--tour]
//  - --tour : mémoire GPU après une vraie partie (mode « #boucle » : départ, émote, câlin, voiture, tour de la place par une grille de 30 m)
//  - mémoire GPU : chaque texture WebGL créée (taille, format interne, niveaux de mip), somme en Mo ; tampons de rendu à part ;
//  - temps : HTML + analyse du script (jusqu'à la marque « obelisque:debut »), construction de la scène, des personnes, du reste,
//    première image (premier rappel d'animation : compilation des nuanceurs et envoi des textures compris) ;
//  - --profil : profil processeur (CDP) de l'évaluation du module, temps cumulé par fonction de génération de texture
//    (à lancer sur une construction non minifiée : npx vite build --minify false --outDir <dossier>).
import { chromium } from 'playwright';
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')) ?? process.cwd() + '/dist/index.html';
const PROFIL = args.includes('--profil'), TOUR = args.includes('--tour'), N = +(args.find(a => a.startsWith('--n='))?.slice(4) ?? 3);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// Journal des textures : enveloppe le contexte WebGL2 avant que la page ne le crée
const hook = () => {
  const T = new Map(); let id = 0, bound = new Map(), unit = 0, rb = new Map(), rbBound = null;
  const BPP = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8814: 16, 0x8051: 3, 0x8229: 1, 0x822B: 2, 0x8D62: 2, 0x81A6: 4, 0x88F0: 4, 0x8CAC: 4, 0x81A5: 2, 0x8C3A: 4, 0x822E: 4, 0x822F: 4, 0x8230: 8, 0x1908: 4, 0x1907: 3, 0x1909: 1, 0x190A: 2, 0x1906: 1 };
  window.__tex = T; window.__rb = rb; window.__frames = [];
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) {
    const gl = orig.call(this, type, o);
    if (!gl || type !== 'webgl2' || gl.__hooked) return gl; gl.__hooked = true;
    const P = Object.getPrototypeOf(gl), wrap = (n, f) => { const g = gl[n].bind(gl); gl[n] = (...a) => f(g, ...a); };
    wrap('createTexture', g => { const t = g(); t.__id = ++id; T.set(t.__id, { w: 0, h: 0, d: 1, fmt: 0, lv: 1, faces: 1, mip: false, live: true }); return t; });
    wrap('deleteTexture', (g, t) => { if (t && T.has(t.__id)) T.get(t.__id).live = false; return g(t); });
    wrap('activeTexture', (g, u) => { unit = u; return g(u); });
    wrap('bindTexture', (g, tg, t) => { bound.set(unit + ':' + tg, t); return g(tg, t); });
    const cur = tg => { const t = bound.get(unit + ':' + (tg >= 0x8515 && tg <= 0x851A ? 0x8513 : tg)); return t && T.get(t.__id); };
    wrap('texStorage2D', (g, tg, lv, fmt, w, h) => { const e = cur(tg); if (e) Object.assign(e, { w, h, fmt, lv, faces: tg === 0x8513 ? 6 : 1 }); return g(tg, lv, fmt, w, h); });
    wrap('texStorage3D', (g, tg, lv, fmt, w, h, d) => { const e = cur(tg); if (e) Object.assign(e, { w, h, d, fmt, lv }); return g(tg, lv, fmt, w, h, d); });
    wrap('texImage2D', (g, tg, lvl, fmt, ...a) => { const e = cur(tg); if (e && lvl === 0) { let w, h; if (a.length >= 6) { w = a[0]; h = a[1]; } else { const s = a[2]; w = s.naturalWidth || s.videoWidth || s.width; h = s.naturalHeight || s.videoHeight || s.height; } Object.assign(e, { w, h, fmt, faces: tg >= 0x8515 && tg <= 0x851A ? 6 : 1 }); } return g(tg, lvl, fmt, ...a); });
    wrap('generateMipmap', (g, tg) => { const e = cur(tg); if (e) e.mip = true; return g(tg); });
    wrap('bindRenderbuffer', (g, tg, r) => { rbBound = r; return g(tg, r); });
    wrap('renderbufferStorage', (g, tg, fmt, w, h) => { if (rbBound) rb.set(rbBound.__rid ??= Math.random(), { w, h, fmt, s: 1 }); return g(tg, fmt, w, h); });
    wrap('renderbufferStorageMultisample', (g, tg, s, fmt, w, h) => { if (rbBound) rb.set(rbBound.__rid ??= Math.random(), { w, h, fmt, s }); return g(tg, s, fmt, w, h); });
    window.__bpp = BPP; return gl;
  };
  // premier rappel d'animation : durée (première image, nuanceurs compris)
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(t => { const t0 = performance.now(); cb(t); window.__frames.push([t0, performance.now() - t0]); });
};

const runs = [];
for (let r = 0; r < N; r++) {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(hook);
  let cdp = null; if (PROFIL) { cdp = await ctx.newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 50 }); await cdp.send('Profiler.start'); }
  await p.goto('file://' + file + (TOUR ? '#boucle' : ''));
  await p.waitForFunction(() => window.__frames.length >= 3, null, { timeout: 120000 });
  // T34 : le préchauffage (constructions différées finies, tout envoyé au GPU) marque « obelisque:pret » ; une construction plus
  // ancienne ne le marque pas : on attend alors comme avant
  await p.waitForFunction(() => performance.getEntriesByName('obelisque:pret').length > 0, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);   // images des personnes (décodage asynchrone) puis quelques images
  if (TOUR) {   // mémoire d'une vraie partie : départ, émote, câlin à un promeneur, voiture, puis la grille de 30 m sur toute la place
    await p.evaluate(() => document.getElementById('go').click()); await p.waitForFunction(() => window.__game.started(), null, { timeout: 60000 });
    const g = f => p.evaluate(f), pres = () => g(() => { const G = window.__game; G.holdPed(9, 22.5, -30, Math.PI); G.minds[9].calm = true; G.setWalker({ x: 21.6, y: -30, vx: 0, vy: 0, h: 0 }, 0); });
    await p.waitForTimeout(600); await g(() => window.__game.emote(0)); await pres(); await p.waitForTimeout(500); await g(() => window.__game.hug()); await p.waitForTimeout(2500);
    await g(() => { const G = window.__game, c = G.cars[0]; G.setWalker({ x: c.x + 1.6, y: c.y, vx: 0, vy: 0, h: 0 }, 0); }); await p.waitForTimeout(600); await g(() => window.__game.enter()); await p.waitForTimeout(1200); await g(() => window.__game.exit()); await p.waitForTimeout(600);
    let k = 0; for (let y = -165; y <= 165; y += 30) for (let x = -100; x <= 100; x += 33) { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, (k++ % 4) * 1.57]); await p.waitForTimeout(450); }
  }
  const prof = cdp ? (await cdp.send('Profiler.stop')).profile : null;
  const m = await p.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0], mk = Object.fromEntries(performance.getEntriesByType('mark').map(e => [e.name, e.startTime]));
    const BPP = window.__bpp, list = [...window.__tex.values()].filter(e => e.live && e.w);
    const bytes = e => { const base = e.w * e.h * e.d * e.faces * (BPP[e.fmt] ?? 4); let s = 0; const lv = e.mip ? Math.floor(Math.log2(Math.max(e.w, e.h))) + 1 : e.lv; for (let i = 0; i < lv; i++) s += base / 4 ** i; return s; };
    const tex = list.map(e => ({ w: e.w, h: e.h, d: e.d, faces: e.faces, fmt: '0x' + e.fmt.toString(16), lv: e.mip ? 'mip' : e.lv, mo: +(bytes(e) / 2 ** 20).toFixed(2) })).sort((a, b) => b.mo - a.mo);
    const rbs = [...window.__rb.values()].map(e => ({ ...e, mo: +(e.w * e.h * e.s * (BPP[e.fmt] ?? 4) / 2 ** 20).toFixed(2) }));
    return { html: +nav.responseEnd.toFixed(0), mk, frames: window.__frames.slice(0, 3).map(f => +f[1].toFixed(0)), ready: +(window.__frames[0][0] + window.__frames[0][1]).toFixed(0), tex, total: +tex.reduce((s, e) => s + e.mo, 0).toFixed(1), rbs };
  });
  let fn = null;
  if (prof) {   // temps cumulé (soi + appelés) par nom de fonction, en ms
    const byId = new Map(prof.nodes.map(n => [n.id, n])), self = new Map(), dt = prof.timeDeltas; prof.samples.forEach((s, i) => self.set(s, (self.get(s) ?? 0) + (dt[i] ?? 0) / 1000));
    const tot = new Map(), walk = (n, stack) => { const nm = n.callFrame.functionName || '(anon)'; const st = stack.includes(nm) ? stack : [...stack, nm]; let s = self.get(n.id) ?? 0; for (const c of n.children ?? []) s += walk(byId.get(c), st); if (!stack.includes(nm)) tot.set(nm, (tot.get(nm) ?? 0) + s); return s; };
    walk(prof.nodes[0], []); fn = Object.fromEntries([...tot].filter(([k, v]) => v >= 3 && !k.startsWith('(')).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, v]) => [k, +v.toFixed(1)]));
  }
  runs.push({ ...m, fn, errs }); await ctx.close();
}
const r0 = runs[0];
console.log('Textures vivantes :', r0.tex.length, '— total', r0.total, 'Mo');
for (const t of r0.tex) console.log(`  ${t.w}×${t.h}${t.d > 1 ? '×' + t.d : ''}${t.faces > 1 ? ' cube' : ''} ${t.fmt} niveaux=${t.lv} ${t.mo} Mo`);
console.log('Tampons de rendu :', JSON.stringify(r0.rbs));
const k = (a, b) => runs.map(r => +((r.mk[b] ?? NaN) - (a === 0 ? 0 : r.mk[a] ?? NaN)).toFixed(0));
console.log('HTML reçu (ms)', runs.map(r => r.html));
for (const [lab, a, z] of [['jusqu’au début du script', 0, 'obelisque:debut'], ['scène (buildScene)', 'obelisque:debut', 'obelisque:scene'], ['personnes (buildPeople)', 'obelisque:scene', 'obelisque:personnes'], ['reste du module', 'obelisque:personnes', 'obelisque:fin']]) console.log(lab, k(a, z));
console.log('préchauffage : fin du script → prêt à jouer (ms)', k('obelisque:fin', 'obelisque:pret'));
console.log('premières images (ms)', JSON.stringify(runs.map(r => r.frames)));
console.log('fin de la première image depuis la navigation (ms)', runs.map(r => r.ready));
console.log('prêt à jouer depuis la navigation (ms)', runs.map(r => +(r.mk['obelisque:pret'] ?? NaN).toFixed(0)));
if (PROFIL) for (const r of runs) console.log(JSON.stringify(r.fn));
const errs = runs.flatMap(r => r.errs); if (errs.length) { console.log('ERREURS', errs); process.exitCode = 1; }
await b.close();
