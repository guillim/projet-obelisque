// Palier léger de la maquette T1402 : une tête dans les plafonds du jeu, trois programmes (peau et tissu, œil et larme, brins). Données de leger.py et cartes.py dans d/l/.
import * as T from 'three';
import {TRONC, PEAU, OEIL, LARME, BRIN, TISSU} from './nuances.js';
import {pousse} from './coupe.js';
const remplace = (s, ...p) => { for (const [a, b] of p) { if (!s.includes(a)) throw Error('nuance : ' + a.slice(0, 40)); s = s.replace(a, b); } return s; }, corps = f => f.slice(TRONC.length);
// Peau et tissu : un seul programme, choisi par uTissu. uGain teinte toute la peau (1 pour a et b). Le calque du joueur porte ses poils à ras, ses rousseurs et ses grains de beauté.
const PEAUTISSU = {s: PEAU.s, f: TRONC + remplace(corps(PEAU.f), ['void main()', 'void peau()'], ['oC=vec4(ton(vec3(.012,.004,.003)),1.)', 'oC=vec4(ton(vP.y<-7.?texture(uCoul,vU).rgb*ciel(vec3(0.,1.,0.))*.3:vec3(.012,.004,.003)),1.)'], ['uniform sampler2D uCoul,', 'uniform vec3 uGain;uniform sampler2D uCalque,uCoul,'], ['vec3 c=texture(uCoul,vU).rgb;', 'vec3 c=texture(uCoul,vU).rgb,ca=texture(uCalque,vU).rgb;ca*=ca;c*=ca*uGain;'], ['float r=m0.z*uHuile', 'float r=(m0.z+.13*(1.-ca.g))*uHuile'], ['float ao=vC.x,cr', 'float ao=max(vC.x,.35*smoothstep(-8.,-10.,vP.y)),cr'], ['smoothstep(.06,.30,vC.x));', 'smoothstep(.06,.30,max(vC.x,.35*smoothstep(-8.,-10.,vP.y))));'], ['min(lod,4.)', 'min(lod+1.,4.)'])
 + remplace(corps(TISSU.f), ['in vec3 vP,vN,vT,vL,vC;in vec2 vU;out vec4 oC;uniform sampler2D uMaille;', 'uniform float uTissu;'], ['void main()', 'void tissu()'], ['uMaille', 'uRelief'], ['ao=vC.x,nv', 'ao=max(vC.x,gl_FrontFacing?.35*col:.35),nv']) + 'void main(){if(uTissu>.5)tissu();else peau();}'};
// Œil et larme : un seul programme et un seul appel, mélange prémultiplié (alpha 1 pour l'œil, 0 pour le reflet de la larme). uEcart (radians) ouvre chaque iris vers la tempe, sans quoi deux yeux qui visent l'objectif louchent ; uClair règle le blanc de l'œil (T1452).
const LARMEF = remplace(corps(LARME.f), ['in vec3 vP,vN;out vec4 oC;void main(){vec3 n=normalize(vN)', 'void larme(){vec3 n=normalize(vQ)'], ['*.38,1.)', '*.38,0.)']);
const ECART = 'uniform float uEcart;mat3 ouvre(int i){float a=uEcart*(uGlobe[i].x<0.?-1.:1.),c=cos(a),s=sin(a);return uRegard[i]*mat3(c,0.,-s,0.,1.,0.,s,0.,c);}';
const OEILLARME = {s: remplace(OEIL.s, ['in vec3 position;', 'in vec3 position,normal;'], ['void main(){', ECART + 'void main(){'], ['position*uRegard[i]', 'position*ouvre(i)'], ['void main(){', 'void main(){if(creux.x>1.5){vP=position;vQ=normal;vC=creux;gl_Position=projectionMatrix*viewMatrix*vec4(position+normal*.006,1.);return;}']), f: remplace(OEIL.f, ['void main(){', ECART + LARMEF + 'void main(){if(vC.x>1.5){larme();return;}'], ['mat3 M=uRegard[i]', 'mat3 M=ouvre(i)'], ['*.38;', '*.38*uClair;'], ['uniform float uPupille,', 'uniform float uClair,uPupille,'])};
// Brins moins nombreux, élargis d'autant (uLarge) ; l'ombre portée est celle d'une coque à la hauteur de la coupe, lue au-dessus d'elle.
const BRINL = {s: remplace(BRIN.s, ['uniform float uPixel,', 'uniform float uLarge,uPixel,'], ['out vec4 vD;', 'out vec4 vD;out vec2 vH;'], ['p+=S*position.y*w;', 'vH=vec2(h.y,dot(p-p0,nr));p+=S*position.y*w*uLarge;']), f: remplace(BRIN.f, ['in vec4 vD;', 'in vec4 vD;in vec2 vH;'], ['ombre(vP+N*.02,.09,.0022,7)', 'ombre(vP+N*(.03+max(vH.x-vH.y,0.)),.09,.0022,7)*mix(1.,mix(.8,1.,smoothstep(0.,1.,vH.y/max(vH.x,.01))),step(.02,vH.x))'])};
const TY = {f4: Float32Array, i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array};
const lire = async n => { const [j, b] = await Promise.all([fetch(`d/l/${n}.json`).then(r => r.json()), fetch(`d/l/${n}.bin`).then(r => r.arrayBuffer())]), o = {j};
 for (const [k, [d, l, t, p, e]] of Object.entries(j.tableaux)) { const s = new TY[t](b, d, l); o[k] = Object.assign(k === 'ind' || k === 'oeilI' ? s : Float32Array.from(s, x => x * e), {pas: p}); } return o; };
// KTX2 sans surcompression, le format des cartes du jeu : niveaux ASTC donnés tels quels à la carte graphique.
async function carte(n, bloc, srgb, repete) {
 const b = await (await fetch(`d/l/${n}.ktx2`)).arrayBuffer(), v = new DataView(b), l = v.getUint32(20, true), h = v.getUint32(24, true), m = [];
 for (let i = 0; i < v.getUint32(40, true); i++) m.push({data: new Uint8Array(b, Number(v.getBigUint64(80 + i * 24, true)), Number(v.getBigUint64(88 + i * 24, true))), width: Math.max(1, l >> i), height: Math.max(1, h >> i)});
 const t = new T.CompressedTexture(m, l, h, bloc === 6 ? T.RGBA_ASTC_6x6_Format : T.RGBA_ASTC_8x8_Format); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; t.wrapS = t.wrapT = repete ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.octets = m.reduce((a, x) => a + x.data.length, 0); t.needsUpdate = true; return t;
}
const uni = a => { const l = Math.hypot(...a) || 1; a[0] /= l; a[1] /= l; a[2] /= l; };
const ruban = n => { const p = [], i = []; for (let k = 0; k < n; k++) { p.push(k / n, -1, k / n, 1); i.push(2 * k, 2 * k + 1, 2 * k + 2); if (k < n - 1) i.push(2 * k + 1, 2 * k + 3, 2 * k + 2); } p.push(1, 0); return [new Float32Array(p), i]; };
/** Les racines sont rangées par rapport à la maille commune (triangle, poids) : une coupe sert à toutes les têtes. */
function brins(k, total, po, d, ind) {
 const F = po[k + 'F'], W = po[k + 'W'], P = po[k + 'P'], N = po[k + 'N'], G = po[k + 'G'], n = F.length, o = new Float32Array(total * 21), R = [0, 0, 0], t = [0, 0, 0], m = [0, 0, 0]; let f = 0, q = 0, g = 1; const hasard = () => (g = g * 16807 % 2147483647) / 2147483647;
 for (let i = 0; i < n; i++) { f += F[i]; for (let v = 0; v <= Math.round(G[4 * i + 3] * 255); v++, q += 21) { let w1 = W[2 * i], w2 = W[2 * i + 1]; if (v) { w1 = hasard(); w2 = hasard(); if (w1 + w2 > 1) { w1 = 1 - w1; w2 = 1 - w2; } } const s = [ind[3 * f], ind[3 * f + 1], ind[3 * f + 2]], w = [1 - w1 - w2, w1, w2], mel = (a, r) => { for (let c = 0; c < 3; c++) r[c] = a[3 * s[0] + c] * w[0] + a[3 * s[1] + c] * w[1] + a[3 * s[2] + c] * w[2]; };
  mel(d.pos, R); mel(d.nor, m); uni(m); mel(d.tan, t); const e = t[0] * m[0] + t[1] * m[1] + t[2] * m[2]; for (let c = 0; c < 3; c++) t[c] -= m[c] * e; uni(t); const b = [m[1] * t[2] - m[2] * t[1], m[2] * t[0] - m[0] * t[2], m[0] * t[1] - m[1] * t[0]];
  for (let j = 0; j < 4; j++) for (let c = 0; c < 3; c++) o[q + 3 * j + c] = R[c] + t[c] * P[12 * i + 3 * j] + b[c] * P[12 * i + 3 * j + 1] + m[c] * P[12 * i + 3 * j + 2];
  for (let c = 0; c < 3; c++) o[q + 12 + c] = N[3 * i + c]; o[q + 15] = G[4 * i] * .01; o[q + 18] = (G[4 * i + 1] + v * .371) % 1; o[q + 19] = G[4 * i + 2]; o[q + 20] = k.startsWith('cheveux') ? d.coupe[s[0]] * w[0] + d.coupe[s[1]] * w[1] + d.coupe[s[2]] * w[2] : 0; } }
 return o;
}
// Normales et tangentes : calculées ici depuis la forme et les places de carte, sauf celles que la forme a retouchées (le cou). Les sommets doublés par une couture partagent leur normale.
function reliefs(d, cm) {
 const I = cm.ind, P = d.pos, U = cm.uv, n = P.length / 3, so = new Uint32Array(n), N = new Float32Array(P.length), A = new Float32Array(P.length); d.nor = Object.assign(new Float32Array(P.length), {pas: 3}); d.tan = Object.assign(new Float32Array(P.length), {pas: 3}); for (let i = 0, s = 0; i < n; i++) so[i] = s += cm.sommet[i];
 for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2], e = [0, 1, 2].map(k => P[3 * b + k] - P[3 * a + k]), g = [0, 1, 2].map(k => P[3 * c + k] - P[3 * a + k]), u1 = U[2 * b] - U[2 * a], v1 = U[2 * b + 1] - U[2 * a + 1], u2 = U[2 * c] - U[2 * a], v2 = U[2 * c + 1] - U[2 * a + 1], s = Math.sign(u1 * v2 - u2 * v1);
  for (let k = 0; k < 3; k++) { const x = (k + 1) % 3, y = (k + 2) % 3, z = e[x] * g[y] - e[y] * g[x], t = (e[k] * v2 - g[k] * v1) * s; for (const q of [a, b, c]) { N[3 * so[q] + k] += z; A[3 * q + k] += t; } } }
 const ret = new Map(); let r = 0; d.retI.forEach((x, k) => ret.set(r += x, d.retN.subarray(3 * k, 3 * k + 3)));
 for (let i = 0; i < n; i++) { const m = [...(ret.get(i) || N.subarray(3 * so[i], 3 * so[i] + 3))], t = [0, 1, 2].map(k => A[3 * i + k]); uni(m); const q = m[0] * t[0] + m[1] * t[1] + m[2] * t[2]; for (let k = 0; k < 3; k++) t[k] -= q * m[k]; uni(t); d.nor.set(m, 3 * i); d.tan.set(t, 3 * i); }
}
/** La doublure du col (131 colonnes de 11 rangs, à la fin du maillot commun) vient toucher le cou de cette tête, sans quoi un jour s'ouvre autour d'un cou plus fin. */
function doublure(ma, d) {
 const P = ma.pos, N = d.pos.length / 3; for (let c = 0, o = P.length / 3 - 1441; c < 131; c++, o += 11) { const h = 3 * (o + 8); let q = 0, m = 1e9; for (let i = 0; i < N; i++) { const e = (d.pos[3 * i] - P[h]) ** 2 + (d.pos[3 * i + 1] - P[h + 1] - .1) ** 2 + (d.pos[3 * i + 2] - P[h + 2]) ** 2; if (e < m) { m = e; q = i; } }
  for (let k = 0; k < 3; k++) { const b = d.pos[3 * q + k] - .2 * d.nor[3 * q + k] - (k === 1 ? .15 : 0); P[h + 6 + k] = b; P[h + 3 + k] = (P[h + k] + b) / 2 - (k === 1 ? .2 : 0); } }
}
/** C : réglages du joueur ; C.teinte, C.relief, C.oeil nomment les fichiers partagés (par défaut ceux de son nom) ; poils.<sorte>.ras : 1 éclaircit cette sorte là où la peau fuit le regard (barbe, crânes ras). Poils livrés un à un (a, b) ou nés ici (les autres). */
export async function monteLeger(nom, C, {scene, ombres, ajoute, mat, val, geo, diffusion, OMBRE, regard, coque = .8}) {
 const [cm, d, po, ma, c0, n0, k0, c1, n1, k1, iris, blanc, maille] = await Promise.all([lire('commun'), lire(nom + '-tete'), lire(nom + '-poils'), lire('maillot'), ...[0, 1].flatMap(i => [carte(`${C.teinte || nom}-teinte${i}`, 6, 1), carte(`${C.relief || nom}-relief${i}`, 6), carte(`${nom}-calque${i}`, 8)]), carte('iris-' + (C.oeil || nom), 6, 1), carte('blanc', 6, 1), carte('maille', 6, 0, 1)]), dif = (reliefs(d, cm), diffusion()), deux = {side: T.DoubleSide};
 doublure(ma, d);
 const at = {position: d.pos, normal: d.nor, tangente: d.tan, uv: cm.uv, libre: d.libre, cuit: Object.assign(d.cuit.map((x, i) => x * [1, 2.55, 6][i % 3]), {pas: 3})}, V3 = a => new T.Vector3(...a);
 for (const [i, c, n, k] of [[cm.ind.subarray(0, cm.j.visage), c0, n0, k0], [cm.ind.subarray(cm.j.visage), c1, n1, k1]]) ajoute(scene, geo(i, at), mat(PEAUTISSU, val({uTissu: 0, uCoul: c, uRelief: n, uCalque: k, uDiff: dif, uDiffus: C.diffus, uHuile: C.huile, uForce: C.force, uGain: V3(C.gain || [1, 1, 1])}), deux));
 const g = geo(ma.ind, {position: ma.pos, normal: ma.nor, tangente: ma.tan, uv: ma.uv, libre: ma.libre, cuit: Object.assign(ma.cuit.map((x, i) => x * [1, 1, 3][i % 3]), {pas: 3})}); ajoute(scene, g, mat(PEAUTISSU, val({uTissu: 1, uGain: V3([1, 1, 1]), uRelief: maille, uFond: V3(C.tissu), uCol: V3(C.col)}), deux)); ajoute(ombres, g, mat(OMBRE, {}, deux));
 ajoute(ombres, geo(cm.ind, {position: Object.assign(d.pos.map((x, i) => x + d.nor[i] * d.coupe[i / 3 | 0] * coque), {pas: 3})}), mat(OMBRE, {}, deux));
 ajoute(scene, geo(cm.oeilI, {position: d.oeilP, normal: d.oeilN, creux: Object.assign(d.oeilC.map(x => x), {pas: 2})}), mat(OEILLARME, val({uGlobe: d.j.globes.map(x => new T.Vector4(...x)), uRegard: regard, uIris: iris, uBlanc: blanc, uPupille: C.pupille, uIntensite: C.iris, uEcart: (C.ecart || 0) * Math.PI / 180, uClair: C.blanc ?? 1}), {transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor}), 3);
 for (const [k, n] of Object.entries(po.j.brins)) {
  const br = po[k + 'F'] ? brins(k, n.n, po, d, cm.ind) : pousse(k, po, d, cm), [v, i] = ruban(n.pas), g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(v, 2)); g.setIndex(i); const b = new T.InstancedInterleavedBuffer(br, 21); let o = 0; for (const [a, t] of [['p0', 3], ['p1', 3], ['p2', 3], ['p3', 3], ['nr', 3], ['g', 4], ['h', 2]]) { g.setAttribute(a, new T.InterleavedBufferAttribute(b, t, o)); o += t; } g.boundingSphere = new T.Sphere(new T.Vector3(), 60); g.instanceCount = br.length / 21;
  const q = C.poils[k.replace('2', '')]; ajoute(scene, g, mat(BRINL, val({uLarge: n.large, uTeinte: V3(q.teinte), uPointe: V3(q.pointe), uBrille: q.brille, uEpais: q.epais, uGros: q.gros || 2.1, uRas: q.ras ?? (k === 'barbe' ? 1 : 0), uRacine: q.racine}), deux), 2);
 }
 return {globes: d.j.globes, octets: [c0, n0, k0, c1, n1, k1, iris, blanc, maille].reduce((a, t) => a + t.octets, 0)};
}
