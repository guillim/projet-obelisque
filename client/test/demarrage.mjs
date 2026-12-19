// T34 : fluidité des premières secondes. Vraie boucle d'animation (mode « #boucle »), vrai bouton de démarrage.
// 1) Toucher après le préchauffage : rien de neuf au GPU après le départ — programmes de nuanceurs (gl.linkProgram), textures
//    (texStorage2D/3D, texImage2D/3D), tampons de géométrie (bufferData) — par phase : marche et regard, coup de poing, coup de pied,
//    émote, prise sur le Mannequin, câlin, voiture, concert, camion à crêpes, ballon, effets et mobilier, tour de la place (grille
//    de 30 m). Intervalle entre images sur 0–5 s, 5–10 s et 10–20 s (marche en rond : mêmes vues) ; à-coups = images à plus de 2 × la médiane de 10–20 s.
// 2) Toucher dès que la page répond (avant la fin du préchauffage) : l'indicateur de chargement s'affiche, le jeu part seul et
//    une seule fois, l'indicateur disparaît, et rien de neuf au GPU ensuite. Capture : qa/t34-chargement.png.
// Usage : node test/demarrage.mjs [index.html] [--attente=ms sur l'écran d'accueil, défaut 2500] [--garde] [--sans-tot]
//  --garde : garde-fou de fluidité laissé actif après le départ (sinon coupé : coût d'image à réglages constants)
// Sort en erreur si un contrôle échoue. Temps : SwiftShader, à comparer seulement entre constructions mesurées sur la même machine.
import { chromium } from 'playwright';
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')) ?? process.cwd() + '/dist/index.html';
const opt = n => args.find(a => a.startsWith('--' + n + '='))?.split('=')[1];
const ATTENTE = +(opt('attente') ?? 2500), GARDE = args.includes('--garde');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctls = []; const ctl = (nom, ok, detail = '') => { ctls.push(ok); console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${nom}${detail ? ' — ' + detail : ''}`); };
const hook = () => {
  const C = window.__c = { prog: 0, tex: 0, buf: 0, log: [] };
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) {
    const gl = orig.call(this, type, o);
    if (!gl || type !== 'webgl2' || gl.__hooked) return gl; gl.__hooked = true;
    const wrap = (n, f) => { const g = gl[n].bind(gl); gl[n] = (...a) => { f(a); return g(...a); }; };
    wrap('linkProgram', () => { C.prog++; C.log.push('programme'); });
    for (const n of ['texStorage2D', 'texStorage3D', 'texImage2D', 'texImage3D', 'compressedTexImage2D']) wrap(n, a => { C.tex++; C.log.push(n + ' ' + (n.startsWith('texStorage') || a.length >= 9 ? a[3] + 'x' + a[4] : 'image')); });
    // tampon de géométrie neuf : bufferData (les mises à jour passent par bufferSubData)
    wrap('bufferData', a => { C.buf++; C.log.push('tampon ' + (a[1]?.byteLength ?? a[1])); });
    return gl;
  };
  window.__f = [];   // [instant, durée du rappel]
  // window.__gel : la page est figée (rappels d'animation et minuteries retenus) le temps de photographier l'indicateur de chargement
  const raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window);
  const img = cb => raf(t => { if (window.__gel) { st(() => img(cb), 30); return; } const t0 = performance.now(); cb(t); window.__f.push([t0, performance.now() - t0]); });
  window.requestAnimationFrame = img;
  window.setTimeout = (cb, ms, ...a) => { const f = () => { if (window.__gel) st(f, 30); else cb(...a); }; return st(f, ms); };
};
async function page() {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(hook);
  const t0 = Date.now(); await p.goto('file://' + file + '#boucle'); await p.waitForFunction(() => window.__game);
  const snap = () => p.evaluate(() => ({ prog: window.__c.prog, tex: window.__c.tex, buf: window.__c.buf, n: window.__c.log.length, live: window.__game.renderer.info.programs.length, mem: window.__game.renderer.info.memory.textures }));
  let prev = null; const phases = [];
  const phase = async (nom, f) => { prev ??= await snap(); const fait = await f(); const s = await snap(), quoi = await p.evaluate(n => [...new Set(window.__c.log.slice(n))].slice(0, 8), prev.n);
    const neuf = { prog: s.prog - prev.prog, tex: s.tex - prev.tex, buf: s.buf - prev.buf }; prev = s; phases.push({ nom, ...neuf });
    ctl(`${nom} : rien de neuf au GPU${fait === undefined ? '' : ' et le geste a eu lieu'}`, neuf.prog + neuf.tex + neuf.buf === 0 && fait !== false, `+${neuf.prog} programme(s), +${neuf.tex} texture(s), +${neuf.buf} tampon(s)${quoi.length ? ' ' + JSON.stringify(quoi) : ''}${fait === false ? ' ; geste non fait' : ''}`); };
  return { p, errs, charge: Date.now() - t0, snap, phase, g: f => p.evaluate(f), wait: ms => p.waitForTimeout(ms) };
}
// marche en rond : un tour de regard complet toutes les 5 s (mêmes vues dans chaque fenêtre de 5 s : les fenêtres se comparent)
const marche = async (p, ms) => { await p.keyboard.down('KeyW'); for (let i = 0; i < Math.round(ms / 500); i++) { await p.waitForTimeout(500); await p.evaluate(() => window.__game.setWalker({}, (window.__yaw = (window.__yaw ?? 2.3) + Math.PI / 5))); } await p.keyboard.up('KeyW'); };
const indic = p => p.evaluate(() => { const e = document.getElementById('charge'); return !!e && getComputedStyle(e).display !== 'none'; });

// --- 1) toucher après le préchauffage ---
{
  const { p, errs, charge, snap, phase, g, wait } = await page();
  await p.waitForTimeout(ATTENTE);
  const pretAvant = await g(() => window.__game.pret?.() ?? null), avant = await snap();
  const delai = await g(() => { const m = n => performance.getEntriesByName(n)[0]?.startTime; return m('obelisque:pret') === undefined ? null : Math.round(m('obelisque:pret') - m('obelisque:fin')); });
  await g(() => document.getElementById('go').click());
  const auToucher = { parti: await g(() => window.__game.started()), indicateur: await indic(p), perf: await g(() => window.__game.perfEtat()) };
  await p.waitForFunction(() => window.__game.started(), null, { timeout: 120000 });
  const tStart = await g(() => performance.now());
  if (!GARDE) await g(() => window.__game.garde(false));
  console.log(`construction ${file.split('/').slice(-2).join('/')} ; page prête aux tests en ${charge} ms ; préchauffage fini ${delai === null ? '?' : delai + ' ms'} après la fin du script ; avant le toucher (${ATTENTE} ms d'écran d'accueil) : ${avant.prog} programmes liés, ${avant.tex} textures allouées, ${avant.buf} tampons`);
  ctl('toucher après le préchauffage : le jeu part tout de suite, sans indicateur', pretAvant === true && auToucher.parti && !auToucher.indicateur, JSON.stringify({ pret: pretAvant, ...auToucher }));
  ctl('le garde-fou n\'a rien baissé avant le départ', auToucher.perf.pixelRatio === 1 && auToucher.perf.shadowsOn && auToucher.perf.crowdShown === 36, JSON.stringify(auToucher.perf));
  await phase('marche et regard, 0-10 s', () => marche(p, 10000));
  await phase('marche et regard, 10-20 s', () => marche(p, 10000));
  const tFin = await g(() => performance.now());
  const res = await p.evaluate(([tStart, tFin]) => {
    const f = window.__f.filter(e => e[0] >= tStart && e[0] <= tFin), dt = f.slice(1).map((e, i) => [e[0] - tStart, e[0] - f[i][0], e[1]]);
    const q = (s, k) => s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(1) : 0, tri = v => v.slice().sort((x, y) => x - y);
    const ref = q(tri(dt.filter(e => e[0] >= 10000).map(e => e[1])), 0.5);
    const st = (a, b) => { const v = dt.filter(e => e[0] >= a && e[0] < b), iv = tri(v.map(e => e[1])), cb = tri(v.map(e => e[2]));
      return { images: v.length, med: q(iv, 0.5), p95: q(iv, 0.95), max: q(iv, 1), acoups: v.filter(e => e[1] > 2 * ref).length, rappelMed: q(cb, 0.5), rappelMax: q(cb, 1) }; };
    return { '0-5 s': st(0, 5000), '5-10 s': st(5000, 10000), '10-20 s': st(10000, 20000), premieres: dt.slice(0, 6).map(e => +e[2].toFixed(1)), gros: dt.filter(e => e[0] < 10000 && e[1] > 1.6 * ref).map(e => [Math.round(e[0]), Math.round(e[1]), Math.round(e[2])]) };
  }, [tStart, tFin]);
  for (const k of ['0-5 s', '5-10 s', '10-20 s']) { const r = res[k]; console.log(`  ${k.padEnd(8)} ${String(r.images).padStart(4)} images ; intervalle méd ${r.med} p95 ${r.p95} max ${r.max} ms ; à-coups ${r.acoups} ; rappel méd ${r.rappelMed} max ${r.rappelMax} ms`); }
  console.log(`  MESURE ${JSON.stringify({ '0-5': res['0-5 s'], '5-10': res['5-10 s'], '10-20': res['10-20 s'] })}`);
  console.log(`  rappel des 6 premières images (ms) : ${JSON.stringify(res.premieres)}`);
  console.log(`  images à plus de 1,6 × la médiane dans les 10 premières s [instant, intervalle, rappel] : ${JSON.stringify(res.gros)}`);
  ctl('premières 5 s : aucune image à plus de 3 × la médiane du régime établi', res['0-5 s'].max <= 3 * res['10-20 s'].med, `max ${res['0-5 s'].max} ms contre médiane ${res['10-20 s'].med} ms en régime établi (10-20 s)`);
  await phase('coup de poing', async () => { await g(() => window.__game.punch()); const fait = await g(() => !window.__game.punchReady()); await wait(900); return fait; });
  await phase('coup de pied', async () => { await g(() => window.__game.kick()); const fait = await g(() => !window.__game.kickReady()); await wait(1200); return fait; });
  await phase('émote', async () => { await g(() => window.__game.emote(0)); await wait(800); return await g(() => window.__game.emotes().length > 0); });
  const pres = () => g(() => { const G = window.__game, r = G.remotes()[0]; G.setWalker({ x: r.x - 0.9, y: r.y, vx: 0, vy: 0, h: 0 }, 0); });
  await phase('Mannequin : poing, pied, prise au sol', async () => { await pres(); await wait(400); await g(() => window.__game.punch()); await wait(1500); await pres(); await g(() => window.__game.kick()); await wait(2500); await pres(); await wait(300); await g(() => window.__game.takedown()); const fait = await g(() => window.__game.duo() !== null); await wait(6000); return fait; });
  await phase('câlin', async () => { await wait(4000); await pres(); await wait(400); await g(() => window.__game.hug()); await wait(600); const fait = await g(() => window.__game.hugPair.size > 0); await wait(2000); return fait; });
  await phase('voiture', async () => { await g(() => { const G = window.__game, c = G.cars[0]; G.setWalker({ x: c.x + 1.6, y: c.y, vx: 0, vy: 0, h: 0 }, 0); }); await wait(600); await g(() => window.__game.enter()); await wait(600); const fait = await g(() => window.__game.mode() === 'car');
    await p.keyboard.down('KeyW'); await wait(2500); await p.keyboard.down('KeyA'); await wait(2500); await p.keyboard.up('KeyA'); await p.keyboard.up('KeyW'); await p.keyboard.down('KeyS'); await wait(2500); await p.keyboard.up('KeyS'); await g(() => { const G = window.__game; Object.assign(G.cars[G.driving()], { vf: 0, vl: 0 }); G.exit(); }); await wait(800); return fait; });
  await phase('concert', async () => { for (const [x, y, h] of [[71, -58, -1.57], [71, -66, -1.57], [60, -64, -0.9], [71, -70, -1.57], [80, -62, -2.2]]) { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]); await wait(1200); } await g(() => window.__game.punch()); await wait(1500); });
  await phase('camion à crêpes', async () => { await g(() => window.__game.setWalker({ x: 42, y: -33, vx: 0, vy: 0, h: -0.6 }, -0.6)); await wait(1500); await g(() => window.__game.setWalker({ x: 46, y: -36, vx: 0, vy: 0, h: -0.6 }, -0.6)); await wait(1500); });
  await phase('ballon', async () => { await g(() => window.__game.setWalker({ x: 29.6, y: 12, vx: 0, vy: 0, h: 3.14 }, 3.14)); await wait(600); await g(() => window.__game.grabBalloon()); await wait(5000); return await g(() => window.__game.meBody.fly.alt > 1); });
  await phase('effets et mobilier', async () => { await g(() => { const G = window.__game, w = G.walker, now = performance.now(); G.fx.puff(w.x + 1, w.y, now); G.fx.skid(w.x + 2, w.y, 0, 1, now); G.world.knockProp(0, 1, 0, now); const q = G.world.props[0]; G.setWalker({ x: q.x - 3, y: q.y, vx: 0, vy: 0, h: 0 }, 0); }); await wait(1500); });
  // tour de la place : grille de 30 m (niveaux de détail du décor réaffectés partout : réverbères, arbres, ramilles, personnes), regard alterné
  const grille = []; for (let y = -165; y <= 165; y += 30) for (let x = -100; x <= 100; x += 33) grille.push([x, y, (grille.length % 4) * 1.57]);
  await phase(`tour de la place (${grille.length} points)`, async () => { for (const [x, y, h] of grille) { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]); await wait(450); } });
  const fin = await snap();
  console.log(`  fin de partie : ${fin.prog} programmes liés (${fin.live} vivants), ${fin.tex} textures allouées (${fin.mem} vivantes), ${fin.buf} tampons ; préchauffage : ${JSON.stringify(await g(() => window.__game.chauffe?.() ?? null))} ; garde-fou : ${JSON.stringify(await g(() => window.__game.perfEtat()))}`);
  ctl('aucune erreur de page (1)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await p.context().close();
}

// --- 2) toucher avant la fin du préchauffage ---
if (!args.includes('--sans-tot')) {
  const { p, errs, phase, g } = await page();
  const t = await g(() => { const G = window.__game, pret = G.pret?.() ?? null; window.__gel = true; document.getElementById('go').click(); const e = document.getElementById('charge');
    return { pret, parti: G.started(), indicateur: !!e && getComputedStyle(e).display !== 'none', texte: e?.textContent ?? '', t: performance.now() }; });
  await p.screenshot({ path: process.cwd() + '/../qa/t34-chargement.png' });
  const fige = { indicateur: await indic(p), parti: await g(() => window.__game.started()) };
  await g(() => { window.__gel = false; window.__tDegel = performance.now(); });
  await g(() => document.getElementById('go')?.click());   // second toucher pendant l'attente : toujours un seul départ
  ctl('toucher avant la fin du préchauffage : indicateur affiché (encore à la capture), jeu pas encore parti', t.pret === false && !t.parti && t.indicateur && /Chargement/.test(t.texte) && fige.indicateur && !fige.parti, JSON.stringify({ ...t, capture: fige }));
  let parti = true; try { await p.waitForFunction(() => window.__game.started(), null, { timeout: 60000 }); } catch { parti = false; }
  const apres = await g(() => ({ dt: Math.round(performance.now() - performance.getEntriesByName('obelisque:fin')[0].startTime), pret: window.__game.pret?.() ?? null, accueil: getComputedStyle(document.getElementById('start')).display }));
  ctl('le jeu part seul une fois prêt, l\'indicateur et l\'accueil disparaissent', parti && apres.pret === true && !(await indic(p)) && apres.accueil === 'none', `prêt ${await g(() => Math.round(performance.getEntriesByName('obelisque:pret')[0].startTime - window.__tDegel))} ms après la reprise de la page (constructions différées finies d'une traite, puis préchauffage)`);
  if (!GARDE) await g(() => window.__game.garde(false));   // en émulation (7 i/s) le garde-fou coupe l'ombre au bout de 7 s, ce qui recompile les programmes éclairés (hors sujet ici)
  await phase('toucher tôt, marche et regard 5 s', () => marche(p, 5000));
  ctl('aucune erreur de page (2)', errs.length === 0, errs.slice(0, 3).join(' | '));
}
await b.close();
const bad = ctls.filter(x => !x).length;
console.log(`${ctls.length - bad}/${ctls.length} contrôles`);
process.exit(bad ? 1 : 0);
