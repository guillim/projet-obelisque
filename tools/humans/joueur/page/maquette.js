// Maquette T1402, hors du jeu : deux têtes de joueurs en gros plan, en temps réel. Données de tools/humans/joueur/*.py dans d/.
import * as T from 'three';
import {PEAU, OEIL, LARME, BRIN, TISSU, FOND, OMBRE, OMBREBRIN} from './nuances.js';
import {monteLeger} from './leger.js';
const nu = new URLSearchParams(location.search), toile = document.querySelector('canvas');
const r = new T.WebGLRenderer({canvas: toile, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: nu.has('nu')});
r.outputColorSpace = T.LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false;
const cam = new T.PerspectiveCamera(30, 1, 5, 4000), scene = new T.Scene(), ombres = new T.Scene(), V3 = (...a) => new T.Vector3(...a);
const lire = async n => { const j = await (await fetch(`d/${n}.json`)).json(), b = await (await fetch(`d/${n}.bin`)).arrayBuffer(), o = {j};
 for (const [k, [d, l, t, p]] of Object.entries(j.tableaux)) o[k] = Object.assign(t === 'f' ? new Float32Array(b, d, l) : t === 'u' ? new Uint32Array(b, d, l) : new Uint8Array(b, d, l), {pas: p}); return o; };
const image = (n, srgb) => new Promise((ok, non) => new T.TextureLoader().load('d/' + n, t => { t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = n === 'maille.png' ? T.RepeatWrapping : T.ClampToEdgeWrapping; ok(t); }, undefined, non));
// Diffusion précalculée : profil de peau en six gaussiennes, selon l'angle au soleil et la courbure.
function diffusion(L = 128, H = 48) {
 const G = [[.0064, .233, .455, .649], [.0484, .1, .336, .344], [.187, .118, .198, 0], [.567, .113, .007, .007], [1.99, .358, .004, 0], [7.41, .078, 0, 0]], d = new Uint8Array(L * H * 4);
 const P = x => { const o = [0, 0, 0]; for (const [v, ...w] of G) { const e = Math.exp(-x * x / (2 * v)) / Math.sqrt(6.2831853 * v); for (let i = 0; i < 3; i++) o[i] += e * w[i]; } return o; };
 for (let j = 0; j < H; j++) { const R = 10 / Math.max((j + .5) / H, .02); for (let i = 0; i < L; i++) { const th = Math.acos(Math.max(-1, Math.min(1, (i + .5) / L * 2 - 1))), s = [0, 0, 0], n = [0, 0, 0];
  for (let k = -90; k < 90; k++) { const x = (k + .5) / 90 * Math.min(Math.PI, 12 / R), p = P(2 * R * Math.sin(Math.abs(x) / 2)), c = Math.max(Math.cos(th + x), 0); for (let m = 0; m < 3; m++) { s[m] += p[m] * c; n[m] += p[m]; } }
  for (let m = 0; m < 3; m++) d[(j * L + i) * 4 + m] = Math.round(255 * s[m] / n[m]); d[(j * L + i) * 4 + 3] = 255; } }
 const t = new T.DataTexture(d, L, H); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
const TETES = {
 a: {diffus: .75, huile: .93, force: 1.15, pupille: .40, iris: .36, poils: {cheveux: {teinte: [.0055, .0042, .0038], pointe: [.010, .0072, .006], brille: .8, epais: .9, racine: .45, gros: 2.9}, barbe: {teinte: [.012, .008, .007], pointe: [.022, .015, .011], brille: .8, epais: .6, racine: .6, gros: 1.6}, sourcils: {teinte: [.010, .007, .006], pointe: [.014, .010, .008], brille: .6, epais: .35, racine: .7, gros: 1.25}, cils: {teinte: [.006, .005, .004], pointe: [.006, .005, .004], brille: .5, epais: .2, racine: .8, gros: 1}}, tissu: [.008, .013, .044], col: [.30, .012, .020]},
 b: {diffus: .9, huile: 1.1, force: 1.5, pupille: .34, iris: .8, poils: {cheveux: {teinte: [.022, .0135, .0085], pointe: [.046, .028, .017], brille: 1, epais: .5, racine: .45}, barbe: {teinte: [.035, .021, .014], pointe: [.06, .037, .023], brille: .7, epais: .7, racine: .8, gros: 1.3}, sourcils: {teinte: [.034, .022, .014], pointe: [.058, .038, .024], brille: .5, epais: .3, racine: .7, gros: 1.1}, cils: {teinte: [.018, .012, .009], pointe: [.030, .020, .014], brille: .4, epais: .2, racine: .8, gros: 1}}, tissu: [.29, .010, .016], col: [.60, .60, .60]},
};
/** Les 22 joueurs (T1450) : réglages écrits par calque.py ; un nom de tête « j07 » est un rang. */
let joueurs = null; const reglages = async nom => { if (!/^j\d\d$/.test(nom)) return [nom[0], TETES[nom[0]]]; joueurs ||= await (await fetch('d/l/joueurs.json')).json(); const J = joueurs[nom]; return [J.nom, J.nom.length === 1 ? {...TETES[J.nom], ...J} : J]; };
const communs = {uCam: {value: V3()}, uSol: {value: V3()}, uSolC: {value: V3()}, uHar: {value: []}, uOmbM: {value: new T.Matrix4()}, uOmb: {value: null}, uRef: {value: null}, uExpo: {value: 1}, uGrain: {value: 0}, uTaille: {value: new T.Vector2()}, uRenvoi: {value: V3()}, uPixel: {value: 1}};
const mat = (S, u, o = {}) => new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: 'precision highp float;' + S.s, fragmentShader: S.f, uniforms: {...communs, ...u}, ...o}), val = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, {value: v}]));
const geo = (ind, o) => { const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(o)) g.setAttribute(k, new T.BufferAttribute(a, a.pas)); g.setIndex(new T.BufferAttribute(ind, 1)); return g; };
const ajoute = (ou, g, m, ordre = 0) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ordre; ou.add(o); return o; };
const cOmb = new T.WebGLRenderTarget(2048, 2048, {colorBuffer: false}); cOmb.depthTexture = new T.DepthTexture(2048, 2048, T.UnsignedIntType); cOmb.depthTexture.compareFunction = T.LessEqualCompare; cOmb.depthTexture.minFilter = cOmb.depthTexture.magFilter = T.LinearFilter;
const soleilCam = new T.OrthographicCamera(-26, 26, 26, -26, 1, 120);
const ruban = n => { const p = [], i = []; for (let k = 0; k <= n; k++) { p.push(k / n, -1, k / n, 1); if (k < n) i.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2); } return [new Float32Array(p), i]; };
let tete = null, regard = null, etat = {tete: 'a', vue: 'face', d: 60, ombre: false}, decor, soleil;
async function monte(nom) {
 if (nom.length > 1) { scene.clear(); ombres.clear(); ajoute(scene, new T.BoxGeometry(2, 2, 2), decor, -5); regard = [new T.Matrix3(), new T.Matrix3()]; const [n, C] = await reglages(nom), l = await monteLeger(n, C, {scene, ombres, ajoute, mat, val, geo, diffusion, OMBRE, regard}); tete = {globes: l.globes.map(g => new T.Vector4(...g)), c: l.globes, C, octets: l.octets}; etat.tete = nom; return; }
 const C = TETES[nom], [d, c0, n0, c1, n1, iris, blanc] = await Promise.all([lire(nom + '-tete'), image(nom + '-c0.jpg', 1), image(nom + '-n0.png'), image(nom + '-c1.jpg', 1), image(nom + '-n1.png'), image(`iris-${nom}.jpg`, 1), image('blanc.jpg', 1)]);
 // Sous le maillot, la peau rentre de deux centimètres : le tissu tombe sur un autre torse que celui de la tête.
 for (let i = 0; i < d.pos.length; i += 3) { const e = Math.hypot(d.pos[i] / (nom === 'a' ? 7.5 : 8.3), (d.pos[i + 2] + 2) / (nom === 'a' ? 7 : 7.6)), k = d.pos[i + 1] < -9.5 ? Math.min(2, Math.max(0, (e - .94) * 9)) : 0; for (let c = 0; c < 3; c++) d.pos[i + c] -= d.nor[i + c] * k; }
 scene.clear(); ombres.clear(); ajoute(scene, new T.BoxGeometry(2, 2, 2), decor, -5);
 const at = {position: d.pos, normal: d.nor, tangente: d.tan, uv: d.uv, libre: d.libre, cuit: d.cuit}, dif = diffusion();
 for (const [i, c, n] of [[d.ind.subarray(0, d.j.visage), c0, n0], [d.ind.subarray(d.j.visage), c1, n1]]) ajoute(scene, geo(i, at), mat(PEAU, val({uCoul: c, uRelief: n, uDiff: dif, uDiffus: C.diffus, uHuile: C.huile, uForce: C.force}), {side: T.DoubleSide}));
 ajoute(ombres, geo(d.ind, {position: d.pos}), mat(OMBRE, {}, {side: T.DoubleSide}));
 regard = [new T.Matrix3(), new T.Matrix3()]; tete = {globes: d.j.globes.map(g => new T.Vector4(...g)), c: d.j.globes, C};
 ajoute(scene, geo(d.oeilI, {position: d.oeilD, creux: d.oeilC}), mat(OEIL, val({uGlobe: tete.globes, uRegard: regard, uIris: iris, uBlanc: blanc, uPupille: C.pupille, uIntensite: C.iris})));
 ajoute(scene, geo(d.larmeI, {position: d.larmeP, normal: d.larmeN}), mat(LARME, {}, {blending: T.AdditiveBlending, transparent: true, depthWrite: false}), 3);
 const p = await lire(nom + '-poils').catch(() => null);
 if (p) for (const [k, n] of Object.entries(p.j.brins)) {
  const [v, i] = ruban(n.pas), g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(v, 2)); g.setIndex(i); const b = new T.InstancedInterleavedBuffer(p[k], 21); let o = 0; for (const [a, t] of [['p0', 3], ['p1', 3], ['p2', 3], ['p3', 3], ['nr', 3], ['g', 4], ['h', 2]]) { g.setAttribute(a, new T.InterleavedBufferAttribute(b, t, o)); o += t; } g.boundingSphere = new T.Sphere(V3(), 60); g.instanceCount = p[k].length / 21;
  const q = C.poils[k.replace('2', '')], u = val({uTeinte: V3(...q.teinte), uPointe: V3(...q.pointe), uBrille: q.brille, uEpais: q.epais, uGros: q.gros || 2.1, uRas: k === 'barbe' ? 1 : 0, uRacine: q.racine}); ajoute(scene, g, mat(BRIN, u, {side: T.DoubleSide}), 2); if (k !== 'cils') ajoute(ombres, g, mat(OMBREBRIN, u, {side: T.DoubleSide}));
 }
 const m = await lire(nom + '-maillot').catch(() => null);
 if (m) { const ma = await image('maille.png'), g = geo(m.ind, {position: m.pos, normal: m.nor, tangente: m.tan, uv: m.uv, libre: m.libre, cuit: m.cuit}); ajoute(scene, g, mat(TISSU, val({uMaille: ma, uFond: V3(...C.tissu), uCol: V3(...C.col)}), {side: T.DoubleSide})); ajoute(ombres, g, mat(OMBRE, {}, {side: T.DoubleSide})); }
 etat.tete = nom;
}
/** Lumière de studio pour comparer à un portrait : face douce, deux contre-jours, fond gris ; elle tourne avec l'objectif. Mêmes nuances, autres valeurs. */
const LOBES = [[.20, .36, 220, 130], [.95, .75, 5, .95], [-1.1, .15, 4, .3], [2.2, .30, 10, 6.5], [-2.2, .30, 10, 6.5], [0, -.9, 2, .06]], FAUX = {};
function studio(A) {
 const L = LOBES.map(([a, e, k, f]) => [Math.sin(a + A) * Math.cos(e), Math.sin(e), Math.cos(a + A) * Math.cos(e), k, f]), lum = (x, y, z, r) => L.reduce((t, [a, b, c, k, f]) => { const q = 1 / (1 / k + 2.5 * r * r); return t + f * q / k * Math.exp(q * (a * x + b * y + c * z - 1)); }, .025);
 const Y = (x, y, z) => [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)], h = new Float64Array(9), N = 4000, d = new Uint16Array(128 * 384 * 4);
 for (let i = 0; i < N; i++) { const y = 1 - (2 * i + 1) / N, s = Math.sqrt(1 - y * y), p = i * 2.3999632, b = Y(Math.sin(p) * s, y, Math.cos(p) * s), l = lum(Math.sin(p) * s, y, Math.cos(p) * s, 0); for (let k = 0; k < 9; k++) h[k] += l * b[k] * 12.566371 / N * (k ? k < 4 ? 2 / 3 : .25 : 1); }
 for (let m = 0; m < 6; m++) for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) { const t = (j + .5) / 64 * Math.PI, p = ((i + .5) / 128 - .5) * 2 * Math.PI, v = T.DataUtils.toHalfFloat(lum(Math.sin(p) * Math.sin(t), Math.cos(t), Math.cos(p) * Math.sin(t), .03 + m * .16)), o = ((m * 64 + j) * 128 + i) * 4; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 15360; }
 const t = new T.DataTexture(d, 128, 384, T.RGBAFormat, T.HalfFloatType); t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; FAUX.fond ||= Object.assign(new T.DataTexture(new Uint8Array([112, 112, 112, 255]), 1, 1), {needsUpdate: true}); return {uHar: [...h].map(x => V3(x, x, x)), uRef: t, soleil: [Math.sin(A + .5) * .8, .6, Math.cos(A + .5) * .8]};
}
const VUES = {face: [-5, -5], troisquarts: [-38, -4], profil: [-88, -4], autre: [40, 1], nuque: [180, 0]};
function rend(e = {}) {
 Object.assign(etat, e); if (nu.has('nu')) etat = {vue: 'face', d: 60, ombre: false, tete: etat.tete, ...e}; const L = toile.clientWidth, H = toile.clientHeight; r.setPixelRatio(nu.has('nu') ? 3 : Math.min(devicePixelRatio, 3)); r.setSize(L, H, false); r.getDrawingBufferSize(communs.uTaille.value);
 const [a, b] = etat.angle || VUES[etat.vue], A = a * Math.PI / 180, B = b * Math.PI / 180, c = V3(0, tete.c[0][1] + (etat.haut ?? (etat.d < 80 ? -4.2 : etat.d < 150 ? -9 : -16)), 1.5), D = V3(Math.sin(A) * Math.cos(B), Math.sin(B), Math.cos(A) * Math.cos(B));
 cam.fov = etat.fov || 30; cam.aspect = L / H; cam.updateProjectionMatrix(); cam.position.copy(c).addScaledVector(D, etat.d + 8); cam.lookAt(c); cam.updateMatrixWorld(); communs.uCam.value.copy(cam.position); communs.uPixel.value = 2 * Math.tan(cam.fov * Math.PI / 360) / (H * r.getPixelRatio());
 communs.uSolC.value.set(1, .93, .82).multiplyScalar(etat.ombre ? 0 : 2.55); communs.uExpo.value = (etat.ombre ? 2.15 : 1.05) * (etat.expo || 1); communs.uGrain.value = Math.random() * 90; const t = tete.C.tissu; communs.uRenvoi.value.set(...t).multiplyScalar(etat.ombre ? .12 : .8);
 // le regard suit l'objectif tant qu'il reste devant, sinon il file droit
 tete.globes.forEach((g, i) => { const v = V3().copy(cam.position).sub(g); let y = Math.atan2(v.x, v.z), p = Math.atan2(v.y, Math.hypot(v.x, v.z)); if (etat.studio) { y = Math.max(-.6, Math.min(.6, y)); } else if (Math.abs(a) > 25) { y = Math.sign(a) * .10; p = -.02; } const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(-p, y, 0, 'YXZ')); regard[i].setFromMatrix4(m); });
 FAUX.plein ||= {uHar: communs.uHar.value, uRef: communs.uRef.value, fond: decor.uniforms.uFond.value}; const st = etat.studio ? studio(A) : FAUX.plein; communs.uHar.value = st.uHar; communs.uRef.value = st.uRef; decor.uniforms.uFond.value = etat.studio ? FAUX.fond : FAUX.plein.fond; if (etat.studio) { communs.uSolC.value.set(1, 1, 1).multiplyScalar(2); communs.uExpo.value = etat.expo || 1; }
 const s = communs.uSol.value, o = V3(0, -6, 0); s.set(...(st.soleil || etat.soleil || soleil)).normalize(); soleilCam.position.copy(o).addScaledVector(s, 60); soleilCam.lookAt(o); soleilCam.updateMatrixWorld(); communs.uOmbM.value.multiplyMatrices(soleilCam.projectionMatrix, soleilCam.matrixWorldInverse);
 r.info.reset(); communs.uOmb.value = null; r.setRenderTarget(cOmb); r.clear(); r.render(ombres, soleilCam); r.setRenderTarget(null); communs.uOmb.value = cOmb.depthTexture; r.clear(); r.render(scene, cam);
 return {appels: r.info.render.calls, triangles: r.info.render.triangles, programmes: r.info.programs.length, textures: r.info.memory.textures};
}
(async () => {
 const c = await (await fetch('d/ciel.json')).json(), b = await (await fetch('d/reflets.bin')).arrayBuffer(); soleil = c.soleil; communs.uHar.value = c.harmoniques.map(h => V3(...h));
 const t = new T.DataTexture(new Uint16Array(b), 128, 384, T.RGBAFormat, T.HalfFloatType); t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; communs.uRef.value = t; const f = await image('fond.jpg'); f.generateMipmaps = false; f.minFilter = T.LinearFilter; decor = mat(FOND, val({uFond: f}), {side: T.DoubleSide, depthWrite: false});
 await monte(nu.get('tete') || 'a'); window.maquette = {rend, monte, r, scene};
 if (nu.has('nu')) { document.body.className = 'nu'; rend(); window.pret = true; return; }
 const n = document.querySelector('nav'), bt = (x, f) => { const q = document.createElement('button'); q.textContent = x; q.onclick = async () => { await f(); rend(); }; n.append(q); };
 bt('Joueur', () => monte(etat.tete === 'a' ? 'b' : 'a')); for (const [x, v] of [['Face', 'face'], ['3/4', 'troisquarts'], ['Profil', 'profil']]) bt(x, () => { etat.angle = null; etat.vue = v; }); for (const d of [60, 100, 200]) bt(d / 100 + ' m', () => { etat.d = d; }); bt('Soleil / ombre', () => { etat.ombre = !etat.ombre; });
 let p = null; toile.onpointerdown = e => { p = [e.clientX, e.clientY, ...(etat.angle || VUES[etat.vue])]; }; window.onpointerup = () => { p = null; }; window.onpointermove = e => { if (p) { etat.angle = [p[2] - (e.clientX - p[0]) * .4, Math.max(-25, Math.min(35, p[3] + (e.clientY - p[1]) * .25))]; rend(); } }; window.onresize = () => rend(); rend();
})();
