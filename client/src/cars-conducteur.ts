// Conducteur visible derrière les vitres (T128, B19). Un buste assis, mains au volant, fondu dans le tampon de garnitures que
// partagent les deux niveaux proches d'une voiture : aucun maillage, matériau, texture ni appel de dessin de plus, et rien aux
// niveaux d'un seul tenant (intermédiaire, lointain, coque) des deux modèles de voiture, où le vitrage est opaque ; le pilote
// casqué de la monoplace, à l'air libre, est aussi à son niveau intermédiaire (T177).
//  - Chaque sommet du buste est marqué `aPiece` = [PIECE_CONDUCTEUR, partie]. Le shader des garnitures (`cabosse`, cars.ts) le
//    replie en un point tant que l'instance ne dit pas que quelqu'un conduit, et toujours dans une épave.
//  - L'instance le dit par un nombre, `qui` (× 16 dans le quatrième nombre de `aBosse2`, à côté de l'état d'épave) : 0 personne,
//    sinon 1 + l'allure. L'allure choisit la couleur du haut, des cheveux et de la peau dans trois petites tables du shader,
//    cheveux courts ou longs (une mèche repliée ou non), manches courtes ou longues.
//  - Personnages d'invention, sans visage : aucune ressemblance avec une personne réelle.
import { PLAYER_COLORS } from '@shared/proto';
import { IMPACTS_HS } from '@shared/explosion';
import type { Buf, V3 } from './cars';
import { skin } from './cars-hd';

/** marque `aPiece.x` des sommets du buste (après les roues cuites, 5 et 6) */
export const PIECE_CONDUCTEUR = 7;
/** parties du buste (`aPiece.y`) : la couleur de chacune est choisie par l'instance, sauf FIXE (casque, gants) et le TRONC d'un joueur, au
 *  blouson sombre du piéton, manches à sa couleur (T1024) */
export const PEAU = 1, HAUT = 2, CHEVEUX = 3, MANCHE = 4, LONGS = 5, FIXE = 6, TRONC = 7;

// Couleurs (sRGB). Hauts : d'abord les huit couleurs de joueur (le conducteur d'un joueur porte la sienne), puis huit teintes de ville.
export const HAUTS = [...PLAYER_COLORS, 0x2b3550, 0x8a8f98, 0xe6e2d8, 0x3a3a3c, 0x7a2f2f, 0x4f6b4a, 0xb9a27c, 0x5b7fa6];
export const TEINTES_CHEVEUX = [0x1c1714, 0x3b2a1e, 0x6b4a2e, 0xb08d57, 0x8c8c8a, 0x7a3b1f];
export const PEAUX = [0xf0c8a8, 0xd9a47e, 0xb07a52, 0x7a5236, 0x54382a];
const N_VILLE = HAUTS.length - PLAYER_COLORS.length;
/** Le blouson de `tenueJoueur` (`TENUE.nuit`, personnages/motifs.ts), en sRGB. */
const BLOUSON = 0x2b2d33;

export interface Allure { haut: number; cheveux: number; peau: number; longs: boolean; courtes: boolean }
/** `qui` d'une allure : jamais 0 (0 : personne au volant). */
export const allure = (a: Allure): number => 1 + a.haut + 16 * tete(a.cheveux, a.peau, a.longs, a.courtes);
/** La tête et les manches d'un `qui` : ce qui s'y ajoute, × 16, au haut. */
const tete = (cheveux: number, peau: number, longs: boolean, courtes: boolean): number => cheveux + 6 * peau + 30 * (longs ? 1 : 0) + 60 * (courtes ? 1 : 0);
/** L'allure d'un `qui` (même calcul que le shader, `conducteurGLSL`). */
export function lireAllure(qui: number): Allure {
  const v = Math.floor((qui - 1) / 16);
  return { haut: (qui - 1) % 16, cheveux: v % 6, peau: Math.floor(v / 6) % 5, longs: Math.floor(v / 30) % 2 === 1, courtes: Math.floor(v / 60) === 1 };
}
const hache = (a: number, b: number): number => { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; };
const variee = (h: number, haut: number): number => 1 + haut + 16 * tete((h >>> 4) % 6, (h >>> 9) % 5, ((h >>> 14) & 3) < 2, ((h >>> 17) & 1) === 1);
/** Conducteur d'une voiture de la circulation : le même tant que c'est la même voiture (k, génération), un autre pour sa remplaçante. */
export const allureCirculation = (k: number, gen: number): number => { const h = hache(k, gen); return variee(h, PLAYER_COLORS.length + h % N_VILLE); };
/** Cheveux et peau (sRGB) des dix profils et cheveux longs ou non : les valeurs de `tools/humans/profiles.json` (`hair`, `skin`, et
 *  `long` quand la longueur `len` n'est pas réduite sous la moitié), recopiées ici et comparées au fichier par le test (T177, B321). */
export const PROFILS_ALLURE: [number, number, boolean][] = [[0x2b1d14, 0xe8b997, false], [0x15100d, 0x8d5a3b, false], [0xa8672c, 0xf1c9a8, false], [0x1a1210, 0xc68a5e, false], [0x6b6b6e, 0xe2ad88, true],
  [0x0e0b0a, 0x5e3a26, false], [0xd9b56a, 0xf4d3b6, true], [0x241711, 0xd59b6f, false], [0x18110d, 0xb9794c, false], [0x7a2f1c, 0xeac0a0, false]];
/** La teinte de la table la plus proche d'une couleur (écart en sRGB). */
export const teinteProche = (table: number[], c: number): number => { let m = 0, dm = Infinity;
  table.forEach((t, k) => { let d = 0; for (const s of [16, 8, 0]) { const e = ((t >> s) & 255) - ((c >> s) & 255); d += e * e; } if (d < dm) { dm = d; m = k; } }); return m; };
/** Avec le paquet des personnes proches, le joueur à pied n'est plus son profil mais l'un de deux modèles, cheveux d'origine
 *  (`joueurs` de `tools/humans/proches/modeles.json`, comparé à cette table par le test ; le rang dans la table est celui du
 *  modèle dans le paquet). Teinte de cheveux et peau : rangs dans les tables du shader, choisis à l'œil à côté du piéton (T177,
 *  B321) ; manches longues, comme le blouson du joueur. */
export const MODELES_ALLURE: { nom: string; joueurs: number[]; cheveux: number; peau: number; longs: boolean }[] = [
  { nom: 'h1', joueurs: [0, 1, 4, 5, 8], cheveux: 1, peau: 0, longs: false }, { nom: 'f1', joueurs: [2, 3, 6, 7, 9], cheveux: 3, peau: 0, longs: false }];
// Têtes calculées une fois au chargement : `allureJoueur` est appelée à chaque image pour chaque voiture qu'un joueur conduit, et
// n'alloue rien (ni table, ni fonction, ni objet).
const TETES_PROFIL = PROFILS_ALLURE.map(([c, p, longs], pf) => tete(teinteProche(TEINTES_CHEVEUX, c), teinteProche(PEAUX, p), longs, ((hache(pf, 4099) >>> 17) & 1) === 1));
const TETES_MODELE = MODELES_ALLURE.map(m => tete(m.cheveux, m.peau, m.longs, false));
/** Conducteur d'un joueur : le haut à sa couleur. `modele` : rang dans le paquet du modèle qu'il porte à pied, −1 sans paquet
 *  (`People.modelesJoueurs`) : avec l'un des deux modèles des joueurs, la tête de ce modèle ; sinon cheveux, peau et longueur des
 *  cheveux de son profil (la teinte la plus proche des tables du shader) et manches tirées du numéro ; un numéro hors des profils
 *  garde un tirage fixe. */
export function allureJoueur(couleur: number, pf: number, modele = -1): number {
  const i = PLAYER_COLORS.indexOf(couleur), haut = i < 0 ? PLAYER_COLORS.length + hache(pf, 4099) % N_VILLE : i, t = TETES_MODELE[modele] ?? TETES_PROFIL[pf];
  return t === undefined ? variee(hache(pf, 4099), haut) : 1 + haut + 16 * t;
}

/** Chocs à partir desquels le moteur fume (jeu/explosions.ts : fumée à IMPACTS_HS − 1, flammes ensuite, épave à IMPACTS_HS) : dès
 *  ce stade plus personne ne se voit au volant, avant toute flamme. */
export const CHOCS_FUMEE = IMPACTS_HS - 1;
export interface Joueur { couleur: number; pf: number; /** rang de son modèle du paquet, −1 ou absent : son profil */ modele?: number }
/** Ce qu'on sait d'une voiture de la flotte pour décider qui se voit à son volant. chocs : son compte de chocs (shared/explosion.ts) ;
 *  battue : elle a reçu un coup de batte depuis qu'elle est neuve. */
export interface Volant { garee: boolean; chocs: number; battue: boolean; joueur: Joueur | null; circulation: { k: number; gen: number } | null }
/** `qui` de la voiture : 0 pour une voiture garée, libre ou retirée de la circulation, pour toute voiture qui fume, brûle ou est en
 *  épave, et pour une voiture de la circulation dès son premier coup de batte (son conducteur n'est plus là : personne n'est frappé
 *  ni ne reste assis dans une voiture qu'on casse). */
export function auVolant(v: Volant): number {
  if (v.garee || v.chocs >= CHOCS_FUMEE) return 0;
  if (v.joueur) return allureJoueur(v.joueur.couleur, v.joueur.pf, v.joueur.modele);
  return v.circulation && !v.battue ? allureCirculation(v.circulation.k, v.circulation.gen) : 0;
}
/** Voiture partagée i, telle que le jeu la connaît à cette image : moi si je la conduis (mode voiture et c'est la mienne), sinon le
 *  joueur qui la tient (`distant` ; `autre` : sa ligne dans la liste du relais, absente s'il vient d'arriver), sinon personne.
 *  `modeles` : la table vivante de `People.modelesJoueurs` (par profil, le modèle du paquet des joueurs, −1 tant qu'il n'est pas
 *  là) : le buste change à l'image où le modèle arrive, pour moi comme pour un autre joueur. Même règle que `auVolant`, sans
 *  rien allouer : appelée à chaque image pour chaque voiture partagée. */
export function conducteurPartagee(i: number, j: { mode: 'foot' | 'car'; driving: number; moi: Joueur; distant: boolean; autre: { color: number; pf: number } | undefined; chocs: number; modeles: ArrayLike<number> }): number {
  if (j.chocs >= CHOCS_FUMEE) return 0;
  if (j.mode === 'car' && i === j.driving) return allureJoueur(j.moi.couleur, j.moi.pf, j.modeles[j.moi.pf] ?? -1);
  if (!j.distant) return 0;
  const pf = j.autre?.pf ?? i;
  return allureJoueur(j.autre?.color ?? -1, pf, j.modeles[pf] ?? -1);
}
/** Voiture k de la circulation : son conducteur tant qu'elle roule pour elle-même (`gone` à 0), intacte de tout coup de batte. */
export function conducteurCirculation(k: number, a: { gone: number; gen: number }, chocs: number, battue: boolean): number {
  return auVolant({ garee: false, chocs, battue, joueur: null, circulation: a.gone === 0 ? { k, gen: a.gen } : null });
}

// ---------- Shader ----------
const lin = (hex: number) => `vec3( ${[16, 8, 0].map(s => Math.pow(((hex >> s) & 255) / 255, 2.2).toFixed(4)).join(', ')} )`;
const table = (nom: string, l: number[]) => `const vec3 ${nom}[ ${l.length} ] = vec3[ ${l.length} ]( ${l.map(lin).join(', ')} );`;
/** Déclarations à placer avant `main` du shader de sommets des garnitures. */
export const CONDUCTEUR_TABLES = [table('C_HAUTS', HAUTS), table('C_CHEVEUX', TEINTES_CHEVEUX), table('C_PEAUX', PEAUX)].join('\n');
/** Lignes du shader de sommets, après `begin_vertex` : buste replié sans conducteur ou dans une épave (`epave` : le test GLSL de
 *  l'épave), sinon ses couleurs. Divisions et restes sont décalés d'un demi : un quotient entier ne doit pas tomber juste sous
 *  l'entier (le reste vaudrait alors le diviseur, hors de la table). */
export const conducteurGLSL = (epave: string) => `
 if ( aPiece.x > ${PIECE_CONDUCTEUR - 0.5} ) {
  float cQ = floor( ( aBosse2.w + 0.5 ) / 16.0 );
  if ( cQ < 0.5 || ${epave} ) transformed = vec3( 0.0, 0.5, 0.0 );
  else {
   float cV = floor( ( cQ - 0.5 ) / 16.0 ), cH = cQ - 1.0 - cV * 16.0, cP = aPiece.y;
   bool cM = cP > ${MANCHE - 0.5} && cP < ${MANCHE + 0.5};
   if ( cP < ${PEAU + 0.5} || ( cM && cV > 59.5 ) ) vColor.rgb = C_PEAUX[ int( mod( floor( ( cV + 0.5 ) / 6.0 ) + 0.5, 5.0 ) ) ];
   else if ( cP < ${HAUT + 0.5} || cM || ( cP > ${TRONC - 0.5} && cH > ${PLAYER_COLORS.length - 0.5} ) ) vColor.rgb = C_HAUTS[ int( cH + 0.5 ) ];
   else if ( cP < ${LONGS + 0.5} ) {
    vColor.rgb = C_CHEVEUX[ int( mod( cV + 0.5, 6.0 ) ) ];
    if ( cP > ${LONGS - 0.5} && mod( floor( ( cV + 0.5 ) / 30.0 ) + 0.5, 2.0 ) < 1.0 ) transformed = vec3( 0.0, 0.5, 0.0 );
   }
  }
 }`;
/** Ce que le shader fait d'un sommet du buste pour ce `qui` (même calcul, pour les tests) : null s'il est replié, sinon sa couleur
 *  sRGB (−1 : la couleur du sommet, laissée telle quelle). */
export function sommetConducteur(partie: number, qui: number, epave: boolean): number | null {
  if (qui < 1 || epave) return null;
  const a = lireAllure(qui);
  if (partie === PEAU || (partie === MANCHE && a.courtes)) return PEAUX[a.peau];
  if (partie === HAUT || partie === MANCHE || (partie === TRONC && a.haut >= PLAYER_COLORS.length)) return HAUTS[a.haut];
  if (partie === CHEVEUX) return TEINTES_CHEVEUX[a.cheveux];
  if (partie === LONGS) return a.longs ? TEINTES_CHEVEUX[a.cheveux] : null;
  return -1;
}

// ---------- Géométrie ----------
const Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// anneau elliptique de n points ; le point 0 est à droite un peu en arrière, la face j regarde vers j × 360° / n (0 : droite, 90° : avant)
const ell = (o: V3, U: V3, V: V3, a: number, b: number, n = 8, de = 0, vers = 360): V3[] => Array.from({ length: n }, (_, j) => {
  const t = (vers === 360 ? (j - 0.5) / n * 360 : de + (vers - de) * j / (n - 1)) * Math.PI / 180; return add(add(o, U, a * Math.cos(t)), V, b * Math.sin(t)); });

/** Poste de conduite : où s'assoit le buste et où sont ses mains. */
export interface Poste {
  /** milieu des hanches, au ras du coussin */ assise: V3;
  /** inclinaison du dos vers l'arrière (rad) */ incl: number;
  /** centre du volant, rayon de sa jante, inclinaison de son plan (rad ; 0 : vertical) */ volant: V3; rayon: number; pente: number;
  /** pilote de course : casque intégral et gants, sans cou ni cheveux */ casque?: boolean;
  /** longueur du tronc, des hanches aux épaules (m) */ tronc?: number;
}
/** Longueurs du bras : épaule → coude, coude → paume. */
export const BRAS = 0.32, AVANT_BRAS = 0.33;
/** Centre de la tête (ou du casque), ses demi-dimensions [travers, long, haut], et les épaules : pour les tests et pour placer le buste. */
export function reperes(p: Poste) {
  const d: V3 = [-Math.sin(p.incl), Math.cos(p.incl), 0], V: V3 = [Math.cos(p.incl), Math.sin(p.incl), 0], L = p.tronc ?? 0.5;
  const cou = add(p.assise, d, L + 0.015), dims: V3 = p.casque ? [0.125, 0.14, 0.13] : [0.076, 0.096, 0.118];
  const tete: V3 = p.casque ? [cou[0] + 0.03, cou[1] + 0.105, cou[2]] : [cou[0] + 0.035, cou[1] + 0.07 + dims[2], cou[2]];
  const up: V3 = [Math.sin(p.pente), Math.cos(p.pente), 0];
  const bras = [-1, 1].map(sg => {
    // l'épaule s'avance de 3 cm quand le bras se tend vers le volant
    const S = add(add(add(p.assise, d, L - 0.045), Z, sg * 0.2), V, 0.03), G = add(add(p.volant, Z, sg * p.rayon * 0.98), up, p.rayon * 0.2);
    // coude : la solution basse et écartée du triangle épaule, coude, main ; bras tendu si le volant est trop loin
    const dir = unit(sub(G, S)), dist = Math.hypot(...sub(G, S)), k = Math.max(1, dist / (BRAS + AVANT_BRAS - 0.004)), l1 = BRAS * k, l2 = AVANT_BRAS * k;
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), pole: V3 = [0, -1, sg * 0.2];
    const E = add(add(S, dir, a), unit(add(pole, dir, -dot(pole, dir))), h);
    return { S, E, G, portee: dist };
  });
  return { d, V, L, tete, dims, bras };
}

/** Ajoute le buste au tampon de garnitures `T`. Rend le nombre de sommets ajoutés. */
export function conducteur(T: Buf, p: Poste): number {
  const n0 = T.p.length / 3, { d, V, L, tete, dims, bras } = reperes(p), casque = !!p.casque;
  const partie = (k: number, rug = 0.85) => { T.bord = () => k; T.mat(rug, 0); };
  T.piece = PIECE_CONDUCTEUR;
  // tronc : hanches, taille, poitrine, épaules, col (le pilote de course garde sa combinaison de couleur)
  partie(casque ? HAUT : TRONC);
  skin(T, [[0, 0.165, 0.105], [0.4, 0.16, 0.1], [0.76, 0.185, 0.105], [0.94, 0.19, 0.088], [1.03, 0.1, 0.066]].map(([l, a, b]) => ell(add(p.assise, d, l * L), Z, V, a, b)), casque ? 0x3a4a66 : BLOUSON, { cap1: true });
  // tête droite (elle ne suit pas l'inclinaison du dos), menton en avant ; ou casque
  const X: V3 = [1, 0, 0], [w, lg, ht] = dims;
  const R = [[-0.9, 0.46, 0.52, 0.02], [-0.5, 0.86, 0.9, 0.008], [0, 1, 1, 0], [0.5, 0.93, 0.95, 0], [0.86, 0.62, 0.66, 0], [1, 0.22, 0.24, 0]].map(([y, a, b, av]) => ell([tete[0] + av, tete[1] + y * ht, tete[2]], Z, X, w * a, lg * b));
  if (casque) {
    // coque blanche, visière sombre sur le devant
    const visiere = (i: number, j: number) => (i === 1 || i === 2) && j >= 1 && j <= 3;
    partie(FIXE, 0.25); skin(T, R, (i, j) => (j >= 0 && visiere(i, j) ? 0x0b0c10 : 0xe6e7ea), { cap0: true, cap1: true });
  } else {
    partie(PEAU, 0.7);
    skin(T, [0, 1].map(k => ell(add(p.assise, d, L + 0.02 + k * 0.1), Z, V, 0.05, 0.055, 6)), 0xd9a47e);
    // cheveux : l'arrière dès la mâchoire, les côtés au-dessus des oreilles, tout le dessus
    const cheveux = (i: number, j: number) => j < 0 || i >= 3 || (i === 2 && (j === 0 || j >= 4)) || (i === 1 && j >= 5);
    skin(T, R, (i, j) => (cheveux(i, j) ? -1 : 0xd9a47e));
    partie(CHEVEUX, 0.75); skin(T, R, (i, j) => (cheveux(i, j) ? 0x3b2a1e : -1), { cap1: true });
    // cheveux longs : une nappe derrière la tête jusqu'aux épaules, repliée pour les coupes courtes
    partie(LONGS, 0.75);
    skin(T, [[0.3, 1.07, 1.06], [-0.45, 1.12, 1.1], [-1.25, 1.2, 1.08], [-1.75, 1.3, 1.0]].map(([y, a, b]) => ell([tete[0] - 0.004, tete[1] + y * ht, tete[2]], Z, X, w * a, lg * b, 5, 165, 375)), 0x3b2a1e, { open: true });
  }
  // bras : épaule, coude, poignet, main posée sur la jante du volant
  const tube = (A: V3, B: V3, ra: number, rb: number, col = 0x3a4a66, bout = false) => { const ax = unit(sub(B, A)), U = unit(cross(ax, Math.abs(ax[1]) < 0.95 ? Y : Z)), W = cross(ax, U);
    skin(T, [ell(A, U, W, ra, ra, 5), ell(B, U, W, rb, rb, 5)], col, { cap1: bout }); };
  for (const { S, E, G } of bras) {
    const W = add(E, sub(G, E), 0.8);
    partie(HAUT); tube(S, E, 0.054, 0.044);
    partie(casque ? HAUT : MANCHE); tube(E, W, 0.043, 0.033);
    partie(casque ? FIXE : PEAU, 0.7); tube(W, add(G, unit(sub(G, E)), 0.03), casque ? 0.036 : 0.031, casque ? 0.04 : 0.036, casque ? 0x17181b : 0xd9a47e, true);
  }
  T.piece = 0; T.bord = null;
  return T.p.length / 3 - n0;
}
