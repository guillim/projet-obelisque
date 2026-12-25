// T392 — l'allure de chaque arbre : ce qui fait qu'il ne ressemble pas à son voisin (hauteur, largeur, port, image, ton).
// Les rangées se lisaient comme un mur de boules identiques : la hauteur et le ton étaient tirés arbre par arbre, et le plus haut
// de plusieurs rangs superposés est toujours à peu près le même. Ici la hauteur suit d'abord des groupes d'une vingtaine de
// mètres (tous les rangs montent ou descendent ensemble : la ligne du ciel bouge), puis l'arbre ; l'essence suit des plages, avec
// des intrus, et choisit l'image, le port et le ton ensemble. Calculé une fois au chargement, porté par des cases libres de la
// matrice d'instance (`poserAllure`) : les nuanceurs de l'image, de la coque, du cœur, des cartes et de la voûte lisent la même
// chose, donc un arbre garde sa hauteur, sa silhouette et son ton à toute distance. Sans allure posée (arbres des zones), les
// nuanceurs gardent leur tirage d'après la place.
import type * as THREE from 'three';

export interface Allure {
  /** Hauteur du houppier, en part du profil (le dessous ne bouge pas). */ dome: number;
  /** Largeur, en part de celle de l'arbre. */ large: number;
  /** Image de l'atlas (0 à 3), retournée ou non. */ image: number; miroir: boolean;
  /** Port : la cime s'élargit (+) ou se resserre (−), de cette part sur 6 m ; penche de tant de mètres par mètre. */ evase: number; penche: number;
  /** Ton (multiplie la teinte du feuillage, par canal). */ ton: readonly [number, number, number];
}

/** Images : 0 marronnier étalé, 1 platane dressé, 2 arbre clair, 3 arbre bancal (`tools/arbres/cartes.py`). */
interface Essence { images: readonly number[]; dome: readonly [number, number]; large: readonly [number, number]; evase: readonly [number, number]; ton: readonly [number, number, number] }
const ESSENCES: readonly Essence[] = [
  // marronnier : sombre, un peu bleu, bas et large
  { images: [0, 3, 0, 2], dome: [0.76, 1.03], large: [0.98, 1.16], evase: [-0.12, 0.14], ton: [0.74, 0.86, 1.0] },
  // platane : clair, tirant sur le jaune, haut et élancé
  { images: [1, 2, 1, 3], dome: [0.94, 1.28], large: [0.86, 1.04], evase: [-0.1, 0.22], ton: [1.1, 1.07, 0.8] },
  // tilleul : vert franc, en ogive
  { images: [3, 1, 2, 0], dome: [0.82, 1.14], large: [0.84, 1.0], evase: [-0.24, 0.0], ton: [0.92, 1.05, 0.72] },
];
/** Un arbre sur trente environ : marronnier roussi par l'été. */
const ROUSSI = { part: 0.035, ton: [1.16, 1.0, 0.68] } as const;
/** Groupes : longueur d'onde (m) et amplitude de la hauteur et de la clarté ; `propre` : ce qu'y ajoute chaque arbre. */
export const GROUPE = { pas: 19, haut: 0.4, clair: 0.13, essence: 34, intrus: 0.26, propre: 0.3 } as const;
/** Bornes de la hauteur du houppier (× l'échelle de l'arbre pour la seconde). */
export const DOME = { min: 0.68, max: 1.5, cime: 1.72 } as const;
/** Largeur au plus, en part de la hauteur : au-delà, les feuilles de l'image s'étirent en longueur. */
export const ASPECT = 1.18;

const tirage = (x: number, y: number, k: number): number => { const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
/** Bruit lissé de −1 à 1 (nœuds tous les `pas` mètres). */
function onde(x: number, y: number, pas: number, k: number): number {
  const u = x / pas, v = y / pas, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), n = (p: number, q: number) => tirage(p, q, k) * 2 - 1;
  return (n(i, j) * (1 - a) + n(i + 1, j) * a) * (1 - b) + (n(i, j + 1) * (1 - a) + n(i + 1, j + 1) * a) * b;
}
const entre = (b: readonly [number, number], u: number): number => b[0] + (b[1] - b[0]) * u;

/** Allure d'un arbre à sa place. `sc` : son échelle (borne la cime) ; `rang` : décale le choix de l'image quand un voisin a déjà la même. */
export function allure(x: number, y: number, sc = 1, rang = 0): Allure {
  const intrus = tirage(x, y, 1) < GROUPE.intrus, e0 = Math.min(2, Math.floor((0.5 + 0.72 * onde(x, y, GROUPE.essence, 11)) * 3)), e = ESSENCES[(Math.max(0, e0) + (intrus ? 1 + Math.floor(tirage(x, y, 2) * 2) : 0)) % 3];
  const g = onde(x, y, GROUPE.pas, 5), dome = Math.min(DOME.max, DOME.cime / sc, Math.max(DOME.min, entre(e.dome, tirage(x, y, 3)) * (1 + GROUPE.haut * g) * (1 + GROUPE.propre * (tirage(x, y, 4) - 0.5))));
  const cl = (1 + GROUPE.clair * onde(x, y, GROUPE.pas * 1.3, 7)) * (0.8 + 0.4 * tirage(x, y, 6)), roux = tirage(x, y, 8) < ROUSSI.part, t = roux ? ROUSSI.ton : e.ton, r = Math.floor(tirage(x, y, 9) * 4) + rang;
  return { dome, large: Math.min(ASPECT * dome, entre(e.large, tirage(x, y, 10))), image: e.images[r % 4], miroir: (tirage(x, y, 12) < 0.5) !== (Math.floor(r / 4) % 2 > 0), evase: entre(e.evase, tirage(x, y, 13)), penche: (tirage(x, y, 14) - 0.5) * 0.18,
    ton: [t[0] * cl, t[1] * cl, t[2] * cl] };
}
/** Allures d'une liste d'arbres : deux voisins à moins de `pres` m n'ont pas la même image dans le même sens, tant qu'il reste un choix. */
export function allures(arbres: readonly { x: number; y: number; sc: number }[], pres = 9): Allure[] {
  const out: Allure[] = [];
  arbres.forEach((t, i) => { let a = allure(t.x, t.y, t.sc);
    for (let k = 1; k < 8 && out.some((b, j) => j < i && b.image === a.image && b.miroir === a.miroir && Math.hypot(arbres[j].x - t.x, arbres[j].y - t.y) < pres); k++) a = allure(t.x, t.y, t.sc, k);
    out.push(a); });
  return out;
}

const CRAN = 64, EVASE = 0.4, PENCHE = 0.1;
const cran = (v: number, m: number): number => Math.min(CRAN - 1, Math.max(0, Math.round((v / m * 0.5 + 0.5) * (CRAN - 2))));
/** Range l'allure dans la dernière ligne de la matrice, que les nuanceurs du feuillage ne lisent pas comme une matrice (ils ne
 *  prennent que `.xyz`) : colonne 1, la hauteur du houppier (jamais nulle : c'est aussi le drapeau) ; colonne 2, un entier
 *  (image, sens, port, penche). */
export function poserAllure(m: THREE.Matrix4, a: Allure): THREE.Matrix4 {
  m.elements[7] = a.dome; m.elements[11] = a.image + (a.miroir ? 4 : 0) + 8 * cran(a.evase, EVASE) + 8 * CRAN * cran(a.penche, PENCHE); return m;
}
/** Ce que le nuanceur relit de `poserAllure`. */
export function lireAllure(m: THREE.Matrix4): Omit<Allure, 'large' | 'ton'> {
  const v = m.elements[11], lu = (n: number, d: number) => (n / (CRAN - 2) * 2 - 1) * d;
  return { dome: m.elements[7], image: v % 4, miroir: Math.floor(v / 4) % 2 > 0, evase: lu(Math.floor(v / 8) % CRAN, EVASE), penche: lu(Math.floor(v / (8 * CRAN)), PENCHE) };
}
const f = (v: number): string => v.toFixed(4);
/** Hauteur du houppier `hh` : posée, ou tirée de la place. */
export const GLSL_DOME = `float ha = fract( sin( hj.x * 0.731 + hj.y * 1.137 ) * 437.585 ), hh = 0.84 + 0.4 * ha;
	#ifdef USE_INSTANCING
	  if ( instanceMatrix[1].w > 0.0 ) hh = instanceMatrix[1].w;
	#endif`;
/** Image, sens et port ; après `GLSL_DOME`. */
export const GLSL_PORT = `float hq = floor( fract( ha * 7.31 + 0.13 ) * 4.0 ), hmi = fract( ha * 23.7 ) < 0.5 ? -1.0 : 1.0, hev = 0.0, hpn = 0.0;
	if ( instanceMatrix[1].w > 0.0 ) { float hv0 = floor( instanceMatrix[2].w + 0.5 ), hv1 = floor( hv0 / 8.0 ), hv2 = floor( hv0 / ${f(8 * CRAN)} );
	  hq = mod( hv0, 4.0 ); hmi = mod( floor( hv0 / 4.0 ), 2.0 ) < 0.5 ? 1.0 : -1.0; hev = ( ( hv1 - ${f(CRAN)} * hv2 ) * ${f(2 / (CRAN - 2))} - 1.0 ) * ${f(EVASE)}; hpn = ( hv2 * ${f(2 / (CRAN - 2))} - 1.0 ) * ${f(PENCHE)}; }`;
/** Port : décalage horizontal d'un point de l'image (`hp`, m) ; rien ne bouge à la hauteur du bord de la voûte (`PIVOT`, m). */
export const PIVOT = 5.5;
export const GLSL_EVASE = `hp.x = hp.x * ( 1.0 + hev * ( hp.y - ${f(PIVOT)} ) / 6.0 ) + hpn * ( hp.y - ${f(PIVOT)} );`;
