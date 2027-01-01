// Corps des foules (T78) : les 200 personnes d'ambiance et les 150 spectateurs prennent la silhouette, la peau, les cheveux et les
// vêtements des modèles du paquet des personnes proches (tools/humans/foule.py : sept modèles depuis T303, trois niveaux, aucune texture :
// couleur et classe par sommet). Ici : lecture des données, et la tenue de chacun (haut, bas, cheveux, hâle, taille, maintien),
// tirée des mêmes listes que les promeneurs, pour qu'une personne tirée de la foule garde la sienne en devenant un personnage complet.
import type { Pose } from './couche';
import { ombreCuite } from './foule-ombre';
import { CLIPS } from './squelette';
import * as THREE from 'three';
import { CROWD_LOD, CROWD_BIN } from '../crowd-data';
import { unpackBlob } from '../blob';
import { HAUTS, BAS, NB_HAUTS, ORIGINE_BAS, ORIGINE_HAUT, VIF } from './tenues';

export const FOULE = CROWD_LOD.modeles;
/** Nombres par personne dans `Tenues.t` : haut (r, v, b ; −1 : d'origine), bas, cheveux, gain de la peau, taille, carrure, maintien
 *  (rang de la boucle jouée à l'arrêt). Les douze premiers sont ceux qu'attend un modèle du paquet (people.look). */
export const TENUE = 13;
/** Tenue donnée à people.look pour une personne tirée de la foule : rang du modèle dans le paquet, et où lire ses douze nombres. */
export interface Tenue { rang: number; t: Float32Array; o: number }
export interface Tenues { t: Float32Array; modele: Uint8Array; /** haut (0xrrggbb) du profil de repli, quand le paquet manque */ haut: Uint32Array }
// Boucles de maintien de la foule d'ambiance (B161), rangs dans CROWD_LOOPS (rendu.ts) : attente simple (3), puis appui sur une
// jambe et son miroir, main sur la hanche, main à la poche, mains dans le dos, mains sur les hanches ; parts sur vingt
/** Taille et carrure tirées par personne. T262 : taille de 0,925 à 1,075 (0,97 à 1,03 avant : à 25 px de haut tout le monde avait la même) ;
 *  la carrure reste de 0,96 à 1,04 : un pixel de large au plus à cette distance, et elle règle la foulée des marcheurs. */
export const TAILLE = [0.925, 1.075], CARRURE = [0.96, 1.04];
const MAINTIENS = [6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 8, 8, 9, 10, 10, 11, 3];
const HALE = 0.9;
const RANGS = [10, 10, 10, 10, 11, 10, 0, 1, 2, 5, 6, 7];
/** Rang du maintien de maintiens.ts (`Pose.maintien`) qui joue le même clip que la boucle l de la foule d'ambiance (3 : attente, 4 : parle, 6 à 11). */
export const maintienDe = (l: number): number => RANGS[l] ?? 10;   // une personne sur deux un peu plus hâlée (même gain que porte la variante d'un modèle du paquet)

/** T1232 : une composante de la teinte de cheveux d'une personne, pour la coque de son corps de foule s et sa silhouette : sous la même teinte,
 *  la tête sculptée a le reflet de ses brins, que la coque n'a pas (gain et appoint relevés au relais, foule_tete.mjs). Négative : sans teinte. */
export const teinteLoin = (s: number, c: number): number => { const q = FOULE[s].coque; return c < 0 ? c : c * q[0] + q[1]; };
/** Géométries [modèle][niveau] : position, normale (calculée ici, lissée à travers les sommets dédoublés aux frontières de
 *  classe), deux os et le poids du premier, couleur (sRGB), classe et UV par sommet. */
export function geometriesFoule(): THREE.BufferGeometry[][] {
  const bin = unpackBlob(CROWD_BIN, CROWD_LOD.segs, CROWD_LOD.taille);
  return FOULE.map(m => m.niveaux.map(n => {
    const p = new Int16Array(bin, n.p, n.nv * 3), ix = new Uint16Array(bin, n.i, n.ni), pos = Float32Array.from(p, x => x / 1000), nrm = new Float32Array(n.nv * 3);
    const cle = new Map<number, number>(), un = new Uint16Array(n.nv), acc = new Float32Array(n.nv * 3);
    for (let i = 0; i < n.nv; i++) { const q = (p[i * 3] + 2048) * 16777216 + (p[i * 3 + 1] + 2048) * 4096 + p[i * 3 + 2] + 2048; let w = cle.get(q); if (w === undefined) { w = i; cle.set(q, w); } un[i] = w; }
    for (let j = 0; j < n.ni; j += 3) {
      const a = ix[j] * 3, b = ix[j + 1] * 3, c = ix[j + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      for (const s of [ix[j], ix[j + 1], ix[j + 2]]) { const o = un[s] * 3; acc[o] += uy * vz - uz * vy; acc[o + 1] += uz * vx - ux * vz; acc[o + 2] += ux * vy - uy * vx; }
    }
    for (let i = 0; i < n.nv; i++) { const o = un[i] * 3, l = Math.hypot(acc[o], acc[o + 1], acc[o + 2]) || 1; nrm[i * 3] = acc[o] / l; nrm[i * 3 + 1] = acc[o + 1] / l; nrm[i * 3 + 2] = acc[o + 2] / l; }
    // T258 : l'ombre propre cuite voyage dans la longueur de la normale (foule-ombre.ts)
    const ombre = ombreCuite(pos, nrm, ix, new Uint8Array(bin, n.k, n.nv));
    for (let i = 0; i < n.nv; i++) { nrm[i * 3] *= ombre[i]; nrm[i * 3 + 1] *= ombre[i]; nrm[i * 3 + 2] *= ombre[i]; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('aOs', new THREE.BufferAttribute(new Uint8Array(bin, n.b, n.nv * 2), 2)); g.setAttribute('aPoids', new THREE.BufferAttribute(new Uint8Array(bin, n.w, n.nv), 1, true));
    g.setAttribute('aCouleur', new THREE.BufferAttribute(new Uint8Array(bin, n.c, n.nv * 3), 3, true)); g.setAttribute('aClasse', new THREE.BufferAttribute(new Uint8Array(bin, n.k, n.nv), 1));
    // T96 : UV de l'atlas du modèle (12 bits ; 65535 : triangle sans texture, mèches et coque de cheveux, rendu -1)
    g.setAttribute('aUv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(bin, n.u, n.nv * 2), x => x === 65535 ? -1 : x / 4095), 2));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    return g;
  }));
}

const hache = (i: number, k: number) => { let h = (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; return (h ^ (h >>> 15)) >>> 0; };
const HEX = new THREE.Color();
/** Écrit une tenue : variante (cheveux et peau) v du modèle s, haut et bas par leur rang dans HAUTS et BAS. */
function ecrire(t: Float32Array, o: number, s: number, v: number, haut: number, bas: number): void {
  const va = FOULE[s].variantes, [hex, gain] = va[v % va.length];
  t.set([HAUTS[haut * 3], HAUTS[haut * 3 + 1], HAUTS[haut * 3 + 2], BAS[bas * 3], BAS[bas * 3 + 1], BAS[bas * 3 + 2]], o);
  const r = FOULE[s].rang * 3; if (t[o] < 0) t.set(ORIGINE_HAUT.subarray(r, r + 3), o); if (t[o + 3] < 0) t.set(ORIGINE_BAS.subarray(r, r + 3), o + 3);
  if (hex < 0) t.set([-1, 0, 0], o + 6); else { HEX.setHex(hex); t.set([HEX.r, HEX.g, HEX.b], o + 6); }
  t[o + 9] = gain * (v >= va.length ? HALE : 1);
}
/** Modèles que porte aussi un joueur (manifeste du paquet, `joueurs`) : la foule n'en prend jamais les cheveux d'origine, pour
 *  qu'aucun voisin du joueur ne soit son sosie. */
const DES_JOUEURS = ['h1', 'f1'];
/** Deux hauts que l'œil confond à la caméra du jeu : écart CIELAB (couleurs sRGB 0xrrggbb) sous ECART_HAUT. */
const ECART_HAUT = 25;
export const lab = (hex: number): [number, number, number] => {
  const [r, g, b] = [hex >> 16, hex >> 8 & 255, hex & 255].map(c => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const f = (t: number) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  return [116 * y - 16, 500 * (f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505) - y), 200 * (y - f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089))];
};
/** T398 : trois bruns très sombres étaient trois « coiffures différentes » : trois femmes frisées aux cheveux noirs dans une même image, règle respectée. Deux
 *  chevelures sombres du même corps comptent pour la même. Cheveux d'origine sombres : h3, h5, f3 (luminance de leur atlas ≤ 0,015). */
const SOMBRES_D_ORIGINE = ['h3', 'h5', 'f3'];
export const teteDe = (nom: string, hex: number): number => (hex < 0 ? SOMBRES_D_ORIGINE.includes(nom) : lab(hex)[0] < 22) ? -2 : hex;
/** Parts des corps dans les foules (T303), sur leur somme (56) : l'homme fort h4 un sur huit, la jupe f3 un sur sept, les autres
 *  se partagent le reste. Un modèle absent de la table (ajouté à foule.py sans passer ici) prend la part moyenne. */
export const PARTS: Record<string, number> = { h1: 8, f1: 9, h3: 8, f2: 8, h4: 7, h5: 8, f3: 8 };
/** Poids du quota : chaque personne de trop d'un corps, sur sa part des gens déjà habillés, coûte QUOTA à ce corps (une de moins
 *  le favorise d'autant). Sans lui la règle des voisins décidait seule des parts dans une foule serrée : au concert 7,3 % de h3
 *  (une seule coiffure, donc écarté plus souvent) et 16,7 % de h4. 25 : un voisin du même corps coûte 130 à 1,4 m, 29 à 1,5 m, 5 à 2,5 m (les
 *  voisins proches l'emportent donc toujours) ; mesuré sur les 350 personnes : h4 12,6 %, f3 14,3 %. */
export const QUOTA = 25;
const part = (s: number) => PARTS[FOULE[s].nom] ?? 8, SOMME = FOULE.reduce((a, _, s) => a + part(s), 0);
/** Corps que la personne i prend quand aucun voisin ne l'en empêche : tirage stable par rang, selon PARTS. Le modèle 0 à 3 que
 *  tire la simulation (shared/concert.ts, shared/ambiance.ts) n'est plus lu : il ne connaît que quatre corps. */
export const prefere = (i: number): number => { let r = hache(i, 5) % SOMME; for (let s = 0; s < FOULE.length; s++) { r -= part(s); if (r < 0) return s; } return 0; };
/** Modèle et tenue de chacun ((hx, hy) : sa place ; marcheur : il garde l'attente simple). Tirage stable par rang ; de tous les
 *  modèles, cheveux et hauts on garde le moins ressemblant aux voisins à moins de 3 m : d'abord un modèle que personne n'y
 *  porte (le plus en retard sur sa part, QUOTA, puis celui de `prefere`), à défaut ni les mêmes
 *  cheveux ni un haut proche, un voisin proche comptant plus qu'un lointain ; un haut proche chez un voisin d'un autre modèle à
 *  moins de 1,8 m compte aussi. Un haut vif n'est proposé qu'au premier tirage (sinon la règle, qui cherche les hauts rares, en
 *  mettrait partout) et les trois hauts vifs comptent pour le même. */
export function tenuesFoule(n: number, hx: ArrayLike<number>, hy: ArrayLike<number>, marcheur: (i: number) => boolean): Tenues {
  const t = new Float32Array(n * TENUE), haut = new Uint32Array(n), modele = new Uint8Array(n), NB = BAS.length / 3;
  const cheveux = new Int32Array(n), hauts = new Int16Array(n), teinte: [number, number, number][] = [], vifs = new Uint8Array(n);
  const HEXH = Array.from({ length: HAUTS.length / 3 }, (_, h) => HAUTS[h * 3] < 0 ? -1 : HEX.setRGB(HAUTS[h * 3], HAUTS[h * 3 + 1], HAUTS[h * 3 + 2]).getHex());
  const compte = new Uint16Array(FOULE.length);
  const LAB_H = HEXH.map(h => h < 0 ? null : lab(h)), HAUT_M = FOULE.map(m => { const r = m.rang * 3; return ORIGINE_HAUT[r] < 0 ? m.haut : HEX.setRGB(ORIGINE_HAUT[r], ORIGINE_HAUT[r + 1], ORIGINE_HAUT[r + 2]).getHex(); }), LAB_M = HAUT_M.map(lab);
  for (let i = 0; i < n; i++) {
    // voisins déjà habillés à moins de 3 m : place, poids
    const vois: [number, number][] = [];
    for (let j = 0; j < i; j++) { const d = Math.hypot(hx[j] - hx[i], hy[j] - hy[i]); if (d < 3) vois.push([j, d]); }
    // un haut vif à une personne sur dix au premier rang venu (sinon la règle, qui cherche les hauts rares, en mettrait partout)
    const vif = hache(i, 3) % (5 * NB_HAUTS) < 2, hVif = NB_HAUTS + Math.floor(hache(i, 3) / 5) % 3;
    let ms = 0, mh = 0, mv = 0, pire = Infinity; const pf = prefere(i);
    const quota = FOULE.map((_, q) => QUOTA * (compte[q] + 1 - (i + 1) * part(q) / SOMME));
    // tous les modèles, cheveux et hauts : le moins ressemblant aux voisins ; à égalité, le corps préféré (PARTS) puis le hasard
    for (let s = 0; s < FOULE.length; s++) {
      const va = FOULE[s].variantes, joueur = DES_JOUEURS.includes(FOULE[s].nom);
      for (let v = 0; v < va.length * 2; v++) {
        const c = va[v % va.length][0]; if (joueur && va.length > 1 && c < 0) continue;
        for (let h1 = 0; h1 < NB_HAUTS; h1++) {
          if (h1 === VIF && !vif) continue;
          const h = h1 === VIF ? hVif : h1, L = LAB_H[h] ?? LAB_M[s];
          let memes = (s === pf ? 0 : 0.5) + quota[s] + hache(i, 200 + s * 256 + v * 16 + h1) / 2 ** 33 - (h1 === VIF ? 1 : 0);
          const tc = teteDe(FOULE[s].nom, c);
          for (const [j, d] of vois) {
            const o = teinte[j], proche = Math.hypot(o[0] - L[0], o[1] - L[1], o[2] - L[2]) < ECART_HAUT || (!!vifs[j] && h1 === VIF);
            const p = (3.2 - d) * (3.2 - d) * (d < 1.5 ? 4 : 1);
            if (modele[j] === s) memes += (10 + (cheveux[j] === tc ? 100 : 0) + (proche ? 100 : 0) + (hauts[j] === h ? 800 : 0)) * p;
            else if (proche && d < 1.8) memes += 100 * p;
          }
          if (memes < pire) { pire = memes; ms = s; mh = h; mv = v; }
        }
      }
    }
    const mb = hache(i, 2) % NB;
    compte[ms]++; hauts[i] = mh; modele[i] = ms; cheveux[i] = teteDe(FOULE[ms].nom, FOULE[ms].variantes[mv % FOULE[ms].variantes.length][0]); teinte[i] = LAB_H[mh] ?? LAB_M[ms]; vifs[i] = mh >= NB_HAUTS && mh < NB_HAUTS + 3 ? 1 : 0;
    ecrire(t, i * TENUE, ms, mv, mh, mb);
    const o = i * TENUE; t[o + 10] = TAILLE[0] + (TAILLE[1] - TAILLE[0]) * (hache(i, 97) % 1000) / 999; t[o + 11] = CARRURE[0] + (CARRURE[1] - CARRURE[0]) * (hache(i, 98) % 1000) / 999; t[o + 12] = marcheur(i) ? 3 : MAINTIENS[hache(i, 99) % MAINTIENS.length];
    haut[i] = HEXH[mh] < 0 ? HAUT_M[ms] : HEXH[mh];
  }
  return { t, haut, modele };
}
/** Tenue fixe (la chanteuse) : modèle de la foule par son nom, haut donné (0xrrggbb), bas d'origine, variante de cheveux ; hTete :
 *  hauteur voulue de l'os de la tête (m), le corps du paquet est mis à cette taille (sa bouche reste devant le micro). */
export function tenueFixe(nom: string, haut: number, variante: number, hTete: number): { repli: number; tenue: Tenue } {
  const s = FOULE.findIndex(m => m.nom === nom), t = new Float32Array(TENUE); if (s < 0) throw new Error('foule : modèle ' + nom);
  ecrire(t, 0, s, variante, 0, 1); HEX.setHex(haut); t.set([HEX.r, HEX.g, HEX.b], 0); t[10] = t[11] = hTete / FOULE[s].joints[5][1]; t[12] = 3;
  return { repli: FOULE[s].repli, tenue: { rang: FOULE[s].rang, t, o: 0 } };
}

/** Longueur de foulée (m par cycle de marche) du corps de foule du modèle s à la carrure donnée (B196 ; T220 : la carrure et non la
 *  taille, c'est elle qui met le corps à l'échelle dans le sens de la marche) : celle du clip à l'échelle de
 *  ses jambes, comme le personnage complet du même modèle (locomotion.ts : vitesse du clip × durée × hauteur du bassin). */
export const fouleeFoule = (s: number, carrure: number) => CLIPS.marche.speed * CLIPS.marche.dur * FOULE[s].joints[0][1] * carrure;

/** Pose d'un spectateur du concert dessiné en personnage complet (concert.ts). Il ne danse que dans ses trois boucles de concert ;
 *  poussé (B42, il marche) ou devant une bagarre (B43, attente), il prend son maintien, et raccord.ts fond le passage. Mêler la
 *  danse bras levés à la marche faisait sauter les mains de 30 cm en une image. */
export function poseSpectateur(o: { x: number; y: number; h: number; speed: number; boucle: number; danse: number; loopT: number; maintien: number; maintienT?: number; loin: boolean }, q: Pose = { x: 0, y: 0, h: 0, phase: 0, speed: 0 }): Pose {
  q.x = o.x; q.y = o.y; q.h = o.h; q.speed = o.speed; q.loop = o.boucle < 3 ? o.danse : undefined; q.loopT = o.loopT; q.maintien = maintienDe(o.maintien); q.maintienT = o.maintienT; q.loin = o.loin; return q;
}
