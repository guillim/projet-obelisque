// Niveau fin des corps de foule (T371) : quand un modèle du paquet des personnes proches est en place, ses gens de foule les plus
// proches de la caméra sont dessinés avec les sommets mêmes de ce modèle, déjà en mémoire (1 120 à 1 240 triangles de corps, 95 à 380 de
// mèches) : même silhouette, mêmes cheveux, mêmes mains et mêmes textures que la personne dessinée en personnage complet, au lieu
// d'un casque de cheveux à facettes, d'ourlets en dents et de mains en biseau. La page n'en porte qu'une table de quelques Ko
// (foule-fin-data.ts, tools/humans/foule_fin.py : le sommet gardé pour chaque sommet du paquet). Deux os et lumière par sommet, comme
// les autres niveaux de la foule (crowdMat, materiaux.ts). Sans le paquet, rien de tout cela ne sert.
import * as THREE from 'three';
import { inflateRaw } from '../blob';
import { FIN_LOD, FIN_BIN } from '../foule-fin-data';
import { FOULE } from './foule';
import type { Proche } from './proches';
import { normalesDuNiveau } from './normales';

/** Liste de triangles du paquet reprise par la foule (0 proche, 1 : 40 %, 2 : 20 %). */
const LISTE = 2;
/** Niveaux de la foule (rang dans les maillages de `crowd`, rendu.ts) : 0 premiers rangs, 1 milieu, 2 fond (crowd-data.ts), 3 fin. */
export const FIN = 3;

/** Paliers avec le paquet, par niveau (fin, ≈ 750, ≈ 300 triangles) : [distance à la caméra (m), rang] où `rang` compte les corps de
 *  foule en vue plus proches ; on a le niveau si l'un des paliers est tenu. Le rang borne la dépense quand tout le public est en vue ;
 *  les paliers sans rang (9 et 16 m) sont ceux d'avant : personne n'est jamais plus grossier que sans le niveau fin. */
export const PALIERS: readonly (readonly [number, number])[][] = [[[10, 40]], [[9, Infinity], [12, 36]], [[16, Infinity], [30, 40]]];
/** Marges pour garder un niveau (m, rangs) : un pas en avant ou en arrière ne fait pas clignoter. */
export const GARDE_M = 0.5, GARDE_R = 6;
/** Sans le paquet : les deux seuils de T78. */
const SANS = [9, 16] as const;

/** Niveau d'une personne des foules à la distance d ; `avant` : son niveau à l'image d'avant ; `rang` : corps de foule en vue plus
 *  proches qu'elle ; `paquet` : le niveau fin de son modèle est prêt. Appelée par personne et par image : boucles à indice, un
 *  `for…of` y créait 600 objets par image (t241-alloc). */
export function niveauFoule(d: number, avant: number, rang: number, paquet: boolean): number {
  const ordre = avant === FIN ? -1 : avant;   // du plus fin (−1) au plus grossier (2)
  if (!paquet) { for (let n = 0; n < 2; n++) if (d < SANS[n] + (ordre <= n ? GARDE_M : -GARDE_M)) return n; return 2; }
  for (let n = 0; n < 3; n++) { const g = ordre < n; const p = PALIERS[n]; for (let k = 0; k < p.length; k++) if (d < p[k][0] + (g ? GARDE_M : -GARDE_M) && rang < p[k][1] + (g ? GARDE_R : 0)) return n === 0 ? FIN : n - 1; }
  return 2;
}

// Table livrée : par modèle de la foule, dans l'ordre des listes du paquet, un bit par triangle de mèches (gardé ou non), puis pour chaque
// sommet, dans l'ordre où la liste le cite la première fois, l'écart jusqu'au sommet qui le remplace (zigzag sur 16 bits, octets bas d'abord).
let table: Uint8Array | null = null;
/** Liste de triangles allégée du corps (`coupe` faux) ou des mèches du modèle `slot` de la foule ; vide s'il n'a pas de mèches. */
export function listeFine(mod: Proche, slot: number, coupe: boolean): Uint32Array {
  if (!table) { const b = atob(FIN_BIN); table = inflateRaw(Uint8Array.from(b, c => c.charCodeAt(0)), FIN_LOD.taille); }
  let o = 0; for (let s = 0; s < slot; s++) for (const l of FIN_LOD.modeles[s].l) o += (l[0] + 7 >> 3) + l[1] * 2;
  for (const [j, [nt, ns]] of FIN_LOD.modeles[slot].l.entries()) {
    const l = mod.listes[j]; if (l.coupe !== coupe) { o += (nt + 7 >> 3) + ns * 2; continue; }
    const ix0 = l.idx[LISTE]; if (nt && ix0.length !== nt * 3) throw new Error('foule : niveau fin d’un autre paquet');
    const ix: number[] = []; for (let t = 0; t < ix0.length; t += 3) if (!nt || table[o + (t / 3 >> 3)] >> (t / 3 & 7) & 1) ix.push(ix0[t], ix0[t + 1], ix0[t + 2]);
    o += nt + 7 >> 3;
    const rang = new Map<number, number>(), som: number[] = []; for (const v of ix) if (!rang.has(v)) { rang.set(v, som.length); som.push(v); }
    if (som.length !== ns) throw new Error('foule : niveau fin d’un autre paquet');
    const garde = (v: number) => { const r = rang.get(v)!, z = table![o + r] | table![o + ns + r] << 8; return som[r + (z >>> 1 ^ -(z & 1))]; };
    const P = mod.pos, un = (a: number, b: number) => P[a * 3] === P[b * 3] && P[a * 3 + 1] === P[b * 3 + 1] && P[a * 3 + 2] === P[b * 3 + 2], out: number[] = [];
    for (let t = 0; t < ix.length; t += 3) { const a = garde(ix[t]), b = garde(ix[t + 1]), c = garde(ix[t + 2]); if (!un(a, b) && !un(b, c) && !un(a, c)) out.push(a, b, c); }
    return Uint32Array.from(out);
  }
  return new Uint32Array(0);
}

/** Un côté d'atlas compte pour UV_M mètres dans le voisinage d'un sommet : deux vêtements superposés, sur deux îlots, ne se confondent pas. */
const UV_M = 1;
/** Remplit la géométrie `g` du corps et `mec` des mèches découpées avec le niveau fin du modèle `slot` de la foule. `corps` : son corps de foule au
 *  niveau 0, dont chaque sommet prend l’ombre propre cuite (longueur de la normale, foule-ombre.ts) du même vêtement : la clarté est la
 *  même d'un niveau à l'autre. Les attributs d'instance ne sont pas touchés. Rend vrai si le modèle a des mèches. */
export function poserFin(mod: Proche, slot: number, corps: THREE.BufferGeometry, g: THREE.BufferGeometry, mec: THREE.BufferGeometry): boolean {
  const pc = corps.getAttribute('position').array, nc = corps.getAttribute('normal').array, nv = pc.length / 3;
  const clarte = Float32Array.from({ length: nv }, (_, i) => Math.hypot(nc[i * 3], nc[i * 3 + 1], nc[i * 3 + 2])), uc = corps.getAttribute('aUv').array, kc = corps.getAttribute('aClasse').array, d2 = new Float32Array(nv);
  const remplir = (geo: THREE.BufferGeometry, coupe: boolean): boolean => {
    const idx = listeFine(mod, slot, coupe); if (!idx.length) return false;
    const rang = new Map<number, number>(), src: number[] = [], ix = new Uint16Array(idx.length);
    for (let j = 0; j < idx.length; j++) { let r = rang.get(idx[j]); if (r === undefined) { rang.set(idx[j], r = src.length); src.push(idx[j]); } ix[j] = r; }
    // T434 : les normales de ce niveau, pas celles du modèle entier ; les mèches gardent celles de leur boule
    const N = coupe ? mod.nrm : normalesDuNiveau(mod.pos, mod.nrm, mod.uv, idx);
    const n = src.length, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), os = new Uint8Array(n * 2), poids = new Uint8Array(n);
    src.forEach((i, k) => {
      const x = mod.pos[i * 3], y = mod.pos[i * 3 + 1], z = mod.pos[i * 3 + 2];
      let c = 1;
      if (!coupe) {
        // le sommet le plus proche, sur le corps et dans l'atlas, dit de quel vêtement il s'agit (sa classe) ; l'ombre est la moyenne des
        // sommets de ce vêtement alentour. Par la seule position, l'ourlet d'un haut prenait l'ombre du pantalon qu'il couvre : un V sombre au bas du
        // dos, qui se lisait comme des fesses nues
        let b = Infinity, k = 0, sw = 0, sc = 0;
        for (let v = 0; v < nv; v++) { const du = (uc[v * 2] - mod.uv[i * 2]) * UV_M, dv = (uc[v * 2 + 1] - mod.uv[i * 2 + 1]) * UV_M; d2[v] = (pc[v * 3] - x) ** 2 + (pc[v * 3 + 1] - y) ** 2 + (pc[v * 3 + 2] - z) ** 2; const q = d2[v] + du * du + dv * dv; if (q < b) { b = q; k = kc[v]; } }
        let pres = Infinity; for (let v = 0; v < nv; v++) if (kc[v] === k && d2[v] < pres) pres = d2[v];
        const r2 = (1.5 * Math.sqrt(pres) + 0.02) ** 2; for (let v = 0; v < nv; v++) if (kc[v] === k && d2[v] <= r2) { const w = 1 / (d2[v] + 1e-4); sw += w; sc += w * clarte[v]; }
        c = sc / sw;
      }
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
      for (let q = 0; q < 3; q++) { pos[k * 3 + q] = mod.pos[i * 3 + q]; nrm[k * 3 + q] = N[i * 3 + q] / l * c; }
      uv[k * 2] = mod.uv[i * 2]; uv[k * 2 + 1] = mod.uv[i * 2 + 1];
      // les deux os les plus lourds (un poids nul peut porter autre chose qu'un os, poing.ts)
      let a = 0, e = -1; for (let q = 1; q < 4; q++) if (mod.bw[i * 4 + q] > mod.bw[i * 4 + a]) a = q;
      for (let q = 0; q < 4; q++) if (q !== a && mod.bw[i * 4 + q] > 0 && (e < 0 || mod.bw[i * 4 + q] > mod.bw[i * 4 + e])) e = q;
      const wa = mod.bw[i * 4 + a], we = e < 0 ? 0 : mod.bw[i * 4 + e];
      os[k * 2] = mod.bi[i * 4 + a]; os[k * 2 + 1] = mod.bi[i * 4 + (e < 0 ? a : e)]; poids[k] = Math.round(255 * wa / (wa + we));
    });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aOs', new THREE.BufferAttribute(os, 2)); geo.setAttribute('aPoids', new THREE.BufferAttribute(poids, 1, true));
    // couleur et classe par sommet : elles ne se lisent que hors texture, et ici tout triangle a ses UV
    geo.setAttribute('aCouleur', new THREE.BufferAttribute(new Uint8Array(n * 3).fill(128), 3, true)); geo.setAttribute('aClasse', new THREE.BufferAttribute(new Uint8Array(n), 1));
    geo.setIndex(new THREE.BufferAttribute(ix, 1)); return true;
  };
  if (FIN_LOD.modeles[slot].nom !== FOULE[slot].nom) throw new Error('foule : ordre des modèles du niveau fin');
  remplir(g, false); return remplir(mec, true);
}
