// Corps des foules (T78) : les 200 personnes d'ambiance et les 150 spectateurs prennent la silhouette, la peau, les cheveux et les
// vêtements des modèles du paquet des personnes proches (tools/humans/foule.py : quatre modèles, trois niveaux, aucune texture :
// couleur et classe par sommet). Ici : lecture des données, et la tenue de chacun (haut, bas, cheveux, hâle, taille, maintien),
// tirée des mêmes listes que les promeneurs, pour qu'une personne tirée de la foule garde la sienne en devenant un personnage complet.
import * as THREE from 'three';
import { CROWD_LOD, CROWD_BIN } from '../crowd-data';
import { unpackBlob } from '../blob';
import { HAUTS, BAS, NB_HAUTS, VIF } from './tenues';

export const FOULE = CROWD_LOD.modeles;
/** Nombres par personne dans `Tenues.t` : haut (r, v, b ; −1 : d'origine), bas, cheveux, gain de la peau, taille, carrure, maintien
 *  (rang de la boucle jouée à l'arrêt). Les douze premiers sont ceux qu'attend un modèle du paquet (people.look). */
export const TENUE = 13;
/** Tenue donnée à people.look pour une personne tirée de la foule : rang du modèle dans le paquet, et où lire ses douze nombres. */
export interface Tenue { rang: number; t: Float32Array; o: number }
export interface Tenues { t: Float32Array; /** haut (0xrrggbb) du profil de repli, quand le paquet manque */ haut: Uint32Array }
// Boucles de maintien de la foule d'ambiance (B161), rangs dans CROWD_LOOPS (rendu.ts) : attente simple (3), puis appui sur une
// jambe et son miroir, main sur la hanche, main à la poche, mains dans le dos, mains sur les hanches ; parts sur vingt
const MAINTIENS = [3, 3, 3, 3, 6, 6, 6, 6, 7, 7, 7, 7, 8, 8, 9, 9, 10, 10, 11, 3];
// Sans le grain du tissu, un haut sable ou crème se lit comme un torse nu à distance : ces deux places de HAUTS deviennent lilas et gris anthracite
const PAS_PEAU: Record<number, number> = { 4: 15, 10: 16 };
const HALE = 0.9;
/** Rang du maintien de maintiens.ts (`Pose.maintien`) qui joue le même clip que la boucle l de la foule d'ambiance (3 : attente, 4 : parle, 6 à 11). */
export const maintienDe = (l: number): number => [10, 10, 10, 10, 11, 10, 0, 1, 2, 5, 6, 7][l] ?? 10;   // une personne sur deux un peu plus hâlée (même gain que porte la variante d'un modèle du paquet)

/** Géométries [modèle][niveau] : position, normale (calculée ici, lissée à travers les sommets dédoublés aux frontières de
 *  classe), deux os et le poids du premier, couleur (sRGB) et classe par sommet. */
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
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('aOs', new THREE.BufferAttribute(new Uint8Array(bin, n.b, n.nv * 2), 2)); g.setAttribute('aPoids', new THREE.BufferAttribute(new Uint8Array(bin, n.w, n.nv), 1, true));
    g.setAttribute('aCouleur', new THREE.BufferAttribute(new Uint8Array(bin, n.c, n.nv * 3), 3, true)); g.setAttribute('aClasse', new THREE.BufferAttribute(new Uint8Array(bin, n.k, n.nv), 1));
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
  if (hex < 0) t.set([-1, 0, 0], o + 6); else { HEX.setHex(hex); t.set([HEX.r, HEX.g, HEX.b], o + 6); }
  t[o + 9] = gain * (v >= va.length ? HALE : 1);
}
/** Tenue de chacun (pf : modèle de la foule, 0..3 ; (hx, hy) : sa place ; marcheur : il garde l'attente simple). Tirage stable par
 *  rang ; parmi soixante-quatre tirages on garde celui que portent le moins de voisins du même modèle à moins de 3 m (le même haut
 *  compte cent fois les mêmes cheveux, et un voisin proche plus qu'un lointain) : pas de jumeaux côte à côte aux premiers rangs ;
 *  le même haut chez un voisin d'un autre modèle à moins de 1,8 m compte aussi. Un haut vif n'est proposé qu'au premier tirage
 *  (sinon la règle, qui cherche les hauts rares, en mettrait partout) et les trois hauts vifs comptent pour le même. */
export function tenuesFoule(n: number, pf: ArrayLike<number>, hx: ArrayLike<number>, hy: ArrayLike<number>, marcheur: (i: number) => boolean): Tenues {
  const t = new Float32Array(n * TENUE), haut = new Uint32Array(n), choix = new Int16Array(n * 2), NB = BAS.length / 3;
  for (let i = 0; i < n; i++) {
    const nv = FOULE[pf[i]].variantes.length * 2; let mh = 0, mv = 0, mb = 0, pire = 1e9;
    for (let k = 0; k < 64 && pire > 0; k++) {
      const h1 = hache(i, k * 4) % NB_HAUTS, vif = h1 === VIF && !k && hache(i, 3) % 5 < 2, h2 = h1 === VIF ? (VIF + 1 + hache(i, k * 4 + 3) % (NB_HAUTS - 1)) % NB_HAUTS : h1;
      const h = vif ? NB_HAUTS + Math.floor(hache(i, 3) / 5) % 3 : PAS_PEAU[h2] ?? h2, v = hache(i, k * 4 + 1) % nv;
      let memes = 0; for (let j = 0; j < i; j++) { const d = Math.hypot(hx[j] - hx[i], hy[j] - hy[i]), hj = choix[j * 2], meme = hj === h || (hj >= NB_HAUTS && h >= NB_HAUTS);
        if (pf[j] === pf[i]) { if (d < 3) memes += ((meme ? 100 : 0) + (choix[j * 2 + 1] === v ? 1 : 0)) * (3 - d) * (3 - d); }
        else if (meme && d < 1.8) memes += 30 * (1.8 - d) * (1.8 - d); }
      if (memes < pire) { pire = memes; mh = h; mv = v; mb = hache(i, k * 4 + 2) % NB; }
    }
    choix[i * 2] = mh; choix[i * 2 + 1] = mv; ecrire(t, i * TENUE, pf[i], mv, mh, mb);
    const o = i * TENUE; t[o + 10] = 0.97 + 0.06 * (hache(i, 97) % 1000) / 999; t[o + 11] = 0.96 + 0.08 * (hache(i, 98) % 1000) / 999; t[o + 12] = marcheur(i) ? 3 : MAINTIENS[hache(i, 99) % MAINTIENS.length];
    haut[i] = t[o] < 0 ? FOULE[pf[i]].haut : HEX.setRGB(t[o], t[o + 1], t[o + 2]).getHex();
  }
  return { t, haut };
}
/** Tenue fixe (la chanteuse) : modèle de la foule par son nom, haut donné (0xrrggbb), bas d'origine, variante de cheveux ; hTete :
 *  hauteur voulue de l'os de la tête (m), le corps du paquet est mis à cette taille (sa bouche reste devant le micro). */
export function tenueFixe(nom: string, haut: number, variante: number, hTete: number): { repli: number; tenue: Tenue } {
  const s = FOULE.findIndex(m => m.nom === nom), t = new Float32Array(TENUE); if (s < 0) throw new Error('foule : modèle ' + nom);
  ecrire(t, 0, s, variante, 0, 1); HEX.setHex(haut); t.set([HEX.r, HEX.g, HEX.b], 0); t[10] = t[11] = hTete / FOULE[s].joints[5][1]; t[12] = 3;
  return { repli: FOULE[s].repli, tenue: { rang: FOULE[s].rang, t, o: 0 } };
}
