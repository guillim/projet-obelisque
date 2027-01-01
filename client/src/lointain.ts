// Le lointain (T40) : la ville au-delà de la place, en plans successifs.
//  1. `ville` : îlots haussmanniens en volumes simples (murs, mansardes de zinc, souches de cheminées), monuments proches
//     (Madeleine, Assemblée, Grand et Petit Palais, Orsay, Louvre, pont à pylônes dorés), massifs d'arbres des jardins et sols
//     des rues qui partent de la place. Quatre maillages (nord, est, sud, ouest : celui qui est hors champ n'est pas dessiné),
//     un seul matériau non éclairé : la lumière du soleil de T36 est cuite dans les couleurs de sommets (face au soleil chaude
//     et claire, face à l'ombre bleutée), une petite texture de façade répétée donne les fenêtres. La brume de la scène est
//     renforcée pour ce matériau : plus bleu, plus clair et moins contrasté avec la distance.
//  2. `panorama` : deux anneaux de toits peints (640 et 860 m), de plus en plus voilés, et les monuments lointains en cartes
//     à leur azimut réel (tour métallique, dôme doré, butte, arc, tour sombre, grues), couleurs déjà voilées, sans brouillard.
// Positions en repère de simulation (x vers les Tuileries, y vers la rue Royale), d'après le plan réel du quartier ; les
// distances au-delà de 900 m sont ramenées à 900 m en gardant l'azimut et la taille apparente, sauf le Louvre, à ses vraies cotes
// (T495, `decor/louvre-loin.ts` ; plan lointain de la caméra : 1600 m). Aucune enseigne, aucune marque. Tout est peint et construit par le code.
import * as THREE from 'three';
import { PLACE, ROYALE_MURS } from '@shared/zones';
import { voileLineaire } from './pellicule';
import { peindrePignon, uvPignon } from './decor/pignon';
import { JOUR, OMBRE_JOUR, PIERRE_SOLEIL_JOUR, suivreRenvois, T36 } from './soleil';
import { voiler } from './zones/pres-lumiere';
import { cuireHiver, peindreHiver } from './decor/hiver-loin';
import { QUAI } from './pierre';
import { sansFeuilles } from './decor/feuillage';
import { CARTE_N } from './decor/arbres-loin';
import { poserPont } from './decor/pont-or';
import { ambassade, orsay, peindreDome, poserArc, poserButte, poserVrais, riveMontree, VRAIS, VUS_BUTTE } from './decor/notables-loin';
import { arbresCarrousel, louvreLoin } from './decor/louvre-loin';
import { quaiLoin, rueRivoli } from './decor/sorties-est';
import { reunirLieux } from './decor/ville-lieux';
import { castiglione } from './decor/vendome-loin';
import { serrerSud } from './decor/sud-loin';

type G = CanvasRenderingContext2D;
type V3 = [number, number, number];
type Mix = (hex: number, k: number, a?: number) => string;
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(w: number, h: number, draw: (g: G) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const lin = (hex: number): V3 => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const EAU_LOIN: V3 = [0.3, 0.46, 0.55];   // le fleuve à 560 m, déjà voilé (le panorama n'a pas de brouillard)

// ---------- Texture de la ville : 256 × 1024, répétée en largeur (4 travées = 12 m), cinq bandes en hauteur ----------
const BAIE = 12;
/** Teinte des massifs d'arbres lointains (B216) : neutre de jour ; la nuit, moins de rouge et de vert, plus de bleu. */
export const FEUILLAGE_LOIN = { value: new THREE.Vector3(1, 1, 1) }, FEUILLAGE_LOIN_NUIT = [0.2, 0.5, 2.4] as const;
/** T172 (B296) — teinte des sols lointains (allées et pelouses des jardins, rues, quais) : neutre de jour ; la nuit, le sable
 *  chaud du jour, seulement divisé par deux, restait ocre à côté des massifs bleus et du sol bleu de la place : moins de rouge
 *  et de vert, plus de bleu. Par sommet, comme les massifs : rien par pixel. */
export const SOL_LOIN = { value: new THREE.Vector3(1, 1, 1) }, SOL_LOIN_NUIT = [0.4, 0.58, 1.25] as const;
/** Teinte des massifs et des sols lointains dans un monde du soir. */
export interface TeinteLoin { feuillage: readonly [number, number, number]; sol: readonly [number, number, number]; mur?: readonly [number, number, number] }
/** (T257) Teinte de nuit de tout le reste de la ville lointaine (façades, pignons, toits) : son jour cuit, seulement divisé par
 *  deux, restait kaki clair à côté des palais passés au bleu-violet, et ses fenêtres allumées ne s'y lisaient pas. Par sommet,
 *  neutre de jour et à Noël (qui ne la donne pas : la ville y est recuite sous sa lune, `decor/hiver-loin.ts`). */
export const MUR_LOIN = { value: new THREE.Vector3(1, 1, 1) }, MUR_LOIN_NUIT = [0.36, 0.4, 0.78] as const;
/** T1160 (B1526) — la ville lointaine de jour suit le soleil doré : elle reste cuite sous le soleil de T91, auquel la nuit se rapporte, et ce que
 *  la cuisson a mis au soleil (vert de sommet au-delà de `de` à `a`) prend `soleil`, le reste `ombre`, plus sombre et plus froid. Par sommet. */
export const LOIN_JOUR = { soleil: [1.1, 1.0, 0.8], ombre: [0.58, 0.68, 0.92], de: 0.22, a: 0.5 } as const, MUR_LOIN_OMBRE = { value: new THREE.Vector3(...LOIN_JOUR.ombre) };
MUR_LOIN.value.fromArray(LOIN_JOUR.soleil);
/** T322 : la Madeleine est éclairée le soir, comme la vraie : sans quoi la brume de la nuit et de Noël, à 440 m, noyait ses fûts dans leur
 *  fond (5 niveaux d'écart à l'écran). Teinte des seuls sommets du temple, au nord de `TEMPLE_Y` ; neutre de jour. */
export const TEMPLE_LOIN = { value: new THREE.Vector3(1, 1, 1) }, TEMPLE_NUIT = [5, 3.2, 1.4] as const, TEMPLE_NOEL = [3.6, 2.9, 2.2] as const, TEMPLE_Y = 490;
const LOIN_NUIT: TeinteLoin = { feuillage: FEUILLAGE_LOIN_NUIT, sol: SOL_LOIN_NUIT, mur: MUR_LOIN_NUIT };
/** Bascule jour / soir des teintes par sommet de la ville lointaine (massifs d'arbres et sols), appelée par `eclairer` : `t`, celles du monde (sans elles, la nuit du festival). */
/** T252 — la tour métallique du panorama (2,1 km au sud-ouest, ramenée à 900 m : carte de 53 × 141 m). `profil` : [hauteur,
 *  demi-largeur] en mètres de la tour réelle ; `etages` : [hauteur, demi-largeur, épaisseur] des plates-formes ; `brun` voilé de
 *  `voile` (sommet, deux tiers, pied) vers la brume ; `or` : teinte de ses lumières à l'écran (linéaire), quelle que soit la
 *  teinte que la nuit ou Noël donne au panorama. */
export const TOUR = { haut: 330, brun: 0x4f4034, voile: [0.2, 0.3, 0.46], or: [1, 0.7, 0.34],
  profil: [[0, 62.5], [10, 55.5], [20, 49.5], [30, 44.5], [40, 40], [57, 33.5], [62, 31.5], [80, 26], [100, 21.5], [115, 18.5], [125, 16], [140, 13.3], [160, 10.8], [180, 9], [200, 7.7], [230, 6.3], [260, 5.3], [276, 4.9], [281, 4.9], [284, 3.4], [296, 3.4], [300, 1.6], [306, 1.2], [330, 0.7]],
  etages: [[57, 36, 5], [115, 21, 4.5], [276, 8.5, 5]] } as const;
const FEUX_TOUR: { geo: THREE.BufferGeometry | null } = { geo: null };
export function lointainNuit(n: boolean, t: TeinteLoin = LOIN_NUIT): void {
  { const g = FEUX_TOUR.geo; if (g) g.setDrawRange(0, g.index!.count - (n ? 0 : 6)); }
  if (n) { FEUILLAGE_LOIN.value.fromArray(t.feuillage); SOL_LOIN.value.fromArray(t.sol); } else { FEUILLAGE_LOIN.value.setScalar(1); SOL_LOIN.value.setScalar(1); }
  if (n) { if (t.mur) MUR_LOIN.value.fromArray(t.mur); else MUR_LOIN.value.setScalar(1); MUR_LOIN_OMBRE.value.copy(MUR_LOIN.value); } else { MUR_LOIN.value.fromArray(LOIN_JOUR.soleil); MUR_LOIN_OMBRE.value.fromArray(LOIN_JOUR.ombre); }
  if (n) TEMPLE_LOIN.value.fromArray(t.mur ? TEMPLE_NUIT : TEMPLE_NOEL); else TEMPLE_LOIN.value.setScalar(1);
}
/** Rue Royale : y du bout sud de ses combles, recul de leur croupe au faîte (T159). */
export const ROYALE_Y0 = 195, ROYALE_CROUPE = 2.2;
/** T260 : corniche et faîte des immeubles de la rue Royale, par tronçon de `ROYALE_MURS` (relevé : 16 m au sud du carrefour ;
 *  au nord, la moyenne d'immeubles de 18 à 24 m). `decor/palais.ts` et le paquet de la zone (tools/map/zones_royale.py) portent les mêmes. */
export const ROYALE_HAUT: [number, number][] = [[16, 19.5], [20.72, 24.2]];
/** T260 : le temple lointain de la Madeleine, aux cotes du relevé (centre, entablement de w × d, plancher `socle`, colonnes `col`,
 *  entablement `ent`, fronton ; T322 : volées et palier du perron `marches`, demi-largeurs du perron `mx` et de ses massifs `px`). L'église de la zone a les mêmes axes et passe juste devant chacune de ses faces (`t260.test.mjs`). */
export const MADELEINE = { y: 561.7, w: 42.4, d: 100.6, socle: 4.4, col: 19.8, nf: 8, nc: 16, dos: false, rayon: 0.72, ent: 3.55, fronton: 8.35, debord: 1, cella: [2.8, 31.2, 82.6] as [number, number, number],
  marches: [497.5, 502.4, 505.6, 510.16], mx: 18.3, px: 21.84, pierre: [0.6, 0.556, 0.478] as V3, fond: [0.066, 0.07, 0.08] as V3 };
/** T260 : part de soleil que le sol à l'ombre de la rue et de l'église reçoit des façades ensoleillées d'en face et du ciel ouvert
 *  (l'ombre cuite du paquet n'y couvre que 1 − cette part : `REBOND`, tools/map/zones_royale.py). Sans elle la rue entière, presque
 *  toute à l'ombre l'après-midi, était bien plus sombre et bleue que les ombres de la place. */
export const ROYALE_REBOND = 0.4;
/** T271 : teinte des murs lointains de la rue (pierre blonde des photos) et, pour ceux de l'ouest qui tournent le dos au soleil, lumière
 *  chaude renvoyée par les façades d'en face : les mêmes que dans le paquet (`PIERRE_S`, `RENVOI`, tools/map/zones_royale*.py). */
export const ROYALE_PIERRE = [0.94, 0.89, 0.8], ROYALE_RENVOI = [2.3, 1.95, 1.6];
/** T282 : ce qui ramène la rue et le temple lointains aux teintes que la zone montre du même point (mesuré à la porte, zone fermée puis
 *  ouverte) : mur de l'est au soleil, mur de l'ouest dos au soleil, pierre et fond du porche du temple. Sans cela le relais se voyait. */
export const ROYALE_LOIN_EST = [0.87, 0.845, 0.79], ROYALE_LOIN_DOS = [1.0, 0.93, 0.81];
/** T284 : ce qui manquait encore au relais de la porte. Ardoise des mansardes lointaines (elles avaient le ton du mur, celles de la
 *  zone sont sombres). */
export const ROYALE_ARDOISE: V3 = [0.62, 0.58, 0.6];
/** T284 : rez-de-chaussée des murs lointains de la rue, sombre comme les arcades et les devantures de la zone (ouest, est), haut de `RDC_LOIN` m. */
export const RDC_TON: [V3, V3] = [[1.75, 1.6, 1.7], [0.54, 0.5, 0.51]], RDC_LOIN = 4.8;
/** T284, T322 : rangs de platanes de la rue et de la place de la Madeleine [x0, x1, y0, y1] (`t284.test.mjs` : chaque platane du paquet est
 *  dans une bande). C'étaient des boîtes de feuillage, deux dalles vertes de part et d'autre du temple ; ce sont des images d'arbres de
 *  T141 (`platanesLoin`), en queue du maillage des massifs lointains (`verdureEtMassifs`), que la zone de la rue coupe en ouvrant. */
export const PLATANES_LOIN: [number, number, number, number][] = [[-18.5, -11.5, 369, 455], [12.3, 19.3, 369, 455], [-63, -24, 457.5, 464.5], [24, 63, 457.5, 464.5], [-51, -34.5, 506, 634], [34.3, 50.2, 502, 634]];
export const V_FAC = [0.003, 0.51], V_MAN = [0.518, 0.656], V_ZINC = [0.668, 0.742], V_FEU = [0.754, 0.871];   // façade (21 m), mansarde (4,5 m), zinc à plat, feuillage
/** Sols (B296) : un autre point de la même bande blanche, que le nuanceur de sommets reconnaît au-dessus de `V_SOL_SEUIL`. */
export const SOL_UV = [0.5, 0.988, 0.5, 0.988], V_SOL_SEUIL = 0.983;
export const BLANC = [0.5, 0.978, 0.5, 0.978];                                                                  // texel blanc : la couleur vient du sommet
/** T435 : la même texture repeinte sur son canevas à l'entrée et à la sortie de Noël (dans le noir du passage), neige comprise. */
function villeTexture(): THREE.CanvasTexture {
  const peindre = (g: G) => {
    const r = rng(40);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 1024);
    peindrePignon(g);
    // feuillage (y 128 à 256) : touffes claires et creux sombres, raccord en largeur ; T80 : les verts des arbres de la place
    // (olive sombre, plus de vert vif), et une teinte `FEUILLE` qui ramène le flanc à l'ombre au niveau des leurs
    g.save(); g.beginPath(); g.rect(0, 128, 256, 128); g.clip(); g.fillStyle = '#4a6327'; g.fillRect(0, 128, 256, 128);
    for (let k = 0; k < 330; k++) { const x = r() * 256, y = 128 + r() * 128, rad = 4 + r() * 11; g.fillStyle = ['rgba(112,138,62,0.5)', 'rgba(92,120,50,0.55)', 'rgba(34,52,22,0.6)', 'rgba(128,150,70,0.4)', 'rgba(26,42,20,0.6)'][Math.floor(r() * 5)];
      for (const ox of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y, rad, rad * (0.6 + r() * 0.3), 0, 0, 7); g.fill(); } }
    g.restore();
    g.translate(0, 256); g.scale(1, 768 / 470); g.translate(0, -42);   // le reste est dessiné sur 470 lignes (42 à 512), étirées sur 768
    // zinc à plat (dessus des toits) : joints debout, quelques châssis et sorties de toit
    g.fillStyle = '#98a3ae'; g.fillRect(0, 42, 256, 56);
    g.fillStyle = 'rgba(58,68,80,0.22)'; for (let x = 0; x < 256; x += 16) g.fillRect(x, 42, 1, 56);
    for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? 'rgba(52,62,76,0.75)' : 'rgba(190,198,206,0.8)'; g.fillRect(8 + r() * 236, 48 + r() * 40, 6 + r() * 5, 4 + r() * 4); }
    // mansarde : zinc plus clair vers le faîte, joints debout, une lucarne de pierre par travée
    const zg = g.createLinearGradient(0, 100, 0, 190); zg.addColorStop(0, '#a9b3bd'); zg.addColorStop(1, '#8793a0'); g.fillStyle = zg; g.fillRect(0, 98, 256, 92);
    g.fillStyle = 'rgba(52,62,76,0.25)'; for (let x = 5; x < 256; x += 10.67) g.fillRect(x, 98, 1, 92);
    g.fillStyle = '#c3ccd4'; g.fillRect(0, 98, 256, 4);
    for (let b = 0; b < 4; b++) { const x = b * 64 + 18;
      g.fillStyle = '#d6cebb'; g.fillRect(x, 132, 28, 58); g.beginPath(); g.moveTo(x - 3, 134); g.lineTo(x + 14, 122); g.lineTo(x + 31, 134); g.fill();
      g.fillStyle = '#3a4450'; g.fillRect(x + 5, 140, 18, 44); g.fillStyle = '#66788a'; g.fillRect(x + 5, 140, 18, 14);
      g.fillStyle = '#d6cebb'; g.fillRect(x + 13, 140, 2, 44); }
    // façade : pierre blonde, joints, rez-de-chaussée à baies sombres (sans enseigne), cinq étages, balcons filants aux 2e et 5e
    g.fillStyle = '#ddd5c2'; g.fillRect(0, 190, 256, 322);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,98,60' : '255,246,220'},${0.03 + r() * 0.05})`; g.fillRect(r() * 256, 192 + r() * 320, 20 + r() * 60, 6 + r() * 30); }
    g.fillStyle = 'rgba(110,90,60,0.10)'; for (let y = 200; y < 512; y += 7.6) g.fillRect(0, y, 256, 1);
    g.fillStyle = '#efe9da'; g.fillRect(0, 190, 256, 8); g.fillStyle = '#8f8062'; g.fillRect(0, 198, 256, 3);          // corniche
    for (let b = 0; b < 4; b++) { const x = b * 64;
      for (let f = 1; f <= 5; f++) { const yb = 448 - f * 49, wy = yb + 8;                                             // yb : haut de l'étage
        g.fillStyle = '#e9e2d0'; g.fillRect(x + 17, wy - 3, 30, 42);
        const wg = g.createLinearGradient(0, wy, 0, wy + 36); wg.addColorStop(0, '#62768a'); wg.addColorStop(0.5, '#39434f'); wg.addColorStop(1, '#2a3038'); g.fillStyle = wg; g.fillRect(x + 20, wy, 24, 36);
        if (r() < 0.35) { g.fillStyle = 'rgba(214,210,198,0.55)'; g.fillRect(x + 20 + (r() < 0.5 ? 0 : 13), wy + 2, 11, 34); }  // voilage
        g.fillStyle = '#d2cab8'; g.fillRect(x + 31, wy, 2, 36); g.fillRect(x + 20, wy + 11, 24, 1);
        const filant = f === 2 || f === 5;
        g.fillStyle = 'rgba(40,40,44,0.85)'; if (filant) g.fillRect(x, yb + 45, 64, 3); else g.fillRect(x + 16, yb + 45, 32, 2);
        g.fillStyle = 'rgba(40,40,44,0.4)'; if (filant) g.fillRect(x, yb + 37, 64, 8); else g.fillRect(x + 18, yb + 38, 28, 7);
        if (filant) { g.fillStyle = 'rgba(110,92,62,0.5)'; g.fillRect(x, yb + 48, 64, 3); } }
      g.fillStyle = '#e9e2d0'; g.fillRect(x, 444, 64, 5); g.fillStyle = '#9a8a69'; g.fillRect(x, 449, 64, 2);           // bandeau
      const dg = g.createLinearGradient(0, 458, 0, 506); dg.addColorStop(0, '#465462'); dg.addColorStop(0.4, '#2b3036'); dg.addColorStop(1, '#1f2226'); g.fillStyle = dg;
      g.beginPath(); g.moveTo(x + 9, 506); g.lineTo(x + 9, 470); g.quadraticCurveTo(x + 32, 450, x + 55, 470); g.lineTo(x + 55, 506); g.fill();
      g.fillStyle = 'rgba(210,200,176,0.6)'; g.fillRect(x + 9, 474, 46, 1.5); g.fillRect(x + 31, 474, 1.5, 32); }
    g.fillStyle = '#b5a786'; g.fillRect(0, 506, 256, 6);                                                                 // soubassement
  }, t = canvasTex(256, 1024, peindre);
  let hiver = false;
  suivreRenvois(monde => { if ((monde === 'noel') === hiver) return; hiver = !hiver; const g = (t.image as HTMLCanvasElement).getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 256, 1024); peindre(g); if (hiver) peindreHiver(g); t.needsUpdate = true; });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// ---------- Maillage à lumière cuite ----------
const CASES = 32;   // secteurs d'azimut (11,25°) autour de la place
const DETAIL = 1e6;
export class Maille {
  p: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  /** T435 : couleur propre de chaque sommet, sans la lumière cuite du jour : ce qu'il faut pour le recuire sous la lune de Noël. */
  m: number[] = [];
  /** Lumière d'appoint [nx, nz, r, v, b] ajoutée aux faces tournées vers (nx, nz) (repère de rendu), ou rien. */
  appoint: number[] | null = null;
  parts: [number, number, number][] = [[0, 0, 0]];   // [clé de tri, premier indice, premier sommet] de chaque objet
  constructor(readonly lum: (nx: number, ny: number, nz: number, pierre?: boolean) => V3) {}
  /** Début d'un objet en (x, y). Un objet est l'unité de tri et de visibilité : voir `geo`. `tard` : dessiné après les autres
   *  objets de son secteur (sols) ; `fin` (T495) : rangé après tout le reste, pour n'être dessiné que de près (`net` de `geo`). */
  objet(x: number, y: number, tard = false, fin = false): void { this.parts.push([Math.hypot(x, y) + (tard ? 5000 : 0) + (fin ? DETAIL : 0), this.i.length, this.p.length / 3]); }
  /** Quad a, b, c, d en sens direct vu de dehors ; uv = [u0, v0, u1, v1] ; t : teinte ; kb, kt : assombrissement en bas, en haut ;
   *  `pierre` : pierre de taille claire, dont le soleil direct prend la teinte de T95 (`lum`). */
  quad(a: V3, b: V3, c: V3, d: V3, uv: readonly number[], t: V3, kb = 1, kt = 1, pierre = false): void {
    const l = this.face(a, b, d, pierre), k = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d); this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    for (const q of [kb, kb, kt, kt]) { this.c.push(l[0] * t[0] * q, l[1] * t[1] * q, l[2] * t[2] * q); this.m.push(t[0] * q * this.part, t[1] * q * this.part, t[2] * q * this.part); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Triangle ; `uv` : six nombres (sinon le texel blanc). */
  tri(a: V3, b: V3, c: V3, t: V3, uv: readonly number[] = [BLANC[0], BLANC[1], BLANC[0], BLANC[1], BLANC[0], BLANC[1]]): void {
    const l = this.face(a, b, c), k = this.p.length / 3;
    this.p.push(...a, ...b, ...c); this.u.push(...uv); for (let q = 0; q < 3; q++) { this.c.push(l[0] * t[0], l[1] * t[1], l[2] * t[2]); this.m.push(t[0] * this.part, t[1] * this.part, t[2] * this.part); }
    this.i.push(k, k + 1, k + 2);
  }
  /** Lumière d'appoint de la dernière face, en part de sa couleur (1 : aucune). */
  private part = 1;
  private face(a: V3, b: V3, d: V3, pierre = false): V3 {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1, l = this.lum(nx / n, ny / n, nz / n, pierre), ap = this.appoint;
    this.part = 1;
    if (ap) { const f = Math.max(0, (nx * ap[0] + nz * ap[1]) / n); l[0] += ap[2] * f; l[1] += ap[3] * f; l[2] += ap[4] * f; this.part = 1 + ap[2] * f; }
    return l;
  }
  /** T435 : à Noël, la géométrie prend des couleurs recuites (construites à la première visite) ; le jour et la nuit, les siennes. */
  private suivre(g: THREE.BufferGeometry): void {
    const jour = g.attributes.color, matiere = new Float32Array(this.m); let noel: THREE.BufferAttribute | null = null;
    suivreRenvois(monde => { g.setAttribute('color', monde === 'noel' ? noel ??= cuireHiver(g, matiere) : jour); });
  }
  /** Géométrie. Avec `secteurs`, les objets sont rangés par secteur d'azimut autour de la place (dans un secteur : du plus proche
   *  au plus lointain, pour que le test de profondeur écarte tôt ce qui est caché) et les indices sont écrits deux fois de suite :
   *  tout arc de secteurs, même à cheval sur le dernier, est une seule plage à dessiner. Rend aussi, par secteur, sa plage et
   *  les sphères englobantes de ses objets (x, y, z, rayon). */
  geo(secteurs = false): { geo: THREE.BufferGeometry; debut: number[]; spheres: number[][]; net: number } {
    const g = new THREE.BufferGeometry(), P = this.p;
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    this.suivre(g);
    const objs = this.parts.map((q, n) => { const fin = n + 1 < this.parts.length ? this.parts[n + 1] : [0, this.i.length, P.length / 3];
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let v = q[2]; v < fin[2]; v++) { const x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      return { cle: q[0], a: q[1], b: fin[1], sph: [cx, (y0 + y1) / 2, cz, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2], cas: secteurs ? Math.floor((Math.atan2(-cz, cx) / (2 * Math.PI) + 1) % 1 * CASES) % CASES : 0 }; })
      .filter(o => o.b > o.a).sort((o, q) => o.cas - q.cas || o.cle - q.cle);
    const idx: number[] = [], debut: number[] = [], spheres: number[][] = Array.from({ length: secteurs ? CASES : 1 }, () => []);
    let cas = -1, net = 0;
    for (const o of objs) { if (o.cle < DETAIL) net += o.b - o.a; while (cas < o.cas) { cas++; debut.push(idx.length); } for (let k = o.a; k < o.b; k++) idx.push(this.i[k]); spheres[o.cas].push(...o.sph); }
    while (debut.length < (secteurs ? CASES : 1)) debut.push(idx.length);
    const n = idx.length; debut.push(n);
    if (secteurs) { for (let k = 0; k < n; k++) idx.push(idx[k]); for (let k = 1; k <= CASES; k++) debut.push(n + debut[k]); }
    g.setIndex(idx); return { geo: g, debut, spheres, net };
  }
}
/** Repère local d'un volume : centre (cx, cy), cap `rot` ; rend le point de rendu (x, hauteur, −y). */
export function repere(cx: number, cy: number, rot: number): (lx: number, ly: number, h: number) => V3 {
  const ca = Math.cos(rot), sa = Math.sin(rot);
  return (lx, ly, h) => [cx + lx * ca - ly * sa, h, -(cy + lx * sa + ly * ca)];
}
const coins = (hw: number, hd: number): [number, number][] => [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];   // sens direct

// teintes (linéaires, multipliées par la lumière cuite)
// T172 (B282) : pierre claire des monuments lointains (temple, pavillons, piles) dans la famille gris pâle de la place (T95) ;
// elle était sable (0,78 / 0,68 / 0,5)
export const CLAIR: V3 = [0.76, 0.72, 0.63], MUR_OMBRE: V3 = [0.42, 0.38, 0.3], PIGNON: V3 = [0.66, 0.6, 0.5], SOUCHE: V3 = [0.62, 0.52, 0.4], POT: V3 = [0.6, 0.24, 0.12];
const TOIT_GRIS: V3 = [0.36, 0.42, 0.44], ARDOISE: V3 = [0.56, 0.6, 0.7], VERRE: V3 = [0.42, 0.56, 0.6], FEUILLE: V3 = [0.62, 0.62, 0.56];
const PIERRES: V3[] = [[1, 1, 1], [0.95, 0.94, 0.92], [1.04, 1, 0.93], [0.9, 0.9, 0.92], [1, 0.97, 0.9]];

export function boite(m: Maille, cx: number, cy: number, w: number, d: number, rot: number, h0: number, h1: number, t: V3, dessus: V3 = t, kb = 1): void {
  const P = repere(cx, cy, rot), cn = coins(w / 2, d / 2); m.objet(cx, cy);
  for (let k = 0; k < 4; k++) { const a = cn[k], b = cn[(k + 1) % 4]; m.quad(P(a[0], a[1], h0), P(b[0], b[1], h0), P(b[0], b[1], h1), P(a[0], a[1], h1), BLANC, t, kb, 1); }
  m.quad(P(cn[0][0], cn[0][1], h1), P(cn[1][0], cn[1][1], h1), P(cn[2][0], cn[2][1], h1), P(cn[3][0], cn[3][1], h1), BLANC, dessus);
}
/** Souche de cheminée : les deux grandes faces et le dessus à mitrons (6 triangles) ; `long` : sens de la longueur, 0 = x local. */
function souche(m: Maille, cx: number, cy: number, lg: number, ep: number, rot: number, h0: number, h1: number): void {
  const P = repere(cx, cy, rot), a = lg / 2, e = ep / 2;
  m.quad(P(-a, -e, h0), P(a, -e, h0), P(a, -e, h1), P(-a, -e, h1), BLANC, SOUCHE); m.quad(P(a, e, h0), P(-a, e, h0), P(-a, e, h1), P(a, e, h1), BLANC, SOUCHE);
  m.quad(P(-a, -e, h1), P(a, -e, h1), P(a, e, h1), P(-a, e, h1), BLANC, POT);
}
/** Coupole à n pans et `rg` rangs, de la hauteur h0 à h0 + hg. */
function coupole(m: Maille, x: number, y: number, r: number, h0: number, hg: number, t: V3, n = 8, rg = 3): void {
  m.objet(x, y);
  for (let j = 0; j < rg; j++) { const f0 = j / rg * Math.PI / 2, f1 = (j + 1) / rg * Math.PI / 2, r0 = r * Math.cos(f0), r1 = Math.max(0.05, r * Math.cos(f1)), z0 = h0 + hg * Math.sin(f0), z1 = h0 + hg * Math.sin(f1);
    for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      m.quad([x + c0 * r0, z0, -(y + s0 * r0)], [x + c1 * r0, z0, -(y + s1 * r0)], [x + c1 * r1, z1, -(y + s1 * r1)], [x + c0 * r1, z1, -(y + s0 * r1)], BLANC, t); } }
}
/** Voûte en demi-berceau le long de l'axe local x (verrières, gare) : n pans, pignons en éventail. */
function voute(m: Maille, cx: number, cy: number, len: number, rad: number, rot: number, base: number, haut: number, t: V3, n = 8): void {
  const P = repere(cx, cy, rot), L = len / 2; m.objet(cx, cy);
  for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI, a1 = (k + 1) / n * Math.PI, y0 = -rad * Math.cos(a0), y1 = -rad * Math.cos(a1), z0 = base + haut * Math.sin(a0), z1 = base + haut * Math.sin(a1);
    m.quad(P(-L, y0, z0), P(L, y0, z0), P(L, y1, z1), P(-L, y1, z1), BLANC, t);
    m.tri(P(L, y0, z0), P(L, 0, base), P(L, y1, z1), t); m.tri(P(-L, y1, z1), P(-L, 0, base), P(-L, y0, z0), t); }
}

/** Immeuble ou îlot : murs à fenêtres, mansarde de zinc, dessus à plat, souches de cheminées.
 *  `croupe` : mansarde sur les quatre côtés (îlot entier) ; sinon pignons aveugles sur les petits côtés (immeuble entre mitoyens),
 *  réduits à leur partie haute, la seule qui dépasse du voisin, sauf en bout de rang (`bout` : -1 côté x local négatif, 1 positif). */
/** (T255) Façades à fenêtres des immeubles lointains, relevées à la construction : [pied a, pied b (sens direct vu de dehors),
 *  hauteur, répétitions de la tuile, haut de la mansarde au-dessus de a et de b]. Lues par la nuit pour y allumer des fenêtres (`decor/fenetres-nuit.ts`). */
export const FACADES_LOIN: [V3, V3, number, number, V3, V3][] = [];
export function bloc(m: Maille, r: () => number, cx: number, cy: number, w: number, d: number, rot: number, h: number,
  o: { croupe?: boolean; toit?: V3; pierre?: V3; souches?: number; comble?: number; bout?: number; pignon?: number; rang?: number } = {}): void {
  const P = repere(cx, cy, rot), hw = w / 2, hd = d / 2, ms = 2.2, rise = o.comble ?? 4.5, croupe = o.croupe ?? true, toit = o.toit ?? [1, 1, 1], pierre = o.pierre ?? PIERRES[Math.floor(r() * PIERRES.length)];
  const cn = coins(hw, hd), ci = coins(hw - (croupe ? ms : 0), hd - ms), ht = h + rise, u0 = Math.floor(r() * 4) / 4; m.objet(cx, cy);
  for (let k = 0; k < 4; k++) {
    const a = cn[k], b = cn[(k + 1) % 4], ia = ci[k], ib = ci[(k + 1) % 4], n = Math.max(1, Math.round((k % 2 ? d : w) / BAIE));
    if (!croupe && k % 2) {   // pignon aveugle : en bout de rang jusqu'au sol, sinon les 6 m du haut
      // T1022 (B802) : un pignon sur deux est peint à l'envers et 22 % plus grand, pour que deux voisins ne montrent pas la même maison démolie
      // T1034 : `rang`, la place dans la rangée (les coordonnées seules, de parité quelconque, laissaient des voisins pareils)
      const envers = ((o.rang ?? Math.round(cx) + Math.round(cy)) + (k >> 1)) % 2 !== 0;
      const pied = o.bout === (k === 1 ? 1 : -1) ? 0 : h - (o.pignon ?? 6);
      m.quad(P(a[0], a[1], pied), P(b[0], b[1], pied), P(b[0], b[1], h), P(a[0], a[1], h), BLANC, PIGNON, pied ? 1 : 0.8, 1, true);
      const uvs = (q: [number, number][]) => m.u.splice(-8, 8, ...q.flatMap(([s, e]) => uvPignon(envers ? 1 - s : s, e / ht * (envers ? 0.82 : 1)))), t = ms / d;   // T438 (`pignon.ts`)
      uvs([[0, pied], [1, pied], [1, h], [0, h]]);
      m.quad(P(a[0], a[1], h), P(b[0], b[1], h), P(ib[0], ib[1], ht), P(ia[0], ia[1], ht), BLANC, PIGNON, 1, 1, true); uvs([[0, h], [1, h], [1 - t, ht], [t, ht]]);
    } else {
      m.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], h), P(a[0], a[1], h), [u0, V_FAC[0], u0 + n, V_FAC[1]], pierre, 0.8, 1, true);
      FACADES_LOIN.push([P(a[0], a[1], 0), P(b[0], b[1], 0), h, n, P(ia[0], ia[1], ht), P(ib[0], ib[1], ht)]);
      m.quad(P(a[0], a[1], h), P(b[0], b[1], h), P(ib[0], ib[1], ht), P(ia[0], ia[1], ht), [u0, V_MAN[0], u0 + n, V_MAN[1]], toit);
    }
  }
  m.quad(P(ci[0][0], ci[0][1], ht), P(ci[1][0], ci[1][1], ht), P(ci[2][0], ci[2][1], ht), P(ci[3][0], ci[3][1], ht), [0, V_ZINC[0], Math.max(1, Math.round(w / 16)), V_ZINC[1]], toit);
  const ns = o.souches ?? Math.max(1, Math.round((w + d) / 45));
  for (let k = 0; k < ns; k++) {   // souches : sur le mitoyen (immeuble) ou le long du faîte (îlot), mitrons de terre cuite
    const lx = croupe ? (r() - 0.5) * (w - 10) : (k % 2 ? 1 : -1) * (hw - 0.7), ly = croupe ? (r() < 0.5 ? -1 : 1) * (hd - ms - 1.2) : (r() - 0.5) * (d - 9);
    const q = P(lx, ly, 0); souche(m, q[0], -q[2], croupe ? 3 + r() * 3 : 3.5 + r() * 2.5, 1.1, croupe ? rot : rot + Math.PI / 2, ht - 1.2, ht + 1.5 + r() * 0.8);
  }
}
/** Îlot détaillé : immeubles de 14 à 26 m de façade sur le pourtour, hauteurs et pierres variées, cour au milieu. */
/** T394 — le rang d'immeubles au bord du quai, face à la place : tous de la même hauteur et du même gris (leur façade regarde le nord, elle
 *  est à l'ombre), ils se lisaient comme une seule bande. Chacun a sa hauteur, sa pierre, son toit (ardoise bleue ou zinc clair, comble
 *  plus ou moins haut) et sa part de lumière du ciel (`appoint`). Tirage à part (`rr`) : le reste de la ville ne bouge pas. */
/** Rangs d'arbres du quai d'en face : de x0 à x1, hauteur. */
const RIVE_ARBRES = [[82, 128, 15], [150, 236, 18], [262, 330, 14.5], [352, 420, 17]] as const;
export const RIVE_RANG = { haut: [-6.5, 5], comble: [3.6, 7.5], ciel: [0.1, 0.3], pierre: [[1.02, 0.95, 0.84], [0.86, 0.84, 0.82], [1.12, 1.07, 0.98], [0.94, 0.84, 0.7], [1.06, 1.03, 1]], toit: [[0.5, 0.58, 0.74], [1.12, 1.16, 1.22], [0.72, 0.78, 0.88]] } as const;
function immeubleRive(m: Maille, r: () => number, rr: () => number, c: number, y: number, f: number, dp: number, h: number, bout: number, rang: number): void {
  const e = (a: readonly number[]) => a[0] + (a[1] - a[0]) * rr(), R = RIVE_RANG, l = e(R.ciel), ap = m.appoint;
  r(); m.appoint = [0, -1, l * 1.02, l, l * 0.96];
  bloc(m, r, c, y, f, dp, 0, h + e(R.haut), { croupe: false, souches: 1 + Math.floor(rr() * 1.99), bout, rang, pignon: 14, comble: e(R.comble), pierre: [...R.pierre[Math.floor(rr() * R.pierre.length)]] as V3, toit: [...R.toit[Math.floor(rr() * R.toit.length)]] as V3 });
  m.appoint = ap;
}
function ilot(m: Maille, r: () => number, x0: number, y0: number, x1: number, y1: number, h: number, rive?: () => number): void {
  const dp = Math.min(13, (y1 - y0) / 2, (x1 - x0) / 2), rang = (a0: number, a1: number, place: (c: number, f: number, bout: number, rang: number) => void) => {
    for (let a = a0, n = 0; a < a1 - 0.5; n++) { let f = 14 + r() * 12; if (a1 - a - f < 12) f = a1 - a; place(a + f / 2, f, a === a0 ? -1 : a + f > a1 - 0.5 ? 1 : 0, n); a += f; } };
  for (const ya of y1 - y0 > 2 * dp + 1 ? [y0 + dp / 2, y1 - dp / 2] : [(y0 + y1) / 2])
    rang(x0, x1, (c, f, bout, n) => { const hb = h + (r() - 0.5) * 3.6; if (rive && ya > (y0 + y1) / 2) immeubleRive(m, r, rive, c, ya, f, dp, h, bout, n); else bloc(m, r, c, ya, f, dp, 0, hb, { croupe: false, souches: 1, bout, rang: n }); });
  if (y1 - y0 > 2 * dp + 12) for (const xa of [x0 + dp / 2, x1 - dp / 2])
    rang(y0 + dp, y1 - dp, (c, f, _, n) => bloc(m, r, xa, c, f, dp, Math.PI / 2, h + (r() - 0.5) * 3.6, { croupe: false, souches: 1, rang: n }));
}
/** Houppier : dôme à n pans irréguliers, feuillage texturé, plus sombre vers le bas. `niveau` 0 : calotte seule (arbre au cœur
 *  d'un massif, n triangles) ; 1 : calotte et flanc (3 n) ; 2 : calotte, épaule et flanc (5 n, près du bord de la carte). */
function houppier(m: Maille, r: () => number, x: number, y: number, R: number, zt: number, niveau: number, n = 5): void {
  const a0 = r() * 6.283, zb = 2.6 + r() * 1.2, dz = zt - zb, u0 = Math.floor(r() * 4) * 0.25, k = 0.82 + 0.34 * r(), t: V3 = [FEUILLE[0] * k * (0.85 + 0.3 * r()), FEUILLE[1] * k, FEUILLE[2] * k];
  const cercle = (rad: number, z: number): V3[] => Array.from({ length: n }, (_, q) => { const a = a0 + q / n * 6.283, e = rad * (0.78 + 0.44 * r()); return [x + Math.cos(a) * e, z + (r() - 0.5) * dz * 0.14, -(y + Math.sin(a) * e)] as V3; });
  const haut: V3 = [x + (r() - 0.5) * R * 0.4, zt, -(y + (r() - 0.5) * R * 0.4)], A = niveau === 2 ? cercle(R, zb + dz * 0.46) : cercle(R * 0.9, zb + dz * 0.66), E = niveau === 2 ? cercle(R * 0.62, zb + dz * 0.84) : A;   // sans épaule : calotte basse, pas un cône
  for (let q = 0; q < n; q++) { const q1 = (q + 1) % n;
    m.tri(E[q], E[q1], haut, t, [u0, V_FEU[0], u0 + 0.5, V_FEU[0], u0 + 0.25, V_FEU[1]]);
    if (niveau === 2) m.quad(A[q], A[q1], E[q1], E[q], [u0, V_FEU[0], u0 + 0.5, V_FEU[1]], t, 0.8, 1); }
  if (niveau > 0) { const B = cercle(R * (niveau === 2 ? 0.7 : 0.62), zb); for (let q = 0; q < n; q++) { const q1 = (q + 1) % n; m.quad(B[q], B[q1], A[q1], A[q], [u0, V_FEU[0], u0 + 0.5, V_FEU[1]], t, 0.4, 0.85); } }
}
/** T210 — massifs lointains en images d'arbres. Les houppiers à cinq pans, lisses et sombres, se lisaient derrière les bons
 *  arbres de la place comme des buttes anguleuses. Un massif devient : un rang d'images d'arbres sur son pourtour (celles de
 *  T141, `decor/arbres-loin.ts` : même atlas, même matériau, mêmes lumières de jour, de nuit et de Noël), d'autres semées
 *  dedans, dont seules les cimes dépassent, et un cœur opaque sombre, en retrait et plus bas (`coeur` × la hauteur), pour
 *  qu'on ne voie ni ciel ni sol entre deux couronnes. `pas` : écart des images du pourtour, d / `parM` borné (plus lâche au
 *  loin) ; un massif plus étroit que `etroit` × cet écart est un simple alignement, sans cœur. `dedans` : pas du semis
 *  intérieur, en écarts. `haut` : hauteur de l'image à l'échelle 1 (cime du cadre de T141 pour un dôme moyen). */
export const MASSIF = { parM: 24, pas: [8.5, 20], etroit: 2.6, dedans: 1.7, coeur: 0.6, retrait: 0.8, haut: 12.8, large: 8.4 } as const;
function massifCartes(m: Maille, r: () => number, x0: number, y0: number, x1: number, y1: number, h: number, out: number[]): void {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = Math.hypot(cx, cy), w = x1 - x0, l = y1 - y0;
  const e = Math.min(MASSIF.pas[1], Math.max(MASSIF.pas[0], d / MASSIF.parM));
  // une image : hauteur tirée comme celle des houppiers, largeur au moins celle qui fait se toucher les voisines
  const une = (x: number, y: number, k = 1) => { const hs = h * (0.84 + 0.3 * r()) * k / MASSIF.haut; out.push(x, y, hs, Math.max(hs, e * 1.2 / MASSIF.large) * (0.92 + 0.2 * r()), 0.82 + 0.36 * r()); };
  const rang = (ax: number, ay: number, bx: number, by: number) => { const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / e));
    for (let q = 0; q < n; q++) { const t = (q + 0.5 + (r() - 0.5) * 0.5) / n, o = (r() - 0.5) * 0.3 * e; une(ax + (bx - ax) * t + (by - ay) / L * o, ay + (by - ay) * t - (bx - ax) / L * o); } };
  m.objet(cx, cy);
  if (Math.min(w, l) < MASSIF.etroit * e) { if (w > l) rang(x0, cy, x1, cy); else rang(cx, y0, cx, y1); return; }
  const b = e * 0.45; rang(x0 + b, y0 + b, x1 - b, y0 + b); rang(x1 - b, y0 + b, x1 - b, y1 - b); rang(x1 - b, y1 - b, x0 + b, y1 - b); rang(x0 + b, y1 - b, x0 + b, y0 + b);
  const p = e * MASSIF.dedans, g = e * 1.3, nx = Math.floor((w - 2 * g) / p) + 1, ny = Math.floor((l - 2 * g) / p) + 1;
  if (w > 2 * g && l > 2 * g) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    une(x0 + g + (nx > 1 ? (w - 2 * g) * i / (nx - 1) : (w - 2 * g) / 2) + (r() - 0.5) * 0.4 * p, y0 + g + (ny > 1 ? (l - 2 * g) * j / (ny - 1) : (l - 2 * g) / 2) + (r() - 0.5) * 0.4 * p, 1.06);
  // cœur opaque : tuile de feuillage sombre (elle prend la teinte de nuit des massifs), plus sombre vers le sol
  const c = e * MASSIF.retrait, z = h * MASSIF.coeur, t: V3 = [FEUILLE[0] * 0.5, FEUILLE[1] * 0.5, FEUILLE[2] * 0.5], cn: [number, number][] = [[x0 + c, y0 + c], [x1 - c, y0 + c], [x1 - c, y1 - c], [x0 + c, y1 - c]];
  for (let k = 0; k < 4; k++) { const a = cn[k], q = cn[(k + 1) % 4]; m.quad([a[0], 0, -a[1]], [q[0], 0, -q[1]], [q[0], z, -q[1]], [a[0], z, -a[1]], [0, V_FEU[0], 1, V_FEU[1]], t, 0.3, 0.9); }
  m.quad([cn[0][0], z, -cn[0][1]], [cn[1][0], z, -cn[1][1]], [cn[2][0], z, -cn[2][1]], [cn[3][0], z, -cn[3][1]], [0, V_FEU[0], 1, V_FEU[1]], t);
}
/** Images d'arbres des massifs lointains, remplie par `buildLointain` (`CARTE_N` nombres par image, de la plus proche de la
 *  place à la plus lointaine) et lue par `cartesMassifs` (`decor/arbres-loin.ts`), la pièce suivante de `scene.ts` ; vide sous `?feuilles=0`, où les houppiers pleins restent. */
export const CARTES_MASSIFS: number[] = [];
/** T322 : les platanes de la rue Royale vus de la place : un arbre tous les `pas` m environ dans chaque bande de `PLATANES_LOIN`,
 *  hauts et étroits (`h` : cime en m, `l` : part de la largeur d'un marronnier de même hauteur). `CARTE_N` nombres par image. */
export const PLATANES = { pas: 8.6, h: [15, 18.5], l: 1, ton: [0.72, 1] } as const;
export function platanesLoin(): number[] {
  const r = rng(322), out: number[] = [], e = (a: readonly number[]) => a[0] + (a[1] - a[0]) * r();
  for (const [x0, x1, y0, y1] of PLATANES_LOIN) { const nx = Math.max(1, Math.round((x1 - x0) / PLATANES.pas)), ny = Math.max(1, Math.round((y1 - y0) / PLATANES.pas));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      // des bosquets de la place, on ne voit que les rangs du dehors
      if (nx > 1 && ny > 1 && j > 1 && i !== (x0 < 0 ? nx - 1 : 0)) continue;
      const hs = e(PLATANES.h) / MASSIF.haut; out.push(x0 + (x1 - x0) * (i + 0.5 + (r() - 0.5) * 0.3) / nx, y0 + (y1 - y0) * (j + 0.5 + (r() - 0.5) * 0.4) / ny, hs, hs * PLATANES.l * (0.9 + 0.2 * r()), e(PLATANES.ton)); } }
  return out;
}
/** T192 : hors de la place, l'horizon peint suit la caméra. Ses anneaux de toits sont à 640 et 860 m de l'obélisque : du bout du
 *  jardin des Tuileries (x = 590) le premier se dressait à 50 m, en mur de façades. Le décalage est ce dont la caméra dépasse le
 *  rectangle de la place : nul sur la place (rien n'y change), continu au bord, et l'horizon ne glisse plus quand on marche dans
 *  une zone, comme un fond à l'infini. Le panorama n'écrit pas la profondeur : la ville en volumes reste dessinée devant. */
export function decalagePanorama(x: number, z: number, demiL: number, demiH: number): [number, number] {
  return [Math.sign(x) * Math.max(0, Math.abs(x) - demiL), Math.sign(z) * Math.max(0, Math.abs(z) - demiH)];
}
/** T442 : la grue du nord-ouest, qui suit la caméra comme tout l'horizon, se dressait juste au-dessus de l'horloge de la gare
 *  Saint-Lazare. Passé `GRUE_Y`, sa carte est repliée sur un point. T678 : 800 (rue Tronchet) laissait la grue à moins de 200 m dans l'axe
 *  du boulevard Malesherbes, vue de la place de la Madeleine. Le seuil est dans la rue Royale, avant le carrefour Saint-Honoré : ses murs
 *  cachent la carte entière d'un trottoir à l'autre (`t252.test.ts`), donc rien ne saute à l'écran. Sur la place (y ≤ 172) rien ne change. */
export const GRUE_Y = 280;
export function plierGrue(g: THREE.BufferGeometry, z: number): void {
  const q = g.userData.grue as { debut: number; sommets: number[]; cachee: boolean }, cacher = -z > GRUE_Y - (q.cachee ? 3 : 0);
  if (cacher === q.cachee) return;
  q.cachee = cacher; q.sommets.forEach((v, k) => g.index!.setX(q.debut + k, cacher ? q.sommets[0] : v)); g.index!.needsUpdate = true;
}
function suivrePanorama(o: THREE.Object3D, x: number, z: number): void {
  const [dx, dz] = decalagePanorama(x, z, PLACE.halfW, PLACE.halfH);
  if (dx === o.position.x && dz === o.position.z) return;
  o.position.set(dx, 0, dz); o.updateMatrix(); o.matrixWorld.copy(o.matrix);
}
/** T192 : fin (x) de ce que la zone du jardin des Tuileries redessine ; les images de ses massifs, à part (`tuileries-massifs`). */
export const JARDIN_ZONE = 600;
export const MASSIFS_JARDIN: number[] = [];
/** T495 : images des arbres de la fin du jardin et du Carrousel (x > `JARDIN_ZONE`), à part (`louvre-massifs`) : les lieux de l'est les remplacent. */
export const MASSIFS_LOUVRE: number[] = [];
/** T495 : x de la caméra au-delà duquel le Louvre lointain est dessiné avec ses baies et ses plates-bandes ; marge du retour (m). */
export const LOUVRE_PRES = { x: 200, marge: 6 } as const;
/** T495 : la rue de Rivoli au relevé (y) : trottoir du jardin, chaussée (piste cyclable, séparateur, voies), galerie, façades du nord. */
export const RIVOLI = { grille: 168.5, sud: 171, separe: 181.2, nord: 187.4, facade: 188.4 } as const;
/** T490 : bord ouest (x) de la zone des Champs-Élysées ; les images des massifs qu'elle remplace (`champs-massifs`). */
export const CHAMPS_ZONE = -606, MASSIFS_CHAMPS: number[] = [];
/** T618 : images des massifs à l'ouest de `CHAMPS_ZONE`, dans le cadre du lieu `rondpoint`, qui les remplace (`rondpoint-massifs`). */
export const MASSIFS_ROND_POINT: number[] = [];
/** T283 : les premières images de `MASSIFS_JARDIN` sont celles des terrasses (rangs le long de la place, terrasses de l'ouest, Bord
 *  de l'Eau) : la zone du jardin les garde (`garde` du maillage), elle ne redessine pas ces arbres. Boîtes : `GARDE_PLACE` et
 *  `GARDE_QUAI` de tools/map/zones_tuileries.py. */
export const MASSIFS_TERRASSES = { n: 0 };
/** Massif d'arbres : un houppier par arbre (par bouquet d'arbres au loin : le pas croît avec la distance à la place), semés en
 *  quinconce irrégulière, silhouette festonnée et bouts arrondis ; dessous, un sous-bois sombre en retrait. */
export function massif(m: Maille, r: () => number, x0: number, y0: number, x1: number, y1: number, h: number, cartes: number[] | null = null): void {
  if (cartes) { massifCartes(m, r, x0, y0, x1, y1, h, cartes); return; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = Math.hypot(cx, cy), pas = Math.min(27, Math.max(10, d / 16)), pans = d < 300 ? 5 : 4;
  const nx = Math.max(1, Math.round((x1 - x0) / pas)), ny = Math.max(1, Math.round((y1 - y0) / pas)), dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, R = Math.max(Math.min(dx, dy), pas * 0.8);
  m.objet(cx, cy);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const bord = i === 0 || j === 0 || i === nx - 1 || j === ny - 1;
    houppier(m, r, x0 + (i + 0.5 + (r() - 0.5) * 0.5 + (j % 2 ? 0.2 : -0.2) * (nx > 1 ? 1 : 0)) * dx, y0 + (j + 0.5 + (r() - 0.5) * 0.5) * dy, R * (0.62 + 0.2 * r()), h * (0.8 + 0.34 * r()), bord ? (d < 200 ? 2 : 1) : 0, pans); }
  const e = Math.min(dx, dy) * 0.32, SOUS: V3 = [0.06, 0.08, 0.04], cn: [number, number][] = [[x0 + e, y0 + e], [x1 - e, y0 + e], [x1 - e, y1 - e], [x0 + e, y1 - e]];
  for (let k = 0; k < 4; k++) { const a = cn[k], b = cn[(k + 1) % 4]; m.quad([a[0], 0, -a[1]], [b[0], 0, -b[1]], [b[0], 4.2, -b[1]], [a[0], 4.2, -a[1]], BLANC, SOUS, 1.5, 0.7); }
  m.quad([cn[0][0], 4.2, -cn[0][1]], [cn[1][0], 4.2, -cn[1][1]], [cn[2][0], 4.2, -cn[2][1]], [cn[3][0], 4.2, -cn[3][1]], BLANC, [0.1, 0.14, 0.06]);
}
/** Sol (rue, quai, allée, pelouse) un peu au-dessus du sol lointain, en dalles d'au plus 120 m (chacune se range dans son secteur) ;
 *  `hx0` : hauteur du bord x0 s'il monte. */
export function sol(m: Maille, x0: number, y0: number, x1: number, y1: number, t: V3, h = 0.06, hx0 = h): void {
  const nx = Math.ceil((x1 - x0) / 120), ny = Math.ceil((y1 - y0) / 120);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const xa = x0 + (x1 - x0) * i / nx, xb = x0 + (x1 - x0) * (i + 1) / nx, ya = y0 + (y1 - y0) * j / ny, yb = y0 + (y1 - y0) * (j + 1) / ny, ha = hx0 + (h - hx0) * i / nx, hb = hx0 + (h - hx0) * (i + 1) / nx;
    m.objet((xa + xb) / 2, (ya + yb) / 2, true); m.quad([xa, ha, -ya], [xb, hb, -ya], [xb, hb, -yb], [xa, ha, -yb], SOL_UV, t); }
}
/** T320 (B609) — pelouse lointaine du jardin, vue du bout est de la zone : c'était un rectangle vert uni. Bandes de tonte le long de
 *  x (3,2 m : deux des bandes de 1,6 m de la feuille de sol du paquet, qu'elles prolongent), lisière à mi-teinte entre l'herbe et le
 *  sable, et plate-bande étroite (0,9 m, 0,3 m de haut) à 1,3 m du bord : du feuillage sombre où percent, par tronçons de `pas` m, des
 *  tons de fleurs éteints (un quart à deux cinquièmes de la teinte ; en aplats francs elle se lisait comme un damier) (à partir de `xf` sur les
 *  grands côtés : avant, les fleurs sont celles du paquet). Sans texture ni tirage : rien d'autre ne bouge dans le lointain. */
const FLEURS: V3[] = [[0.5, 0.2, 0.26], [0.62, 0.6, 0.5], [0.6, 0.46, 0.1], [0.36, 0.2, 0.42], [0.52, 0.13, 0.08]], VERT_MASSIF: V3 = [0.11, 0.2, 0.055];
function pelouse(m: Maille, x0: number, y0: number, x1: number, y1: number, t: V3, sable: V3, pas: number, xf: number): void {
  m.objet((x0 + x1) / 2, (y0 + y1) / 2, true);
  const h = 0.09, n = Math.round((y1 - y0) / 3.2), mi: V3 = [(t[0] + sable[0]) / 2, (t[1] + sable[1]) / 2, (t[2] + sable[2]) / 2];
  m.quad([x0 - 0.6, 0.075, -(y0 - 0.6)], [x1 + 0.6, 0.075, -(y0 - 0.6)], [x1 + 0.6, 0.075, -(y1 + 0.6)], [x0 - 0.6, 0.075, -(y1 + 0.6)], SOL_UV, mi);
  for (let i = 0; i < n; i++) { const ya = y0 + (y1 - y0) * i / n, yb = y0 + (y1 - y0) * (i + 1) / n, f = i % 2 ? 1.14 : 0.9;
    m.quad([x0, h, -ya], [x1, h, -ya], [x1, h, -yb], [x0, h, -yb], SOL_UV, [t[0] * f, t[1] * f, t[2] * f]); }
  const teinte = (k: number): V3 => { if (k % 11 > 7) return VERT_MASSIF; const c = FLEURS[k % 5], a = 0.2 + 0.1 * (k % 3); return [VERT_MASSIF[0] + (c[0] - VERT_MASSIF[0]) * a, VERT_MASSIF[1] + (c[1] - VERT_MASSIF[1]) * a, VERT_MASSIF[2] + (c[2] - VERT_MASSIF[2]) * a]; };
  const dos = (ax: number, ay: number, bx: number, by: number, graine: number): void => {
    const L = Math.hypot(bx - ax, by - ay), nb = Math.max(1, Math.round(L / pas)), dx = (bx - ax) / L, dy = (by - ay) / L, w = 0.45, z = 0.3;
    for (let i = 0; i < nb; i++) { const px = ax + dx * L * i / nb, py = ay + dy * L * i / nb, qx = ax + dx * L * (i + 1) / nb, qy = ay + dy * L * (i + 1) / nb;
      m.quad([px + dy * w, h, -(py - dx * w)], [qx + dy * w, h, -(qy - dx * w)], [qx, z, -qy], [px, z, -py], SOL_UV, teinte(i * 7 + graine * 13));
      m.quad([qx - dy * w, h, -(qy + dx * w)], [px - dy * w, h, -(py + dx * w)], [px, z, -py], [qx, z, -qy], SOL_UV, teinte(i * 5 + graine * 7 + 3)); } };
  const e = 1.3; m.objet((x0 + x1) / 2, (y0 + y1) / 2, true, true);
  dos(xf, y0 + e, x1 - e, y0 + e, 0); dos(xf, y1 - e, x1 - e, y1 - e, 1); dos(x1 - e, y0 + e, x1 - e, y1 - e, 3);
  if (xf <= x0 + e) dos(x0 + e, y0 + e, x0 + e, y1 - e, 4);
}
export function disque(m: Maille, x: number, y: number, rad: number, t: V3, h: number, n = 8, rot = 0): void {
  m.objet(x, y, true);
  for (let k = 0; k < n; k++) { const a0 = rot + k / n * Math.PI * 2, a1 = rot + (k + 1) / n * Math.PI * 2; m.tri([x, h, -y], [x + Math.cos(a0) * rad, h, -(y + Math.sin(a0) * rad)], [x + Math.cos(a1) * rad, h, -(y + Math.sin(a1) * rad)], t); }
}
/** Façade sud de la Madeleine, vue de la place entre les palais (T322 ; avant, une dalle grise : fûts presque aussi sombres que le
 *  fond). À 400 m une colonne fait trois pixels : ce qui se lit est l'alternance des fûts clairs au soleil et des
 *  entrecolonnements noirs, l'ombre sous la corniche, le tympan en retrait sous ses rampants et les bandes du perron. Deux
 *  faces ne sont jamais à moins de 0,25 m l'une de l'autre (à cette distance, le tampon de profondeur ne sépare pas mieux). Tout se tient juste en dedans
 *  de l'église de la zone, qui l'enveloppe quand la rue ouvre, aux mêmes tons vus de la porte ; ni dos ni colonnade de flanc au-delà de la troisième colonne : la place ne les voit jamais. */
export function madeleine(m: Maille): void {
  const { y: cy, w, d, socle: so, col, nf, nc, rayon, ent, fronton, debord, cella, marches: [m0, m1, m2, m3], mx, px, pierre, fond } = MADELEINE;
  const hw = w / 2, ys = cy - d / 2, he = so + col, ht = he + ent, hf = ht + fronton, e = 1.7, k = (q: number, t: V3 = pierre): V3 => [t[0] * q, t[1] * q, t[2] * q];
  // face tournée vers la place ; pan incliné ou plat de (y0, h0) à (y1, h1)
  const face = (x0: number, x1: number, y: number, h0: number, h1: number, t: V3, kb = 1, kt = 1) => m.quad([x0, h0, -y], [x1, h0, -y], [x1, h1, -y], [x0, h1, -y], BLANC, t, kb, kt);
  const pan = (x0: number, x1: number, y0: number, h0: number, y1: number, h1: number, t: V3) => m.quad([x0, h0, -y0], [x1, h0, -y0], [x1, h1, -y1], [x0, h1, -y1], BLANC, t);
  boite(m, 0, cy, w + debord, d + debord, 0, 0, so, pierre, k(0.9), 0.8);
  // perron : deux volées en bandes (contremarches à l'ombre, girons au soleil) sous le creux des marches de la zone, palier, deux massifs
  m.objet(0, m0);
  for (const [ya, yb, z] of [[m0, m1, 0], [m2, m3, so / 2]]) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, c = so / 2;
    pan(-mx, mx, ya + (yb - ya) * a, z + c * a - 0.2, ya + (yb - ya) * b, z + c * b - 0.2, k(i % 2 ? 0.86 : 0.5)); }
  pan(-mx, mx, m1, so / 2 - 0.2, m2, so / 2 - 0.2, k(0.86));
  for (const s of [-1, 1]) { const xa = s < 0 ? 0.06 - px : mx, xb = s < 0 ? -mx : px - 0.06; face(xa, xb, m0 + 0.06, 0, so - 0.05, pierre, 0.8, 1); pan(xa, xb, m0 + 0.06, so - 0.05, m3, so - 0.05, k(0.9)); }
  // cella dans l'ombre du porche, sa porte de bronze et son linteau
  boite(m, 0, cy + cella[0], cella[1], cella[2], 0, so, he, fond);
  { const yc = cy + cella[0] - cella[2] / 2 - 0.4; m.objet(0, yc); face(-2.9, 2.9, yc, so, so + 11.8, [fond[0] * 1.15, fond[1] * 1.6, fond[2] * 1.35]); face(-3.6, 3.6, yc, so + 11.9, so + 12.5, k(0.4)); }
  // colonnes : demi-fût de cinq pans vers la place (ni base ni chapiteau, qui dépasseraient de ceux de la zone) ; trois par flanc
  const colonne = (x: number, y: number) => { m.objet(x, y);
    for (let q = 0; q < 5; q++) { const a0 = Math.PI * (1 + q / 5), a1 = Math.PI * (1 + (q + 1) / 5); m.quad([x + Math.cos(a0) * rayon, so, -(y + Math.sin(a0) * rayon)], [x + Math.cos(a1) * rayon, so, -(y + Math.sin(a1) * rayon)], [x + Math.cos(a1) * rayon, he, -(y + Math.sin(a1) * rayon)], [x + Math.cos(a0) * rayon, he, -(y + Math.sin(a0) * rayon)], BLANC, pierre, 1.05, 0.9); } };
  for (let q = 0; q < nf; q++) colonne(-hw + e + q * (w - 2 * e) / (nf - 1), ys + e);
  for (let q = 1; q <= 3; q++) for (const s of [-1, 1]) colonne(s * (hw - e), ys + e + q * (d - 2 * e) / (nc + 1));
  // entablement : architrave, frise sculptée plus sombre, larmier dans l'ombre (empilés dans un même plan), corniche claire
  boite(m, 0, cy, w, d - 0.6, 0, he, ht, k(0.96), TOIT_GRIS); m.objet(0, ys);
  face(-hw, hw, ys, he, he + 1.2, k(0.96)); face(-hw, hw, ys, he + 1.2, he + 2.1, k(0.8)); face(-hw, hw, ys, he + 2.1, he + 2.6, k(0.42)); boite(m, 0, cy, w + debord, d + debord, 0, he + 2.6, ht - 0.03, k(1.08), TOIT_GRIS);
  // fronton : tympan en retrait, à l'ombre de ses rampants, un groupe de figures claires qui s'abaisse vers les angles, rampants
  m.objet(0, ys); m.tri([-hw, ht, -(ys + 0.7)], [hw, ht, -(ys + 0.7)], [0, hf, -(ys + 0.7)], k(0.6));
  for (let q = -6; q <= 6; q++) { const x = q * 2.6 + (q % 2) * 0.4, h = (1 - Math.abs(x) / hw) * fronton * (0.6 + 0.16 * Math.sin(q * 2.7)), l = 0.75 + 0.3 * Math.sin(q * 1.9); if (h > 0.5) face(x - l, x + l, ys + 0.35, ht, ht + h, k(0.9), 0.75, 1.05); }
  for (const s of [-1, 1]) { const a: V3 = [s * hw, ht, -ys], b: V3 = [0, hf, -ys], c: V3 = [0, hf - 1.25, -ys], f: V3 = [s * (hw - 3.2), ht, -ys]; if (s < 0) m.quad(a, f, c, b, BLANC, k(1.08)); else m.quad(f, a, b, c, BLANC, k(1.08)); }
  const yn = cy + d / 2; m.quad([hw, ht, -ys], [hw, ht, -yn], [0, hf, -yn], [0, hf, -ys], BLANC, TOIT_GRIS); m.quad([-hw, ht, -yn], [-hw, ht, -ys], [0, hf, -ys], [0, hf, -yn], BLANC, TOIT_GRIS);
}

/** Palais à colonnes de la rive gauche (T84), vu de 240 m et plus : ce qui compte est la silhouette et le clair-obscur. Depuis T788
 *  (B1240) il a la place, la taille et le ton de celui du lieu `bourbon` (`tools/lieux/commun/bourbon_portique.py`), qui le remplace
 *  à l'ouverture sans saut. Sa façade regarde le nord (repère local : x vers l'ouest, y < 0 vers la place). Emmarchement de six
 *  marches entre deux massifs, douze colonnes à six pans sous un tailloir, détachées d'un mur de fond dans l'ombre (sans lumière
 *  d'appoint), frise assombrie sous la corniche, fronton à rampants saillants et relief, toit à deux pentes, drapeau au faîte ;
 *  de part et d'autre un mur nu, un pavillon bas à l'ouest. */
export const PALAIS_RIVE = { x: [-19.9, 21.5], y: [-416, -401.4], sol: 4.6, archi: 18.1, frise: 19, egout: 20.6, faite: 27.4, fond: -406.1, axe: -402.1, marches: [-400.9, -389.9], colonnes: [-18.75, 3.564] } as const;
function palaisRive(m: Maille): void {
  const Q = PALAIS_RIVE, [x0, x1] = Q.x, w = x1 - x0, d = Q.y[1] - Q.y[0], cx = (x0 + x1) / 2, cy = (Q.y[0] + Q.y[1]) / 2, P = repere(cx, cy, Math.PI);
  const hw = w / 2, hd = d / 2, hs = Q.sol, he = Q.archi, ht = Q.egout, hf = Q.faite, ep = 1, bx = hw + 0.75, k = (q: number, t: V3 = RIVE): V3 => [t[0] * q, t[1] * q, t[2] * q], ly = (y: number) => cy - y;
  // face verticale tournée vers la place, de x0 à x1 ; dessus horizontal
  const vq = (x0: number, x1: number, ly: number, h0: number, h1: number, t: V3, kb = 1, kt = 1) => m.quad(P(x0, ly, h0), P(x1, ly, h0), P(x1, ly, h1), P(x0, ly, h1), BLANC, t, kb, kt);
  const hq = (x0: number, x1: number, y0: number, y1: number, h: number, t: V3) => m.quad(P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h), BLANC, t);
  boite(m, cx, cy, w, d, Math.PI, 0, hs, k(0.6), k(0.6));
  const NM = 6, av = ly(Q.marches[0]), g = (Q.marches[0] - Q.marches[1]) / NM; m.objet(cx, cy);
  for (let i = 0; i < NM; i++) { const h1 = hs - i * hs / NM, h0 = h1 - hs / NM, y = av - i * g;
    vq(-hw + 1.5, hw - 1.5, y, h0, h1, k(0.42)); if (i + 1 < NM) hq(-hw + 1.5, hw - 1.5, y - g, y, h0, k(0.7)); }
  for (const x of [x0 + 0.5, x1 - 0.65]) boite(m, x, (Q.marches[0] + Q.marches[1]) / 2, 2, 11, 0, 0, hs, k(0.8), k(0.8), 0.85);
  // mur de fond à l'ombre derrière les colonnes : plus sombre vers le plafond, sans lumière d'appoint
  const ap = m.appoint, yf = ly(Q.fond); m.appoint = null; m.objet(cx, cy);
  vq(-hw + 1, hw - 1, yf, hs, he, RIVE_OMBRE, 1.25, 0.7);
  for (const s of [-1, 1]) m.quad(P(s * (hw - 1), -s * hd, hs), P(s * (hw - 1), s * hd, hs), P(s * (hw - 1), s * hd, he), P(s * (hw - 1), -s * hd, he), BLANC, RIVE_OMBRE);
  for (let q = 1; q < 10; q += 2) { const x = cx - Q.colonnes[0] - (q + 0.5) * Q.colonnes[1]; vq(x - 1, x + 1, yf - 0.3, hs, hs + 6, [0.03, 0.06, 0.07]); }
  m.appoint = ap;
  for (let c = 0; c < 12; c++) { const x = Q.colonnes[0] + c * Q.colonnes[1], t = k(1.05 + 0.1 * Math.sin(c * 2.3));
    futRive(m, x, Q.axe, 0.75, hs, he - 1.3, t); boite(m, x, Q.axe, 1.9, 1.4, Math.PI, he - 1.3, he, k(0.8)); }
  boite(m, cx, cy, w, d, Math.PI, he, ht - 0.7, k(0.62)); boite(m, cx, cy, w + 1.5, d + 1.5, Math.PI, ht - 0.7, ht, k(0.72), TOIT_GRIS);
  m.objet(cx, cy); vq(-hw, hw, -hd - 0.3, Q.frise + 0.2, ht - 0.7, k(0.4), 1.4, 1);
  // fronton : tympan en retrait, relief (un groupe central, deux ailes qui s'abaissent), rampants saillants
  m.tri(P(-hw, -hd + 0.6, ht), P(hw, -hd + 0.6, ht), P(0, -hd + 0.6, hf - ep), k(0.45));
  const yr = -hd + 0.3, b = ht + 0.2;
  for (let q = -6; q <= 6; q++) { const x = q * 2.3, h = (1 - Math.abs(x) / hw) * (hf - ht - ep) * (0.72 + 0.12 * Math.sin(q * 2.7)), l = 0.7 + 0.25 * Math.sin(q * 1.9); vq(x - l, x + l, yr, b, b + h, k(0.75), 0.75, 1.1); }
  const xi = bx - ep * bx / (hf - ht), ya = -hd - 0.75;
  m.quad(P(-bx, ya, ht), P(-xi, ya, ht), P(0, ya, hf - ep), P(0, ya, hf), BLANC, k(0.6)); m.quad(P(xi, ya, ht), P(bx, ya, ht), P(0, ya, hf), P(0, ya, hf - ep), BLANC, k(0.6));
  m.quad(P(bx, ya, ht), P(bx, hd, ht), P(0, hd, hf), P(0, ya, hf), BLANC, TOIT_GRIS); m.quad(P(-bx, hd, ht), P(-bx, ya, ht), P(0, ya, hf), P(0, hd, hf), BLANC, TOIT_GRIS);
  // murs nus de part et d'autre (bandeau, corniche, un bas-relief), pavillon bas à l'ouest
  for (const [a, e] of [[x1, 38], [-42, x0]]) { const c = (a + e) / 2, y = -415, L = ly(y + 0.5);
    boite(m, c, y, e - a, 1, Math.PI, 0, 19.6, RIVE, RIVE, 0.85); m.objet(c, y);
    vq(cx - e, cx - a, L - 0.4, 18.6, 19.6, k(1.05)); vq(cx - e, cx - a, L - 0.3, 4.4, 5, k(0.75)); vq(cx - c - 3, cx - c + 3, L - 0.3, 9, 11, k(0.6)); }
  boite(m, -43.3, -398.5, 10.4, 35, 0, 0, 6.8, k(0.9), TOIT_GRIS, 0.8);
  // drapeau, hampe au faîte
  m.objet(cx, cy); vq(-0.12, 0.12, ya + 0.5, hf - 0.2, hf + 7, k(0.5));
  ([[0.05, 0.09, 0.32], [0.85, 0.85, 0.85], [0.6, 0.05, 0.07]] as V3[]).forEach((t, q) => vq(-1.2 - q * 1.05, -0.15 - q * 1.05, ya + 0.5, hf + 4.2, hf + 6.4, t));
}
/** T788 (B1240) — à l'ouest du palais, la rive du relevé : le quai y part en biais. Corps bas en retrait [x, y, façade, profondeur,
 *  hauteur, en biais ou non], là où un îlot bordait le fleuve ; à l'est, le corps qui s'éloigne derrière le mur. Les platanes, de bout en bout. */
export const RIVE_OUEST = { biais: 0.28, corps: [[-92, -452, 58, 14, 12.5, 1], [-171, -473, 66, 18, 18, 1], [-238, -506, 60, 10, 15, 1], [-285, -485, 22, 66, 18.5, 0], [50, -466, 20, 98, 9.5, 0]],
  arbres: [[-73, -374], [-208, -430]] } as const;
export const RIVE: V3 = [0.43, 0.405, 0.37], RIVE_OMBRE: V3 = [0.64, 0.585, 0.52];
/** Fût à six pans dont un regarde la place, un l'ouest (au soleil) : trois tons du plus clair au plus sombre, plus sombre sous le tailloir. */
function futRive(m: Maille, x: number, y: number, r: number, h0: number, h1: number, t: V3): void {
  m.objet(x, y);
  for (let q = 0; q < 6; q++) { const a0 = q / 6 * Math.PI * 2, a1 = (q + 1) / 6 * Math.PI * 2, x0 = x + Math.cos(a0) * r, y0 = y + Math.sin(a0) * r, x1 = x + Math.cos(a1) * r, y1 = y + Math.sin(a1) * r;
    m.quad([x0, h0, -y0], [x1, h0, -y1], [x1, h1, -y1], [x0, h1, -y0], BLANC, t, 1, 0.74); }
}

// ---------- Panorama peint : 1024 × 1024 ; en haut les monuments lointains, en bas deux bandes de toits ----------
// cases [x, y, largeur, hauteur] en pixels
const CASE = { tour: [0, 0, 192, 512], grue: [192, 0, 256, 256], dome: [448, 0, 256, 256], arc: [704, 0, 128, 128], barre: [832, 0, 64, 256], butte: [192, 256, 320, 128], fleches: [512, 256, 128, 256], coupole: [640, 256, 192, 256], blanc: [904, 8, 112, 112], feux: [832, 256, 96, 256] } as const;
function bandeToits(g: G, top: number, metres: number, k: number, seed: number, mix: Mix): void {
  const Y0 = top + 256, px = 256 / metres, r = rng(seed);
  g.save(); g.beginPath(); g.rect(0, top, 1024, 256); g.clip();
  for (const [kk, hmin, hvar] of [[Math.min(0.92, k + 0.14), 25, 9], [k, 17, 7]] as const) {
    for (let x = -10; x < 1024;) {
      const bw = (11 + r() * 24) * px, hgt = hmin + r() * hvar, yt = Y0 - hgt * px, pierre = [0xe0d6c2, 0xd4cbb8, 0xe6ddcb, 0xcfc7b6][Math.floor(r() * 4)];
      g.fillStyle = mix(pierre, kk); g.fillRect(x, yt, bw + 1, hgt * px);
      g.fillStyle = mix(0xa89c88, kk, 0.55); g.fillRect(x + bw * 0.8, yt, bw * 0.2 + 1, hgt * px);                              // retour dans l'ombre
      g.fillStyle = mix(0x5c6672, kk + 0.06);
      for (let f = 1; f * 3.1 + 2.4 < hgt; f++) for (let wx = x + 1.3 * px; wx < x + bw - 1.6 * px; wx += 2.7 * px) g.fillRect(wx, Y0 - (f * 3.1 + 2.2) * px, 1.05 * px, 1.8 * px);
      g.fillStyle = mix(0x55504a, kk, 0.5); g.fillRect(x, Y0 - 9.1 * px, bw, 1); g.fillRect(x, yt + 2.9 * px, bw, 1);            // balcons filants
      g.fillStyle = mix(0x8894a2, kk); g.beginPath(); g.moveTo(x, yt); g.lineTo(x + 1.2 * px, yt - 3.9 * px); g.lineTo(x + bw - 1.2 * px, yt - 3.9 * px); g.lineTo(x + bw + 1, yt); g.fill();   // mansarde de zinc
      g.fillStyle = mix(0xbcc6cf, kk); g.fillRect(x + 1.2 * px, yt - 3.9 * px, bw - 2.4 * px, 1);
      g.fillStyle = mix(0xdacdb0, kk); for (let wx = x + 2 * px; wx < x + bw - 2.5 * px; wx += 3 * px) g.fillRect(wx, yt - 2.6 * px, 1.1 * px, 2 * px);                                       // lucarnes
      for (let c = 0; c < bw / (9 * px); c++) { const sx = x + 1.5 * px + r() * Math.max(1, bw - 5 * px), sw = (1.4 + r() * 1.6) * px, st = yt - (5 + r() * 1.3) * px;
        g.fillStyle = mix(0xc4b396, kk); g.fillRect(sx, st, sw, yt - 2.5 * px - st); g.fillStyle = mix(0xb4653e, kk); g.fillRect(sx, st - 0.7 * px, sw, Math.max(1, 0.7 * px)); }                // souches et mitrons
      x += bw + (kk > k && r() < 0.12 ? (4 + r() * 12) * px : 0);
    }
  }
  const fd = g.createLinearGradient(0, Y0 - 13 * px, 0, Y0 - 1); fd.addColorStop(0, mix(0, 1, 0)); fd.addColorStop(1, mix(0, 1));   // pied fondu dans la brume
  g.fillStyle = fd; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, Y0 - 13 * px, 1024, 13 * px + 1); g.restore();
}
function panoramaTexture(haze: number): THREE.CanvasTexture {
  const hz = [haze >> 16 & 255, haze >> 8 & 255, haze & 255];
  const mix: Mix = (hex, k, a = 1) => { const c = [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((v, i) => Math.round(v + (hz[i] - v) * k)); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  return canvasTex(1024, 1024, (g) => {
    g.clearRect(0, 0, 1024, 1024);
    const dans = (c: readonly number[], f: (w: number, h: number) => void) => { g.save(); g.translate(c[0] + 3, c[1] + 3); g.beginPath(); g.rect(0, 0, c[2] - 6, c[3] - 6); g.clip(); f(c[2] - 6, c[3] - 6); g.restore(); };
    g.fillStyle = '#fff'; g.fillRect(...CASE.blanc);
    // T252 — tour métallique à contre-jour (2,1 km). Son profil réel ([hauteur, demi-largeur] en mètres, `TOUR.profil`) : pieds
    // courbes, trois plates-formes en léger débord, campanile et antenne ; arche entre les pieds et jour entre les piliers du
    // premier au deuxième étage. Brun-gris (elle était d'un gris pâle voilé à 52 % : une pointe blanche sur le ciel), plus
    // voilé vers le pied, où l'air est plus épais ; le treillis n'est qu'un léger ajour.
    dans(CASE.tour, (w, h) => {
      const cx = w / 2, X = (m: number) => m * (w / 2 - 2) / TOUR.profil[0][1], Y = (m: number) => h * (1 - m / TOUR.haut), P = TOUR.profil;
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, mix(TOUR.brun, TOUR.voile[0])); gr.addColorStop(0.62, mix(TOUR.brun, TOUR.voile[1])); gr.addColorStop(1, mix(TOUR.brun, TOUR.voile[2]));
      g.fillStyle = gr; g.beginPath(); g.moveTo(cx - X(P[0][1]), Y(P[0][0]));
      for (const [m, l] of P) g.lineTo(cx - X(l), Y(m));
      for (let k = P.length - 1; k >= 0; k--) g.lineTo(cx + X(P[k][1]), Y(P[k][0]));
      g.closePath(); g.fill();
      for (const [m, l, e] of TOUR.etages) g.fillRect(cx - X(l), Y(m + e), 2 * X(l), Y(m) - Y(m + e));
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = 'rgba(0,0,0,0.94)'; g.beginPath(); g.ellipse(cx, h, X(37.5), h - Y(39), 0, Math.PI, 2 * Math.PI); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.8)'; g.beginPath(); g.moveTo(cx - X(15), Y(66)); g.lineTo(cx + X(15), Y(66)); g.lineTo(cx + X(5.5), Y(111)); g.lineTo(cx - X(5.5), Y(111)); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1.2;
      for (let y = h * 0.1; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 9); g.moveTo(0, y + 9); g.lineTo(w, y); g.stroke(); }
    });
    // T252 — ses lumières (nuit et Noël seulement : dernière carte du panorama, hors de la plage dessinée le jour) : points
    // chauds le long des pieds et des piliers, plates-formes, phare du sommet ; la même mise en page à demi-taille
    dans(CASE.feux, (w, h) => {
      const cx = w / 2, X = (m: number) => m * (w / 2 - 2) / TOUR.profil[0][1], Y = (m: number) => h * (1 - m / TOUR.haut);
      const point = (x: number, y: number, r: number, a: number) => { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      for (const [m, l] of TOUR.profil) if (m > 5 && m < 270 && m % 20 < 11) for (const sx of [-1, 1]) point(cx + sx * X(l * 0.86), Y(m), 2.2, 0.8);
      for (const [m, l, e] of TOUR.etages) { g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(cx - X(l), Y(m + e), 2 * X(l), Math.max(2, Y(m) - Y(m + e))); }
      point(cx, Y(302), 3.2, 1);
    });
    // Grue à tour (chantiers de 2026) : mât en treillis, flèche, contre-flèche et lest, cabine, câble et crochet
    dans(CASE.grue, () => {
      const ox = 70, top = 46; g.strokeStyle = g.fillStyle = mix(0x6a7482, 0.35, 0.95);
      g.lineWidth = 1.6; g.strokeRect(ox - 5, top, 10, 256 - top);
      g.lineWidth = 0.8; for (let y = top; y < 256; y += 10) { g.beginPath(); g.moveTo(ox - 5, y); g.lineTo(ox + 5, y + 10); g.moveTo(ox + 5, y); g.lineTo(ox - 5, y + 10); g.stroke(); }
      g.lineWidth = 1.4; g.beginPath(); g.moveTo(ox - 48, top); g.lineTo(ox + 170, top); g.moveTo(ox - 48, top + 7); g.lineTo(ox + 170, top + 5); g.stroke();
      g.lineWidth = 0.7; for (let x = ox - 46; x < ox + 168; x += 8) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + 4, top + 6); g.lineTo(x + 8, top); g.stroke(); }
      g.lineWidth = 1; g.beginPath(); g.moveTo(ox, top - 22); g.lineTo(ox + 120, top); g.moveTo(ox, top - 22); g.lineTo(ox - 44, top); g.stroke();
      g.fillRect(ox - 3, top - 22, 6, 22); g.fillRect(ox - 46, top + 6, 18, 12); g.fillRect(ox + 4, top + 6, 9, 9);
      g.lineWidth = 0.7; g.beginPath(); g.moveTo(ox + 96, top + 6); g.lineTo(ox + 96, top + 90); g.stroke(); g.fillRect(ox + 93, top + 90, 6, 5);
    });
    // Dôme des Invalides (1,3 km) : `decor/notables-loin.ts` (T558)
    dans(CASE.dome, (w, h) => peindreDome(g, w, h, mix));
    // Arc au bout de l'avenue (2,1 km), à contre-jour dans la brume claire
    dans(CASE.arc, (w, h) => {
      g.fillStyle = mix(0xc4b196, 0.48); g.fillRect(w * 0.06, h * 0.1, w * 0.88, h * 0.9); g.fillStyle = mix(0x9c8d7a, 0.48); g.fillRect(w * 0.06, h * 0.1, w * 0.88, h * 0.07); g.fillRect(w * 0.06, h * 0.3, w * 0.88, h * 0.03);
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(w * 0.33, h); g.lineTo(w * 0.33, h * 0.56); g.arc(w / 2, h * 0.56, w * 0.17, Math.PI, 0); g.lineTo(w * 0.67, h); g.fill();
    });
    // Tour de bureaux sombre (2,6 km)
    dans(CASE.barre, (w, h) => { g.fillStyle = mix(0x4a4f5a, 0.7); g.fillRect(w * 0.14, h * 0.03, w * 0.72, h); g.fillStyle = mix(0x6f7a88, 0.7); g.fillRect(w * 0.62, h * 0.03, w * 0.24, h); g.fillStyle = mix(0x3c4048, 0.7); g.fillRect(w * 0.14, h * 0.03, w * 0.72, h * 0.02); });
    // Butte au nord (2,8 km) : pentes couvertes de toits, basilique blanche à dômes, éclairée par le sud-ouest
    dans(CASE.butte, (w, h) => {
      const r = rng(9); g.fillStyle = mix(0xbfb7a6, 0.72); g.beginPath(); g.moveTo(0, h); g.bezierCurveTo(w * 0.25, h * 0.8, w * 0.35, h * 0.46, w * 0.52, h * 0.44); g.bezierCurveTo(w * 0.7, h * 0.46, w * 0.8, h * 0.8, w, h); g.fill(); g.save(); g.clip();
      g.fillStyle = mix(0x8a8f96, 0.72); for (let i = 0; i < 150; i++) g.fillRect(r() * w, h * (0.5 + r() * 0.5), 3 + r() * 5, 1.5); g.restore();
      g.fillStyle = mix(0xf4efe4, 0.6); const cx = w * 0.52, by = h * 0.45; g.fillRect(cx - 20, by - 16, 40, 18);
      for (const [dx, rr, hh] of [[0, 9, 30], [-15, 4.5, 15], [15, 4.5, 15]]) { g.fillRect(cx + dx - rr, by - hh, rr * 2, hh); g.beginPath(); g.ellipse(cx + dx, by - hh, rr, rr * 1.7, 0, Math.PI, 0); g.fill(); }
      g.fillRect(cx + 26, by - 34, 6, 36); g.beginPath(); g.moveTo(cx + 26, by - 34); g.lineTo(cx + 29, by - 44); g.lineTo(cx + 32, by - 34); g.fill();
    });
    // Deux flèches jumelles sur une nef (0,8 km) et une coupole d'ardoise sur tambour à lanternon (1,2 km)
    dans(CASE.fleches, (w, h) => { g.fillStyle = mix(0xcfc4ae, 0.5); g.fillRect(w * 0.2, h * 0.64, w * 0.6, h * 0.36);
      for (const cx of [w * 0.34, w * 0.66]) { g.fillStyle = mix(0xcfc4ae, 0.5); g.fillRect(cx - w * 0.075, h * 0.42, w * 0.15, h * 0.58); g.fillStyle = mix(0x6f7b88, 0.5); g.beginPath(); g.moveTo(cx - w * 0.085, h * 0.42); g.lineTo(cx, h * 0.02); g.lineTo(cx + w * 0.085, h * 0.42); g.fill(); }
      g.fillStyle = mix(0x7d8894, 0.5); g.beginPath(); g.moveTo(w * 0.2, h * 0.64); g.lineTo(w * 0.5, h * 0.52); g.lineTo(w * 0.8, h * 0.64); g.fill(); });
    dans(CASE.coupole, (w, h) => { const cx = w / 2, k = 0.56;
      g.fillStyle = mix(0xd2c7b0, k); g.fillRect(cx - w * 0.42, h * 0.74, w * 0.84, h * 0.26); g.fillRect(cx - w * 0.27, h * 0.5, w * 0.54, h * 0.25);
      g.fillStyle = mix(0x8f8672, k); for (let i = 0; i < 7; i++) g.fillRect(cx - w * 0.25 + i * w * 0.078, h * 0.54, w * 0.03, h * 0.18);
      g.fillStyle = mix(0x6d7a86, k); g.beginPath(); g.ellipse(cx, h * 0.5, w * 0.27, h * 0.3, 0, Math.PI, 0); g.fill();
      g.fillStyle = mix(0xaab5be, k, 0.8); g.beginPath(); g.ellipse(cx - w * 0.11, h * 0.37, w * 0.045, h * 0.12, -0.3, 0, 7); g.fill();
      g.fillStyle = mix(0x6d7a86, k); g.fillRect(cx - w * 0.035, h * 0.1, w * 0.07, h * 0.11); g.fillRect(cx - 1.5, h * 0.02, 3, h * 0.09); });
    bandeToits(g, 512, 110, 0.72, 77, mix);    // anneau lointain (860 m) : 110 m sur 256 px
    bandeToits(g, 768, 80, 0.46, 404, mix);    // anneau proche (640 m) : 80 m sur 256 px
  });
}
/** Lumière cuite de la ville lointaine aux niveaux de T36 (soleil 2,7), et part de lumière que l'ombre gardait alors au sol. */
export const LUM_T36 = { soleil: [0.86, 0.7, 0.5], ciel: [0.1, 0.115, 0.142], sol: [0.5, 0.44, 0.36] }, OMBRE_T36 = [0.27, 0.285, 0.325];
/** Lumière cuite d'une face de normale (nx, ny, nz), pour le soleil de `sh` (SH). T111 (B235) : sur la pierre de taille des façades
 *  (`pierre`), le soleil direct prend la teinte que T95 donne à la pierre claire de la place (`PIERRE_SOLEIL_JOUR` : plus clair, moins
 *  de rouge, plus de bleu) ; toits, feuillages et sols ne prennent pas cette teinte. */
export function lumiereCuite(sh: { dx: number; dy: number; k: number }): (nx: number, ny: number, nz: number, pierre?: boolean) => V3 {
  const el = Math.atan(1 / sh.k), hl = Math.hypot(sh.dx, sh.dy), L: V3 = [-sh.dx / hl * Math.cos(el), Math.sin(el), sh.dy / hl * Math.cos(el)];
  // T172 (B282) : la cuisson suit la lumière de T91 comme la place : soleil × 3,1 / 2,7, et la part laissée à l'ombre (ciel et
  // rebond du sol) dans le rapport de `OMBRE_JOUR` à sa valeur de T36, canal par canal
  const fs = JOUR.soleilI / T36.soleilI, fo = OMBRE_JOUR.map((v, k) => v / OMBRE_T36[k]);
  const SUN = LUM_T36.soleil.map(v => v * fs) as V3, SKY = LUM_T36.ciel.map((v, k) => v * fo[k]) as V3, GND = LUM_T36.sol.map((v, k) => v * fo[k]) as V3, SUN_P = SUN.map((v, k) => v * PIERRE_SOLEIL_JOUR[k]);
  return (nx, ny, nz, pierre = false) => { const d = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), up = 0.5 + 0.5 * ny, S = pierre ? SUN_P : SUN;
    return [S[0] * d + SKY[0] * up + GND[0] * (1 - up), S[1] * d + SKY[1] * up + GND[1] * (1 - up), S[2] * d + SKY[2] * up + GND[2] * (1 - up)]; };
}
/** Anneaux, raccord de sol et cartes du panorama. `Lx`, `Lz` : direction horizontale du soleil (rendu). */
function panoramaGeo(Lx: number, Lz: number, haze: number, bank: number, far: number): THREE.BufferGeometry {
  const p: number[] = [], u: number[] = [], c: number[] = [], idx: number[] = [], N = 36;
  const quad = (a: V3, b: V3, cc: V3, d: V3, uv: readonly number[], ca: V3, cb: V3 = ca) => { const k = p.length / 3; p.push(...a, ...b, ...cc, ...d); u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); c.push(...ca, ...cb, ...cb, ...ca); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const wb = [(CASE.blanc[0] + 56) / 1024, 1 - (CASE.blanc[1] + 56) / 1024], hz = lin(haze);
  // raccord : du bord du disque du sol (580 m, à demi voilé) à la brume pleine sous l'anneau lointain
  const dedans: V3 = [0.32, 0.37, 0.41];
  for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
    const k0 = p.length / 3; for (const [a, rr, col] of [[a0, 572, dedans], [a1, 572, dedans], [a1, 900, hz], [a0, 900, hz]] as const) { p.push(Math.cos(a) * rr, -0.05, Math.sin(a) * rr); u.push(wb[0], wb[1]); c.push(...col); }
    idx.push(k0, k0 + 2, k0 + 1, k0, k0 + 3, k0 + 2); }
  // le fleuve se poursuit au-delà du sol lointain de scene.ts (580 m), de sa teinte voilée à la brume pleine
  for (const sx of [-1, 1]) quad([sx * 560, -0.03, -bank], [sx * 900, -0.03, -bank], [sx * 900, -0.03, -far], [sx * 560, -0.03, -far], [wb[0], wb[1], wb[0], wb[1]], EAU_LOIN, hz);
  // anneaux : la bande de 1024 px couvre 3 pans (30°), une fois sur deux en miroir ; teinte selon l'orientation au soleil
  for (const [R, H, m, v0, ph] of [[860, 84, 110, 0.254, 1], [640, 46, 80, 0.004, 0]] as const) for (let k = 0; k < N; k++) {
    if (k === 18 || k === 0) continue;                                                         // axe de l'avenue, et des Tuileries (T271) : l'arc s'y détache sur le ciel
    // T260 : l'anneau proche traversait la place de la Madeleine (y ≈ 637) : ses trois pans du nord sont ôtés ; l'îlot qui ferme
    // la place (y = 664, plus bas) et l'anneau lointain font le fond
    if (R === 640 && Math.abs(k - 27) <= 1) continue;
    // T558 : ses pans de l'est-sud-est passaient devant le musée d'Orsay (680 à 790 m) et le cachaient depuis toute la place
    if (R === 640 && (k === 2 || k === 3)) continue;
    const a0 = (k - 0.5) / N * Math.PI * 2, a1 = (k + 0.5) / N * Math.PI * 2, q = k + ph, rep = Math.floor(q / 3), f = (x: number) => rep % 2 ? 1 - x : x, v1 = v0 + H / m * 0.25;
    const teinte = (a: number): V3 => { const t = Math.max(0, -(Math.cos(a) * Lx + Math.sin(a) * Lz)); return [0.84 + 0.22 * t, 0.89 + 0.12 * t, 1 - 0.08 * t]; };
    const k0 = p.length / 3; for (const [a, uu, y] of [[a0, f((q % 3) / 3), 0], [a1, f((q % 3 + 1) / 3), 0], [a1, f((q % 3 + 1) / 3), H], [a0, f((q % 3) / 3), H]] as const) { p.push(Math.cos(a) * R, y, Math.sin(a) * R); u.push(uu, y ? v1 : v0); c.push(...teinte(a)); }
    idx.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
  }
  // cartes : [case, x, y (simulation), largeur, hauteur, pied, miroir], face au centre de la place
  const cartes: [readonly number[], number, number, number, number, number, boolean, V3?][] = [
    [CASE.tour, -605, -667, 53, 141, 0, false],      // azimut réel 222°, 2,1 km ramenés à 900 m
    [CASE.dome, -41, -879, 72, 72, 0, false],        // 183°, 1,3 km
    [CASE.arc, -906, 0, 20, 21, 7.5, false],          // 270°, 2,1 km, dans l'axe de l'avenue
    [CASE.barre, 410, -801, 17, 72, 0, false],       // 153°, 2,6 km
    [CASE.butte, 133, 890, 150, 60, 0, false],       // 9°, 2,8 km
    [CASE.coupole, -483, 693, 42, 56, 0, false],     // coupole au nord-nord-ouest (325°, 1,2 km)
    [CASE.fleches, 213, -779, 26, 62, 0, false],     // flèches jumelles de la rive gauche (165°, 0,8 km, à sa place réelle)
    [CASE.coupole, 304, 788, 46, 46, 0, true, [0.82, 1, 0.9]],   // dôme vert-de-gris au nord-est (21°, 1,05 km)
    [CASE.grue, 420, -470, 60, 60, 0, false], [CASE.grue, -150, 300, 64, 64, 0, true], [CASE.grue, 640, 420, 56, 56, 0, true],
  ];
  cartes.push([CASE.feux, cartes[0][1], cartes[0][2], cartes[0][3], cartes[0][4], 0, false, [0, 0, 0]]);   // T252 : lumières de la tour, toujours la dernière carte
  let grue = 0; const vrais: [typeof VRAIS[keyof typeof VRAIS], number][] = [], g0 = { arc: 0 }, loin: [keyof typeof VUS_BUTTE, number, number[]][] = [];
  for (const [cs, x, y, w, h, pied, miroir, teinte] of cartes) {
    if (cs === CASE.grue && y === 300) grue = idx.length;
    if (cs === CASE.arc) g0.arc = p.length / 3;   // T618 : il gagne sa vraie place à l'ouest de la place (`poserArc`)
    if (cs === CASE.dome || cs === CASE.tour || cs === CASE.feux) vrais.push([cs === CASE.dome ? VRAIS.dome : VRAIS.tour, p.length / 3]);   // T558 : à leur vraie place d'où qu'on regarde
    // T1246 : cartes qui changent quand on est sur la butte (`poserButte`)
    const vue = cs === CASE.butte ? 'butte' : cs === CASE.barre ? 'barre' : cs === CASE.fleches ? 'fleches' : cs === CASE.coupole ? teinte ? 'opera' : 'coupole' : null;
    if (vue) loin.push([vue, p.length / 3, []]);
    const d = Math.hypot(x, y), tx = -y / d * w / 2, ty = x / d * w / 2, u0 = (cs[0] + 3) / 1024, u1 = (cs[0] + cs[2] - 3) / 1024, v0 = 1 - (cs[1] + cs[3] - 3) / 1024, v1 = 1 - (cs[1] + 3) / 1024;
    quad([x - tx, pied, -(y - ty)], [x + tx, pied, -(y + ty)], [x + tx, pied + h, -(y + ty)], [x - tx, pied + h, -(y - ty)], miroir ? [u1, v0, u0, v1] : [u0, v0, u1, v1], teinte ?? [1, 1, 1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  for (const q of loin) q[2] = p.slice(q[1] * 3, q[1] * 3 + 12);
  g.userData.loin = loin; g.userData.vrais = vrais; g.userData.grue = { debut: grue, sommets: idx.slice(grue, grue + 6), cachee: false }; g.userData.arc = { s: g0.arc, fixe: p.slice(g0.arc * 3, g0.arc * 3 + 12), etat: 1 };
  return g;
}

/** Combles des immeubles de la rue Royale (24 m), par tronçons de 40 m des deux côtés : mansardes, zinc, souches. */
export function comblesRoyale(royale: Maille, r: () => number): void {
  // T190 : les combles suivent les murs du relevé (`ROYALE_MURS`) : deux suites d'immeubles par côté, coupées par le carrefour
  // Saint-Honoré, chacune fermée d'une croupe à son bout sud (le seul que la place voit) ; d : demi-longueur du tronçon.
  for (const sx of [-1, 1]) for (let k = 0; k < ROYALE_MURS.length; k++) for (let ya = k ? ROYALE_MURS[k][0] : ROYALE_Y0, y = ya; y < ROYALE_MURS[k][1] - 1; y += 40) {
    const d = Math.min(40, ROYALE_MURS[k][1] - y) / 2, x = sx * (ROYALE_MURS[k][sx < 0 ? 2 : 3] + 15), bout = y === ya;
    const P = repere(x, y + d, 0), t: V3 = [1, 1, 1], a = ROYALE_ARDOISE, [hc, hf] = ROYALE_HAUT[k]; royale.objet(x, y + d);
    // T159 : le comble du premier immeuble finit en croupe du côté de la place (`ROYALE_CROUPE` m de recul au faîte). Sans face au
    // bout, on voyait de la place à travers le toit : un pan seul, comme une lame posée sur la façade. Les autres bouts se touchent.
    const y0 = bout ? -d + ROYALE_CROUPE : -d;
    if (bout) royale.quad(P(-15, -d, hc), P(15, -d, hc), P(12.8, y0, hf), P(-12.8, y0, hf), [0, V_MAN[0], 2.25, V_MAN[1]], a);
    royale.quad(P(15, -d, hc), P(15, d, hc), P(12.8, d, hf), P(12.8, y0, hf), [0, V_MAN[0], 3 * d / 20, V_MAN[1]], a);
    royale.quad(P(-15, d, hc), P(-15, -d, hc), P(-12.8, y0, hf), P(-12.8, d, hf), [0, V_MAN[0], 3 * d / 20, V_MAN[1]], a);
    royale.quad(P(-12.8, y0, hf), P(12.8, y0, hf), P(12.8, d, hf), P(-12.8, d, hf), [0, V_ZINC[0], 2 * d / 20, V_ZINC[1]], t);
    for (const ly of [-d + 0.6, 0.2]) { const q = P((r() - 0.5) * 14, ly + 0.6, 0); souche(royale, q[0], -q[2], 5 + r() * 4, 1.1, 0, hf - 1, hf + 1.5 + r()); }
  }
}
/** T284 : ce que la zone de la rue Royale montre de la place et que le lointain n'avait pas, dans le maillage des combles qu'elle
 *  remplace : rez-de-chaussée sombre devant les murs, souches plus
 *  serrées au faîte. Aucun tirage : la suite aléatoire du lointain ne bouge pas. */
export function relaisRoyale(royale: Maille): void {
  const q = (x: number, y: number, z: number): V3 => [x, z, -y];
  // sous `?feuilles=0`, sans images d'arbres : des houppiers pleins, de leur propre tirage
  if (sansFeuilles()) { const r = rng(322), P = platanesLoin(); for (let k = 0; k < P.length; k += CARTE_N) { royale.objet(P[k], P[k + 1]); houppier(royale, r, P[k], P[k + 1], 5, P[k + 2] * MASSIF.haut, 1); } }
  for (const sx of [-1, 1]) for (let k = 0; k < ROYALE_MURS.length; k++) {
    const [ya, yb] = ROYALE_MURS[k], x = sx * (ROYALE_MURS[k][sx < 0 ? 2 : 3] - 0.15), hf = ROYALE_HAUT[k][1], uv = [0, V_FAC[0], (yb - ya) / 21, V_FAC[0] + (V_FAC[1] - V_FAC[0]) * RDC_LOIN / 21];
    royale.objet(x, ya);
    if (sx < 0) royale.quad(q(x, ya, 0), q(x, yb, 0), q(x, yb, RDC_LOIN), q(x, ya, RDC_LOIN), uv, RDC_TON[0]); else royale.quad(q(x, yb, 0), q(x, ya, 0), q(x, ya, RDC_LOIN), q(x, yb, RDC_LOIN), uv, RDC_TON[1]);
    for (let y = ya + 9; y < yb - 4; y += 13) souche(royale, x + sx * 4.2, y, 0.9, 2.4, 0, hf - 0.6, hf + 2.1);
  }
}

/** Construit le lointain et l'ajoute à la scène (maillages `lointain-ville`, `lointain-royale`, `lointain-panorama`).
 *  `sh` : direction et allongement des ombres (SH) ; `haze` : couleur de la brume ; `bank`, `far` : ordonnées des deux berges.
 *  La ville tient en un seul appel de dessin : avant chaque rendu, seuls les secteurs d'azimut dont un objet coupe le champ de la
 *  caméra sont dessinés (plage d'indices), au lieu du maillage entier dont la sphère englobante contient toute la place. */
export function buildLointain(scene: THREE.Scene, sh: { dx: number; dy: number; k: number }, haze: number, bank: number, far: number): void {
  // Lumière cuite, à l'échelle des matériaux éclairés voisins (soleil 2,7 / π ; ciel de l'hémisphère de T36 corrigée, 0xd0dcf2 × 0,5 / π) :
  // un toit plat a la luminance du sol éclairé voisin ; le renvoi du sol, forcé, tient lieu de la lumière d'environnement des façades
  // de la place (un mur à l'ombre garde environ 35 % d'un mur au soleil, dans une teinte presque neutre)
  const el = Math.atan(1 / sh.k), hl = Math.hypot(sh.dx, sh.dy), L: V3 = [-sh.dx / hl * Math.cos(el), Math.sin(el), sh.dy / hl * Math.cos(el)];
  const lum = lumiereCuite(sh);
  const V = new Maille(lum), royale = new Maille(lum), r = rng(2026);
  const fond = (x0: number, y0: number, x1: number, y1: number, h: number, o: Parameters<typeof bloc>[8] = {}, m = V) => bloc(m, r, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 0, h + (r() - 0.5) * 4, { souches: 2, ...o });
  const fondDe = (m: Maille) => (x0: number, y0: number, x1: number, y1: number, h: number, o: Parameters<typeof bloc>[8] = {}) => fond(x0, y0, x1, y1, h, o, m);
  const fondR = fondDe(royale);   // T566 : trois îlots fermaient le boulevard Malesherbes et cachaient son église ; ils partent avec les toits de la rue Royale
  // T558 : un bloc ou une voûte retiré est tiré dans un maillage perdu, sans fenêtres de nuit : le reste de la ville ne bouge pas
  const perdu = fondDe(new Maille(lum)), tire = (...a: Parameters<typeof perdu>) => { const n = FACADES_LOIN.length; perdu(...a); FACADES_LOIN.length = n; };
  // T210 : les massifs sont des images d'arbres (liste `CARTES_MASSIFS`), sauf sous `?feuilles=0`
  const cartes: number[] | null = sansFeuilles() ? null : [];
  // massifs d'au plus 90 m de côté : chacun a son pas (selon sa distance) et son secteur
  // T618 : `au` : où vont les morceaux à l'ouest de la zone des Champs ([maillage, images] ; sans lui, la ville)
  const masse = (m: Maille, liste: number[] | null, ouest?: number, au?: () => [Maille, number[] | null]) => (x0: number, y0: number, x1: number, y1: number, h = 13) => { const nx = Math.ceil((x1 - x0) / 90), ny = Math.ceil((y1 - y0) / 90);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = x0 + (x1 - x0) * i / nx, loin = ouest !== undefined && a < CHAMPS_ZONE - 8, dehors = loin || (ouest !== undefined && a > ouest), [md, ld] = loin && au ? au() : [V, cartes];
      massif(dehors ? md : m, r, a, y0 + (y1 - y0) * j / ny, x0 + (x1 - x0) * (i + 1) / nx, y0 + (y1 - y0) * (j + 1) / ny, h, dehors ? ld : liste); } };
  // T192 : la part du jardin des Tuileries que sa zone remplace (maillage `J`, images `cartesJ`)
  const J = new Maille(lum), cartesJ: number[] | null = cartes ? [] : null, cartesT: number[] | null = cartes ? [] : null;
  // T495 : la fin du jardin et le Louvre (maillage `louvre-loin`, images `louvre-massifs`)
  // T502 : la rue de Rivoli (chaussée, trottoirs, façades du nord), à part : ses deux lieux la remplacent (`rivoli-loin`)
  const R = new Maille(lum);
  const E = new Maille(lum), cartesL: number[] | null = cartes ? [] : null;
  // T283 : les arbres des terrasses restent quand le jardin ouvre : leur cœur sombre est dans la ville, leurs images en tête de liste
  const arbres = masse(V, cartes), arbresJ = masse(J, cartesJ), arbresT = masse(V, cartesT), arbresL = masse(E, cartesL);
  // T490 : de même la part du bas des Champs-Élysées (maillage `O`, images `cartesO`) ; les tirages gardent leur ordre, rien ne bouge
  // T618 : et ce qui est plus à l'ouest, dans le cadre du lieu `rondpoint` (maillage `W`, images `cartesW`) : chaussée qui monte, trottoirs, alignements, îlots
  const W = new Maille(lum), cartesW: number[] | null = cartes ? [] : null;
  const O = new Maille(lum), cartesO: number[] | null = cartes ? [] : null, arbresO = masse(O, cartesO, 0, () => [W, cartesW]), arbresQuai = masse(O, cartesO, -380);
  const ASPHALTE = lin(0x8d8882), TROTTOIR = lin(0xc6bda8), GRAVIER = lin(0xd3c8ac), PELOUSE: V3 = [0.16, 0.3, 0.07], EAU: V3 = [0.2, 0.33, 0.4];

  // --- Nord : toits de la rue Royale (ses façades existent), temple au bout, îlots derrière les palais, rue de Rivoli ---
  comblesRoyale(royale, r); relaisRoyale(royale);
  // T260 : le temple à sa place et à sa hauteur relevées (il était 16 m trop près et 4 m trop bas) : colonnes de y 513,1 à 610,3,
  // plancher à 4,4 m, corniche à 27,8, faîte à 36,2. L'église de la zone (tools/map/zones_royale_eglise.py) l'enveloppe colonne pour
  // colonne et il reste dessiné sous elle : fûts, cella, socle, entablement et toit se tiennent juste en dedans des siens.
  madeleine(V);
  // T191 : sous la chaussée de la zone (0), au-dessus du sol lointain (−0,06) : à + 0,06 elle recouvrait la chaussée de la place de la Madeleine
  sol(V, -66, 474, 66, 664, ASPHALTE, -0.03);
  // T383 : l'îlot derrière la place de la Madeleine ferme la rue Tronchet : il part avec les toits que la zone de la rue Royale remplace
  bloc(royale, r, 0, 682, 132, 36, 0, 22 + (r() - 0.5) * 4, { souches: 2 });
  for (const s of [-1, 1]) {
    fond(s > 0 ? 46 : -122, 204, s > 0 ? 122 : -46, 330, 21, { souches: 4 });           // derrière chaque palais
    fond(s > 0 ? 46 : -122, 340, s > 0 ? 122 : -46, 440, 22); (s > 0 ? fond : fondR)(s > 0 ? 76 : -122, 450, s > 0 ? 122 : -76, 540, 22); (s > 0 ? fond : fondR)(s > 0 ? 76 : -122, 550, s > 0 ? 122 : -76, 640, 22);
  }
  // rue de Rivoli, côté nord. T495 : les façades au relevé (elles étaient à y = 176) ; mêmes dimensions, donc mêmes tirages
  // T502 : îlots, rues de traverse et corniche (18 m) de ses deux lieux ; semés à part, les tirages d'avant sont rendus à la suite de la ville
  { const rr = rng(495), pente = -Math.tan(0.302 * Math.PI / 180);
    for (const [x0, x1] of [[115, 154], [164, 227], [236, 305], [317, 404], [427, 575], [585, 641], [651, 741], [752, 787], [830, 934], [956, 1056], [1076, 1180], [1192, 1370]]) {
      const x = (x0 + x1) / 2; bloc(R, rr, x, 187.89 + (x - 584.2) * pente + 39, x1 - x0, 78, Math.atan(pente), 18, { souches: 3, croupe: x0 === 317 || x0 === 427, pierre: PIERRES[0] }); } }   // B1072 : les deux îlots de la rue de Castiglione ont des façades sur elle, pas un pignon aveugle qui flotte devant le ciel
  for (let q = 0; q < 219; q++) r();                                                  // autant que les anciens îlots de la rue
  for (const [x0, x1] of [[132, 330], [340, 530], [545, 760], [772, 1000]]) for (const [y0, y1] of [[272, 340], [350, 440], [450, 540], [550, 640]]) if (Math.hypot(x0, y0) < 900) (x0 === 340 ? tire : fond)(x0, y0, x1, y1, 22);
  castiglione(V);                                                                       // B1072 : à la place des quatre îlots de x 340 à 530, tirés sans être dessinés
  tire(-232, 180, -134, 262, 18, { souches: 3 });                                      // l'îlot que l'ambassade remplace (T558) : tiré sans être dessiné
  arbres(-600, 186, -430, 292); arbres(-420, 186, -245, 292);                          // jardins au nord de l'avenue Gabriel
  ambassade(V, cartes);
  for (const [x0, x1] of [[-330, -134], [-530, -340], [-760, -545]]) for (const [y0, y1] of [[302, 345], [355, 440], [450, 540], [550, 640]]) if (Math.hypot(x0, y0) < 900) (x0 === -330 && y0 === 550 ? fondR : fond)(x0, y0, x1, y1, 21);
  // T495 : la chaussée au relevé, du trottoir du jardin (T271 : rien de la rue sur le sol du jardin ouvert) à la galerie des arcades
  // jusqu'à x = 160 elle s'évase vers la place, au pied du mur du jardin, et reçoit la rue du nord (x 106 à 132)
  // T501 : la chaussée, ses trottoirs et leurs bords sont dans decor/sorties-est.ts, comme le quai (`quai-loin`)
  rueRivoli(R); sol(R, 106, RIVOLI.nord, 132, 204, ASPHALTE);
  // le mail de sable derrière la clôture (y 158 à 168,5), que ni `tuileries-loin` ni la zone ne couvrent, et deux rues du nord
  sol(R, 160, 158, JARDIN_ZONE, RIVOLI.grille, lin(0xeee5ce)); for (const [a, b] of [[530, 545], [760, 772]]) sol(R, a, RIVOLI.nord, b, 340, ASPHALTE);

  // --- Est : jardin des Tuileries, d'après le relevé (docs/details-royale-tuileries.md, T259) : bassin octogonal à x = 245,
  // bosquets de 268 à 585 coupés par leurs allées, bassin rond à 665,6, arc à 960, pavillons du palais au bout des ailes et
  // rien qui ferme la vue. T192 : ce que la zone du jardin redessine de près (jusqu'à `JARDIN_ZONE`) est dans un maillage à
  // part, `tuileries-loin`, et ses images d'arbres dans `tuileries-massifs` : la zone les remplace (`remplace`, shared/zones.ts),
  // le reste du jardin (parterres, bassin rond, palais) reste le lointain de la place, zone ouverte ou non.
  // T495 : ce qui est à l'est de `JARDIN_ZONE` est dans `louvre-loin` et `louvre-massifs` (decor/louvre-loin.ts)
  const SABLE = lin(0xeee5ce);   // au-delà de la zone, le sable du paquet (T271), moins jaune
  const cote = (s: number, y0: number, y1: number): [number, number] => s > 0 ? [y0, y1] : [-y1, -y0];
  // T501 : ni le sable ni la terrasse ne passent la ligne du mur (|y| = 158), où commencent la rue et le quai
  sol(J, 112, -150, 160, 158, GRAVIER); sol(J, 160, -150, JARDIN_ZONE, 160, GRAVIER); sol(E, JARDIN_ZONE, -150, 797, RIVOLI.grille, SABLE);
  disque(J, 245.2, 0, 34.1, EAU, 0.1, 8, Math.PI / 8); disque(E, 665.6, 0, 19.7, EAU, 0.1, 16);
  for (const s of [-1, 1]) {
    for (const [x0, x1] of [[JARDIN_ZONE, 656], [675, 786]]) for (const [y0, y1] of [[12, 61], [68, 115]]) { const [a, b] = cote(s, y0, y1); pelouse(E, x0, a, x1, b, PELOUSE, SABLE, x0 > JARDIN_ZONE ? 5 : 2, x0 > JARDIN_ZONE ? x0 + 1.3 : x0 + 13); }
    for (const [x0, x1] of [[268, 357], [363, 397], [420, 493], [503, 575]]) for (const [y0, y1] of [[16, 60], [68, 112]]) { const [a, b] = cote(s, y0, y1); arbresJ(x0, a, x1, b, 13); }
    { const [a, b] = cote(s, 139, 154); arbresT(168, a, 262, b, 12); }                  // terrasses de l'ouest, plantées
    { const [a, b] = cote(s, 20, 138); arbresT(114, a, 133, b, 12); }                   // leurs trois rangs le long de la place : la ligne verte au-dessus du mur, que la zone montre aussi
    { const [a, b] = cote(s, 15, s < 0 ? 154 : 157.6); boite(J, 124, (a + b) / 2, 26, b - a, 0, 0, 4.3, CLAIR, GRAVIER); }   // terrasses : les murs du couloir d'entrée
    { const [a, b] = cote(s, 72, 112); arbresL(700, a, 780, b, 12); }                    // arbres libres des parterres
    for (let q = 0; q < 28; q++) r();                                                   // T495 : tirages des anciennes ailes, pour que la suite de la ville ne bouge pas
  }
  arbresJ(275, 115, JARDIN_ZONE, 129, 11); arbresL(JARDIN_ZONE, 115, 779, 129, 11);         // esplanade des Feuillants
  arbresT(263, -154, JARDIN_ZONE, -136, 11); arbresL(JARDIN_ZONE, -154, 787, -136, 11);   // terrasse du Bord de l'Eau
  louvreLoin(E, SABLE, PELOUSE, ASPHALTE);
  if (cartesL) for (const [x, y, h] of arbresCarrousel()) cartesL.push(x, y, h / MASSIF.haut, h / MASSIF.haut, 1);
  const S = new Maille(lum); quaiLoin(S);   // T501

  // --- Sud : rive gauche. Palais à douze colonnes face au pont, quais, gare à verrière, esplanade, pont à pylônes dorés ---
  const q0 = far - 14;                                                                 // alignement des façades du quai
  for (const sx of [-1, 1]) boite(V, sx * 730, far - 4.2, 340, 7.6, 0, -3.6, 0.9, lin(QUAI.mur), lin(QUAI.parapet));   // mur de quai au-delà de celui de scene.ts (±560 m)
  boite(V, 0, far - 1, 1120, 1, 0, 0, 0.9, lin(QUAI.parapet));                             // parapet
  sol(V, -900, q0, 900, far - 8, ASPHALTE);
  // le palais est à l'ombre (sa façade regarde le nord) : une lumière d'appoint sur ses faces nord le détache depuis le pont
  // (choix de l'orchestrateur) ; les pans de colonnes tournés vers l'ouest restent les plus clairs et les plus chauds
  V.appoint = [0, -1, 0.44, 0.41, 0.35];
  palaisRive(V);
  V.appoint = null;
  tire(-62, q0 - 86, 62, q0 - 18, 17, { toit: ARDOISE });
  { const rr = rng(394); ilot(V, r, 70, q0 - 76, 232, q0, 21, rr); ilot(V, r, 242, q0 - 76, 420, q0, 21, rr);
    // T788 : l'îlot de l'ouest et ses arbres sont tirés dans un maillage perdu ; `RIVE_OUEST` tient sa place
    const n = FACADES_LOIN.length, vide = new Maille(lum); ilot(vide, r, -250, q0 - 76, -70, q0, 20, rr); FACADES_LOIN.length = n; for (const [x0, x1, h] of [[-248, -172, 17], [-150, -84, 14.5]]) massif(vide, rr, x0, q0 + 4, x1, q0 + 8, h, cartes && []);
    // T394 : les arbres du quai d'en face, par bouts inégaux ; le palais et le débouché du pont restent dégagés
    for (const [x0, x1, h] of RIVE_ARBRES) massif(V, rr, x0, q0 + 4, x1, q0 + 8, h, cartes); }
  { const ro = rng(788); V.appoint = [0, -1, 0.2, 0.195, 0.185];
    for (const [x, y, w, d, h, q] of RIVE_OUEST.corps) bloc(V, ro, x, y, w, d, q ? RIVE_OUEST.biais : 0, h, { souches: 2, pierre: [1.02, 1, 0.94] });
    V.appoint = null; const [[ax, ay], [bx, by]] = RIVE_OUEST.arbres; for (let q = 0; q < 10; q++) { const x = ax + (bx - ax) * q / 9, y = ay + (by - ay) * q / 9; massif(V, ro, x - 4, y - 2, x + 4, y + 2, 13 + ro() * 5, cartes); } }
  // T558 : le musée d'Orsay à sa place relevée (il était à 520, un bloc sous une voûte) ; ses voisins du quai tiennent le reste
  tire(430, q0 - 70, 610, q0, 23, { souches: 0 }); tire(620, q0 - 76, 800, q0, 21);
  { const rn = rng(5581), voisin = (x0: number, x1: number, h: number) => bloc(V, rn, (x0 + x1) / 2, q0 - 35, x1 - x0, 70, 0, h, { souches: 2 }); V.appoint = [0, -1, 0.2, 0.195, 0.185]; voisin(430, 470, 18); voisin(471, 527, 20.5); voisin(717, 760, 21); voisin(761, 800, 22.5); V.appoint = null; }
  const D = new Maille(lum); orsay(D, q0);   // maillage à part, `orsay-loin` : le lieu du quai pourra le remplacer
  fond(-760, q0 - 76, -545, q0, 21);
  for (const [x0, x1] of [[-760, -545], [-250, -70], [-58, 58], [70, 232], [242, 420], [430, 610], [620, 800]]) for (const [y0, y1] of [[-166, -88], [-256, -176], [-346, -266]])
    if (Math.hypot(x0, q0 + y0) < 880) (y1 === -88 && (x0 === -250 || x0 === -58) ? tire : fond)(x0, q0 + y0, x1, q0 + y1, 21);   // T788 : `tire` : ils dépasseraient du vrai palais
  sol(V, -495, q0 - 340, -297, q0 - 12, PELOUSE, 0.09); arbres(-532, q0 - 340, -503, q0 - 10); arbres(-290, q0 - 340, -261, q0 - 10);
  // T503 : la passerelle est dans `quai-est` (decor/sud.ts), que le lieu `quai` remplace par la sienne

  // --- Ouest : avenue plantée puis bordée d'immeubles, qui monte vers l'arc ; palais à verrière, petit palais à dôme, quai planté ---
  const MONTEE = 8;                                                                    // m gagnés entre x = −706 (fin de la chaussée de scene.ts) et l'arc
  sol(W, -905, -13.2, -706, 13.2, ASPHALTE, 0.02, MONTEE);
  // T490 : le relevé a des jardins jusqu'au rond-point, là où des îlots bordaient l'avenue. Ils sont tirés sans être dessinés (la suite des
  // tirages, donc le reste de la ville, ne bouge pas) et des massifs prennent leur place, avec leurs propres tirages
  const fondO = fondDe(O), fondW = fondDe(W), sans = fondDe(new Maille(lum)), rj = rng(490);
  for (const s of [-1, 1]) { for (const [m, x0, x1] of [[W, -706, CHAMPS_ZONE], [O, CHAMPS_ZONE, -107]] as const) sol(m, x0, s > 0 ? 13.2 : -30, x1, s > 0 ? 30 : -13.2, TROTTOIR, 0.05); sol(W, -905, s > 0 ? 13.2 : -36, -706, s > 0 ? 36 : -13.2, TROTTOIR, 0.05, MONTEE);
    for (const [x0, x1] of [[-250, -168], [-340, -260], [-430, -350]]) { arbresO(x0, s > 0 ? 17 : -84, x1, s > 0 ? 84 : -17, 16); if (s < 0 || x0 !== -340) arbresO(x0, s > 0 ? 96 : -160, x1, s > 0 ? 160 : -96); }
    arbresO(-900, s > 0 ? 17 : -30, -446, s > 0 ? 30 : -17, 18);                        // alignements le long des immeubles
    sans(-540, s > 0 ? 36 : -100, -446, s > 0 ? 100 : -36, 23); sans(-640, s > 0 ? 36 : -100, -548, s > 0 ? 100 : -36, 23); sans(-770, s > 0 ? 36 : -100, -652, s > 0 ? 100 : -36, 23); fondW(-900, s > 0 ? 36 : -100, -782, s > 0 ? 100 : -36, 23); }
  for (const s of [-1, 1]) for (const [m, liste, x0, x1] of [[O, cartesO, -512, -446], [O, cartesO, -600, -526], [W, cartesW, -690, -620]] as const) if (m === O || s < 0) massif(m, rj, x0, s > 0 ? 36 : -84, x1, s > 0 ? 100 : -36, 15, liste);
  // T562 : pas d'immeubles autour du théâtre Marigny (dessiné par le lieu), rotonde seule dans son jardin : des arbres derrière lui
  massif(W, rj, -770, 40, -684, 100, 14, cartesW); massif(W, rj, -770, 116, -690, 160, 14, cartesW);
  sans(-640, 110, -446, 176, 22); sans(-900, 110, -652, 190, 22); fond(-900, 200, -652, 290, 22); fondW(-900, -190, -700, -110, 22); fond(-900, -290, -700, -200, 22);
  boite(O, -311, 128, 34, 22, 0, 0, 9, CLAIR, TOIT_GRIS); coupole(O, -311, 128, 8, 9, 6, TOIT_GRIS);                                     // pavillon dans les jardins
  fondO(-520, -250, -442, -130, 15, { souches: 0, toit: ARDOISE, comble: 3 }); coupole(O, -448, -190, 13, 18, 14, ARDOISE);              // petit palais
  fondO(-680, -310, -562, -108, 19, { souches: 0, toit: VERRE, comble: 3 }); voute(O, -621, -209, 190, 24, Math.PI / 2, 22, 21, VERRE); voute(O, -621, -209, 100, 20, 0, 22, 19, VERRE);
  coupole(O, -621, -209, 19, 38, 11, VERRE);                                                                                           // grand palais : nef, transept, dôme
  arbresQuai(-700, -166, -168, -152, 14); sol(V, -900, -180, CHAMPS_ZONE, -168, ASPHALTE); sol(O, CHAMPS_ZONE, -180, -107, -168, ASPHALTE);

  CARTES_MASSIFS.length = 0; MASSIFS_JARDIN.length = 0; MASSIFS_LOUVRE.length = 0; MASSIFS_CHAMPS.length = 0; MASSIFS_ROND_POINT.length = 0;
  MASSIFS_TERRASSES.n = (cartesT?.length ?? 0) / CARTE_N;
  for (const [liste, vers] of [[cartes, CARTES_MASSIFS], [cartesT, MASSIFS_JARDIN], [cartesJ, MASSIFS_JARDIN], [cartesL, MASSIFS_LOUVRE], [cartesO, MASSIFS_CHAMPS], [cartesW, MASSIFS_ROND_POINT]] as const) if (liste) {
    const ordre = Array.from({ length: liste.length / CARTE_N }, (_, k) => k).sort((a, b) => Math.hypot(liste[a * CARTE_N], liste[a * CARTE_N + 1]) - Math.hypot(liste[b * CARTE_N], liste[b * CARTE_N + 1]));
    for (const k of ordre) for (let q = 0; q < CARTE_N; q++) vers.push(liste[k * CARTE_N + q]); }
  const tex = villeTexture();
  const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
  // Perspective atmosphérique : au-delà de 110 m, la brume monte plus vite que le brouillard de la scène (19 % à 300 m, 34 % à 500 m)
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>',
    `float fogFactor = ${voileLineaire('max(airVoile(), 1.0 - exp(-max(0.0, vFogDepth - 110.0) / 950.0))')};\n gl_FragColor.rgb = mix(gl_FragColor.rgb, airCouleur(), fogFactor);`); };
  // B216 (T118) : la nuit, les massifs d'arbres prennent le bleu sombre des couronnes de la place (ils restaient olive derrière
  // elles). Leur tuile de feuillage se reconnaît à sa coordonnée v (les sols des jardins, hors de cette bande, gardent leur teinte) : une
  // multiplication par sommet, rien par pixel.
  { const brume = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { brume.call(mat, s, r); s.uniforms.uFeuNuit = FEUILLAGE_LOIN; s.uniforms.uSolNuit = SOL_LOIN; s.uniforms.uMurNuit = MUR_LOIN; s.uniforms.uMurOmbre = MUR_LOIN_OMBRE; s.uniforms.uTemple = TEMPLE_LOIN;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uFeuNuit, uSolNuit, uMurNuit, uMurOmbre, uTemple;').replace('#include <color_vertex>', `#include <color_vertex>\n if ( uv.y > ${((V_ZINC[1] + V_FEU[0]) / 2).toFixed(3)} && uv.y < ${(V_FEU[1] + 0.005).toFixed(3)} ) vColor.rgb *= uFeuNuit; else if ( uv.y > ${V_SOL_SEUIL.toFixed(3)} ) vColor.rgb *= uSolNuit; else vColor.rgb *= -position.z > ${TEMPLE_Y.toFixed(1)} && -position.z < ${(2 * MADELEINE.y - TEMPLE_Y).toFixed(1)} && abs(position.x) < 23.0 ? uTemple : mix( uMurOmbre, uMurNuit, smoothstep( ${LOIN_JOUR.de.toFixed(2)}, ${LOIN_JOUR.a.toFixed(2)}, vColor.g ) );`); }; }
  // T743 : ce programme sert aussi aux toits de la rue Royale et au dedans des devantures proches
  const zinc = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }); voiler(mat, zinc);
  const pont = poserPont(V, new Maille(lum), bank, far, mat);   // pont à pylônes (T562)
  const serre = serrerSud(V);   // T782
  const gv = V.geo(true), ville = new THREE.Mesh(gv.geo, mat);
  gv.geo.userData.serre = serre; ville.name = 'lointain-ville'; ville.matrixAutoUpdate = false; ville.frustumCulled = false; scene.add(ville);
  // T192 : le jardin que sa zone remplace, même matériau (aucun programme de plus) ; écarté par le champ comme tout maillage
  const jardin = new THREE.Mesh(J.geo().geo, mat);
  jardin.name = 'tuileries-loin'; jardin.matrixAutoUpdate = false; scene.add(jardin);
  scene.add(pont.detail);
  // T495 : vus de la place (plus de 400 m), les baies et les plates-bandes du Louvre ne se lisent plus : en fin d'indices, dessinées de près seulement
  const gl = E.geo(), louvre = new THREE.Mesh(gl.geo, mat), rue = new THREE.Mesh(R.geo().geo, mat), quai = new THREE.Mesh(S.geo().geo, mat); let pres = true;
  louvre.name = 'louvre-loin'; louvre.matrixAutoUpdate = false; scene.add(louvre);
  rue.name = 'rivoli-loin'; rue.matrixAutoUpdate = false; scene.add(rue);
  quai.name = 'quai-loin'; quai.matrixAutoUpdate = false; scene.add(quai);
  const champs = new THREE.Mesh(O.geo().geo, mat); champs.name = 'champs-loin'; champs.matrixAutoUpdate = false; scene.add(champs);
  const musee = new THREE.Mesh(D.geo().geo, mat); musee.name = 'orsay-loin'; musee.matrixAutoUpdate = false; scene.add(musee);   // T558
  const ouest = new THREE.Mesh(W.geo().geo, mat); ouest.name = 'rondpoint-loin'; ouest.matrixAutoUpdate = false; scene.add(ouest);   // T618
  // T618 : témoin sans dessin de l'Arc peint à l'horizon : le lieu qui dessine le vrai le nomme dans `remplace`, sa carte se replie alors
  const arc = new THREE.Object3D(); arc.name = 'arc-loin'; scene.add(arc);
  // T782 : le même pour le dôme doré, que le lieu `invalides` dessinera
  const dome = new THREE.Object3D(); dome.name = 'dome-loin'; scene.add(dome);
  // T1246 : le même pour la butte peinte au nord : sur la vraie, sa carte se replie et les autres repères prennent leur vraie direction
  const butte = new THREE.Object3D(); butte.name = 'butte-loin'; scene.add(butte);
  reunirLieux(scene, [{ m: jardin }, { m: louvre, coupe: gl.net, pres: () => pres }, { m: rue }, { m: quai }, { m: champs }, { m: ouest }, { m: musee, si: riveMontree(scene) }]);
  const toits = new THREE.Mesh(royale.geo().geo, zinc);   // brouillard de la scène, comme les façades qu'il coiffe
  toits.name = 'lointain-royale'; toits.matrixAutoUpdate = false; scene.add(toits);
  const pano = new THREE.Mesh(panoramaGeo(L[0], L[2], haze, bank, far), new THREE.MeshBasicMaterial({ map: panoramaTexture(haze), vertexColors: true, transparent: true, alphaTest: 0.05, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false, toneMapped: false }));
  // T295 : l'horizon peint ne passe pas par la fonction de tons, et la dernière ligne du ciel est maintenant, à l'écran, la couleur
  // même du voile (`versToile`, air.ts) : sa couleur de matériau reste neutre (T91 lui donnait ce que la fonction fait de la brume)
  // T252 : la dernière carte (lumières de la tour) n'est dessinée que la nuit et à Noël (`lointainNuit`) ; sa teinte de sommets
  // compense celle que le monde donne au matériau du panorama, relue seulement quand elle change
  { const g = pano.geometry, m = pano.material as THREE.MeshBasicMaterial, c = g.attributes.color as THREE.BufferAttribute, vu = new THREE.Color(-1, -1, -1);
    FEUX_TOUR.geo = g; g.setDrawRange(0, g.index!.count - 6);
    pano.onBeforeRender = (_r, _s, cam) => { suivrePanorama(pano, cam.position.x, cam.position.z); poserVrais(g, cam.position, pano.position.x, pano.position.z, dome.visible); plierGrue(g, cam.position.z);
      poserArc(g, cam.position, pano.position.x, pano.position.z, ouest.visible && !ouest.userData.zc, arc.visible && butte.visible); poserButte(g, cam.position, pano.position.x, pano.position.z, butte.visible); if (g.drawRange.count < g.index!.count || vu.equals(m.color)) return;
      vu.copy(m.color); for (let k = c.count - 4; k < c.count; k++) c.setXYZ(k, TOUR.or[0] / Math.max(vu.r, 1e-3), TOUR.or[1] / Math.max(vu.g, 1e-3), TOUR.or[2] / Math.max(vu.b, 1e-3));
      c.needsUpdate = true; }; }
  pano.name = 'lointain-panorama'; pano.renderOrder = -2; pano.matrixAutoUpdate = false; pano.frustumCulled = false; scene.add(pano);

  // Visibilité par secteur, pour la caméra du rendu qui commence (jeu ou prise de vue) : l'arc de secteurs à dessiner est le
  // complément de la plus longue suite de secteurs dont aucun objet ne coupe le champ. Si rien n'est dans le champ (caméra à
  // pic), un seul triangle est dessiné plutôt que rien : l'image de préchauffage (prechauffe.ts) prépare ainsi toujours le
  // programme, la texture et les tampons, quelle que soit sa caméra.
  const champ = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), vu = new Array<boolean>(CASES).fill(false), prev = scene.onBeforeRender;
  scene.onBeforeRender = (rd, sc, camera, ...rest) => {
    prev.call(scene, rd, sc, camera, ...rest); pont.suivre(camera);
    champ.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    pres = camera.matrixWorld.elements[12] > LOUVRE_PRES.x - (pres ? LOUVRE_PRES.marge : 0);
    for (let k = 0; k < CASES; k++) { const s = gv.spheres[k]; vu[k] = false;
      for (let q = 0; q < s.length && !vu[k]; q += 4) { sph.center.set(s[q], s[q + 1], s[q + 2]); sph.radius = s[q + 3]; vu[k] = champ.intersectsSphere(sph); } }
    let vide = 0, finVide = -1, suite = 0;
    for (let k = 0; k < 2 * CASES && suite < CASES; k++) { if (vu[k % CASES]) suite = 0; else if (++suite > vide) { vide = suite; finVide = k % CASES; } }
    const premier = (finVide + 1) % CASES;
    if (vide >= CASES) gv.geo.setDrawRange(0, 3); else gv.geo.setDrawRange(gv.debut[premier], gv.debut[premier + CASES - vide] - gv.debut[premier]);
  };
}
