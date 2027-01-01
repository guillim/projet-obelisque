// Silhouettes lointaines de la foule d'ambiance (T155). Au-delà de la distance de relais (concert.ts), une personne d'ambiance
// n'est plus un corps de foule déformé par ses os mais une forme minimale : deux jambes, un tronc effilé (bras compris) et une
// tête, 50 triangles et 52 sommets sans squelette ni texture, aux couleurs de son haut, de son bas, de sa peau et de ses cheveux, à sa taille
// et à son cap. Un seul maillage instancié pour tout le monde (un appel de dessin, aucun quand personne n'est loin), créé au
// chargement. Deuxième passe : la forme n'est plus la même pour tous. Ses largeurs et ses profondeurs sont mesurées au
// chargement sur le corps de foule le plus simple de chaque modèle, posé dans son attente (profilsFoule) : même surface vue de
// face et de profil, jambes, tronc et tête chacun pour soi, pour que le changement de corps ne se voie plus (la première forme,
// taillée sur le modèle le plus large, couvrait 1,29 fois les pixels du corps de foule). La lumière est celle du corps de foule,
// terme pour terme (soleil, ciel, ombre cuite lue par sommet, brume), pour que la couleur moyenne ne change pas au relais. Les
// jambes d'un marcheur battent au rythme de sa foulée (une rotation par sommet de jambe) ; très loin, la forme s'épaissit pour
// ne pas scintiller sous le pixel.
import * as THREE from 'three';
import { basMonde, hautMonde, MONDE } from './tenues';
import { enBonnet, HIVER_U, laineDe } from './hiver';
import { graineTenue, motifDe } from './motifs';
import { WORLD } from '@shared/world';
import { OMBRE_U } from '../decor/sol-texture';
import { NUAGE_PARS, NUAGE_U, nuageEnHaut } from '../decor/nuages';
import { ombrePlateau, SH } from '../soleil';
import { FEUX, FEUX_GLSL } from './feux';
import { teinteLoin } from './foule';
import { ENV_FOULE, GAINS, LUM, partSoleil, REFLET_FOULE, suivreLumiere, TETE_LOIN } from './materiaux';

// Battement des jambes d'un marcheur (rad) : un pas de 0,65 m pour une jambe de 0,9 m.
const BATTEMENT = 0.36;
/** Endroit du cycle de marche où le pied gauche est le plus en avant (mesuré sur les os d'un personnage en marche, dont le
 *  cycle est celui du corps de foule : test/silhouettes.test.ts, 0,060). */
export const PHASE_GAUCHE = 0.06;
// Épaississement au loin : la largeur est multipliée par 1 à GROS_D[0] m de la caméra, par GROS à GROS_D[1] m (à 200 m une
// personne ferait un pixel de large sur l'écran du téléphone et clignoterait d'une image à l'autre)
const GROS_D = [70, 200], GROS = 1.7;
// classes de couleur, celles des corps de foule : 1 haut, 2 bas, 3 cheveux, 4 peau ; la chaussure est peinte sous CHAUSSURE m
const K_HAUT = 1, K_BAS = 2, K_CHEV = 3, K_PEAU = 4, CHAUSSURE = 0.07;
/** Anneaux du profil d'un modèle, de bas en haut : cheville et entrejambe (une jambe), hanches, poitrine et cou (tronc), bas
 *  et haut de la tête. Par anneau, quatre nombres : hauteur, demi-profondeur, demi-largeur, écart de la jambe à l'axe (m). */
export const ANNEAUX = 7;
// tranches horizontales du corps de foule (m) ; sous PIED m la chaussure, plus longue que la jambe, n'est pas comptée
const PAS = 0.01, PIED = 0.08;
// Section de chaque part, en coins (devant, côté) à multiplier par la demi-profondeur et la demi-largeur de l'anneau : un
// rectangle pour une jambe et pour la tête (un pixel ou deux de large au relais), un hexagone à poitrine plate pour le tronc,
// la part la plus large (un pavé vu de trois quarts est bien plus large qu'un corps : mesuré, 1,4 fois).
const CARRE = [[1, 1], [1, -1], [-1, -1], [-1, 1]], HEXA = [30, -30, -90, -150, 150, 90].map(a => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
/** Étendue d'une section (ses coins, demi-profondeur a, demi-largeur b) vue selon le cap c (0 : de face, π/2 : de profil). */
const etendue = (coins: number[][], a: number, b: number, c: number) => { const v = coins.map(k => Math.sin(c) * a * k[0] + Math.cos(c) * b * k[1]); return Math.max(...v) - Math.min(...v); };

/** Sommets du corps de foule g posé par la ligne d'os qui commence à `o` dans `os` (la texture des os de la foule : par os,
 *  trois texels, les lignes d'une matrice 3 × 4 ; deux os par sommet), comme le fait son nuanceur. */
export function poserFoule(g: THREE.BufferGeometry, os: Float32Array, o: number): Float32Array {
  const p = g.getAttribute('position'), b = g.getAttribute('aOs'), w = g.getAttribute('aPoids'), out = new Float32Array(p.count * 3);
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
    for (let q = 0; q < 2; q++) {
      const k = q ? 1 - w.getX(v) : w.getX(v), m = o + Math.round(b.getComponent(v, q)) * 12;
      for (let l = 0; l < 3; l++) out[v * 3 + l] += k * (os[m + l * 4] * x + os[m + l * 4 + 1] * y + os[m + l * 4 + 2] * z + os[m + l * 4 + 3]);
    }
  }
  return out;
}

/** Profils des silhouettes, ANNEAUX × 4 nombres par modèle, mesurés sur le corps de foule le plus simple de chaque modèle
 *  (celui que la silhouette relaie), posé tour à tour par les lignes d'os `lignes(s)` (ses maintiens à l'arrêt : le profil est
 *  leur moyenne, un bras sur la hanche ou dans le dos couvrant moins que les bras le long du corps). Le corps est coupé en tranches de 1 cm :
 *  largeur couverte de face et de profil. Jambes (jusqu'à l'entrejambe, 7 cm sous l'articulation de la hanche `hanches[s]`),
 *  tronc (jusqu'au cou, la tranche la plus étroite entre 80 et 94 % de la taille) et tête prennent chacun la surface de leur
 *  part du corps, en moyenne sur quatre directions (face, profil, trois quarts) ; les jambes gardent l'écart mesuré entre elles. */
export function profilsFoule(geos: THREE.BufferGeometry[][], os: Float32Array, lignes: (s: number) => number[], hanches: number[]): Float32Array {
  const out = new Float32Array(geos.length * ANNEAUX * 4);
  geos.forEach((niv, s) => lignes(s).forEach((ligne, _, toutes) => {
    const g = niv[niv.length - 1], P = poserFoule(g, os, ligne), ix = g.getIndex()!;
    let H = 0; for (let v = 1; v < P.length; v += 3) H = Math.max(H, P[v]);
    const n = Math.ceil(H / PAS), F = new Float32Array(n), E = new Float32Array(n), S = new Float32Array(n), D = new Float32Array(n);
    const tz: number[][] = Array.from({ length: n }, () => []), tx: number[][] = Array.from({ length: n }, () => []), ta: number[][] = Array.from({ length: n }, () => []), tb: number[][] = Array.from({ length: n }, () => []);
    for (let j = 0; j < ix.count; j += 3) {
      const t = [ix.getX(j) * 3, ix.getX(j + 1) * 3, ix.getX(j + 2) * 3], y0 = Math.min(P[t[0] + 1], P[t[1] + 1], P[t[2] + 1]), y1 = Math.max(P[t[0] + 1], P[t[1] + 1], P[t[2] + 1]);
      for (let k = Math.max(0, Math.floor(y0 / PAS)); k < n && k * PAS < y1; k++) {
        const y = (k + 0.5) * PAS; let x0 = 9, x1 = -9, z0 = 9, z1 = -9, a0 = 9, a1 = -9, b0 = 9, b1 = -9;
        for (let e = 0; e < 3; e++) {
          const a = t[e], b = t[(e + 1) % 3], da = P[a + 1] - y, db = P[b + 1] - y; if (da * db >= 0) continue;
          const u = da / (da - db), x = P[a] + (P[b] - P[a]) * u, z = P[a + 2] + (P[b + 2] - P[a + 2]) * u;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
          a0 = Math.min(a0, (x + z) * Math.SQRT1_2); a1 = Math.max(a1, (x + z) * Math.SQRT1_2); b0 = Math.min(b0, (x - z) * Math.SQRT1_2); b1 = Math.max(b1, (x - z) * Math.SQRT1_2);
        }
        if (x1 >= x0) { tx[k].push(x0, x1); tz[k].push(z0, z1); ta[k].push(a0, a1); tb[k].push(b0, b1); }
      }
    }
    // longueur couverte par une liste d'intervalles (début, fin, …), et leur étendue
    const couvert = (l: number[]) => {
      const iv: number[][] = []; for (let q = 0; q < l.length; q += 2) iv.push([l[q], l[q + 1]]);
      iv.sort((a, b) => a[0] - b[0]);
      let lon = 0, fin = -9; for (const [a, b] of iv) { if (b > fin) { lon += b - Math.max(a, fin); fin = b; } }
      return [lon, iv.length ? fin - iv[0][0] : 0];
    };
    // D : largeur couverte vue de trois quarts (moyenne des deux biais)
    for (let k = 0; k < n; k++) { [F[k], E[k]] = couvert(tz[k]); S[k] = couvert(tx[k])[0]; D[k] = (couvert(ta[k])[0] + couvert(tb[k])[0]) / 2; }
    // moyenne d'une mesure entre deux hauteurs
    const moy = (a: Float32Array, y0: number, y1: number) => { const k0 = Math.max(0, Math.min(n - 1, Math.floor(y0 / PAS))), k1 = Math.max(k0 + 1, Math.min(n, Math.ceil(y1 / PAS))); let m = 0; for (let k = k0; k < k1; k++) m += a[k]; return m / (k1 - k0); };
    const yc = hanches[s] - 0.07;
    let yn = 0.8 * H, etroit = 9; for (let y = 0.8 * H; y <= 0.94 * H; y += PAS) { const f = moy(F, y - PAS, y + 2 * PAS); if (f < etroit) { etroit = f; yn = y; } }
    const L = yn - yc; let y1 = yc + 0.6 * L, large = 0; for (let y = yc + 0.4 * L; y <= yc + 0.85 * L; y += PAS) { const f = moy(F, y - 0.03, y + 0.03); if (f > large) { large = f; y1 = y; } }
    const o = s * ANNEAUX * 4, k = 1 / toutes.length;
    // un anneau : sa section `coins` aura la profondeur `prof` vue de profil et la largeur `larg` vue de face
    const anneau = (r: number, coins: number[][], y: number, prof: number, larg: number, ecart = 0) => { out[o + r * 4] += k * y; out[o + r * 4 + 1] += k * prof / etendue(coins, 1, 1, Math.PI / 2); out[o + r * 4 + 2] += k * larg / etendue(coins, 1, 1, 0); out[o + r * 4 + 3] += k * ecart; };
    // Une section à quatre ou six côtés vue de biais est plus large qu'un corps de mêmes largeur et profondeur. Chaque part est
    // donc réduite pour que sa largeur moyenne sur quatre directions (face, profil, les deux biais) soit celle du corps : un peu
    // plus étroite que lui de face et de profil, un peu plus large de trois quarts. biais : largeur couverte de la part vue de
    // biais, d'après sa section, sa largeur l, sa profondeur p et l'écart e de ses deux moitiés (jambes).
    const rond = (coins: number[][], y0: number, y1: number, l: number, p: number, e = -1) => { const b = etendue(coins, p / etendue(coins, 1, 1, Math.PI / 2), l / etendue(coins, 1, 1, 0), Math.PI / 4), biais = e < 0 ? b : Math.min(2 * b, b + e * Math.SQRT2); return (moy(F, y0, y1) + moy(S, y0, y1) + 2 * moy(D, y0, y1)) / ((e < 0 ? l : 2 * l) + p + 2 * biais); };
    // jambes : deux anneaux, chaque jambe la moitié de la largeur couverte ; surface de la part du corps jusqu'à l'entrejambe (de
    // profil, à partir de PIED)
    {
      const b: [number, number] = [0.08 * yc, 0.35 * yc], h: [number, number] = [0.6 * yc, 0.9 * yc];
      const kf = moy(F, 0, yc) / ((moy(F, ...b) + moy(F, ...h)) / 2), ks = moy(S, PIED, yc) / ((moy(S, ...b) + moy(S, ...h)) / 2);
      const eb = Math.max(moy(F, ...b) / 4 * kf, (moy(E, ...b) - moy(F, ...b) / 2 * kf) / 2), eh = Math.max(moy(F, ...h) / 4 * kf, (moy(E, ...h) - moy(F, ...h) / 2 * kf) / 2);
      const r = rond(CARRE, PIED, yc, moy(F, 0, yc) / 2, moy(S, PIED, yc), (eb + eh) / 2), wb = moy(F, ...b) / 2 * kf * r, wh = moy(F, ...h) / 2 * kf * r;
      anneau(0, CARRE, 0, moy(S, ...b) * ks * r, wb, Math.max(wb / 2, eb)); anneau(1, CARRE, yc, moy(S, ...h) * ks * r, wh, Math.max(wh / 2, eh));
    }
    // tronc : hanches, poitrine (la tranche la plus large) et cou ; tête : bas et haut. Surfaces de la part du corps.
    {
      const w = [moy(F, yc, yc + 0.2 * L), moy(F, y1 - 0.03, y1 + 0.03), moy(F, yn - PAS, yn + 2 * PAS)], d = [moy(S, yc, yc + 0.2 * L), moy(S, y1 - 0.03, y1 + 0.03), moy(S, yn - PAS, yn + 2 * PAS)];
      const part = (a: number[]) => ((a[0] + a[1]) / 2 * (y1 - yc) + (a[1] + a[2]) / 2 * (yn - y1)) / L, r = rond(HEXA, yc, yn, moy(F, yc, yn), moy(S, yc, yn)), kf = r * moy(F, yc, yn) / part(w), ks = r * moy(S, yc, yn) / part(d);
      anneau(2, HEXA, yc, d[0] * ks, w[0] * kf); anneau(3, HEXA, y1, d[1] * ks, w[1] * kf); anneau(4, HEXA, yn, d[2] * ks, w[2] * kf);
      const T = H - yn, wt = [moy(F, yn, yn + 0.45 * T), moy(F, yn + 0.45 * T, H - 0.1 * T)], dt = [moy(S, yn, yn + 0.45 * T), moy(S, yn + 0.45 * T, H - 0.1 * T)];
      const rt = rond(CARRE, yn, H, moy(F, yn, H), moy(S, yn, H)), kt = rt * moy(F, yn, H) / ((wt[0] + wt[1]) / 2), kd = rt * moy(S, yn, H) / ((dt[0] + dt[1]) / 2);
      anneau(5, CARRE, yn, dt[0] * kd, wt[0] * kt); anneau(6, CARRE, H, dt[1] * kd, wt[1] * kt);
    }
  }));
  return out;
}

/** Place d'un sommet de la forme pour le profil `pr` (à partir de `o`) : ce que calcule le nuanceur, à l'arrêt. */
export const sommetSilhouette = (pr: ArrayLike<number>, o: number, anneau: number, cx: number, cz: number, jambe: number): [number, number, number] =>
  [cx * pr[o + anneau * 4 + 1], pr[o + anneau * 4], cz * pr[o + anneau * 4 + 2] + jambe * pr[o + anneau * 4 + 3]];

/** La forme : jambes (gauche puis droite), tronc en deux tronçons, tête ; face vers +x, pieds au sol. Par sommet : son anneau
 *  et son coin (le nuanceur en tire la place d'après le profil du modèle), une normale qui rayonne de l'axe (les sommets sont
 *  partagés d'une face à l'autre : la forme est éclairée comme un corps rond), sa classe de couleur et sa jambe (−1 gauche,
 *  1 droite, 0 le reste). `position` porte la forme du premier modèle de `pr` (rien ne la dessine). */
export function formeSilhouette(pr: ArrayLike<number>): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], cls: number[] = [], jmb: number[] = [], ann: number[] = [], coin: number[] = [], idx: number[] = [];
  const sommet = (a: number, c: number[], n: number[], k: number, j: number) => { pos.push(...sommetSilhouette(pr, 0, a, c[0], c[1], j)); nrm.push(...n); cls.push(k); jmb.push(j); ann.push(a); coin.push(...c); return pos.length / 3 - 1; };
  // tronçon de l'anneau a à l'anneau b, sans fond ; kf : classe des sommets de devant, ka : des autres (le visage devant, les
  // cheveux derrière) ; kh : classe de devant sur l'anneau du haut (T1232 : le front passe de la peau aux cheveux, sinon une
  // personne vue de face devient chauve au relais)
  const troncon = (coins: number[][], a: number, b: number, kf: number, ka: number, j: number, kh = kf) => {
    const m = coins.length, bas: number[] = [], haut: number[] = [];
    for (const [r, l, kd] of [[a, bas, kf], [b, haut, kh]] as [number, number[], number][]) for (const c of coins) { const q = Math.hypot(c[0], c[1]); l.push(sommet(r, c, [c[0] / q, 0, c[1] / q], c[0] > 0 ? kd : ka, j)); }
    for (let f = 0; f < m; f++) { const g = (f + 1) % m; idx.push(bas[f], bas[g], haut[g], bas[f], haut[g], haut[f]); }
  };
  for (const s of [-1, 1]) troncon(CARRE, 0, 1, K_BAS, K_BAS, s);
  troncon(HEXA, 2, 3, K_HAUT, K_HAUT, 0); troncon(HEXA, 3, 4, K_HAUT, K_HAUT, 0);
  troncon(CARRE, 5, 6, K_PEAU, K_CHEV, 0, K_CHEV);
  // dessus de la tête : ses propres sommets, tournés vers le ciel
  { const d = CARRE.map(c => sommet(6, c, [0, 1, 0], K_CHEV, 0)); idx.push(d[0], d[1], d[2], d[0], d[2], d[3]); }
  const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
  g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nrm, 3)); g.setAttribute('aClasse', f(cls, 1)); g.setAttribute('aJambe', f(jmb, 1));
  g.setAttribute('aAnneau', f(ann, 1)); g.setAttribute('aCoin', f(coin, 2));
  g.setIndex(idx);
  return g;
}

const LAINE = new THREE.Color();
const lin = (c: number) => c * c * (c * 0.305306011 + 0.682171111) + c * 0.012522878;
/** Par modèle de la foule : la couleur moyenne (linéaire, pondérée par l'aire) de son haut, de son bas, de ses cheveux et de sa
 *  peau (15 nombres, par classe), lues sur son corps de foule le plus simple : ce que la forme montre quand la personne porte le
 *  vêtement ou les cheveux d'origine du modèle. */
export function moyennesFoule(geos: THREE.BufferGeometry[][]): Float32Array[] {
  return geos.map(niv => {
    const g = niv[niv.length - 1], p = g.getAttribute('position'), col = g.getAttribute('aCouleur'), k = g.getAttribute('aClasse'), ix = g.getIndex()!;
    const c = new Float32Array(15), aire = new Float32Array(5);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let j = 0; j < ix.count; j += 3) {
      const a = ix.getX(j), b = ix.getX(j + 1), d = ix.getX(j + 2), cl = k.getX(d);
      A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b); C.fromBufferAttribute(p, d);
      const s = B.sub(A).cross(C.sub(A)).length() / 2; aire[cl] += s;
      // la classe d'un triangle est celle de son dernier sommet (foule.mjs), sa couleur aussi quand ses sommets diffèrent
      for (let q = 0; q < 3; q++) c[cl * 3 + q] += s * (k.getX(a) === cl && k.getX(b) === cl ? (lin(col.getComponent(a, q)) + lin(col.getComponent(b, q)) + lin(col.getComponent(d, q))) / 3 : lin(col.getComponent(d, q)));
    }
    for (let cl = 0; cl < 5; cl++) for (let q = 0; q < 3; q++) c[cl * 3 + q] /= aire[cl] || 1;
    // la peau comme la peint le corps de foule (un peu désaturée, moins rouge), avant le gain de hâle de la personne
    const o = K_PEAU * 3, gris = 0.3 * c[o] + 0.59 * c[o + 1] + 0.11 * c[o + 2];
    for (let q = 0; q < 3; q++) c[o + q] += (gris - c[o + q]) * 0.14;
    c[o] *= 0.95;
    return c;
  });
}

function materiau(scene: THREE.Scene, profil: Float32Array): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial();
  // éclairé par le nuanceur lui-même, comme la foule : la nuit du passage ne l'assombrit pas une seconde fois (decor/nuit.ts)
  m.userData.eclaire = true;
  m.onBeforeCompile = sh => {
    suivreLumiere(scene);
    Object.assign(sh.uniforms, { uSun: LUM.uSun, uSunDir: LUM.uSunDir, uEnv: LUM.uEnv, uOmbre: OMBRE_U, ...NUAGE_U, ...FEUX, uProfil: { value: profil },
      uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) } });
    // mêmes termes de lumière que crowdMat (materiaux.ts) : ENV_FOULE, GAINS et REFLET_FOULE sont ses constantes
    sh.vertexShader = sh.vertexShader.replace('void main() {', `${NUAGE_PARS}${ENV_FOULE} ${GAINS}
${TETE_LOIN}${FEUX_GLSL}
attribute float aClasse; attribute float aJambe; attribute float aAnneau; attribute vec2 aCoin; attribute vec3 aShirt; attribute vec3 aBas; attribute vec3 aChev; attribute vec3 aPeau; attribute vec3 aPas;
uniform vec4 uProfil[ ${profil.length / 4} ]; uniform sampler2D uOmbre; uniform vec4 uOmbreK; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uEnv; varying vec3 vLit; varying vec3 vAlb; varying float vH;
void main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	int modele = int( aPas.z + 0.5 ) * ${ANNEAUX};
	vec4 pr = uProfil[ modele + int( aAnneau + 0.5 ) ];
	transformed = vec3( aCoin.x * pr.y, pr.x, aCoin.y * pr.z + aJambe * pr.w );
	float hanche = uProfil[ modele + 1 ].x, pas = aJambe * aPas.y * sin( 6.2831853 * aPas.x ), cp = cos( pas ), sp = sin( pas );
	vec3 nj = vec3( cp * normal.x + sp * normal.y, cp * normal.y - sp * normal.x, normal.z );
	vH = transformed.y;
	vec2 jb = vec2( transformed.x, transformed.y - hanche );
	transformed.xy = vec2( cp * jb.x + sp * jb.y, hanche + cp * jb.y - sp * jb.x );
	transformed.xz *= 1.0 + ${(GROS - 1).toFixed(2)} * clamp( ( distance( instanceMatrix[ 3 ].xyz, cameraPosition ) - ${GROS_D[0].toFixed(1)} ) / ${(GROS_D[1] - GROS_D[0]).toFixed(1)}, 0.0, 1.0 );
	vec3 wn = normalize( mat3( instanceMatrix ) * nj ), wp = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
	vec2 gs = vec2( wp.x, -wp.z ) + uOmbreK.zw * max( wp.y, 0.0 );
	float soleil = ${partSoleil('gs')};
	soleil *= ${nuageEnHaut('wp')};${ombrePlateau('wp', 'soleil')}
	vec3 alb = aClasse > 3.5 ? aPeau : aClasse > 2.5 ? aChev : aClasse > 1.5 ? aBas : aShirt;
	alb *= 1.0 + ( aClasse > 3.5 ? GAIN_PEAU : aClasse > 2.5 ? GAIN_CHEV : aClasse < 1.5 ? GAIN_HAUT : 0.0 ) * min( uEnv, 1.0 );
	vAlb = alb;
	float nS = dot( wn, uSunDir ); vLit = ( mix( uGensSol, uGensCiel, 0.5 + 0.5 * wn.y ) + uSun * ( aClasse > 2.5 && aClasse < 3.5 ? POIL_SOLEIL : max( nS, 0.0 ) ) * soleil ) * RECIPROCAL_PI + ENV_AMB * uEnv; vLit += ( feuRecu( wp, wn ) + lampeRecue( wp, wn ) ) * RECIPROCAL_PI; if ( aClasse > 3.5 ) vLit *= PEAU_TETE;`);
    sh.fragmentShader = `uniform float uEnv; ${REFLET_FOULE}
varying vec3 vLit; varying vec3 vAlb; varying float vH;
` + sh.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb = diffuseColor.rgb * mix( vec3( 0.03 ), vAlb, step( ${CHAUSSURE.toFixed(2)}, vH ) ) * vLit + ENV_REFLET * uEnv;`);
    if (!sh.vertexShader.includes('transformed = vec3( aCoin.x * pr.y') || !sh.vertexShader.includes('vH = transformed.y;') || !sh.vertexShader.includes('vec3 nj = vec3( cp') || !sh.vertexShader.includes('* soleil ) * RECIPROCAL_PI + ENV_AMB * uEnv') || !sh.fragmentShader.includes('* vLit + ENV_REFLET * uEnv;')) throw new Error('people : nuanceur des silhouettes');
  };
  m.customProgramCacheKey = () => 'silhouettes';
  return m;
}

export interface Silhouettes {
  im: THREE.InstancedMesh;
  begin(): void;
  /** Une personne : modèle s, place (x, y, sol g), cap h, cycle de marche (0 à 1 ; négatif : à l'arrêt), tenue (ten, o). */
  add(s: number, x: number, y: number, g: number, h: number, cycle: number, ten: Float32Array, o: number): void;
  end(visible: boolean): void;
}
/** Le maillage des silhouettes lointaines, pour `cap` personnes au plus ; geos : les corps de foule (geometriesFoule) ; os,
 *  lignes, hanches : de quoi les poser pour en mesurer les profils (profilsFoule). */
export function silhouettes(cap: number, scene: THREE.Scene, geos: THREE.BufferGeometry[][], os: Float32Array, lignes: (s: number) => number[], hanches: number[]): Silhouettes {
  const profil = profilsFoule(geos, os, lignes, hanches), g = formeSilhouette(profil), moy = moyennesFoule(geos), M = new THREE.Matrix4(), V = new THREE.Vector3();
  const dyn = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  // couleurs (haut, bas, cheveux, peau : 12 nombres) et pas (cycle, amplitude, modèle) par personne
  const att = { aShirt: dyn(3), aBas: dyn(3), aChev: dyn(3), aPeau: dyn(3), aPas: dyn(3) }, tous = Object.entries(att);
  for (const [nom, a] of tous) g.setAttribute(nom, a);
  const im = new THREE.InstancedMesh(g, materiau(scene, profil), cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
  im.name = 'foule-silhouettes'; im.userData.profil = profil; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  let n = 0;
  return {
    im,
    begin() { n = 0; },
    add(s, x, y, sol, h, cycle, ten, o) {
      const k = n++, c = moy[s];
      // même matrice que le corps de foule (taille et carrure de la personne) : le profil est en mètres du modèle
      M.makeRotationY(h).scale(V.set(ten[o + 11], ten[o + 10], ten[o + 11])).setPosition(x, sol, -y); im.setMatrixAt(k, M);
      // teinte de la personne, ou la couleur moyenne du vêtement ou des cheveux d'origine du modèle (teinte négative)
      const gt = MONDE.on ? graineTenue(ten, o) : 0, fh = hautMonde(gt), fb = basMonde(gt);   // nuit du festival, Noël : mêmes tenues que le corps de foule
      const q = k * 3, haut = att.aShirt.array, bas = att.aBas.array, chev = att.aChev.array, peau = att.aPeau.array, hale = ten[o + 9];
      for (let i = 0; i < 3; i++) {
        haut[q + i] = MONDE.on ? MONDE.hauts[fh + i] : ten[o] < 0 ? c[K_HAUT * 3 + i] : ten[o + i]; bas[q + i] = MONDE.on ? MONDE.bas[fb + i] : ten[o + 3] < 0 ? c[K_BAS * 3 + i] : ten[o + 3 + i];
        chev[q + i] = ten[o + 6] < 0 ? c[K_CHEV * 3 + i] : teinteLoin(s, ten[o + 6 + i]); peau[q + i] = c[K_PEAU * 3 + i] * hale;
      }
      if (HIVER_U.uHiver.value) { const code = motifDe(gt); if (enBonnet(code)) { LAINE.setHex(laineDe(code)); chev[q] = LAINE.r; chev[q + 1] = LAINE.g; chev[q + 2] = LAINE.b; } }   // T393 : même bonnet que le corps de foule
      att.aPas.array[k * 3] = cycle < 0 ? 0 : cycle - PHASE_GAUCHE + 0.25; att.aPas.array[k * 3 + 1] = cycle < 0 ? 0 : BATTEMENT; att.aPas.array[k * 3 + 2] = s;
    },
    end(visible) {
      im.count = visible ? n : 0; if (!im.count) return;
      // envoi au GPU des seules instances utilisées
      im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
      for (const [, a] of tous) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    },
  };
}
