// T1400 : la pente de Clichy. De la gare Saint-Lazare à la place de Clichy, la rue d'Amsterdam monte de 25 m (altitudes de l'IGN) ; les
// boulevards redescendent ensuite vers l'Étoile. Un seul plan incliné colle à ce terrain : il part de zéro derrière la gare, monte de 5 %
// dans l'axe de la rue (3,4 % en vrai : à taille réelle, la descente ne se voyait pas), et les boulevards, presque en travers, perdent 1,6 % jusqu'à revenir à zéro avant l'Étoile, sans raccord.
//
// La pente n'existe qu'au DESSIN. La simulation, les paquets, les solides, la caméra et le serveur restent à plat : au dernier moment, chaque
// sommet est levé de la hauteur du sol sous lui, moins celle du sol sous la caméra. Tout suit donc d'un bloc (rue, façades, arbres, passants,
// voitures, traces, fumées), rien ne flotte et rien n'est à recuire. La carte d'ombre, vue d'une caméra sans perspective, se calcule à plat
// et se lit à plat : elle reste juste. Un nuanceur écrit à la main ajoute `PENTE_VUE( point du monde .xz )` à sa position de vue.
import * as THREE from 'three';
import { LAZARE_O } from '@shared/train';
import '../elague';
import { MAISONS_PENTE } from './pente-maisons';

/** Porte de la rue d'Amsterdam (m du jeu), axe de la rue (unitaire) ; `s` : départ, pleine pente, fin de la pleine pente, palier ;
 *  `t` : de côté vers l'est, où la pente s'éteint avant le faubourg Montmartre ; `p` : pente. */
export const PENTE = { x: -127, y: 1228, ax: -0.41126, ay: 0.91152, s: [60, 180, 900, 1000], t: [150, 700], p: 0.05 } as const;

const { s: [S0, S1, S2, S3], t: [T0, T1], p: P } = PENTE;
/** Hauteur du sol (m) ajoutée au dessin en (x, y) du jeu. Dérivée continue : aucune cassure sous les roues. */
export function denivele(x: number, y: number): number {
  const dx = x - PENTE.x, dy = y - PENTE.y, s = dx * PENTE.ax + dy * PENTE.ay; if (s <= S0) return 0;
  const t = dx * PENTE.ay - dy * PENTE.ax; if (t >= T1) return 0;
  const a = Math.min(s, S1) - S0, b = Math.min(Math.max(s - S1, 0), S2 - S1), c = Math.min(Math.max(s - S2, 0), S3 - S2);
  const h = P * (a * a / (2 * (S1 - S0)) + b + c - c * c / (2 * (S3 - S2))), k = Math.min(Math.max((t - T0) / (T1 - T0), 0), 1);
  return h * (1 - k * k * (3 - 2 * k));
}

/** La gare Saint-Lazare et ses voies jusqu'au tunnel (repère de la gare : `demi` de part et d'autre, `y` dans l'axe) : vues d'ici, tout est à plat. Les
 *  quais, la rame et le couloir sont faits de pièces de cent mètres, et de là on ne voit pas la rue ; au seuil du hall la pente est encore nulle. */
const GARE = { demi: 42, y: [2, 620] } as const, GC = LAZARE_O.ca, GS = LAZARE_O.sa;
/** Vrai si l'œil en (x, y) du jeu voit la pente. */
export function voitPente(x: number, y: number): boolean {
  const dx = x - LAZARE_O.x, dy = y - LAZARE_O.y, v = -dx * GS + dy * GC; return Math.abs(dx * GC + dy * GS) > GARE.demi || v < GARE.y[0] || v > GARE.y[1];
}

/** Hauteur du sol sous l'œil du tracé en cours, et 1 s'il voit la pente. Un objet simple : Three.js recopie les Vector2 pour chaque matière, pas lui. */
const OEIL = { x: 0, y: 0 };
/** À mettre dans les `uniforms` d'un nuanceur écrit à la main qui se sert de PENTE_VUE. */
export const PENTE_U = { uPente: { value: OEIL } };
/** Un nombre de nuanceur, court : ce texte part dans chaque programme (`elague.test.ts` en compte les caractères). */
const f = (v: number, d = 5) => { const s = String(+v.toFixed(d)); return s.includes('.') ? s : `${s}.`; };
/** Le même calcul pour les nuanceurs (z du rendu = -y du jeu), et ce qu'on ajoute à une position de vue ; sans effet sans perspective (ombres). */
export const PENTE_GLSL = `uniform vec2 uPente;
vec3 penteVue(vec2 p){
if(uPente.y==0.||projectionMatrix[2][3]>-.5)return vec3(0);
vec2 d=vec2(p.x+${f(-PENTE.x)},-p.y-${f(PENTE.y)});float s=dot(d,vec2(${f(PENTE.ax)},${f(PENTE.ay)})),h=0.;
if(s>${f(S0)}){float a=min(s,${f(S1)})-${f(S0)},c=clamp(s-${f(S2)},0.,${f(S3 - S2)});
h=${f(P)}*(a*a*${f(1 / (2 * (S1 - S0)), 8)}+clamp(s-${f(S1)},0.,${f(S2 - S1)})+c-c*c*${f(1 / (2 * (S3 - S2)), 8)})*(1.-smoothstep(${f(T0)},${f(T1)},dot(d,vec2(${f(PENTE.ay)},${f(-PENTE.ax)}))));}
return viewMatrix[1].xyz*(h-uPente.x);}
#define PENTE_VUE(p) penteVue(p)
`;

// Les matières de Three.js : la position de vue sort de `project_vertex`, celle d'une image tournée vers la caméra de son propre nuanceur. Three.js
// inclut aussi ce bloc dans un nuanceur à lui (le ciel rangé en cube pour les reflets), sans cet en-tête : d'où les `#ifdef`.
const blocs = THREE.ShaderChunk as unknown as Record<string, string>, fin = 'mvPosition = modelViewMatrix * mvPosition;';
if (!blocs.project_vertex.includes(fin)) throw new Error('pente : project_vertex a changé');
blocs.project_vertex = blocs.project_vertex.replace(fin, `#ifdef PENTE_VUE
vec2 penteXZ=(modelMatrix*mvPosition).xz;
#endif
${fin}
#ifdef PENTE_VUE
mvPosition.xyz+=PENTE_VUE(penteXZ);
#endif`);
for (const l of Object.values(THREE.ShaderLib)) if (l.vertexShader.includes('#include <project_vertex>')) { l.vertexShader = PENTE_GLSL + l.vertexShader; l.uniforms = { ...l.uniforms, ...PENTE_U }; }
const image = 'vec4 mvPosition = modelViewMatrix[ 3 ];', sp = THREE.ShaderLib.sprite;
if (!sp.vertexShader.includes(image)) throw new Error('pente : le nuanceur des images a changé');
sp.uniforms = { ...sp.uniforms, ...PENTE_U }; sp.vertexShader = PENTE_GLSL + sp.vertexShader.replace(image, `${image}\n\tmvPosition.xyz += PENTE_VUE( modelMatrix[ 3 ].xz );`);

// Le tri du champ de vision, pendant le tracé seulement : une boule est cherchée là où elle est dessinée. Un champ sans perspective (ses deux
// côtés sont parallèles) est celui des ombres, à plat.
let enCours = false;
const boule = new THREE.Sphere(), dedans = THREE.Frustum.prototype.intersectsSphere;
THREE.Frustum.prototype.intersectsSphere = function (q: THREE.Sphere): boolean {
  if (!enCours) return dedans.call(this, q);
  const d = denivele(q.center.x, -q.center.z) - OEIL.x;
  if (d === 0 || this.planes[0].normal.dot(this.planes[1].normal) < -0.9999) return dedans.call(this, q);
  boule.copy(q); boule.center.y += d; boule.radius *= 1 + P; return dedans.call(this, boule);
};
/** Ce moteur de rendu trie ce qu'il dessine selon la pente. */
export function suivrePente(renderer: THREE.WebGLRenderer): void {
  const tracer = renderer.render.bind(renderer);
  renderer.render = (scene, camera) => {
    const p = camera.position, avant = enCours, { x, y } = OEIL; OEIL.x = denivele(p.x, -p.z); enCours = voitPente(p.x, -p.z); OEIL.y = enCours ? 1 : 0;
    try { tracer(scene, camera); } finally { enCours = avant; OEIL.x = x; OEIL.y = y; }
  };
}
/** Hauteur d'un point du monde telle qu'on la voit de cette caméra (m, à ajouter à sa hauteur) : pour ce qui se place à l'écran sans nuanceur. */
export const penteVue = (x: number, y: number, camera: THREE.Camera): number => voitPente(camera.position.x, -camera.position.z) ? denivele(x, y) - denivele(camera.position.x, -camera.position.z) : 0;

// --- le sol : un grand triangle tendu d'un bout à l'autre d'un départ de pente passerait au-dessus de la rue (jusqu'à 2,7 m) ---
/** Lignes de niveau (m le long de la pente) où le sol est coupé, dans les deux arrondis seulement : entre deux, sol et peinture restent ensemble
 *  (tous droits), à 13 mm au plus de la courbe que suivent les pieds et les roues. Au-dessus de `MUR` (m), rien à couper : les étages sont de niveau. */
const COUPES: readonly number[] = [...Array.from({ length: 9 }, (_, k) => S0 + k * 15), ...Array.from({ length: 6 }, (_, k) => S2 + k * 20)], MUR = 1;
type Maille = { att: Record<string, { a: Float32Array; t: number }>; idx: Uint16Array | Uint32Array; tri: number; coupes?: [string, number][]; haut?: { fin?: [number, number]; suite?: [number, number] } };
/** Coupe un maillage lu d'un paquet le long de ces lignes. Une arête partagée est coupée au même point des deux côtés : pas de fente. L'ordre
 *  des triangles est gardé (`coupes`, `haut` en comptent). Loin des arrondis, rien ne change.
 *  `court` : un triangle moins long (m, dans la pente) reste entier, le mobilier que `travees.ts` reconnaît à ses pièces. */
export function affinerSol(m: Maille, court = 0): void {
  const p0 = m.att.position.a, n0 = p0.length / 3, pente = (x: number, z: number) => (x - PENTE.x) * PENTE.ax + (-z - PENTE.y) * PENTE.ay;
  const s: number[] = new Array(n0); let bas = Infinity, haut = -Infinity;
  for (let i = 0; i < n0; i++) { const v = s[i] = pente(p0[i * 3], p0[i * 3 + 2]); if (p0[i * 3 + 1] < MUR && (p0[i * 3] - PENTE.x) * PENTE.ay + (p0[i * 3 + 2] + PENTE.y) * PENTE.ax < T1) { if (v < bas) bas = v; if (v > haut) haut = v; } }
  const lignes = COUPES.filter(c => c > bas && c < haut); if (!lignes.length) return;
  const noms = Object.keys(m.att), A = noms.map(k => Array.from(m.att[k].a)), T = noms.map(k => m.att[k].t), P = A[noms.indexOf('position')];
  let n = n0, idx: number[] = Array.from(m.idx), de: number[] = Array.from({ length: idx.length / 3 }, (_, k) => k); const avant = de.length;
  for (const c of lignes) {
    const points = new Map<number, number>(), suite: number[] = [], deS: number[] = [], cote = (v: number) => (Math.abs(s[v] - c) < 1e-3 ? 0 : s[v] < c ? -1 : 1);
    const point = (a: number, b: number): number => {
      const i = Math.min(a, b), j = Math.max(a, b), cle = i * 4194304 + j; let r = points.get(cle); if (r !== undefined) return r;
      r = n++; const k = (c - s[i]) / (s[j] - s[i]); s.push(c); points.set(cle, r);
      for (let q = 0; q < A.length; q++) for (let d = 0, l = T[q]; d < l; d++) A[q].push(A[q][i * l + d] + (A[q][j * l + d] - A[q][i * l + d]) * k);
      return r;
    };
    for (let t = 0; t < idx.length; t += 3) {
      let u = idx[t], v = idx[t + 1], w = idx[t + 2], a = cote(u), b = cote(v), d = cote(w); const o = suite.length;
      if (Math.max(s[u], s[v], s[w]) - Math.min(s[u], s[v], s[w]) < court || Math.min(a, b, d) >= 0 || Math.max(a, b, d) <= 0 || Math.min(P[u * 3 + 1], P[v * 3 + 1], P[w * 3 + 1]) >= MUR) suite.push(u, v, w);
      else {
        // on tourne le triangle : `u` est seul de son côté, ou sur la ligne
        while (a * b * d === 0 ? a !== 0 : b !== d) [u, v, w, a, b, d] = [v, w, u, b, d, a];
        if (a === 0) { const q = point(v, w); suite.push(u, v, q, u, q, w); } else { const q = point(u, v), r = point(u, w); suite.push(u, q, r, q, v, w, q, w, r); }
      }
      for (let q = o; q < suite.length; q += 3) deS.push(de[t / 3]);
    }
    idx = suite; de = deS;
  }
  if (de.length === avant) return;
  // combien de triangles sortent des `k` premiers : les comptes rangés dans les indices suivent
  const cumul = new Uint32Array(avant + 1); for (const k of de) cumul[k + 1]++; for (let k = 0; k < avant; k++) cumul[k + 1] += cumul[k];
  if (m.coupes) { let o = avant - m.coupes.reduce((s, c) => s + c[1], 0); m.coupes = m.coupes.map(([c, q]) => { const r: [string, number] = [c, cumul[o + q] - cumul[o]]; o += q; return r; }); }
  for (const k of ['fin', 'suite'] as const) { const h = m.haut?.[k]; if (h) m.haut = { ...m.haut, [k]: [cumul[h[0] / 3] * 3, h[1]] }; }
  noms.forEach((k, q) => { m.att[k] = { ...m.att[k], a: Float32Array.from(A[q]) }; }); m.idx = n > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx); m.tri = idx.length / 3;
}

// --- les immeubles : les étages restent de niveau, le pied suit le trottoir, chacun est décalé de son voisin ---
/** Hauteur (m) où la façade est redevenue de niveau ; portée devant elle (enseignes, stores) ; case de la grille. `ECART` : au plus (m), pour
 *  ne pas écraser un rez-de-chaussée ; les bouts d'un immeuble très long penchent encore un peu. */
const DROIT = 3.2, DEVANT = 2.2, CASE = 32, ECART = 0.9;
let grille: Map<number, number[]> | null = null;
const cle = (i: number, j: number) => (i + 512) * 1024 + j + 512;
function ranger(): Map<number, number[]> {
  const g = new Map<number, number[]>();
  MAISONS_PENTE.forEach(([x0, y0, x1, y1, d], n) => {
    const m = Math.abs(d) + 3;
    for (let i = Math.floor((Math.min(x0, x1) - m) / CASE); i <= (Math.max(x0, x1) + m) / CASE; i++) for (let j = Math.floor((Math.min(y0, y1) - m) / CASE); j <= (Math.max(y0, y1) + m) / CASE; j++) { const k = cle(i, j), l = g.get(k); if (l) l.push(n); else g.set(k, [n]); }
  });
  return g;
}
/** Niveau de l'immeuble en (x, y) du jeu (m), ou NaN s'il n'y en a pas : la rangée dont la façade est la plus proche. */
export function niveauMaison(x: number, y: number): number {
  const l = (grille ??= ranger()).get(cle(Math.floor(x / CASE), Math.floor(y / CASE))); let pres = Infinity, niveau = NaN; if (!l) return niveau;
  for (const n of l) {
    const r = MAISONS_PENTE[n], dx = r[2] - r[0], dy = r[3] - r[1], L = Math.sqrt(dx * dx + dy * dy), u = ((x - r[0]) * dx + (y - r[1]) * dy) / L;
    if (u < -0.3 || u > L + 0.3) continue;
    const dehors = ((x - r[0]) * dy - (y - r[1]) * dx) / L * Math.sign(r[4]), e = Math.abs(dehors); if (e >= pres || dehors > DEVANT || dehors < -Math.abs(r[4]) - 2) continue;
    let k = 5; while (k < r.length - 2 && u > r[k]) k += 2;
    pres = e; niveau = r[k + 1];
  }
  return niveau;
}
/** Redresse sur place les immeubles d'un maillage lu d'un paquet (positions du rendu) : ce que la pente penchera, ôté d'avance. Un sommet partagé
 *  par deux maisons suit la première ; un sommet au bord d'une maison est cherché un peu vers le milieu de son triangle. */
export function redresserMaisons(pos: Float32Array, idx: Uint16Array | Uint32Array, debut = 0): void {
  let touche = false; for (let i = 0; i < pos.length && !touche; i += 30) touche = denivele(pos[i], -pos[i + 2]) > 0;
  if (!touche) return;
  const fait = new Uint8Array(pos.length / 3);
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, mx = (pos[a] + pos[b] + pos[c]) / 3, mz = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
    for (let k = 0; k < 3; k++) {
      const v = idx[t + k], o = v * 3, h = pos[o + 1]; if (fait[v]) continue; fait[v] = 1; if (h < Math.max(0.2, debut)) continue;
      const x = pos[o], z = pos[o + 2], n = niveauMaison(x + (mx - x) * 0.05, -z - (mz - z) * 0.05);
      if (n === n) pos[o + 1] = h + Math.min(ECART, Math.max(-ECART, n - denivele(x, -z))) * Math.min(1, (h - debut) / (DROIT - debut));
    }
  }
}
/** La ville du lointain (masses, toits, fonds) : rien n'y roule ni n'y marche. Seuls ses triangles de plus de 40 m sont coupés, 8 cm d'écart au
 *  plus pour les autres ; tous coupés, ses triangles doublaient autour de l'Étoile. */
const LOIN = /-(toits|volumes\d*|fonds|horizon.*)$/;
const faites = new WeakSet<Maille>();
/** Un maillage d'un lieu, juste avant sa géométrie : sol coupé, maisons de niveau. Après tout ce qui reconnaît une pièce à ses cotes (devantures
 *  détaillées, `travees.ts`). Le mobilier garde ses pièces entières et droites : `mobilier.ts` les reconnaît encore plus tard. */
export function pencher(m: Maille & { nom: string; modele?: unknown }): void {
  if (m.modele || faites.has(m)) return; faites.add(m);
  const meuble = m.nom.includes('mobilier'); affinerSol(m, meuble ? 12 : LOIN.test(m.nom) ? 40 : 0); redresserMaisons(m.att.position.a, m.idx, meuble ? 1.6 : 0);
}
