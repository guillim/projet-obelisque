// Concert (T24) : rendu de la scène, de la chanteuse et de la foule. La règle (places, poussées, horloge) est dans shared/concert.ts.
// Coût : la scène est fusionnée avec les ornements de la place (matériau partagé vcMetal : aucun appel de dessin en plus), ses
// projecteurs s'ajoutent au nuage de points des lanternes ; la chanteuse et les quelques spectateurs tout proches de la caméra
// passent par le rendu des personnages (people.ts) ; les autres spectateurs, un maillage instancié par profil de la foule
// et par niveau (12 appels de dessin au plus), aux corps de la foule (T78 : ≈ 750, 300 et 110 triangles), posés par une ligne de texture partagée par image de boucle.
// Scène originale : aucune marque, aucun logo, aucun nom d'artiste.
import * as THREE from 'three';
import { emporte } from './decor/devant';
import { BAR, ENCEINTE, LOOPS, lyreX, MIC, PORTIQUE, SINGER, SPEAKERS, STAGE, loopPhase, specX, specY, type Crowd } from '@shared/concert';
import { humeur } from '@shared/foule-humeur';
import { groundAt } from '@shared/world';
import { hauteurPlateau } from '@shared/pentes';
const solFoule = (x: number, y: number) => groundAt(x, y) + hauteurPlateau(x, y);
import { estEnfant, GENS } from '@shared/comportements/enfants';
import type { CorpsPose } from './personnages/enfants';
import { AMB_V } from '@shared/ambiance';
import { leveeAssise } from '@shared/siege';
import { META } from './humans-data';
import { pasDeChacun } from './personnages/pas-de-chacun';
import { niveauFoule } from './personnages/foule-fine';
import { FOULE, TENUE, fouleeFoule, maintienDe, poseSpectateur, tenueFixe, tenuesFoule, type Tenues } from './personnages/foule';
import { posentOmbre } from './personnages/ombre-public';
import { DEBOUT, marcheFoule, rapportPas } from './personnages/foule-marche';
import { boitiers, BOITIERS_MAX, RANGE, rangement, tailleBoitier, telephonesFoule } from './personnages/foule-telephone';
import { boucleAttitude, boucleParole, endroitParole, fonduAttitude, gesteVu, imageParole } from './personnages/attitudes';
import { EXPLIQUE, gestesGenes, parolesFoule, type GroupeParole } from './personnages/foule-parole';
import { SAC, SACOCHE, porte } from './personnages/accessoires';
import { graineTenue } from './personnages/motifs';
import { attitudesFoule, hanchesEnTrop, sansHanches } from './personnages/foule-attitudes';
import { mparts, MAT, type MP } from './ornements';
import { TOILE, toileDeFond } from './concert-fond';
import { coulisses } from './concert-coulisses';
import { ajouterPublic, PUBLIC } from './decor/public-nuit';
import { cachee } from './personnages/caches';
import { GENRE_FOULE, LOOP_SING, type CrowdMesh, type People, type Pose } from './people';
import { placeARendre } from './finesse';
import { ENFOUI, fonduPersonne } from './zones/recul';

export const SINGER_PF = 9;                                // profil de la chanteuse (cheveux courts roux), haut rouge sombre
export const SINGER_SHIRT = 0x7a1f2b;
const ALU = 0xb9bdc2, BLACK = 0x161618, DECK = 0x232325, CLOTH = 0x1d1f2a, GRILLE = 0x2b2c2f;

// Boîte en coordonnées de la simulation : x0..x1, y0..y1 au sol, z0..z1 en hauteur (rendu en (x, z, -y)).
const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0).translate((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
// Tube de (xa, ya, za) à (xb, yb, zb), rayon r (coordonnées de la simulation)
function tube(xa: number, ya: number, za: number, xb: number, yb: number, zb: number, r: number, seg = 5): THREE.BufferGeometry {
  const a = new THREE.Vector3(xa, za, -ya), b = new THREE.Vector3(xb, zb, -yb), d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** Géométrie de la scène (fusionnée, couleurs RGBA de vcMetal) et positions des lueurs des projecteurs (repère du rendu) avec leur teinte. */
export function stageGeo(): { geo: THREE.BufferGeometry; glows: [number, number, number][]; tints: [number, number, number][] } {
  const P: MP[] = [], add = (g: THREE.BufferGeometry, c: number, m: number = MAT.paint) => P.push([g, c, m]);
  const S = STAGE, g0 = groundAt(S.x, S.y), top = g0 + S.z, x0 = S.x - S.hw, x1 = S.x + S.hw, y0 = S.y - S.hh, y1 = S.y + S.hh;
  // Plateau : praticables noirs sur pieds, jupe de molleton devant et sur les côtés, nez de scène gris (gaffer)
  add(bx(x0, x1, y0, y1, top - 0.06, top), DECK, 0.05);
  add(bx(x0, x1, y1 - 0.02, y1, g0, top - 0.06), CLOTH, 0);
  for (const x of [x0, x1 - 0.02]) add(bx(x, x + 0.02, y0, y1, g0, top - 0.06), CLOTH, 0);
  add(bx(x0, x1, y1 - 0.04, y1 + 0.005, top - 0.005, top + 0.004), 0x8a8a84, 0);
  // T443 : fond du dessous en retrait, les pieds et les caisses de tournée se tiennent devant (concert-coulisses.ts)
  add(bx(x0 + 0.05, x1 - 0.05, y0 + 0.78, y0 + 0.86, g0, top - 0.06), 0x111113, 0);
  // Escalier à l'arrière, côté est
  for (let k = 0; k < 4; k++) add(bx(x1 - 1.6, x1 - 0.6, y0 - 0.3 * (k + 1), y0 - 0.3 * k, g0, top - (k + 1) * S.z / 4.5), BLACK, 0.3);
  // Portique alu : deux tours carrées (4 membrures, entretoises) au fond, poutre des projecteurs à 6,2 m au-dessus du plateau
  const TW = PORTIQUE.tour, ty = y0 + PORTIQUE.recul, H = PORTIQUE.h;
  const tower = (cx: number) => {
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(tube(cx + dx * TW / 2, ty + dy * TW / 2, top, cx + dx * TW / 2, ty + dy * TW / 2, top + H, 0.024), ALU, 0.8);
    for (let z = top + 0.5; z < top + H; z += 0.5) for (const [ax, ay, bx2, by] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]])
      add(tube(cx + ax * TW / 2, ty + ay * TW / 2, z - 0.25, cx + bx2 * TW / 2, ty + by * TW / 2, z, 0.012, 3), ALU, 0.8);
    add(bx(cx - 0.3, cx + 0.3, ty - 0.3, ty + 0.3, top, top + 0.03), 0x6b6e72, 0.8);
  };
  tower(x0 + 0.3); tower(x1 - 0.3);
  for (const [dy, dz] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) add(tube(x0 + 0.15, ty + dy * TW / 2, top + H - 0.3 + dz * 0.3, x1 - 0.15, ty + dy * TW / 2, top + H - 0.3 + dz * 0.3, 0.024), ALU, 0.8);
  for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.5) add(tube(x, ty - TW / 2, top + H - 0.3, x + 0.25, ty + TW / 2, top + H, 0.012, 4), ALU, 0.8);
  // Toile de fond (T92, concert-fond.ts) : une affiche tendue entre les tours, du plateau jusque sous les projecteurs ; dos en
  // molleton noir, 4 cm derrière l'affiche (à 4 mm il transparaissait de loin : précision du tampon de profondeur), tubes alu en
  // tête et en pied, bande de lumière chaude devant le pied
  const fx = S.x - TOILE.l / 2, fy = ty + 8 * TOILE.pas;
  add(bx(fx, fx + TOILE.l, ty - 0.07, ty - 0.04, top, top + TOILE.h), CLOTH, 0);
  P.push([toileDeFond(fx, ty, top), -1, 0]);
  for (const z of [top + TOILE.h + 0.03, top + 0.03]) add(tube(x0 + 0.3, ty - 0.05, z, x1 - 0.3, ty - 0.05, z, 0.03, 6), ALU, 0.8);
  add(bx(fx, fx + TOILE.l, fy + 0.02, fy + 0.04, top, top + 0.06), 0xffb070, MAT.ecran);
  // Projecteurs : six lyres sous la poutre, corps noir, lentille éclairée (ambre, magenta, bleu) orientée vers le plateau ;
  // T92 : lentilles et bande de pied dans la classe de la toile (MAT.ecran), elles restent allumées la nuit
  const glows: [number, number, number][] = [], tints: [number, number, number][] = [];
  const COLS: [number, [number, number, number]][] = [[0xffc47a, [1, 0.72, 0.4]], [0xff5fb0, [1, 0.35, 0.7]], [0x7aa8ff, [0.45, 0.6, 1]]];
  for (let k = 0; k < PORTIQUE.lyres; k++) {
    const x = lyreX(k), z = top + H - PORTIQUE.lyreBas, y = ty + PORTIQUE.lyreAvance, [col, t] = COLS[k % 3];
    add(bx(x - 0.04, x + 0.04, y - 0.05, y + 0.05, z + 0.12, z + 0.3), BLACK, 0.4);
    add(tube(x, y - 0.12, z + 0.1, x, y + 0.2, z - 0.12, 0.13, 10), BLACK, 0.35);
    add(tube(x, y + 0.2, z - 0.12, x, y + 0.23, z - 0.14, 0.11, 10), col, MAT.ecran);
    glows.push([x, z - 0.15, -(y + 0.24)]); tints.push(t);
  }
  // Deux projecteurs de face au pied des tours, vers le public
  for (const x of [x0 + 0.3, x1 - 0.3]) { add(tube(x, ty + 0.3, top + 2.2, x, ty + 0.55, top + 2.15, 0.1, 10), BLACK, 0.35); add(tube(x, ty + 0.55, top + 2.15, x, ty + 0.57, top + 2.15, 0.085, 10), 0xfff0d8, MAT.ecran); glows.push([x, top + 2.15, -(ty + 0.6)]); tints.push([1, 0.95, 0.85]); }
  // Retours de scène (wedges) au bord avant
  for (const x of [S.x - 1.6, S.x + 1.6]) {
    add(new THREE.BoxGeometry(0.7, 0.32, 0.45).rotateX(-0.45).translate(x, top + 0.17, -(y1 - 0.4)), BLACK, 0.2);
  }
  // Pied de micro : embase ronde, tube, pince, micro tourné vers la bouche de la chanteuse
  const pj = META.profiles[SINGER_PF].joints, mouth = pj[META.bones.indexOf('head')][1] + 0.03;
  add(new THREE.CylinderGeometry(0.13, 0.14, 0.03, 14).translate(MIC.x, top + 0.015, -MIC.y), BLACK, 0.6);
  add(tube(MIC.x, MIC.y, top, MIC.x, MIC.y, top + mouth - 0.2, 0.011, 6), 0x2a2a2c, 0.7);
  add(tube(MIC.x, MIC.y, top + mouth - 0.2, MIC.x, MIC.y - 0.12, top + mouth - 0.05, 0.016, 6), 0x1a1a1c, 0.6);
  add(new THREE.SphereGeometry(0.03, 8, 6).translate(MIC.x, top + mouth - 0.03, -(MIC.y - 0.14)), 0x55585c, 0.85);
  // Un clavier sur son pied et un ampli, côté ouest du plateau ; câbles au sol
  add(bx(x0 + 1.4, x0 + 2.6, y0 + 1.5, y0 + 1.85, top + 0.9, top + 0.98), BLACK, 0.3);
  add(bx(x0 + 1.45, x0 + 2.55, y0 + 1.72, y0 + 1.82, top + 0.98, top + 0.995), 0xe8e6df, 0.1);
  for (const x of [x0 + 1.6, x0 + 2.4]) add(tube(x, y0 + 1.6, top, x, y0 + 1.75, top + 0.9, 0.012, 4), ALU, 0.8);
  add(bx(x1 - 2.4, x1 - 1.7, y0 + 1.2, y0 + 1.6, top, top + 0.55), 0x1c1c1e, 0.25);
  add(bx(x1 - 2.35, x1 - 1.75, y0 + 1.595, y0 + 1.605, top + 0.08, top + 0.47), GRILLE, 0.1);
  add(tube(MIC.x, MIC.y, top + 0.005, x1 - 2.0, y0 + 1.6, top + 0.005, 0.008, 4), 0x0c0c0d, 0.2);
  // Enceintes posées au sol devant les coins du plateau : deux caissons empilés, façade grillagée, deux haut-parleurs et un pavillon
  for (const [sx, sy, hw, hh] of SPEAKERS) {
    const g = groundAt(sx, sy);
    for (let k = 0; k < 2; k++) {
      const z0 = g + k * ENCEINTE.pas, z1 = z0 + ENCEINTE.caisson;
      add(bx(sx - hw, sx + hw, sy - hh, sy + hh, z0, z1), BLACK, 0.25);
      add(bx(sx - hw + 0.04, sx + hw - 0.04, sy + hh, sy + hh + 0.01, z0 + 0.04, z1 - 0.04), GRILLE, 0.05);
      for (const [dz, r] of [[0.3, 0.17], [0.65, 0.17]] as const) add(new THREE.CylinderGeometry(r, r * 0.6, 0.04, 14).rotateX(Math.PI / 2).translate(sx, z0 + dz, -(sy + hh + 0.02)), 0x0e0e10, 0.3);
      add(bx(sx - 0.2, sx + 0.2, sy + hh, sy + hh + 0.03, z0 + 0.88, z0 + 1.0), 0x0e0e10, 0.3);
    }
  }
  coulisses(P);
  return { geo: mparts(P), glows, tints };
}

export interface ConcertView {
  /** T482 : les gens des vitrines (tests et mesures). */
  enfants: CrowdMesh['enfants'];
  /** t : horloge de la musique (s) ; cam : caméra de l'image ; shown : spectateurs affichés (garde-fou de fluidité) ; poseT : horloge des poses de people.ts. */
  /** La personne i est dans la foule dessinée : ce que lisent les gestes et les sons (T220, B376). */
  montre(i: number): boolean;
  /** T270 : relit la hauteur du sol des passants qu'une zone vient de poser (`i` : un seul rang). */
  sol(i?: number): void;
  update(t: number, cam: THREE.Camera, shown: number, poseT: number, ambShown?: number): void;
  /** Garde-fou de fluidité (T89) : nombre de places de détail utilisables (toutes au départ) ; les occupants de trop rendent la leur peu à peu. */
  quota(n: number): void;
  /** T1400 : rend toutes les places de détail et vide la foule dessinée ; `update` les reprend. */
  vider(): void;
  /** Tests : spectateur porté par chaque place de détail (-1 aucune). */
  near: Int16Array;
  /** Donne à la place `slot` de people l'apparence de la personne i de la foule (son modèle, sa tenue ; profil de repli sans le paquet). */
  look(slot: number, i: number): void;
  /** La personne i sort de la foule pour la place `slot` (déjà habillée, people.entree appelé) : la place est posée une fois comme la foule la montrait,
   *  bras compris ; ses poses suivantes partent de là (T242), et le téléphone de qui en a un se range (T241). */
  sortir(slot: number, i: number): void;
  /** Tests : endroit de la foulée (0..1) montré pour la personne i, en corps de foule ou en personnage complet. */
  pas(i: number): number;
  /** T1228 : ce qui écrit dans la pose d'un personnage complet de la foule (place k, personne i) sa réaction visible. */
  reactions(f: (k: number, i: number, q: Pose) => void): void;
  /** Tests : les tenues de la foule (foule.ts) et l'état de ses maillages. */
  tenues: Tenues; /** Tests : les conversations (T350). */ cercles: readonly GroupeParole[]; etat(): ReturnType<CrowdMesh['etat']>;
}
// Les NEAR spectateurs les plus proches de la caméra, à moins de NEAR_D m, sont dessinés en personnages complets (proches ou lointains
// selon le plafond de people.ts) ; hystérésis de 1 m pour ne pas échanger les places à chaque image.
const NEAR_D = 6;
// La chanteuse en modèle du paquet : son os de tête est mis TETE_MICRO m plus haut que celui du profil d'aujourd'hui, pour lequel
// le micro est construit (sa bouche est plus bas sous cet os : sans cela la boule du micro lui arrive au nez).
const TETE_MICRO = 0.05;
// Gens des foules près de la caméra (T83, T89 ; T78 pour les gens arrêtés) : quiconque est dans le champ à moins de PRES_D m de la
// caméra (elle est 4,7 m derrière le joueur, src/tuning.ts), foule d'ambiance (arrêté ou marcheur) et spectateurs du concert ensemble, prend une des
// nNear places de détail, le plus proche d'abord, quand son modèle du paquet est en place (même modèle, même tenue, même taille,
// même maintien, même endroit de la foulée ou de la boucle du concert : sans le paquet, le corps de repli serait une autre
// personne). Il la garde PRES_GARDE m plus loin et tant qu'une sphère de VU_GARDE m autour de son buste touche le champ ; places
// toutes prises, le plus éloigné cède la sienne à qui est plus près de PRES_ECHANGE m au moins (de ECHANGE_TOT m pour qui a
// changé de corps depuis moins de TENUE_MIN images ; qui revient d'un coup, d'un câlin ou d'un plaquage depuis moins de
// RETOUR_IMAGES images passe devant et prend la place de tout occupant plus éloigné que lui). Au plus PRISES_MAX prises par
// image (arrivée dans la foule : les corps changent peu à peu, jamais vingt d'un coup). Le garde-fou de fluidité peut réduire le
// nombre de places (quota) : aucune place libre n'est plus prise, les échanges continuent, et une place de trop est rendue toutes
// les QUOTA_IMAGES images (placeARendre : hors de l'image d'abord, puis le plus loin, à moins de PRES_SUR m en dernier). Ces personnes
// restent aux niveaux lointains du paquet (Pose.loin : ni relief ni ombre portée) ; seuls NEAR_CONCERT spectateurs peuvent
// prendre le niveau proche, PLEINS avec le paquet (T371 : le second, 15 000 triangles avec son ombre portée, paie le niveau fin des autres).
const PRES_D = 14, PRES_GARDE = 2, VU_GARDE = 2.2, PRES_ECHANGE = 1.5, PRES_SUR = 3, VU_IMAGE = 0.4, PRISES_MAX = 2, QUOTA_IMAGES = 6, TENUE_MIN = 90, ECHANGE_TOT = 4, RETOUR_IMAGES = 30, NEAR_CONCERT = 2, PLEINS = 1;
// T220 (B390) : l'ombre au sol d'un corps de foule d'ambiance ne disparaît plus d'un coup : elle rentre vers les pieds de TACHE_D[0] à
// TACHE_D[1] m. T245 (B540) : de 44 à 60 m au lieu de 16 à 28, silhouettes comprises ; plus près, les gens debout au soleil flottaient.
const TACHE_D = [44, 60];
const tacheA = (d: number) => Math.min(1, Math.max(0, (TACHE_D[1] - d) / (TACHE_D[1] - TACHE_D[0])));
// T220 (B390, B300) : la démarche propre d'un personnage complet (balancier, torsion, roulis, écart des bras) s'efface avec la distance :
// nulle là où il change de corps (le corps de foule joue le clip commun), entière sous PROPRE_D[0] m
const PROPRE_D = [8.5, 13];
/** T340 : distances (m) à la caméra entre lesquelles le geste de parole du personnage complet passe du geste continu à l'image que joue le
 *  corps de foule. T350 : part des spectateurs qui se balancent (boucle 0) qui se tiennent debout sans danser. */
const PAROLE_D = [12, 13.5], CALME = 0.25;
const propreA = (d: number) => { const k = Math.min(1, Math.max(0, (PROPRE_D[1] - d) / (PROPRE_D[1] - PROPRE_D[0]))); return k * k * (3 - 2 * k); };
// ses pieds, eux, restent tenus au sol jusqu'à DELIE_D[0] m : un corps complet part toujours des pieds de son corps de foule, il n'y a que
// pour le rendre (PRES_D + PRES_GARDE) qu'il doit les retrouver ; DELIE_V : vitesse (1/s) à laquelle un pied tenu rejoint alors le clip
const DELIE_D = [14.2, 15.2], DELIE_V = 20;
const delieA = (d: number) => { const k = Math.min(1, Math.max(0, (d - DELIE_D[0]) / (DELIE_D[1] - DELIE_D[0]))); return DELIE_V * k; };
const PASSAGE_ARRET = 1, PASSAGE_DEPART = 0.4, PASSAGE_D = 3;
// T155 : au-delà de sa distance de relais, une personne d'ambiance est une silhouette (personnages/silhouettes.ts) au lieu d'un
// corps de foule : plus personne n'apparaît ni ne disparaît à une distance donnée (avant : rien au-delà de 46 m). Deuxième
// passe : le relais est propre à chacun, de AMB_LOIN à AMB_LOIN + AMB_ETALE m (relaisDe), pour qu'un groupe ne change pas de
// corps d'un bloc ; AMB_MARGE : silhouette à partir du relais + AMB_MARGE, corps de foule de nouveau sous le relais − AMB_MARGE,
// donc toujours sous 46 m, comme avant T155 (le premier relais, à 38 m, enlaidissait les gens entre 36 et 46 m).
export const AMB_LOIN = 48, AMB_MARGE = 2, AMB_ETALE = 6;
/** Distance de relais (m) de la personne i de la foule : stable, étalée par le nombre d'or pour que deux voisins diffèrent. */
export const relaisDe = (i: number) => AMB_LOIN + AMB_ETALE * ((i * 0.6180339887) % 1);
// Foule d'ambiance réduite par le garde-fou (ou rendue) : les gens hors de l'image changent tout de suite, ceux de l'image les
// plus loin d'abord, au rythme de GARDE_MIN personnes par seconde au moins et de GARDE_PART fois par seconde ceux qui restent
// (130 personnes dans l'image : 0,8 s, quelle que soit la cadence). Le rythme suit l'horloge du rendu : une image refaite au
// même instant, ou après un saut de plus de GARDE_SAUT s (page revenue du fond, tests à l'horloge figée), montre l'état voulu.
const GARDE_MIN = 120, GARDE_PART = 2.5, GARDE_SAUT = 0.5, GARDE_VU = 1.5;
export function buildConcertView(people: People, crowd: Crowd, mesh: CrowdMesh, slotSinger: number, slotNear: number, nNear: number): ConcertView {
  // la chanteuse : avec le paquet, la jeune femme du modèle f1, cheveux roux, haut rouge sombre ; sans lui, le profil d'aujourd'hui
  people.look(slotSinger, SINGER_PF, SINGER_SHIRT, GENRE_FOULE, tenueFixe('f1', SINGER_SHIRT, 3, META.profiles[SINGER_PF].joints[META.bones.indexOf('head')][1] + TETE_MICRO).tenue);
  const tn = tenuesFoule(crowd.n, crowd.hx, crowd.hy, i => i >= (crowd.n0 ?? crowd.n) && crowd.loop[i] === 5);
  // le modèle choisi pour ne pas ressembler aux voisins remplace celui tiré par la simulation, qui n'en fait rien
  crowd.pf.set(tn.modele);
  // T482 : les gens des vitrines, dessinés par enfants.ts même sortis de la foule (`qui` : la place que tient chaque corps complet) ; un enfant n'a pas la taille d'un modèle
  const vitr = crowd.vitr ?? crowd.n, qui = new Map<number, number>();
  for (let i = vitr; i < crowd.n; i++) { const p = GENS[i - vitr], o = i * TENUE; crowd.pf[i] = mesh.enfants.modele(p); if (estEnfant(p)) tn.t[o + 10] = tn.t[o + 11] = 1; }
  const sortiVitrine = (i: number): CorpsPose | null => { for (const [slot, k] of qui) if (k === i) return people.corpsPose(slot); return null; };
  const look = (slot: number, i: number) => { if (i >= vitr) qui.set(slot, i); else qui.delete(slot); people.ailleurs(slot, i >= vitr); const mo = FOULE[crowd.pf[i]]; people.look(slot, mo.repli, tn.haut[i], GENRE_FOULE, { rang: mo.rang, t: tn.t, o: i * TENUE }); };
  const near = new Int16Array(nNear).fill(-1), isNear = new Uint8Array(crowd.n), gh = Float32Array.from({ length: crowd.n }, (_, i) => groundAt(crowd.hx[i], crowd.hy[i]));
  const cx = (crowd.box[0] + crowd.box[1]) / 2, cy = (crowd.box[2] + crowd.box[3]) / 2;
  const sphere = new THREE.Sphere(new THREE.Vector3(cx, 1, -cy), Math.hypot(crowd.box[1] - crowd.box[0], crowd.box[3] - crowd.box[2]) / 2 + 1.5);
  const order = Uint16Array.from({ length: crowd.n }, (_, i) => i), dist = new Float32Array(crowd.n), tier = new Uint8Array(crowd.n);
  const one = new THREE.Sphere(new THREE.Vector3(), 1), frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), V1 = new THREE.Vector3();
  const amb0 = (crowd as { amb?: { kind: Uint8Array; ux: Float32Array; uy: Float32Array; fin?: number; v?: Float32Array; grp?: ArrayLike<number> } }).amb, kind = amb0?.kind, n0 = crowd.n0 ?? crowd.n;
  // T270 : au-delà de fin, les places de réserve des passants d'une zone
  const fin = amb0?.fin ?? crowd.n;
  // vitesse d'un marcheur de la foule d'ambiance en marche (0 : arrêté, ou pas un marcheur)
  // (les autres ne marchent que poussés, B42 : vitesse de leurs pas, shared/foule-humeur.ts)
  const marche = (i: number) => crowd.loop[i] !== 5 ? 0 : kind && kind[i] ? amb0!.v?.[i] || AMB_V : humeur(crowd).v[i], frac = (v: number) => v - Math.floor(v);
  const pret = (i: number) => people.modelePret(FOULE[crowd.pf[i]].rang);
  // B197 : endroit de la boucle d'attente du corps de foule (celui que mesh.add reçoit plus bas), donné au personnage complet :
  // il reprend le maintien où le corps de foule le laisse, et le lui rend au même endroit ; en marche ou en danse, rien
  const phArret = (i: number, t: number) => crowd.loop[i] === 5 || crowd.loop[i] < LOOPS && !calme[i] ? undefined : marcheur(i) ? (pasF.etat[i] === DEBOUT ? pasF.phase(i) : 0) : crowd.loop[i] === 4 ? frac(t / 6.5 + i * 0.618) : i >= n0 ? crowd.ph[i] : frac(t / 6.5 + crowd.ph[i]);
  // quota : places utilisables (garde-fou de fluidité) ; images : compteur pour rendre les places de trop une à une
  let quota = nNear, images = 0;
  let reagir: ((k: number, i: number, q: Pose) => void) | null = null;
  // depuis[i] : image du dernier changement de corps de la personne i par un échange (place prise, ou cédée à un autre ou au quota) ;
  // pendant TENUE_MIN images elle ne change de nouveau de corps par un échange que pour un écart de ECHANGE_TOT m au lieu de
  // PRES_ECHANGE (aucun clignotement, mais quelqu'un qui arrive tout près de la caméra a toujours sa place)
  const depuis = new Int32Array(crowd.n).fill(-99999); let img = 0;
  // silhouette[i] : la personne d'ambiance i est dessinée en silhouette lointaine (T155)
  const silhouette = new Uint8Array(crowd.n);
  // montre[i] : la personne i est dessinée (elle suit shown et ambShown, pas d'un coup : GARDE_MIN) ; retenu[i] : promue, puis son rang a été retiré ; tGarde, tFoule : horloges du rendu et de la foule à l’image d’avant
  const montre = new Uint8Array(crowd.n).fill(1), retenu = new Uint8Array(crowd.n); let tGarde = -1e9, tFoule = 0;
  const revient = new Uint8Array(crowd.n), rg = new Float32Array(crowd.n), dk = new Float32Array(nNear), vk = new Uint8Array(nNear);
  // dph : décalage de la foulée du corps de foule d'un marcheur, repris du personnage complet quand il rend sa place (son pas à lui
  // suit la longueur de pas de son modèle, celui de la simulation une longueur commune)
  const cand = new Int16Array(nNear), plein = new Uint8Array(nNear), dph = new Float32Array(crowd.n);
  // B196 : foulée dessinée des marcheurs de la foule d'ambiance. La simulation avance leur cycle d'une longueur commune (STRIDE) ;
  // le corps de foule avance le sien de la longueur de pas de son modèle à sa carrure, comme le personnage complet : son tempo suit
  // son corps et ne change plus à la bascule. T220 (B329) : il finit son pas et se pose avant l'attente (personnages/foule-marche.ts).
  // T304 : carrure (donc longueur de pas) et pied de départ propres à chaque marcheur, avant qu'on les lise
  const decale = pasDeChacun(crowd.n, n0, fin, i => kind !== undefined && kind[i] === 1, amb0?.ux ?? new Float32Array(0), amb0?.uy ?? new Float32Array(0), tn.t, TENUE, 11);
  const pasF = marcheFoule(crowd.n, Float32Array.from({ length: crowd.n }, (_, i) => rapportPas(fouleeFoule(crowd.pf[i], tn.t[i * TENUE + 11]))), decale);
  const marcheur = (i: number) => kind !== undefined && kind[i] === 1;
  // T241 (B312, B120) : qui regarde son téléphone ou fait un selfie ; son appui est celui des boucles cuites ; boucle et endroit que joue son corps de foule
  // les gens déjà assis (margelles, T312) n'ont ni téléphone ni attitude, et ne comptent pas comme voisins : la foule debout ne change pas
  const hxT = crowd.hx.slice(); crowd.assis?.forEach((s, i) => { if (s) hxT[i] = NaN; });
  const tels = telephonesFoule(crowd.n, hxT, crowd.hy, i => i >= n0 && !marcheur(i) && crowd.loop[i] === 3 && !crowd.assis?.[i]);
  for (let i = n0; i < crowd.n; i++) if (tels.role[i]) tn.t[i * TENUE + 12] = tels.role[i] === 2 ? 7 : 6;
  // T262 : attitudes des gens debout en appui sur une jambe (attitudes.ts) : prises et quittées lentement, gardées jusqu'à la caméra (T310) ;
  // le corps de foule lit l'attitude tenue, ou l'image de sa montée au poids du moment. T310 : ceux qui parlent (boucle 4) se tiennent pieds
  // écartés eux aussi (ligne ATT_PARLE) ; ramenés à l'attente, ils prennent l'appui et les attitudes des autres, sans bouger un pied.
  const parleur = (i: number) => i >= n0 && !marcheur(i) && crowd.loop[i] === 4;
  for (let i = n0; i < crowd.n; i++) if (parleur(i)) tn.t[i * TENUE + 12] = 6 + (i & 1);
  // T340 (revue de T310 : un homme et une femme mains sur les hanches à moins de 1,7 m l'un de l'autre, près de la fontaine) : la règle des
  // voisins de T310 ne voyait que les attitudes ; or trois tirages sur vingt de MAINTIENS sont un maintien FIXE main ou mains sur les
  // hanches (boucles 8 et 11), tenu toute la session, hors de la règle. Ici (foule-attitudes.ts) : de deux voisins à moins de RAYON_H m
  // qui tiennent un tel maintien, le second prend l'appui (et ses attitudes) ; et qui a un tel voisin ne tire jamais l'attitude « hanches ».
  const hanche = (i: number) => { const m = tn.t[i * TENUE + 12]; return i >= n0 && !marcheur(i) && !crowd.assis?.[i] && crowd.loop[i] === 3 && !tels.role[i] && (m === 8 || m === 11); };
  for (const i of hanchesEnTrop(crowd.n, hanche, hxT, crowd.hy)) tn.t[i * TENUE + 12] = 6 + (i & 1);
  // T350 (B641) : un spectateur sur quatre de ceux qui se balancent (CALME) ne danse pas : il écoute, debout, pieds écartés, le poids sur une
  // jambe, avec les attitudes et la tête des gens debout. Aucune ligne de plus : ce sont celles de la foule d'ambiance.
  const calme = Uint8Array.from({ length: crowd.n }, (_, i) => i < n0 && crowd.loop[i] === 0 && frac(i * 0.61803 + 0.37) < CALME ? 1 : 0);
  for (let i = 0; i < n0; i++) tn.t[i * TENUE + 12] = 6 + (i & 1);
  // T350 (B670) : qui parle dans chaque groupe. Un groupe de la simulation dont quelqu'un discute (boucle 4) devient une conversation : ceux
  // qui y prennent la parole à tour de rôle (deux, trois au plus) se tiennent en appui, d'où partent les gestes ; les autres écoutent.
  const cercles = new Map<number, number[]>();
  for (let i = n0; i < fin; i++) { const g = amb0?.grp?.[i] ?? -1; if (g >= 0 && !marcheur(i) && !crowd.assis?.[i] && crowd.loop[i] >= 3 && crowd.loop[i] <= 4) { const m = cercles.get(g); if (m) m.push(i); else cercles.set(g, [i]); } }
  const voisinsDebout = (i: number) => { const v: [number, number][] = []; for (let j = 0; j < crowd.n; j++) if (j !== i && !marcheur(j) && !crowd.assis?.[j]) v.push([crowd.hx[j], crowd.hy[j]]); return v; };
  const genesDe = (i: number, c: number) => gestesGenes(crowd.hx[i], crowd.hy[i], crowd.h[i], c, voisinsDebout(i));
  /** Appuyée du côté c, son bras de ce côté (celui qui explique) est-il libre ? */
  const bras = (i: number, c: number) => !(genesDe(i, c) >> EXPLIQUE & 1);
  const appuye = (i: number) => (tn.t[i * TENUE + 12] === 6 || tn.t[i * TENUE + 12] === 7 ? 1 : 0) + (parleur(i) ? 2 : 0);
  const parlent: GroupeParole[] = [...cercles.values()].filter(m => m.some(parleur)).map(gens => {
    // T353 : pas de bras dans un voisin proche, de quelque groupe qu'il soit. Qui en a un du côté de son appui s'appuie sur l'autre jambe ;
    // qui en a des deux côtés laisse la parole à d'autres, s'il en reste deux
    const rang = gens.filter(i => !tels.role[i]).sort((i, j) => appuye(j) - appuye(i) || i - j), libres = rang.filter(i => bras(i, 0) || bras(i, 1));
    const orateurs = (libres.length > 1 ? libres : rang).slice(0, 3);
    for (const i of orateurs) { if (!appuye(i)) tn.t[i * TENUE + 12] = 6 + (i & 1); const c = tn.t[i * TENUE + 12] - 6; if (!bras(i, c) && bras(i, 1 - c)) tn.t[i * TENUE + 12] = 7 - c; }
    const genes = orateurs.map(i => genesDe(i, tn.t[i * TENUE + 12] - 6));
    return { gens, orateurs, genes }; }).filter(g => g.orateurs.length > 1), paroles = parolesFoule(crowd.n, parlent, i => !crowd.out[i]);
  const atts = attitudesFoule(crowd.n, i => { const m = tn.t[i * TENUE + 12]; return parleur(i) || calme[i] || i >= n0 && !marcheur(i) && !crowd.assis?.[i] && crowd.loop[i] === 3 && !tels.role[i] && (m === 6 || m === 7) ? m - 6 : -1; },
    i => (porte(graineTenue(tn.t, i * TENUE), false) & (SAC | SACOCHE)) !== 0, hxT, crowd.hy, sansHanches(crowd.n, hanche, hxT, crowd.hy));
  /** Debout sans rien faire d'autre : à l'attente, dans une conversation, ou au concert sans danser. */
  const pose3 = (i: number) => crowd.loop[i] === 3 || crowd.loop[i] === 4 || calme[i] === 1 && crowd.loop[i] === 0;
  /** Elle peut parler et écouter : ni bousculée, ni sortie de la foule, ni tournée vers une bagarre. */
  const dispo = (i: number) => { if (crowd.out[i] || !pose3(i)) return false; const u = humeur(crowd); return u.vu[i] <= 0 && u.tp[i] <= 0; };
  const attW = (i: number, t: number) => atts.qui[i] && pose3(i) ? atts.poids(i, t) * paroles.bras(i, t) * fonduAttitude(dist[i], atts.att(i, t)) : 0;
  /** C'est son tour, et son corps de foule montre un geste (sinon : bras le long du corps). */
  const enGeste = (i: number) => paroles.parle(i, tGarde) && dispo(i) && gesteVu(paroles.axe(i, tGarde), paroles.place(i, tGarde));
  const boucleAtt = (i: number) => { const w = attW(i, tGarde); return !pose3(i) ? crowd.loop[i] : enGeste(i) ? boucleParole(paroles.axe(i, tGarde), paroles.place(i, tGarde), atts.cote[i]) : w <= 0.004 ? boucleAttitude(-1, atts.cote[i]) : boucleAttitude(atts.att(i, tGarde), atts.cote[i]) + (w >= 0.996 ? 0 : 1); };
  const endroitAtt = (i: number, souffle: number) => { const w = attW(i, tGarde); return enGeste(i) ? endroitParole(paroles.place(i, tGarde)) : w <= 0.004 || w >= 0.996 ? souffle : w; };
  const boucleDe = (i: number) => marcheur(i) ? pasF.boucle(i) : tels.role[i] && crowd.loop[i] === 3 ? tels.boucle(i, tGarde) : atts.qui[i] ? boucleAtt(i) : i < n0 && crowd.loop[i] === 3 ? boucleAttitude(-1, i & 1) : crowd.loop[i];
  const endroitDe = (i: number, t: number) => marcheur(i) ? pasF.phase(i) : crowd.loop[i] === 5 ? foulee(i) : tels.role[i] ? tels.phase(i, tGarde, crowd.ph[i]) : atts.qui[i] ? endroitAtt(i, phArret(i, t) ?? 0) : crowd.ph[i];
  // T241 (B452) : poses et entrées réutilisées d'une image à l'autre, une par place et par foule (chacune écrit toujours tous ses champs)
  const poseAmb: Pose[] = Array.from({ length: nNear }, () => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0, loin: true })), poseSpec: Pose[] = Array.from({ length: nNear }, () => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0 }));
  const posteSpec: Parameters<typeof poseSpectateur>[0] = { x: 0, y: 0, h: 0, speed: 0, boucle: 0, danse: 0, loopT: 0, maintien: 0, maintienT: undefined, loin: true };
  const poseChant: Pose = { x: SINGER.x, y: SINGER.y, h: SINGER.h, phase: 0, speed: 0, lift: STAGE.z, loop: LOOP_SING, loopT: 0 };
  const mainT = new THREE.Vector3(), yeuxT = new THREE.Vector3();
  const boitier = (i: number, taille = tailleBoitier(dist[i]), place = -1) => { const k = boitiers.n++, v = boitiers.v; mainT.toArray(v, k * 7); yeuxT.toArray(v, k * 7 + 3); v[k * 7 + 6] = taille; boitiers.k[k] = i; boitiers.place[k] = place; };
  // qui a un téléphone, et ce qu'il en faisait avant d'en être distrait ; sortis : instant et place de sa dernière sortie de la foule
  const porteurs = Array.from(tels.role).flatMap((r, i) => r ? [{ i, role: r, t0: -1e9, slot: -1 }] : []);
  /** Pose d'une personne d'ambiance dessinée en entier, à l'instant t de la musique et tp des poses. */
  const poser = (slot: number, q: Pose, i: number, t: number, tp: number) => {
    const leve = tels.leve(i, tp);
    q.x = specX(crowd, i); q.y = specY(crowd, i); q.h = crowd.h[i]; q.speed = marche(i); q.propre = propreA(dist[i]); q.delie = delieA(dist[i]);
    const assis = crowd.assis?.[i]; q.assise = assis ? 1 : 0; q.floor = leveeAssise(assis?.levee ?? 0, 1) + hauteurPlateau(q.x, q.y);
    const m = marcheur(i), calmement = atts.qui[i] === 1 && pose3(i);
    q.maintien = maintienDe(m ? 6 + pasF.cote(i) : calmement || crowd.loop[i] === 3 ? tn.t[i * TENUE + 12] : crowd.loop[i]); q.maintienT = phArret(i, t); q.tel = tels.role[i] > 0 && !leve; q.selfie = leve ? 2 : undefined;
    const at = calmement ? atts.att(i, tp) : -1; q.attitude = at < 0 ? undefined : at * 2 + atts.cote[i]; q.attitudeW = at < 0 ? 0 : attW(i, tp); q.attitudeE = calmement || m && crowd.loop[i] !== 5 ? 1 : 0; q.attitudePas = m;
    // T340, T350 : le geste de qui parle ; de PAROLE_D[0] à PAROLE_D[1] m il rejoint le milieu de l'image que joue le corps de foule, donc à
    // la bascule de 14 m les deux corps montrent le même ; la tête va vers celui qu'on écoute, ou d'un auditeur à l'autre
    const la = paroles.groupe[i] >= 0 && dispo(i), parle = la && paroles.parle(i, tp), x = parle ? paroles.place(i, tp) : 0, a = parle ? paroles.axe(i, tp) : 0;
    const kp = Math.min(1, Math.max(0, (dist[i] - PAROLE_D[0]) / (PAROLE_D[1] - PAROLE_D[0]))), o = la ? paroles.vers(i, tp) : -1;
    q.parole = parle ? x + kp * kp * (3 - 2 * kp) * (imageParole(a, x) - x) : undefined; q.paroleAxe = a;
    const cap = o >= 0 && dispo(o) ? Math.atan2(specY(crowd, o) - q.y, specX(crowd, o) - q.x) - q.h : NaN;
    q.attitudeVers = cap === cap ? Math.atan2(Math.sin(cap), Math.cos(cap)) : crowd.loop[i] === 3 && !atts.qui[i] && !m && !assis ? 0 : undefined;
    q.hoche = la ? paroles.hoche(i, tp) * q.propre : 0; q.rire = la ? paroles.rire(i, tp) * q.propre : 0;
    if (slot >= slotNear) reagir?.(slot - slotNear, i, q);
    people.pose(slot, q, tp);
  };
  /** Pour sortir() : la pose d'un spectateur telle que la foule la montrait. La boucle d'image garde les mêmes lignes en place : partagées, elles y créaient 10 objets par image (t241-alloc). */
  const specPose = (i: number, q: Pose, t: number): Pose => {
    const o = posteSpec; o.x = specX(crowd, i); o.y = specY(crowd, i); o.h = crowd.h[i]; o.speed = marche(i); o.boucle = crowd.loop[i]; o.danse = humeur(crowd).l0[i]; o.loopT = loopPhase(crowd, i, t);
    o.maintien = tn.t[i * TENUE + 12]; o.maintienT = phArret(i, t); o.loin = false;
    q.reac = 0;
    return poseSpectateur(o, q);
  };
  const foulees = (dt: number, vif: boolean) => { for (let i = n0; i < crowd.n; i++) if (marcheur(i)) pasF.avance(i, crowd.loop[i] === 5, crowd.ph[i], dt, vif); };
  const foulee = (i: number) => marcheur(i) ? pasF.cycle[i] : frac(crowd.ph[i] + dph[i]);
  const ombre = posentOmbre(crowd.hx, crowd.hy, n0);   // T245 : spectateurs qui posent leur ombre
  // T220 (B329) : un marcheur qui vient de s'arrêter ou de partir ne change pas de corps au milieu de ce passage (le personnage complet
  // fond ses jambes, le corps de foule lit des images) : au plus PASSAGE_ARRET s, et pas au-delà de PASSAGE_D m de plus
  const enPassage = (i: number) => { const w = paroles.bras(i, tGarde); return tels.passe(i, tGarde) || atts.passe(i, tGarde) || w > 0 && w < 1 && atts.poids(i, tGarde) > 0 || marcheur(i) && pasF.depuis(i) < (crowd.loop[i] === 5 ? PASSAGE_DEPART : PASSAGE_ARRET); };
  const lacher = (k: number) => { const i = near[k]; if (marcheur(i)) pasF.reprend(i, people.foulee(slotNear + k)); else if (marche(i)) dph[i] = people.foulee(slotNear + k) - crowd.ph[i]; isNear[i] = 0; near[k] = -1; plein[k] = 0; };
  return {
    near, look, tenues: tn, cercles: parlent, enfants: mesh.enfants, etat: () => mesh.etat(),
    sol(seul) { for (let i = seul ?? fin; i < (seul === undefined ? crowd.n : seul + 1); i++) gh[i] = solFoule(crowd.hx[i], crowd.hy[i]); },
    reactions(f) { reagir = f; },
    vider() { for (let k = 0; k < nNear; k++) { const i = near[k]; if (i >= 0) { lacher(k); depuis[i] = -99999; } } mesh.begin(); mesh.end(false); },
    quota(n) { quota = Math.max(0, Math.min(nNear, n)); },
    pas: i => { const k = near.indexOf(i); return k >= 0 ? people.foulee(slotNear + k) : foulee(i); },
    montre: i => montre[i] === 1,
    sortir(slot, i) {
      const p = porteurs.find(o => o.i === i), k = near.indexOf(i);
      // T245 (B521) : dessiné en personnage complet, il change de place avec tout ce que ses couches de pose gardent (allure lissée d'un pas
      // en cours, pieds tenus, passage d'un maintien à l'autre, téléphone) : la pose suivante s'enchaîne
      if (k >= 0) people.reprend(slotNear + k, slot);
      // en corps de foule et en plein pas (poussé, ou regagnant sa place), il montrait la marche entière quelle que soit son allure, sans
      // téléphone levé : à sa vitesse vraie la première pose était à moitié debout
      else if (crowd.loop[i] === 5 && !marcheur(i)) people.pose(slot, { x: specX(crowd, i), y: specY(crowd, i), h: crowd.h[i], phase: 0, speed: AMB_V }, tGarde);
      // en corps de foule, arrêté (T242, B514) : la place est posée une fois comme la foule la montrait, maintien et foulée compris, et le geste part de là
      else if (!p || !tels.role[i]) { if (i < n0 && !calme[i]) people.pose(slot, specPose(i, { ...poseSpec[0] }, tFoule), tGarde); else poser(slot, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, i, tFoule, tGarde); }
      else {
        // le bras montait ou descendait : on rejoue le passage depuis son début (0,56 s au plus), sinon la première pose suffit
        const q: Pose = { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, a = tels.depuis(i, tGarde);
        if (a > 0) for (let s = a + 1e-3; s > 0; s -= 1 / 30) poser(slot, q, i, 0, tGarde - s);
        poser(slot, q, i, 0, tGarde);
      }
      if (p && tels.role[i]) { p.t0 = tGarde; p.slot = slot; tels.role[i] = 0; }
    },
    update(t, cam, shown, poseT, ambShown = crowd.n) {
      const on = (i: number) => montre[i] === 1, voulu = (i: number) => (i < n0 ? i < shown : i < fin ? i - n0 < ambShown || !!crowd.assis?.[i] : (i - fin) * (fin - n0) < ambShown * (vitr - fin) || !!crowd.assis?.[i] || i >= vitr) ? 1 : 0;
      // le temps écoulé depuis l'image d'avant ; suivi : l'horloge du rendu avance normalement (ni image refaite, ni saut)
      const dt = poseT - tGarde, suivi = dt > 0 && dt < GARDE_SAUT; tGarde = poseT; tFoule = t;
      foulees(dt, suivi);
      // T296 : quand la scène s'ouvre devant le joueur (decor/devant.ts), la chanteuse part avec son plateau
      poseChant.loopT = (t / (2 * BAR)) % 1; if (emporte(SINGER.x, SINGER.y, STAGE.z)) people.hide(slotSinger); else people.pose(slotSinger, poseChant, poseT);
      cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const px = cam.position.x, py = -cam.position.z, visible = frustum.intersectsSphere(sphere);
      const vu = (i: number, r: number) => frustum.intersectsSphere(one.set(V1.set(specX(crowd, i), gh[i] + 0.9, -specY(crowd, i)), r));
      // revient[i] > 0 : la personne i sortait de la foule (coup, câlin, plaquage) il y a moins de RETOUR_IMAGES images
      for (let i = 0; i < crowd.n; i++) { dist[i] = Math.hypot(specX(crowd, i) - px, specY(crowd, i) - py); if (crowd.out[i]) revient[i] = RETOUR_IMAGES; else if (revient[i]) revient[i]--; }
      // foule d'ambiance réduite ou rendue : hors de l'image tout de suite, dans l'image les plus loin d'abord et quelques-uns par image
      // T220 (B391) : les spectateurs aussi ; qui est sorti de la foule (promu) et dont le rang est retiré ne part qu'une fois hors de l'image
      let reste = 0; for (let i = 0; i < crowd.n; i++) { if (montre[i] === voulu(i)) { retenu[i] = 0; continue; }
        if (crowd.out[i]) retenu[i] = montre[i]; else if (suivi && vu(i, GARDE_VU)) { if (!retenu[i]) reste++; } else { montre[i] ^= 1; retenu[i] = 0; } }
      for (let q = Math.ceil(Math.max(GARDE_MIN, reste * GARDE_PART) * dt); reste > 0 && q > 0; q--) {
        let b = -1; for (let i = 0; i < crowd.n; i++) if (!retenu[i] && !crowd.out[i] && montre[i] !== voulu(i) && (b < 0 || dist[i] > dist[b])) b = i;
        if (b < 0) break; montre[b] ^= 1;
      }
      // Places de détail (T83) : on garde ceux qui y sont encore (marge de distance et de champ), puis les plus proches d'abord
      let sans = 0; img++;
      for (let k = 0; k < nNear; k++) {
        const i = near[k]; if (i < 0) continue;
        const tenu = pret(i) ? dist[i] <= PRES_D + PRES_GARDE + (enPassage(i) ? PASSAGE_D : 0) && vu(i, VU_GARDE) : i < n0 && dist[i] <= NEAR_D + 1;
        if (!on(i) || crowd.out[i] || !tenu) { lacher(k); depuis[i] = -99999; } else if (!pret(i)) sans++;
      }
      // Places de trop (quota réduit par le garde-fou) : une toutes les QUOTA_IMAGES images, soit de 24 à 6 en moins de 2 s, dans le
      // public aussi. D'abord les gens hors de l'image, puis le plus loin ; dans l'image à moins de PRES_SUR m, en dernier recours.
      // Quand le téléphone peine, un changement de corps visible est le moindre mal : sans cela le garde-fou ne soulage rien là
      // où le coût est le plus fort (caméra dans le public, tout le monde à moins de 6 m).
      // T184 : place pleine de joueurs et de promeneurs, les gens des foules cèdent leurs places de la même façon (charge.ts)
      const libres = Math.min(quota, people.charge().places);
      let occ = 0; for (let k = 0; k < nNear; k++) if (near[k] >= 0) occ++;
      if (occ > libres && ++images >= QUOTA_IMAGES) {
        images = 0;
        for (let j = 0; j < nNear; j++) { const i = near[j]; dk[j] = i < 0 ? -1 : dist[i]; vk[j] = i >= 0 && vu(i, VU_IMAGE) ? 1 : 0; }
        const k = placeARendre(dk, vk, PRES_SUR); if (k >= 0) { depuis[near[k]] = img; lacher(k); occ--; }
      }
      // candidats du plus proche au plus loin (au plus nNear) : avec le paquet, toute personne des foules dans le champ sous PRES_D m ;
      // sans lui, les spectateurs du concert sous NEAR_D m seulement (au plus NEAR_CONCERT, en profil d'aujourd'hui)
      let nc = 0;
      for (let i = Math.abs(cx - px) < 20 && Math.abs(cy - py) < 20 ? 0 : n0; i < vitr; i++) {
        const d = dist[i]; if (d >= PRES_D || isNear[i] || crowd.out[i] || !on(i)) continue;
        if (pret(i) ? !vu(i, 1) || d > PRES_D - PASSAGE_D && enPassage(i) : i >= n0 || d >= NEAR_D) continue;
        // qui revient d'une action passe avant les autres candidats
        const r = rg[i] = revient[i] ? d - 1000 : d;
        let c = Math.min(nc, nNear - 1); if (c === nc) nc++; else if (rg[cand[c]] <= r) continue;
        while (c > 0 && rg[cand[c - 1]] > r) { cand[c] = cand[c - 1]; c--; } cand[c] = i;
      }
      // au-dessus du quota aucune place libre n'est prise, mais les échanges continuent : le plus proche garde un corps complet
      // T298 : un modèle du paquet vient d'être posé sans que personne regarde (avant le départ : people.aveugle) : toutes les places
      // libres d'un coup, sinon à la première image de jeu les gens à quelques mètres restaient en corps de foule une à douze images
      for (let c = 0, prises = 0, maxi = people.aveugle() ? nNear : PRISES_MAX; c < nc && prises < maxi; c++) {
        const i = cand[c]; if (!pret(i) && sans >= NEAR_CONCERT) continue;
        const tot = !revient[i] && img - depuis[i] < TENUE_MIN;
        // qui vient de céder sa place ne reprend pas une place libre avant TENUE_MIN images, sauf à moins de ECHANGE_TOT m de la caméra
        if (tot && dist[i] >= ECHANGE_TOT && occ < libres) continue;
        let k = occ < libres ? near.indexOf(-1) : -1;
        if (k < 0) {
          // plus de place : le plus éloigné des occupants la cède à qui est plus près de PRES_ECHANGE m au moins
          let df = dist[i];
          // qui revient d'une action (il tenait souvent une place avant) prend celle de tout occupant plus éloigné que lui, sans attendre ;
          // à moins de ECHANGE_TOT m de la caméra, l'âge des changements ne fait attendre personne
          for (let j = 0; j < nNear; j++) if (near[j] >= 0 && dist[near[j]] > df && dist[near[j]] > dist[i] + (revient[i] ? 0 : dist[i] >= ECHANGE_TOT && (tot || img - depuis[near[j]] < TENUE_MIN) ? ECHANGE_TOT : PRES_ECHANGE)) { df = dist[near[j]]; k = j; }
          if (k < 0) continue;
          depuis[near[k]] = img; lacher(k);
        } else occ++;
        prises++; depuis[i] = img; revient[i] = 0;
        if (!pret(i)) sans++;
        near[k] = i; isNear[i] = 1; look(slotNear + k, i);
        // même endroit de la foulée que le corps de foule qu'il quitte
        people.entree(slotNear + k, marche(i) ? foulee(i) : undefined);
      }
      // concert : les NEAR_CONCERT occupants les plus proches sous NEAR_D m peuvent prendre le niveau proche, comme avant T83
      let np = 0; for (let k = 0; k < nNear; k++) if (plein[k]) { if (dist[near[k]] > NEAR_D + 1) plein[k] = 0; else np++; }
      for (; np < (sans ? NEAR_CONCERT : PLEINS); np++) { let kb = -1, db = NEAR_D; for (let k = 0; k < nNear; k++) { const i = near[k]; if (i >= 0 && i < n0 && !plein[k] && !calme[i] && dist[i] < db) { db = dist[i]; kb = k; } } if (kb < 0) break; plein[kb] = 1; }
      boitiers.n = 0; const hum = humeur(crowd);
      // téléphone rangé par qui vient de sortir de la foule ; il le reprend une fois revenu à sa place et hors de l'image
      for (let k = 0; k < porteurs.length; k++) { const p = porteurs[k], i = p.i; if (tels.role[i]) continue;
        if (crowd.out[i]) { if (poseT - p.t0 < RANGE && people.hand(p.slot, mainT, yeuxT)) boitier(i, rangement(poseT - p.t0), p.slot); }
        else if (!vu(i, GARDE_VU)) tels.role[i] = p.role; }
      for (let k = 0; k < nNear; k++) {
        const i = near[k];
        if (i < 0) { people.hide(slotNear + k); continue; }
        if (i >= n0 || calme[i]) {
          poser(slotNear + k, poseAmb[k], i, t, poseT);
          if (tels.role[i] && boitiers.n < BOITIERS_MAX && people.hand(slotNear + k, mainT, yeuxT)) boitier(i);
        } else {
          const o = posteSpec; o.x = specX(crowd, i); o.y = specY(crowd, i); o.h = crowd.h[i]; o.speed = marche(i); o.boucle = crowd.loop[i]; o.danse = hum.l0[i]; o.loopT = loopPhase(crowd, i, t);
          o.maintien = tn.t[i * TENUE + 12]; o.maintienT = phArret(i, t); o.loin = pret(i) && !plein[k];
          const q = poseSpectateur(o, poseSpec[k]); q.attitudeE = crowd.loop[i] === 3 ? 1 : 0; reagir?.(k, i, q); people.pose(slotNear + k, q, poseT);
        }
      }
      mesh.begin();
      // Distance à la caméra de chacun, puis ordre du plus proche au plus loin (tri par insertion : d'une image à l'autre, l'ordre
      // change à peine) : dessinés dans cet ordre, les rangs cachés sont écartés par le test de profondeur avant d'être peints.
      // Niveau par personne selon la distance et le rang (niveauFoule, foule-fine.ts), avec une marge pour ne pas clignoter.
      {
        for (let a = 1; a < crowd.n; a++) { const v = order[a], d = dist[v]; let b = a - 1; while (b >= 0 && dist[order[b]] > d) { order[b + 1] = order[b]; b--; } order[b + 1] = v; }
        let corps = 0;   // corps de foule déjà dessinés à cette image, donc plus proches (niveauFoule)
        for (let k = 0; k < crowd.n; k++) {
          const i = order[k];
          const amb = i >= n0;
          if (!on(i) || crowd.out[i] || isNear[i] || i >= vitr || (!amb && !visible)) continue;
          if (amb && (silhouette[i] ? dist[i] < relaisDe(i) - AMB_MARGE : dist[i] > relaisDe(i) + AMB_MARGE)) silhouette[i] ^= 1;
          // tri par personne (sphère de 1 m autour du buste) : ceux hors du champ ne coûtent aucun triangle
          const x = specX(crowd, i), y = specY(crowd, i); one.center.set(x, gh[i] + 0.9, -y);
          if (!frustum.intersectsSphere(one)) continue;
          // T391 : derrière la toile de fond ; compté dans le rang pour que personne d'autre ne change de niveau, ombre au sol gardée
          const dos = cachee(px, py, cam.position.y, x, y, gh[i]);
          // T193 : vue d'une zone, la personne trop loin pour être lue s'enfonce puis n'est plus dessinée (zones/recul.ts)
          const kl = fonduPersonne(dist[i]); if (kl <= 0) continue;
          // T270 : un passant de zone qui paraît en vue sort du sol ; absent (0), il n'est pas dessiné
          const km = crowd.monte ? kl * crowd.monte[i] : kl; if (km <= 0) continue;
          const bas = (1 - km) * ENFOUI;
          const assis = crowd.assis?.[i] !== undefined;
          if (amb && silhouette[i] && !assis) { const k = tacheA(dist[i]); if (k > 0) mesh.ombre(x, y, (crowd.loop[i] === 5 ? solFoule(x, y) : gh[i]) - bas, k);
            if (!dos) mesh.loin(crowd.pf[i], x, y, (crowd.loop[i] === 5 ? solFoule(x, y) : gh[i]) - bas, crowd.h[i], marcheur(i) ? (pasF.boucle(i) === 5 ? pasF.cycle[i] : -1) : crowd.loop[i] === 5 ? foulee(i) : -1, tn.t, i * TENUE); continue; }
          const d = dist[i]; tier[i] = niveauFoule(d, tier[i], corps++, mesh.fin(crowd.pf[i]));
          if (dos) { const k = assis ? 0 : (amb ? 1 : ombre[i]) * tacheA(d); if (k > 0) mesh.ombre(x, y, (amb && crowd.loop[i] === 5 ? solFoule(x, y) : gh[i]) - bas, k); continue; }
          if (assis) { mesh.assis(crowd.pf[i], tier[i], x, y, gh[i] - bas + leveeAssise(crowd.assis![i]!.levee ?? 0, 1), crowd.h[i], frac(t / 6.5 + i * 0.618), tn.t, i * TENUE); continue; }
          if (amb) mesh.add(crowd.pf[i], tier[i], x, y, (crowd.loop[i] === 5 ? solFoule(x, y) : gh[i]) - bas, crowd.h[i], boucleDe(i), endroitDe(i, t), tn.t, i * TENUE, tacheA(d));
          if (tels.role[i] && boitiers.n < BOITIERS_MAX && tailleBoitier(d) > 0) { mesh.main(crowd.pf[i], x, y, (crowd.loop[i] === 5 ? solFoule(x, y) : gh[i]) - bas, crowd.h[i], boucleDe(i), endroitDe(i, t), tn.t, i * TENUE, mainT, yeuxT); boitier(i); }
          if (!amb) mesh.add(crowd.pf[i], tier[i], x, y, gh[i] - bas, crowd.h[i], boucleDe(i), calme[i] && crowd.loop[i] !== 5 ? endroitDe(i, t) : crowd.loop[i] < LOOPS ? loopPhase(crowd, i, t) : crowd.loop[i] === 5 ? humeur(crowd).ph[i] : frac(t / 6.5 + crowd.ph[i]), tn.t, i * TENUE, ombre[i] * tacheA(d));
        }
      }
      // T443 : la nuit du festival, le public de la scène-son, avec les mêmes corps et les tenues des spectateurs
      if (PUBLIC.on) ajouterPublic(mesh, frustum, px, py, poseT, Math.min(1, shown / n0), crowd.pf, tn.t, TENUE);
      mesh.enfants.dessiner(frustum, cam.position, t, poseT, crowd, tn.t, sortiVitrine, mesh.ombre);
      mesh.end(visible || n0 < crowd.n);
    },
  };
}
