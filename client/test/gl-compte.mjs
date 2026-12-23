// Compteurs du GPU et gestes de jeu partagés par test/demarrage.mjs (passe profonde) et test/chaud.mjs (passe rapide, T63).
// hook : installé avant tout script de la page (addInitScript) ; compte les programmes liés, textures, tampons et signatures d'état de
// rendu neufs (window.__c) et chaque image dessinée (window.__f). phasesJeu : gestes et lieux qui doivent n'avoir rien de neuf au GPU.

export const hook = opts => {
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
  // [instant, durée du rappel, horodatage de l'image] : une image a plusieurs rappels (le jeu, l'attente d'un test) de même horodatage
  window.__f = []; window.__images = 0; let derniere = -1;
  // window.__gel : la page est figée (rappels d'animation et minuteries retenus) le temps de photographier l'indicateur de chargement
  const raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window);
  // horloge simulée (calibrage) : jusqu'à ce que le jeu soit prêt, l'instant passé aux rappels avance du coût simulé de l'image précédente
  // (6 + 9 r² ms, r = finesse à laquelle elle a été rendue) ; ensuite, l'horloge réelle
  // acoup [n, ms] : une image sur n coûte ms de plus (envoi au GPU, ramasse-miettes)
  let nf = 0; const faux = opts?.faux ? r => 6 + 9 * r * r + (opts.acoup && ++nf % opts.acoup[0] === 0 ? opts.acoup[1] : 0) : null; let tf = null, tr = -1, rPrec = 0;
  const img = cb => raf(t => { if (window.__gel) { st(() => img(cb), 30); return; } const t0 = performance.now(); let tt = t;
    // window.__lent : chaque image coûte au moins ce temps, pour manquer la cible d'images quelle que soit la machine (B164)
    if (window.__lent) while (performance.now() - t0 < window.__lent);
    if (faux && window.__game && !window.__game.pret()) { if (t !== tr) { tr = t; tf = (tf ?? t) + (rPrec ? faux(rPrec) : 0); } tt = tf; }
    // window.__lent ms : processeur occupé une fois par image (puce graphique : le garde-fou n'agit que si la cadence visée est manquée)
    if (t !== derniere) { derniere = t; window.__images++; if (window.__lent) while (performance.now() - t0 < window.__lent); }
    cb(tt); const c = document.getElementById('gl'); if (c) rPrec = c.width / window.innerWidth; window.__f.push([t0, performance.now() - t0, t]); });
  window.requestAnimationFrame = img;
  window.setTimeout = (cb, ms, ...a) => { const f = () => { if (window.__gel) st(f, 30); else cb(...a); }; return st(f, ms); };
};
// marche en rond : un tour de regard complet toutes les 5 s (mêmes vues dans chaque fenêtre de 5 s : les fenêtres se comparent)
export const marche = async (p, ms) => { await p.keyboard.down('KeyW'); for (let i = 0; i < Math.round(ms / 500); i++) { await p.waitForTimeout(500); await p.evaluate(() => window.__game.setWalker({}, (window.__yaw = (window.__yaw ?? 2.3) + Math.PI / 5))); } await p.keyboard.up('KeyW'); };
// gestes et lieux après le départ (vraie boucle) : poing, pied, émote, promeneur, câlin, voiture, concert, camion, ballon, effets, tour de la place
// poser : attente à chaque point du tour (450 ms par défaut ; chaud.mjs attend en plus des images dessinées, T86)
export async function phasesJeu({ p, g, wait, phase, poser = () => wait(450) }) {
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
  await phase(`tour de la place (${grille.length} points)`, async () => { for (const [x, y, h] of grille) { await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, vx: 0, vy: 0, h }, h), [x, y, h]); await poser(); } });
}
// compteurGPU(p, ctl) : snap() lit les compteurs ; phase(nom, f) fait le geste f et vérifie que rien de neuf n'est arrivé au GPU
export function compteurGPU(p, ctl) {
  const snap = () => p.evaluate(() => ({ prog: window.__c.prog, tex: window.__c.tex, buf: window.__c.buf, etats: window.__c.etats, n: window.__c.log.length, live: window.__game.renderer.info.programs.length, mem: window.__game.renderer.info.memory.textures }));
  let prev = null;
  const phase = async (nom, f) => { prev ??= await snap(); const fait = await f(); const s = await snap(), quoi = await p.evaluate(n => [...new Set(window.__c.log.slice(n))].slice(0, 8), prev.n);
    const neuf = { prog: s.prog - prev.prog, tex: s.tex - prev.tex, buf: s.buf - prev.buf, etats: s.etats - prev.etats }; prev = s;
    ctl(`${nom} : rien de neuf au GPU${fait === undefined ? '' : ' et le geste a eu lieu'}`, neuf.prog + neuf.tex + neuf.buf + neuf.etats === 0 && fait !== false, `+${neuf.prog} programme(s), +${neuf.tex} texture(s), +${neuf.buf} tampon(s), +${neuf.etats} état(s) de rendu${quoi.length ? ' ' + JSON.stringify(quoi) : ''}${fait === false ? ' ; geste non fait' : ''}`); };
  return { snap, phase };
}
// B123 : attendre que n images entières aient été dessinées depuis maintenant (état posé), au lieu d'un délai fixe qui, sous charge,
// pouvait ne voir passer aucune image ; borné à 30 s
// (T85) Des images, pas des rappels : l'attente elle-même demande des rappels, qui comptaient pour des images dessinées.
export const images = (p, n) => p.evaluate(() => window.__images).then(n0 => p.waitForFunction(m => window.__images > m, n0 + n, { timeout: 30000, polling: 20 }));
