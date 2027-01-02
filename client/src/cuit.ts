// T1444 (essai) : lumière cuite hors ligne, rue Royale, derrière `?cuit` (à mettre avant le `#`, éteint par défaut). Tout est calculé par
// `tools/cuit/cuire.py` : le ciel et les rebonds du soleil reçus par chaque point, rapportés à la lumière d'ambiance que le jeu donne déjà.
// Ici on ne fait que les poser pendant le chantier du lieu, sans rien ajouter par image qu'une lecture de texture sur ses murs :
//  - murs et devantures : un atlas de facteurs, lu par des coordonnées rangées dans `aFen.xy` (nul le jour dans tous les paquets) en
//    négatif, donc aucun tampon de plus ; un seul programme, celui des murs avec la clé `-cuit` ;
//  - pierre en relief et mobilier : un octet par sommet, multiplié dans la couleur ;
//  - sol : l'occlusion des pieds de mur, ajoutée à la couverture d'ombre de sa texture avant l'envoi.
import * as THREE from 'three';
import { ATTENTE_ESSAI_MS, envoyerVerifie, ESSAI, essaiAllume, noterEssai, recuEssai } from './cuit-essai';
import { deBase64, decompresser, type MailleZone, type PaquetZone } from './zones/paquet';

const FICHIER = 'cuit/royale-v1.txt', ATTENTE_MS = 4000;
/** Ombre la plus forte que l'occlusion peut donner au sol (sur 255) ; l'ombre portée du lieu vaut 153. */
const SOL_MAX = 255;
const voulu = (): boolean => (ESSAI && essaiAllume()) || (typeof location !== 'undefined' && /[?&]cuit(?:=1)?(?:&|$)/.test(location.search));

interface Plan { k: number; l: number; h: number; cartes: number[]; murs: Record<string, [number, number]>; sommets: Record<string, [number, number]>; sol: { x: number; z: number; pas: number; l: number; h: number; o: [number, number] }; atlas: [number, number] }
export interface Cuit { plan: Plan; prendre: (o: [number, number]) => Uint8Array }

/** Le fichier cuit, décompressé : `CUI1`, la longueur du plan, le plan (JSON), les octets. */
export function lireCuit(b: Uint8Array): Cuit {
  if (b[0] !== 67 || b[1] !== 85 || b[2] !== 73 || b[3] !== 49) throw new Error('lumière cuite illisible');
  const l = new DataView(b.buffer, b.byteOffset).getUint32(4, true), plan = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + l))) as Plan;
  return { plan, prendre: ([o, n]) => b.slice(8 + l + o, 8 + l + o + n) };
}

/** Cuit pour ce paquet-ci ? Autant de sommets que lui dans chaque maille cuite ; sinon le lieu garde sa lumière. */
export const convient = (p: Pick<PaquetZone, 'mailles'>, { murs, sommets }: Pick<Plan, 'murs' | 'sommets'>): boolean => [...Object.keys(murs), ...Object.keys(sommets)].every(nom => {
  const m = p.mailles.find(x => x.nom === nom); return !!m && m.att.position.a.length / 3 === (nom in murs ? murs[nom][1] / 2 : sommets[nom][1]);
});

/** Coordonnées de l'atlas dans `aFen.xy`, en négatif : un sommet sans carte garde 0, donc la lumière du jeu. Rend le nombre de sommets posés. */
export function poserMurs(m: MailleZone, num: Uint16Array, p: Plan): number {
  const P = m.att.position.a, F = m.att.aFen.a; let n = 0;
  for (let i = 0; i < num.length; i++) {
    if (!num[i]) continue;
    const c = 5 * (num[i] - 1), C = p.cartes, d = C[c + 2]; n++;
    F[4 * i] = -((P[3 * i] * C[c] + P[3 * i + 2] * C[c + 1]) * d + C[c + 3]) / p.l; F[4 * i + 1] = -(P[3 * i + 1] * d + C[c + 4]) / p.h;
  }
  return n;
}

/** Un octet par sommet (128 : inchangé) multiplié dans la couleur. */
export function poserSommets(m: MailleZone, o: Uint8Array): void {
  const { a, t } = m.att.color;
  for (let i = 0; i < o.length; i++) for (let k = 0; k < 3; k++) a[t * i + k] *= o[i] / 128;
}

/** La grille du sol dans la couverture d'ombre (canal V) de la feuille du lieu : 213 × 344 m, repliée en y (`Feuille`, tools/map/zones_outils.py). */
export function* poserSol(px: Uint8Array, L: number, H: number, s: Plan['sol'], g: Uint8Array): Generator<void, void, void> {
  const i0 = Math.ceil((s.x + 106.5) / 213 * L), i1 = Math.floor((s.x + (s.l - 1) * s.pas + 106.5) / 213 * L), y0 = -(s.z + (s.h - 1) * s.pas), y1 = -s.z;
  for (let j = Math.ceil((y0 + 172) / 344 * H), fin = Math.floor((y1 + 172) / 344 * H), n = 0; j < fin; j++) {
    const v = (-((j + 0.5) / H * 344 - 172) - s.z) / s.pas, b = Math.min(Math.max(Math.floor(v), 0), s.h - 2), fv = Math.min(Math.max(v - b, 0), 1), r = (j % H) * L;
    for (let i = i0; i < i1; i++) {
      const u = ((i + 0.5) / L * 213 - 106.5 - s.x) / s.pas, a = Math.min(Math.max(Math.floor(u), 0), s.l - 2), fu = Math.min(Math.max(u - a, 0), 1), q = b * s.l + a;
      const A = (g[q] * (1 - fu) + g[q + 1] * fu) * (1 - fv) + (g[q + s.l] * (1 - fu) + g[q + s.l + 1] * fu) * fv, k = 2 * (r + i) + 1, avant = px[k];
      if (avant < SOL_MAX) px[k] = avant + (SOL_MAX - avant) * (1 - A / 255);
    }
    if (++n % 64 === 0) yield;
  }
}

/** Le matériau d'un mur du lieu lit l'atlas : son facteur multiplie toute la lumière diffuse, et les reflets quand il assombrit. */
export function crochetCuit(m: THREE.Material, carte: { value: THREE.Texture }, k: number): void {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey;
  m.onBeforeCompile = function (this: THREE.Material, sh, r) {
    avant.call(this, sh, r); sh.uniforms.cuitCarte = carte;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCuit;')
      .replace('vFenC = aFen.x *', 'vCuit = aFen.x < 0.0 && aFen.w > -1.0 ? - aFen.xy : vec2( 0.0 );\n\tvFenC = max( aFen.x, 0.0 ) *');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D cuitCarte;\nvarying vec2 vCuit;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
	{ vec3 cuit = texture2D( cuitCarte, vCuit ).rgb; cuit = vCuit.x > 0.0 ? cuit * cuit * ${k.toFixed(2)} : vec3( 1.0 );
	  reflectedLight.directDiffuse *= cuit; reflectedLight.indirectDiffuse *= cuit; reflectedLight.indirectSpecular *= min( cuit, vec3( 1.0 ) ); }`);
  };
  m.customProgramCacheKey = function (this: THREE.Material) { return cle.call(this) + '-cuit'; };
}

/** Pendant le chantier d'un lieu, avant ses textures : pose ce qui va dans le paquet, puis rend ce qu'il reste à faire à ses matériaux.
 *  Nul drapeau éteint, hors de la rue Royale, ou si le fichier manque : le lieu s'ouvre comme avant. */
export function* cuire(nom: string, p: PaquetZone): Generator<void, ((mats: Map<string, THREE.Material | null>, textures: THREE.Texture[], r: THREE.WebGLRenderer) => void) | null, void> {
  if (nom !== 'royale' || !voulu()) return null;
  let c: Cuit | null = null, image: ImageBitmap | null = null, fini = false; const t = performance.now();
  (async () => {
    c = lireCuit(await decompresser(deBase64(await (await (ESSAI ? recuEssai(FICHIER) : fetch(FICHIER, { credentials: 'same-origin' }))).text())));
    image = await createImageBitmap(new Blob([c.prendre(c.plan.atlas) as BlobPart], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  })().catch(e => console.warn('lumière cuite', e)).finally(() => { fini = true; });
  while (!fini && performance.now() - t < (ESSAI ? ATTENTE_ESSAI_MS : ATTENTE_MS)) yield;
  const lu = c as Cuit | null, im = image as ImageBitmap | null; if (ESSAI && (!lu || !im)) noterEssai(fini ? 'lumière cuite non posée' : `lumière cuite pas arrivée en ${ATTENTE_ESSAI_MS / 1000} s`);
  if (!lu || !im) return null;
  if (!convient(p, lu.plan)) { console.warn('lumière cuite : autre version du paquet', nom); im.close(); return null; }
  for (const m of p.mailles) {
    const a = lu.plan.murs[m.nom], s = lu.plan.sommets[m.nom];
    if (a) poserMurs(m, new Uint16Array(lu.prendre(a).buffer), lu.plan); else if (s) poserSommets(m, lu.prendre(s)); else continue;
    yield;
  }
  const sol = p.tex.find(x => x.nom === 'sol'); if (sol) yield* poserSol(sol.data, sol.l, sol.h, lu.plan.sol, lu.prendre(lu.plan.sol.o));
  return (mats, textures, r) => {
    const x = new THREE.Texture(im); x.flipY = false; x.anisotropy = 4; x.minFilter = THREE.LinearMipmapLinearFilter; x.needsUpdate = true; x.onUpdate = () => { im.close(); };
    textures.push(x); ESSAI ? envoyerVerifie(r, x, 'lumière') : r.initTexture(x);
    for (const d of p.mats) { const m = mats.get(d.nom); if (d.base === 't38-vitres' && m) crochetCuit(m, { value: x }, lu.plan.k); }
  };
}
