// T34 : fluidité des premières secondes. Vraie boucle d'animation (mode « #boucle »), vrai bouton de démarrage.
// 1) Toucher après le préchauffage : rien de neuf au GPU après le départ — programmes de nuanceurs (gl.linkProgram), textures
//    (texStorage2D/3D, texImage2D/3D), tampons de géométrie (bufferData) — par phase : marche et regard, coup de poing, coup de pied,
//    émote, prise sur un promeneur, câlin, voiture, concert, camion à crêpes, ballon, effets et mobilier, tour de la place (grille
//    de 30 m). Intervalle entre images sur 0–5 s, 5–10 s et 10–20 s (marche en rond : mêmes vues) ; à-coups = images à plus de 2 × la médiane de 10–20 s.
// 2) Toucher dès que la page répond (avant la fin du préchauffage) : l'indicateur de chargement s'affiche, le jeu part seul et
//    une seule fois, l'indicateur disparaît, et rien de neuf au GPU ensuite. Captures : qa/t34-chargement.png, qa/t34-depart.png.
// 3) Relecture T34 : la finesse est calibrée avant le départ (au toucher, elle vaut le niveau calibré) ; l'ombre coupée par le
//    garde-fou ne lie aucun programme et ne crée aucun état de rendu ; attente bornée (constructions différées qui ne finissent
//    jamais : départ au bout de 10 s ; construction qui lève une erreur : départ normal) ; calibrage à horloge simulée (facteur
//    d'échelle 2, coût d'image 6 + 9 r² ms) : niveau exact, essais exacts, puis reprise à la visite suivante (localStorage).
// États de rendu : à chaque appel de dessin, signature programme × cible × mélange × masque de couleur × topologie × disposition des
// attributs (clé approchée d'un état de pipeline Metal) ; une signature neuve en jeu = un état que le pilote crée au premier dessin.
// Usage : node test/demarrage.mjs [index.html] [--attente=ms sur l'écran d'accueil une fois le jeu prêt (ou 25 s au plus), défaut 1000] [--garde] [--sans-tot] [--partie=1|2|3]
//  --garde : garde-fou de fluidité laissé actif après le départ (sinon coupé : coût d'image à réglages constants)
// Sort en erreur si un contrôle échoue. Temps : SwiftShader, à comparer seulement entre constructions mesurées sur la même machine.
import { chromium } from 'playwright';
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')) ?? process.cwd() + '/dist/index.html';
const opt = n => args.find(a => a.startsWith('--' + n + '='))?.split('=')[1];
const ATTENTE = +(opt('attente') ?? 1000), GARDE = args.includes('--garde'), PARTIE = args.includes('--sans-tot') ? '1' : opt('partie') ?? '';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctls = []; const ctl = (nom, ok, detail = '') => { ctls.push(ok); console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${nom}${detail ? ' — ' + detail : ''}`); };
const hook = opts => {
  const C = window.__c = { prog: 0, tex: 0, buf: 0, etats: 0, log: [] };
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) {
    const gl = orig.call(this, type, o);
    if (!gl || type !== 'webgl2' || gl.__hooked) return gl; gl.__hooked = true;
    const wrap = (n, f) => { const g = gl[n].bind(gl); gl[n] = (...a) => { f(a); return g(...a); }; };
    wrap('linkProgram', () => { C.prog++; C.log.push('programme'); });
    for (const n of ['texStorage2D', 'texStorage3D', 'texImage2D', 'texImage3D', 'compressedTexImage2D']) wrap(n, a => { C.tex++; C.log.push(n + ' ' + (n.startsWith('texStorage') || a.length >= 9 ? a[3] + 'x' + a[4] : 'image')); });
    // tampon de géométrie neuf : bufferData (les mises à jour passent par bufferSubData)
    wrap('bufferData', a => { C.buf++; C.log.push('tampon ' + (a[1]?.byteLength ?? a[1])); });
    // états de rendu : l'état courant est suivi par les appels qui le changent (aucune lecture gl.get* par dessin)
    const ids = new WeakMap(); let nid = 0; const id = o => { if (!o) return 0; if (!ids.has(o)) ids.set(o, ++nid); return ids.get(o); };
    const E = { prog: 0, fb: 0, blend: false, bf: '', be: '', cm: '1111', vao: null }, vide = { a: new Map(), sig: null }, vaos = new WeakMap(), vues = new Set();
    const va = () => E.vao ? vaos.get(E.vao) ?? (vaos.set(E.vao, { a: new Map(), sig: null }), vaos.get(E.vao)) : vide;
    const att = i => { const v = va(); v.sig = null; let x = v.a.get(i); if (!x) v.a.set(i, x = { on: false, f: '', d: 0 }); return x; };
    wrap('useProgram', a => { E.prog = id(a[0]); }); wrap('bindFramebuffer', a => { if (a[0] !== 0x8CA8) E.fb = id(a[1]); });
    wrap('enable', a => { if (a[0] === 0x0BE2) E.blend = true; }); wrap('disable', a => { if (a[0] === 0x0BE2) E.blend = false; });
    wrap('blendFunc', a => { E.bf = a.join(','); }); wrap('blendFuncSeparate', a => { E.bf = a.join(','); });
    wrap('blendEquation', a => { E.be = a.join(','); }); wrap('blendEquationSeparate', a => { E.be = a.join(','); });
    wrap('colorMask', a => { E.cm = a.map(x => +x).join(''); }); wrap('bindVertexArray', a => { E.vao = a[0]; });
    wrap('enableVertexAttribArray', a => { att(a[0]).on = true; }); wrap('disableVertexAttribArray', a => { att(a[0]).on = false; });
    wrap('vertexAttribPointer', a => { att(a[0]).f = a.slice(1).join(','); }); wrap('vertexAttribIPointer', a => { att(a[0]).f = 'i' + a.slice(1).join(','); });
    wrap('vertexAttribDivisor', a => { att(a[0]).d = a[1]; });
    const dessin = a => { const v = va(); v.sig ??= [...v.a].filter(e => e[1].on).sort((x, y) => x[0] - y[0]).map(e => `${e[0]}:${e[1].f}/${e[1].d}`).join(';');
      const k = `p${E.prog}|c${E.fb}|${E.blend ? E.bf + '/' + E.be : 'opaque'}|${E.cm}|t${a[0]}|${v.sig}`;
      if (!vues.has(k)) { vues.add(k); C.etats++; C.log.push('état ' + k.slice(0, 60)); } };
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) wrap(n, dessin);
    return gl;
  };
  window.__f = [];   // [instant, durée du rappel]
  // window.__gel : la page est figée (rappels d'animation et minuteries retenus) le temps de photographier l'indicateur de chargement
  const raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window);
  // horloge simulée (calibrage) : jusqu'à ce que le jeu soit prêt, l'instant passé aux rappels avance du coût simulé de l'image précédente
  // (6 + 9 r² ms, r = finesse à laquelle elle a été rendue) ; ensuite, l'horloge réelle
  // acoup [n, ms] : une image sur n coûte ms de plus (envoi au GPU, ramasse-miettes)
  let nf = 0; const faux = opts?.faux ? r => 6 + 9 * r * r + (opts.acoup && ++nf % opts.acoup[0] === 0 ? opts.acoup[1] : 0) : null; let tf = null, tr = -1, rPrec = 0;
  const img = cb => raf(t => { if (window.__gel) { st(() => img(cb), 30); return; } const t0 = performance.now(); let tt = t;
    if (faux && window.__game && !window.__game.pret()) { if (t !== tr) { tr = t; tf = (tf ?? t) + (rPrec ? faux(rPrec) : 0); } tt = tf; }
    cb(tt); const c = document.getElementById('gl'); if (c) rPrec = c.width / window.innerWidth; window.__f.push([t0, performance.now() - t0]); });
  window.requestAnimationFrame = img;
  window.setTimeout = (cb, ms, ...a) => { const f = () => { if (window.__gel) st(f, 30); else cb(...a); }; return st(f, ms); };
};
async function page({ echelle = 1, hash = '#boucle', faux = false, acoup = false, ctx = null, avant = null } = {}) {
  ctx ??= await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: echelle, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(), errs = [], avis = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (m.type() === 'warning') avis.push(m.text()); });
  await p.addInitScript(hook, { faux, acoup }); if (avant) await p.addInitScript(avant);
  const t0 = Date.now(); await p.goto('file://' + file + hash); await p.waitForFunction(() => window.__game);
  const snap = () => p.evaluate(() => ({ prog: window.__c.prog, tex: window.__c.tex, buf: window.__c.buf, etats: window.__c.etats, n: window.__c.log.length, live: window.__game.renderer.info.programs.length, mem: window.__game.renderer.info.memory.textures }));
  let prev = null; const phases = [];
  const phase = async (nom, f) => { prev ??= await snap(); const fait = await f(); const s = await snap(), quoi = await p.evaluate(n => [...new Set(window.__c.log.slice(n))].slice(0, 8), prev.n);
    const neuf = { prog: s.prog - prev.prog, tex: s.tex - prev.tex, buf: s.buf - prev.buf, etats: s.etats - prev.etats }; prev = s; phases.push({ nom, ...neuf });
    ctl(`${nom} : rien de neuf au GPU${fait === undefined ? '' : ' et le geste a eu lieu'}`, neuf.prog + neuf.tex + neuf.buf + neuf.etats === 0 && fait !== false, `+${neuf.prog} programme(s), +${neuf.tex} texture(s), +${neuf.buf} tampon(s), +${neuf.etats} état(s) de rendu${quoi.length ? ' ' + JSON.stringify(quoi) : ''}${fait === false ? ' ; geste non fait' : ''}`); };
  return { p, errs, avis, ctx, charge: Date.now() - t0, snap, phase, g: f => p.evaluate(f), wait: ms => p.waitForTimeout(ms) };
}
// marche en rond : un tour de regard complet toutes les 5 s (mêmes vues dans chaque fenêtre de 5 s : les fenêtres se comparent)
const marche = async (p, ms) => { await p.keyboard.down('KeyW'); for (let i = 0; i < Math.round(ms / 500); i++) { await p.waitForTimeout(500); await p.evaluate(() => window.__game.setWalker({}, (window.__yaw = (window.__yaw ?? 2.3) + Math.PI / 5))); } await p.keyboard.up('KeyW'); };
// B123 : attendre que n images entières aient été dessinées depuis maintenant (état posé), au lieu d'un délai fixe qui, sous charge,
// pouvait ne voir passer aucune image ; borné à 30 s
const images = (p, n) => p.evaluate(n => window.__f.length, n).then(n0 => p.waitForFunction(m => window.__f.length >= m, n0 + n, { timeout: 30000 }));
const indic = p => p.evaluate(() => { const e = document.getElementById('charge'); return !!e && getComputedStyle(e).display !== 'none'; });

// --- 1) toucher après le préchauffage ---
if (!PARTIE || PARTIE === '1') {
  const { p, errs, charge, snap, phase, g, wait } = await page();
  await p.waitForFunction(() => window.__game.pret?.() ?? true, null, { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(ATTENTE);
  const pretAvant = await g(() => window.__game.pret?.() ?? null), avant = await snap();
  const delai = await g(() => { const m = n => performance.getEntriesByName(n)[0]?.startTime; return m('obelisque:pret') === undefined ? null : Math.round(m('obelisque:pret') - m('obelisque:fin')); });
  await g(() => document.getElementById('go').click());
  const auToucher = { parti: await g(() => window.__game.started()), indicateur: await indic(p), perf: await g(() => window.__game.perfEtat()) };
  await p.waitForFunction(() => window.__game.started(), null, { timeout: 120000 });
  const tStart = await g(() => performance.now());
  if (!GARDE) await g(() => window.__game.garde(false));
  console.log(`construction ${file.split('/').slice(-2).join('/')} ; page prête aux tests en ${charge} ms ; préchauffage fini ${delai === null ? '?' : delai + ' ms'} après la fin du script ; avant le toucher (${ATTENTE} ms d'écran d'accueil une fois prêt) : ${avant.prog} programmes liés, ${avant.tex} textures allouées, ${avant.buf} tampons`);
  ctl('toucher après le préchauffage : le jeu part tout de suite, sans indicateur', pretAvant === true && auToucher.parti && !auToucher.indicateur, JSON.stringify({ pret: pretAvant, ...auToucher }));
  // finesse calibrée avant le toucher : le niveau du toucher est celui du calibrage, qui a tenu la cible à son dernier essai à ce niveau
  // ou est le plus grossier ; 6 essais et 3,5 s au plus ; ni l'ombre ni la foule ne sont touchées avant le départ
  { const c = auToucher.perf.calib, tenu = c?.essais.filter(e => e[0] === c.finesse).pop();
    ctl('finesse calibrée avant le départ : niveau posé d\'un coup, ombre et foule intactes, un seul départ', !!c && auToucher.perf.pixelRatio === c.finesse && c.essais.length >= 1 && c.essais.length <= 6 && c.ms <= 3500 && (c.finesse === 0.75 || (!!tenu && tenu[1] >= 50)) && c.essais.filter(e => e[0] > c.finesse).every(e => e[1] < 50) && auToucher.perf.shadowsOn && auToucher.perf.crowdShown === 36 && auToucher.perf.departs === 1, JSON.stringify(auToucher.perf)); }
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
  const pres = () => g(() => { const G = window.__game; G.holdPed(9, 22.5, -30, Math.PI); G.minds[9].calm = true; G.setWalker({ x: 21.6, y: -30, vx: 0, vy: 0, h: 0 }, 0); });
  await phase('Promeneur : poing, pied, prise au sol', async () => { await pres(); await wait(400); await g(() => window.__game.punch()); await wait(1500); await pres(); await g(() => window.__game.kick()); await wait(2500); await pres(); await wait(300); await g(() => window.__game.takedown()); const fait = await g(() => window.__game.duo() !== null); await wait(6000); return fait; });
  await phase('câlin', async () => { await wait(4000); await pres(); await wait(400); await g(() => window.__game.hug()); await wait(600); const fait = await g(() => window.__game.hugPair.size > 0); await wait(2000); return fait; });
  await phase('voiture', async () => { await g(() => { const G = window.__game, c = G.cars[0]; G.setWalker({ x: c.x + 1.6, y: c.y, vx: 0, vy: 0, h: 0 }, 0); }); await wait(600); await g(() => window.__game.enter()); await wait(600); const fait = await g(() => window.__game.mode() === 'car');
    await p.keyboard.down('KeyW'); await wait(2500); await p.keyboard.down('KeyA'); await wait(2500); await p.keyboard.up('KeyA'); await p.keyboard.up('KeyW'); await p.keyboard.down('KeyS'); await wait(2500); await p.keyboard.up('KeyS'); await g(() => { const G = window.__game; Object.assign(G.cars[G.driving()], { vf: 0, vl: 0 }); G.exit(); }); await wait(800); return fait; });
  // T67 : étincelles, poussière, boule de feu et débris de chocs (moyen et épave) tout autour du joueur, sans voiture
  await phase('choc', async () => { await g(() => { const G = window.__game, w = G.walker; for (let k = 0; k < 4; k++) G.chocFx(w.x + Math.cos(k * 1.5708) * 6, w.y + Math.sin(k * 1.5708) * 6, 20, 2 + k % 2); }); await wait(600);
    const vu = await g(() => { const e = window.__game.boom(); return e.dessine && e.debris.dessine === 2; }); await wait(1500); return vu; });
  await phase('concert', async () => { for (const [x, y, h] of [[71, -58, -1.57], [71, -66, -1.57], [60, -64, -0.9], [71, -70, -1.57], [80, -62, -2.2]]) { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]); await wait(1200); } await g(() => window.__game.punch()); await wait(1500); });
  await phase('camion à crêpes', async () => { await g(() => window.__game.setWalker({ x: 42, y: -33, vx: 0, vy: 0, h: -0.6 }, -0.6)); await wait(1500); await g(() => window.__game.setWalker({ x: 46, y: -36, vx: 0, vy: 0, h: -0.6 }, -0.6)); await wait(1500); });
  await phase('ballon', async () => { await g(() => window.__game.setWalker({ x: 29.6, y: 12, vx: 0, vy: 0, h: 3.14 }, 3.14)); await wait(600); await g(() => window.__game.grabBalloon()); await wait(5000); return await g(() => window.__game.meBody.fly.alt > 1); });
  await phase('effets et mobilier', async () => { await g(() => { const G = window.__game, w = G.walker, now = performance.now(); G.fx.puff(w.x + 1, w.y, now); for (let i = 0; i < 14; i++) G.fx.car(99, { x: w.x + 2 + i * 0.25, y: w.y, h: 0, vx: i ? 10 : 0, vy: i ? 7 : 0 }, 1 / 60, now); G.world.knockProp(0, 1, 0, now); const q = G.world.props[0]; G.setWalker({ x: q.x - 3, y: q.y, vx: 0, vy: 0, h: 0 }, 0); }); await wait(1500); });
  // tour de la place : grille de 30 m (niveaux de détail du décor réaffectés partout : réverbères, arbres, ramilles, personnes), regard alterné
  const grille = []; for (let y = -165; y <= 165; y += 30) for (let x = -100; x <= 100; x += 33) grille.push([x, y, (grille.length % 4) * 1.57]);
  await phase(`tour de la place (${grille.length} points)`, async () => { for (const [x, y, h] of grille) { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]); await wait(450); } });
  // Garde-fou laissé agir (en émulation la cible n'est jamais tenue : il coupe l'ombre dynamique au bout de 3 s) : aucun programme, aucun
  // état de rendu neuf, aucune image longue ; appels de dessin et triangles en moins ; ombre remise : rien de lié non plus
  await g(() => window.__game.setWalker({ x: 0, y: -30, vx: 0, vy: 0, h: 1.57 }, 1.57)); await wait(1500); await images(p, 3);
  const ombre = { avec: await g(() => { const r = window.__game.renderer.info.render; return { dc: r.calls, tri: r.triangles }; }) };
  const tO = await g(() => performance.now());
  await phase('ombre coupée par le garde-fou', async () => { await g(() => window.__game.garde(true)); try { await p.waitForFunction(() => !window.__game.perfEtat().shadowsOn, null, { timeout: 30000 }); } catch { return false; }
    await g(() => window.__game.garde(false)); await images(p, 3); ombre.sans = await g(() => { const r = window.__game.renderer.info.render; return { dc: r.calls, tri: r.triangles }; }); return true; });
  { const iv = await p.evaluate(tO => { const f = window.__f.filter(e => e[0] >= tO), d = f.slice(1).map((e, i) => e[0] - f[i][0]).sort((x, y) => x - y); return { med: d[d.length >> 1], max: d[d.length - 1] }; }, tO);
    ctl('ombre coupée : moins d\'appels de dessin et de triangles, aucune image longue (≤ 3 × la médiane)', ombre.sans && ombre.sans.dc < ombre.avec.dc && ombre.sans.tri < ombre.avec.tri && iv.max <= 3 * iv.med, `${ombre.avec.dc} → ${ombre.sans?.dc} appels, ${ombre.avec.tri} → ${ombre.sans?.tri} triangles ; image la plus longue ${Math.round(iv.max)} ms, médiane ${Math.round(iv.med)} ms`); }
  await phase('ombre remise', async () => { await g(() => window.__game.world.setShadows(true)); await images(p, 3); const r = await g(() => { const r = window.__game.renderer.info.render; return { dc: r.calls, tri: r.triangles }; }); ombre.remise = r; return r.dc > ombre.sans.dc && r.tri - ombre.sans.tri >= 0.8 * (ombre.avec.tri - ombre.sans.tri); });
  console.log(`  ombre remise : ${ombre.remise?.dc} appels, ${ombre.remise?.tri} triangles`);
  const fin = await snap();
  console.log(`  fin de partie : ${fin.prog} programmes liés (${fin.live} vivants), ${fin.tex} textures allouées (${fin.mem} vivantes), ${fin.buf} tampons ; préchauffage : ${JSON.stringify(await g(() => window.__game.chauffe?.() ?? null))} ; garde-fou : ${JSON.stringify(await g(() => window.__game.perfEtat()))}`);
  ctl('aucune erreur de page (1)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await p.context().close();
}

// --- 2) toucher avant la fin du préchauffage ---
if (!PARTIE || PARTIE === '2') {
  const { p, errs, phase, g } = await page();
  const t = await g(() => { const G = window.__game, pret = G.pret?.() ?? null; window.__gel = true; document.getElementById('go').click(); const e = document.getElementById('charge'), a = e?.firstElementChild?.nextElementSibling?.getAnimations?.()[0] ?? e?.querySelector('div')?.getAnimations?.()[0];
    return { pret, parti: G.started(), indicateur: !!e && getComputedStyle(e).display !== 'none', texte: e?.textContent ?? '', t: performance.now(), anneau: a ? a.constructor.name + ' ' + a.animationName + ' ' + a.playState : 'aucune animation' }; });
  ctl('anneau de l\'indicateur : animation CSS (@keyframes) en cours', t.anneau === 'CSSAnimation charge-tour running', t.anneau);
  await p.screenshot({ path: process.cwd() + '/../qa/t34-chargement.png' });
  const fige = { indicateur: await indic(p), parti: await g(() => window.__game.started()) };
  await g(() => { window.__gel = false; window.__tDegel = performance.now(); });
  await g(() => document.getElementById('go')?.click());   // second toucher pendant l'attente : toujours un seul départ
  ctl('toucher avant la fin du préchauffage : indicateur affiché (encore à la capture), jeu pas encore parti', t.pret === false && !t.parti && t.indicateur && /Chargement/.test(t.texte) && fige.indicateur && !fige.parti, JSON.stringify({ ...t, capture: fige }));
  let parti = true; try { await p.waitForFunction(() => window.__game.started(), null, { timeout: 60000 }); } catch { parti = false; }
  const apres = await g(() => ({ dt: Math.round(performance.now() - performance.getEntriesByName('obelisque:fin')[0].startTime), pret: window.__game.pret?.() ?? null, accueil: getComputedStyle(document.getElementById('start')).display }));
  ctl('le jeu part seul une fois prêt, l\'indicateur et l\'accueil disparaissent', parti && apres.pret === true && !(await indic(p)) && apres.accueil === 'none', `prêt ${await g(() => Math.round(performance.getEntriesByName('obelisque:pret')[0].startTime - window.__tDegel))} ms après la reprise de la page (constructions différées finies d'une traite, puis préchauffage)`);
  await p.waitForTimeout(600); await p.screenshot({ path: process.cwd() + '/../qa/t34-depart.png' });   // caméra du jeu, juste après le départ
  { const e = await g(() => window.__game.perfEtat()), dt = await g(() => Math.round(performance.getEntriesByName('obelisque:pret')[0].startTime - window.__tDegel));
    // (machine très chargée : au-delà de 10 s d'attente, le départ est forcé sans calibrage, c'est le comportement voulu)
    ctl('toucher tôt : finesse calibrée derrière l\'indicateur avant le départ, un seul départ malgré deux touchers', (dt >= 9500 || (!!e.calib && e.pixelRatio === e.calib.finesse)) && e.departs === 1, `${dt} ms d'attente ; ${JSON.stringify(e)}`); }
  // garde-fou laissé actif : en émulation il coupe l'ombre au bout de 3 s, sans rien lier
  await phase('toucher tôt, garde-fou actif, marche et regard 8 s', async () => { await marche(p, 8000); return await g(() => !window.__game.perfEtat().shadowsOn); });
  ctl('aucune erreur de page (2)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await p.context().close();   // sinon cette partie continue de tourner et ralentit les pages suivantes
}
// --- 3) attente bornée, erreur dans une construction différée, calibrage à horloge simulée ---
if (!PARTIE || PARTIE === '3') {
  { // les constructions différées ne finissent jamais (« #boucle-fige ») : SOLO touché, indicateur, départ quand même au bout de 10 s
    const { p, errs, avis, g } = await page({ hash: '#boucle-fige' });
    await p.waitForTimeout(1500); await g(() => { window.__tTouche = performance.now(); document.getElementById('solo').click(); });
    const pendant = { indicateur: await indic(p), parti: await g(() => window.__game.started()) };
    await p.waitForTimeout(8000); const a8 = await g(() => window.__game.started());
    let parti = true; try { await p.waitForFunction(() => window.__game.started(), null, { timeout: 15000 }); } catch { parti = false; }
    const dt = await g(() => Math.round((performance.getEntriesByName('obelisque:pret')[0]?.startTime ?? 1e9) - window.__tTouche)), e = await g(() => window.__game.perfEtat());
    ctl('attente bornée : sans fin de préchauffage, le jeu part quand même entre 9,9 et 10,5 s après le toucher, une fois, indicateur retiré', pendant.indicateur && !pendant.parti && !a8 && parti && dt >= 9900 && dt <= 10500 && !(await indic(p)) && e.departs === 1 && avis.some(a => /Chargement trop long/.test(a)), `départ ${dt} ms après le toucher ; ${JSON.stringify({ pendant, a8, departs: e.departs, avis: avis.length })}`);
    ctl('aucune erreur de page (3)', errs.length === 0, errs.slice(0, 3).join(' | '));
    await p.context().close(); }
  { // une construction différée lève une erreur (computeBoundingSphere des maillages instanciés saboté une fois, dès que la page répond ; la construction des figures en est un appelant) : erreur notée, le jeu est prêt et part
    const { p, errs, g } = await page();
    const reste = await g(() => { const G = window.__game, im = G.scene.children.find(c => c.isInstancedMesh), P = Object.getPrototypeOf(im), cbs = P.computeBoundingSphere; P.computeBoundingSphere = function (...a) { P.computeBoundingSphere = cbs; window.__panne = true; throw new Error('panne voulue'); }; return G.pret(); });
    await g(() => { window.__tTouche = performance.now(); document.getElementById('go').click(); });
    let parti = true; try { await p.waitForFunction(() => window.__game.started(), null, { timeout: 30000 }); } catch { parti = false; }
    const e = await g(() => ({ ...window.__game.perfEtat(), panne: window.__panne === true, dt: Math.round((performance.getEntriesByName('obelisque:pret')[0]?.startTime ?? 1e9) - window.__tTouche) }));
    ctl('construction différée en erreur : erreur notée, le jeu part quand même, calibré, une fois', reste === false && e.panne && errs.some(x => /panne voulue/.test(x)) && parti && (!!e.calib || e.dt >= 9500) && e.departs === 1 && !(await indic(p)), JSON.stringify({ pretAuSabotage: reste, panne: e.panne, erreurs: errs.map(x => x.slice(0, 400)), parti, dt: e.dt, departs: e.departs, calib: e.calib, indicateur: await indic(p) }));
    await p.context().close(); }
  { // calibrage à horloge simulée, facteur d'échelle 2 : coût 6 + 9 r² ms, donc 1,125 tient (57 i/s) et 1,25 non (49,8 i/s)
    const lire = async P => { await P.p.waitForFunction(() => window.__game.pret(), null, { timeout: 120000 }); return P.g(() => ({ ...window.__game.perfEtat(), memo: localStorage.getItem('obelisque.finesse') })); };
    const P1 = await page({ echelle: 2, faux: true }), e1 = await lire(P1);
    ctl('calibrage simulé (première visite, départ à x2) : essais 2 · 0,75 · 1,375 · 1,125 · 1,25, finesse 1,125 retenue', JSON.stringify(e1.calib?.essais.map(e => e[0])) === '[2,0.75,1.375,1.125,1.25]' && e1.pixelRatio === 1.125 && e1.memo === '1.125', JSON.stringify(e1));
    await P1.p.close();
    const P2 = await page({ echelle: 2, faux: true, ctx: P1.ctx }), e2 = await lire(P2);
    ctl('visite suivante : part du niveau retenu (1,125 tient), essaie le plus fin puis par moitiés (2 · 1,625 · 1,375 · 1,25 ne tiennent pas), reste à 1,125', JSON.stringify(e2.calib?.essais.map(e => e[0])) === '[1.125,2,1.625,1.375,1.25]' && e2.pixelRatio === 1.125 && e2.memo === '1.125', JSON.stringify(e2));
    await P2.p.close();
    const P3 = await page({ echelle: 2, faux: true, ctx: P1.ctx, avant: () => { if (!sessionStorage.getItem('fait')) { sessionStorage.setItem('fait', '1'); localStorage.setItem('obelisque.finesse', '1d'); } } }), e3 = await lire(P3);
    // (flou, 20 déc.) le cliquet « d » est retiré : un ancien « 1d » n'est qu'un point de départ, la recherche va jusqu'au plus fin
    ctl('ancien niveau « 1d » (descente en jeu) : point de départ seulement, la visite cherche plus fin et retrouve 1,125', JSON.stringify(e3.calib?.essais.map(e => e[0])) === '[1,2,1.5,1.25,1.125]' && e3.pixelRatio === 1.125 && e3.memo === '1.125', JSON.stringify(e3));
    const P4 = await page({ echelle: 1, faux: true, acoup: [9, 40] }), e4 = await lire(P4);
    ctl('un à-coup isolé (+40 ms, une image sur neuf, au plus un par essai) pendant le calibrage (x1 : 15 ms, 66 i/s) : non compté, x1 tient', JSON.stringify(e4.calib?.essais.map(e => e[0])) === '[1]' && e4.pixelRatio === 1, JSON.stringify(e4));
    const P5 = await page({ echelle: 1, faux: true, acoup: [4, 25] }), e5 = await lire(P5);
    ctl('à-coups répétés (+25 ms une image sur quatre, 47 i/s en moyenne à x1) : tous comptés, x1 ne tient pas, 0,875 retenu', JSON.stringify(e5.calib?.essais.map(e => e[0])) === '[1,0.75,0.875]' && e5.pixelRatio === 0.875, JSON.stringify(e5));
    await P5.ctx.close();
    await P4.ctx.close();
    ctl('aucune erreur de page (calibrage simulé)', P1.errs.length + P2.errs.length + P3.errs.length + P4.errs.length + P5.errs.length === 0, [...P1.errs, ...P2.errs, ...P3.errs, ...P4.errs, ...P5.errs].slice(0, 3).join(' | '));
    await P1.ctx.close(); }
}
await b.close();
const bad = ctls.filter(x => !x).length;
console.log(`${ctls.length - bad}/${ctls.length} contrôles`);
process.exit(bad ? 1 : 0);
