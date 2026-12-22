import { chromium } from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('../qa', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 3 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
// band : [haut, bas] en fraction de la hauteur, pour ne garder que la bande où se tiennent les personnages
// Garde : une capture de personnages où personne n'est dessiné fait échouer le script (shot() renvoie le nombre dessiné)
const empty = []; const need = (name, r) => { if (r === 0) empty.push(name); };
const shot = async (name, fn, arg, band) => { const r = await p.evaluate(fn, arg); need(name, r); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 86, ...(band ? { clip: { x: 0, y: 520 * band[0], width: 1100, height: 520 * (band[1] - band[0]) } } : {}) }); console.log(name, JSON.stringify(r ?? null)); };
// Casting : les dix profils alignés, de face, sur le terre-plein
const line = (phaseStep, speed) => { const g = window.__game; g.setWalker({ x: -70, y: 50 }); g.step(1);
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; if (i < 10) { g.people.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); pd.st.x = 70 - 6.3 + i * 1.4; pd.st.y = -45; pd.st.h = -Math.PI / 2; pd.phase = i * phaseStep; pd.amp = speed; pd.tilt = 0; pd.z = 0; } else { pd.st.x = -70; pd.st.y = 112; } }
  g.render(); };
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); const g = window.__game; g.shot(70, 1.45, 45 + 8.5, 70, 1.0, 45, 30); }, [0, 0]).catch(async () => {});
await p.evaluate(src => { window.__line = src; }, line.toString());
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); return window.__game.shot(70, 1.5, 45 + 9.5, 70, 0.95, 45, 30); }, [0, 0]);
await shot('p-visages-1', () => window.__game.shot(66.5, 1.68, 45 + 2.6, 66.5, 1.62, 45, 32));
await shot('p-visages-2', () => window.__game.shot(73.5, 1.68, 45 + 2.6, 73.5, 1.62, 45, 32));
// Gros plans : visage de face à 0,9 m, coiffure de trois quarts arrière, manches et ourlets à 1,5 m, assemblés en planches
const H = JSON.parse(fs.readFileSync('../tools/humans/profiles.json', 'utf8')).map(q => (q.male > 0.5 ? 1.77 : 1.64) + 0.06 * q.height);
const board = async (name, cols, cells) => { const imgs = [];
  for (const [fn, arg] of cells) { need(name, await p.evaluate(fn, arg)); imgs.push((await p.screenshot({ type: 'jpeg', quality: 90, clip: { x: 370, y: 40, width: 360, height: 440 } })).toString('base64')); }
  const url = await p.evaluate(async ([imgs, cols]) => { const ims = await Promise.all(imgs.map(b => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/jpeg;base64,' + b; })));
    const w = ims[0].width, h = ims[0].height, cv = document.createElement('canvas'); cv.width = w * cols; cv.height = h * Math.ceil(ims.length / cols); const c = cv.getContext('2d');
    ims.forEach((im, i) => c.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h)); return cv.toDataURL('image/jpeg', 0.86); }, [imgs, cols]);
  fs.writeFileSync(`../qa/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(name); };
const X = i => 70 - 6.3 + i * 1.4;
await board('p-portraits', 5, H.map((h, i) => [([x, y]) => window.__game.shot(x, y, 45 + 0.9, x, y - 0.02, 45, 30), [X(i), h - 0.1]]));
await board('p-coiffures', 5, H.map((h, i) => [([x, y]) => window.__game.shot(x + 0.62, y + 0.12, 45 - 0.62, x, y - 0.04, 45, 30), [X(i), h - 0.1]]));
await board('p-ourlets', 5, H.map((h, i) => [([x, y]) => window.__game.shot(x + 0.9, y, 45 + 1.3, x, y - 0.1, 45, 38), [X(i), h * 0.62]]));
await shot('p-dos', () => window.__game.shot(70, 1.5, 45 - 9.5, 70, 0.95, 45, 30));
// Mise en scène directe : n exemplaires du même profil alignés, chacun à un instant différent du cycle (une séquence d'images en une capture).
// Chacun est tourné par rapport à la caméra (vrai profil, vraie face, vrai dos), pour que la perspective ne fausse pas la lecture.
// o : { pf, n, gap, speed, view: 'profil' | 'face' | 'dos', up, tilt, hug, lull, cyc, dt, camY, lookY, dist, fov, act, len }
// act : geste (0 direct, 1 crochet, 2 réaction tête, 3 réaction buste, 4 chute en arrière) réparti sur la séquence, len : sa durée en s
const stage = o => { const g = window.__game, P = g.people, n = o.n ?? 8, gap = o.gap ?? 1.5, t = o.t ?? 3;
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  const d = o.dist ?? Math.max(6, n * gap * 0.74 + 1.5), cz = 45 + d;
  for (let i = 0; i < n; i++) { const k = o.view === 'profil' ? i : n - 1 - i, x = 70 + (i - (n - 1) / 2) * gap, toCam = Math.atan2(-d, 70 - x);
    P.look(i, o.pf ?? 0, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46][(o.pf ?? 0) % 4]); P.debug(i, o.cyc ?? k / n, o.up === undefined ? 1 : o.up === 'seq' ? k / (n - 1) : o.up);   // 1 : efface un relevé laissé par une séquence précédente
    const q = { x, y: -45, h: o.view === 'profil' ? toCam + Math.PI / 2 : o.view === 'dos' ? toCam + Math.PI : toCam, phase: 0, speed: o.speed ?? 0, tilt: o.tilt ?? 0, hug: !!o.hug, lull: !!o.lull, act: o.act, actT: o.act === undefined ? undefined : 0.02 + k / (n - 1) * (o.len - 0.04) };
    if (o.tilt) for (let k = 12; k >= 1; k--) P.pose(i, { ...q, tilt: o.tilt - 0.0001 * k }, t - k * 0.1);   // au sol depuis plus d'une seconde : fin du clip de chute
    P.pose(i, q, t + (o.dt ?? 0) * i); }
  P.commit(70, cz); return g.shot(70, o.camY ?? 1.2, cz, 70, o.lookY ?? 0.92, 45, o.fov ?? 30); };
await p.evaluate(src => { window.__stage = eval('(' + src + ')'); }, stage.toString());
const seq = (name, o, band = [0.3, 0.72]) => shot(name, o => window.__stage(o), o, band);
for (const [nm, speed] of [['marche', 1.3], ['trot', 3.4], ['course', 6.2]]) for (const view of ['profil', 'face', 'dos']) await seq(`p-seq-${nm}-${view}`, { pf: 0, speed, view });
await seq('p-seq-course-profil-f', { pf: 3, speed: 6.2, view: 'profil' });
await seq('p-seq-marche-profil-f', { pf: 3, speed: 1.3, view: 'profil' });
await seq('p-seq-attente', { pf: 0, n: 13, gap: 1.0, speed: 0, view: 'face', dt: 0.4 });
await seq('p-mains', { pf: 0, n: 3, gap: 0.9, speed: 0, view: 'face', dt: 1.3, dist: 2.6, camY: 1.0, lookY: 0.95, fov: 26 }, null);
await seq('p-calin', { pf: 4, n: 4, gap: 1.6, hug: true, view: 'profil' });
await seq('p-calin-face', { pf: 4, n: 4, gap: 1.6, hug: true, view: 'face' });
await seq('p-torpeur', { pf: 2, n: 4, gap: 1.6, lull: true, view: 'profil', dt: 0.5 });
await seq('p-au-sol', { pf: 0, n: 3, gap: 2.4, tilt: 1.5708, view: 'profil', camY: 1.5, lookY: 0.2, dist: 6 }, [0.25, 0.8]);
await seq('p-seq-releve', { pf: 0, n: 8, gap: 1.9, up: 'seq', view: 'profil', camY: 1.5 }, [0.28, 0.76]);
await seq('p-seq-releve-f', { pf: 6, n: 8, gap: 1.9, up: 'seq', view: 'face', camY: 1.5 }, [0.28, 0.76]);
// Coup de poing (T13) : direct, crochet (de profil et de face), direct en marchant (haut du corps seul), réactions de la cible, chute au troisième coup
await seq('p-seq-direct', { pf: 0, act: 0, len: 0.644, view: 'profil' });
await seq('p-seq-direct-face', { pf: 0, act: 0, len: 0.644, view: 'face' });
await seq('p-seq-crochet', { pf: 3, act: 1, len: 0.741, view: 'profil' });
await seq('p-seq-direct-marche', { pf: 0, act: 0, len: 0.644, view: 'profil', speed: 1.3 });
await seq('p-seq-coup-tete', { pf: 5, act: 2, len: 0.573, view: 'profil' });
await seq('p-seq-coup-buste', { pf: 5, act: 3, len: 0.44, view: 'profil' });
await seq('p-seq-chute', { pf: 0, n: 8, gap: 1.9, act: 4, len: 0.83, view: 'profil', camY: 1.5 }, [0.28, 0.76]);
// Coups variés (T44) : crochet du bras avant, uppercut, coup au corps, coups de pied circulaire et bas ; réactions assorties
await seq('t44/p-seq-t44-crochet', { pf: 0, act: 10, len: 0.722, view: 'face' });
await seq('t44/p-seq-t44-uppercut', { pf: 3, act: 11, len: 0.69, view: 'profil' });
await seq('t44/p-seq-t44-corps', { pf: 6, act: 12, len: 0.69, view: 'profil' });
await seq('t44/p-seq-t44-pied-circulaire', { pf: 0, act: 13, len: 0.825, view: 'face', camY: 1.3 });
await seq('t44/p-seq-t44-pied-bas', { pf: 3, act: 14, len: 0.788, view: 'profil', camY: 1.3 });
await seq('t44/p-seq-t44-tete-gauche', { pf: 5, act: 15, len: 0.578, view: 'face' });
await seq('t44/p-seq-t44-tete-droite', { pf: 2, act: 16, len: 0.578, view: 'face' });
await seq('t44/p-seq-t44-menton', { pf: 5, act: 17, len: 0.578, view: 'profil' });
await seq('t44/p-seq-t44-plie', { pf: 4, act: 18, len: 0.778, view: 'profil' });
await seq('t44/p-seq-t44-jambe', { pf: 6, act: 19, len: 0.778, view: 'profil' });
// Mouvement dans le temps (T3) : chaque figure rejoue la même trajectoire image par image (1/60 s) jusqu'à son instant t0 + k·dt,
// puis est ramenée à sa place dans la rangée (seuls les déplacements comptent pour la pose). o.fn(t) → { x, y, h, speed, tilt, lift } en mètres et radians,
// cap relatif (0 = vue choisie). Virages, départs, arrêts, chute après un choc et relevé.
const track = o => { const g = window.__game, P = g.people, n = o.n ?? 8, gap = o.gap ?? 1.5, fn = eval('(' + o.fn + ')');
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; pd.tilt = 0; pd.z = 0; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  const d = o.dist ?? Math.max(6, n * gap * 0.74 + 1.5), cz = 45 + d;
  for (let i = 0; i < n; i++) { const k = o.view === 'profil' ? i : n - 1 - i, x0 = 70 + (i - (n - 1) / 2) * gap, toCam = Math.atan2(-d, 70 - x0);
    const h0 = o.view === 'profil' ? toCam + Math.PI / 2 : o.view === 'dos' ? toCam + Math.PI : toCam, te = o.t0 + k * o.dt, e = fn(te), c = Math.cos(h0 - e.h), s = Math.sin(h0 - e.h);
    P.look(i, o.pf ?? 0, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46][(o.pf ?? 0) % 4]); P.debug(i, 0.25, 1);
    for (let t = 0; t <= te + 1e-6; t += 1 / 60) { const f = fn(Math.min(t, te)), dx = f.x - e.x, dy = f.y - e.y;
      P.pose(i, { x: x0 + dx * c - dy * s, y: -45 + dx * s + dy * c, h: f.h + h0 - e.h, phase: 0, speed: f.speed ?? 0, tilt: f.tilt ?? 0, lift: f.lift ?? 0 }, 50 + t); } }
  P.commit(70, cz); return g.shot(70, o.camY ?? 1.2, cz, 70, o.lookY ?? 0.92, 45, o.fov ?? 30); };
await p.evaluate(src => { window.__track = eval('(' + src + ')'); }, track.toString());
const tseq = (name, o, band = [0.3, 0.72]) => shot(name, o => window.__track(o), { ...o, fn: o.fn.toString() }, band);
// Virage à vitesse constante sur un cercle (ω rad/s), vu de dos : le corps penche vers l'intérieur
const circle = (v, w) => `t => ({ x: ${v / w} * Math.sin(${w} * t), y: ${v / w} * (1 - Math.cos(${w} * t)), h: ${w} * t, speed: ${v} })`;
await tseq('p-seq-virage-course', { pf: 0, n: 6, gap: 1.6, view: 'dos', t0: 1.5, dt: 0.07, fn: eval(circle(6.2, 1.6)) });
await tseq('p-seq-virage-marche', { pf: 3, n: 6, gap: 1.4, view: 'dos', t0: 1.5, dt: 0.15, fn: eval(circle(1.4, 1.3)) });
await tseq('p-seq-virage-trot-face', { pf: 0, n: 6, gap: 1.6, view: 'face', t0: 1.5, dt: 0.1, fn: eval(circle(3.4, -1.4)) });
// Départ et arrêt d'un promeneur (accélération 7 m/s², comme shared/peds.ts), et départ en course du joueur (34 m/s²), de profil
const ramp = (v, a, t1, stop) => `t => { const u = ${stop ? `Math.max(0, ${v} - ${a} * Math.max(0, t - ${t1}))` : `Math.min(${v}, ${a} * Math.max(0, t - ${t1}))`}; const x = ${stop ? `t < ${t1} ? ${v} * t : ${v} * ${t1} + (${v} * ${v} - u * u) / (2 * ${a})` : `t < ${t1} ? 0 : u < ${v} ? u * u / (2 * ${a}) : ${v} * ${v} / (2 * ${a}) + ${v} * (t - ${t1} - ${v} / ${a})`}; return { x, y: 0, h: 0, speed: u }; }`;
await tseq('p-seq-depart', { pf: 0, n: 9, gap: 1.3, view: 'profil', t0: 0.9, dt: 0.12, fn: eval(ramp(1.4, 7, 1, false)) });
await tseq('p-seq-arret', { pf: 0, n: 9, gap: 1.3, view: 'profil', t0: 1.95, dt: 0.1, fn: eval(ramp(1.4, 7, 2, true)) });
await tseq('p-seq-depart-course', { pf: 3, n: 8, gap: 1.6, view: 'profil', t0: 0.95, dt: 0.08, fn: eval(ramp(6.2, 34, 1, false)) });
await tseq('p-seq-arret-course', { pf: 3, n: 8, gap: 1.6, view: 'profil', t0: 1.95, dt: 0.08, fn: eval(ramp(6.2, 34, 2, true)) });
// Chute après un choc de voiture : vol balistique (comme knockPed + stepKnocked, choc à 9 m/s), puis au sol ; relevé au rythme de la simulation
const knock = `t => { const T = Math.max(0, t - 0.3), vz = 1.5 + 9 * 0.32, tf = 2 * vz / 16, z = T < tf ? vz * T - 8 * T * T : 0, xs = T < tf ? 9.45 * T : 9.45 * tf + 9.45 / 6 * (1 - Math.exp(-6 * (T - tf)));
  return { x: -xs, y: 0, h: 0, speed: t < 0.3 ? 1.3 : 0, tilt: t < 0.3 ? 0 : Math.min(Math.PI / 2, 9 * T), lift: z }; }`;
await tseq('p-seq-chute-voiture', { pf: 0, n: 8, gap: 1.9, view: 'profil', t0: 0.3, dt: 0.12, camY: 1.5, fn: eval(knock) }, [0.2, 0.76]);
await tseq('p-seq-releve-sim', { pf: 6, n: 8, gap: 1.9, view: 'profil', t0: 1.5, dt: 1 / 7, camY: 1.5, fn: eval(`t => ({ x: 0, y: 0, h: 0, speed: 0, tilt: t < 1.5 ? Math.min(Math.PI / 2, 9 * t) : Math.max(0, Math.PI / 2 - Math.PI / 2 * (t - 1.5)) })`) }, [0.28, 0.76]);
// Les dix profils, chacun à un instant différent du pas : marche puis course, de profil
for (const [nm, speed] of [['p-marche', 1.4], ['p-course', 6.2]]) await shot(nm, ([sp]) => { const g = window.__game, P = g.people; window.__stage({ n: 0 });
  for (let i = 0; i < 10; i++) { P.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); P.debug(i, (i * 0.37) % 1); P.pose(i, { x: 70 + (i - 4.5) * 1.6, y: -45, h: 0, phase: 0, speed: sp }, 3); }
  P.commit(70, 58); return g.shot(70, 1.3, 58, 70, 0.95, 45, 30); }, [speed]);
// T33d : troisième niveau de détail (au-delà de 30 m de la caméra, retour à 27 m). Les dix profils en marche à 27,6–28,5 m de la
// caméra du jeu (hauteur 2,9 m, champ 60°), dans la bande d'hystérésis : la même image est prise deux fois, en venant de près
// (niveau lointain) puis en venant de loin (troisième niveau) ; puis retour sous 27 m. Échoue si le niveau ou l'hystérésis manquent.
const lvl = [], ecart = [];
const farShot = async (name, from) => { const r = await p.evaluate(([from]) => { const g = window.__game, P = g.people; window.__stage({ n: 0 });
  for (let i = 0; i < 10; i++) { P.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); P.debug(i, (i * 0.37) % 1); P.pose(i, { x: -62 + (i - 4.5) * 1.6, y: 30, h: i % 3 ? -Math.PI / 2 : 0, phase: 0, speed: 1.4 }, 3); }
  const at = d => g.shot(-62, 2.9, -30 + d, -62, 1.5, -30 + d - 8, 60);   // caméra au sud du rang, à d m, visée comme la caméra du jeu
  for (const d of from) at(d);
  const n = at(27.6);
  // écart d'image avec la prise précédente, dans le cadre des dix personnes (pixels de l'écran) : part des pixels changés de plus de 24/255
  const gl = document.querySelector('canvas').getContext('webgl2'), k = gl.drawingBufferHeight / 520, w = Math.round(250 * k), h = Math.round(40 * k), px = new Uint8Array(w * h * 4);
  gl.readPixels(Math.round(425 * k), Math.round((520 - 235) * k), w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let ch = 0; const ref = window.__farPx; if (ref) for (let i = 0; i < px.length; i += 4) if (Math.max(Math.abs(px[i] - ref[i]), Math.abs(px[i + 1] - ref[i + 1]), Math.abs(px[i + 2] - ref[i + 2])) > 24) ch++;
  window.__farPx = px; return { n, tris: P.tris().map(Math.round), ecart: ref ? +(ch / (w * h) * 100).toFixed(3) : null }; }, [from]);
  need(name, r.n); lvl.push(r.tris); ecart.push(r.ecart); console.log(name, JSON.stringify(r));
  if (name) await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 90, clip: { x: 330, y: 170, width: 440, height: 80 } }); };
// T39 : la foule d'ambiance (marcheurs, boucles d'attente) bouge d'une prise à l'autre derrière les dix personnes : éteinte le temps de la mesure
await p.evaluate(() => window.__game.ambShown(0));
await farShot('p-loin-niveau2', [20]);          // venu de près : reste au niveau lointain (≈ 3 700 triangles) jusqu'à 30 m
await farShot('p-loin-niveau3', [20, 33]);      // venu de loin : reste au troisième niveau jusqu'à 27 m
await farShot('', [20, 33, 26]);                // repassé sous 27 m : niveau lointain de nouveau
await p.evaluate(() => window.__game.ambShown(window.__game.AMB_N));
// les autres personnes de la scène (piétons rangés au loin, joueur) comptent aussi : on compare donc les écarts entre les trois prises
const farBad = [], L1 = lvl[0][1] - lvl[1][1], L2 = lvl[1][2] - lvl[0][2];
if (!(L1 > 10 * 3000 && lvl[0][2] === lvl[2][2])) farBad.push('venu de près : les dix devraient être au niveau lointain, obtenu ' + JSON.stringify(lvl[0]));
if (!(L2 > 10 * 800)) farBad.push('venu de loin : les dix devraient être au troisième niveau, obtenu ' + JSON.stringify(lvl[1]));
if (!(lvl[2][1] === lvl[0][1] && lvl[2][2] === lvl[0][2])) farBad.push('repassé sous 27 m : les dix devraient revenir au niveau lointain, obtenu ' + JSON.stringify(lvl[2]));
if (!(L2 < L1 * 0.4 && L2 / 10 < 1500)) farBad.push('troisième niveau trop lourd : ' + L2 + ' triangles pour dix personnes (niveau lointain : ' + L1 + ')');
// pas de saut visible : au changement de niveau, moins de 2,2 % des pixels du cadre changent (mesuré : 1,5 % ; une simplification
// qui abîme les silhouettes dépasse 2,4 %), et plus de 0,1 % (le niveau a vraiment changé)
if (!(ecart[1] > 0.1 && ecart[1] < 2.2 && ecart[2] > 0.1 && ecart[2] < 2.2)) farBad.push('écart d\'image au changement de niveau hors bornes : ' + JSON.stringify(ecart));
console.log('T33d niveaux', farBad.length ? 'ÉCHEC ' + JSON.stringify(farBad) : 'ok', JSON.stringify({ lointain: L1, troisieme: L2, ecart2vers3: ecart[1], ecart3vers2: ecart[2] }));
console.log('errs', JSON.stringify(errs).slice(0, 600)); await b.close();
if (empty.length) { console.log('ÉCHEC : aucun personnage dessiné dans', JSON.stringify(empty)); process.exit(1); }
if (farBad.length) process.exit(1);
if (errs.length) process.exit(1);
