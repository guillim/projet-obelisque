// Le décor du Grand Prix (T733, T735), construit au chargement et caché, en quatre maillages : le ruban d'enrobé (le matériau du sol
// de la place avec sa petite carte : même programme, mêmes ombres), tout le reste à couleurs de sommets (murets, vibreurs, ligne à
// damier, cases de la grille, portique), et les cinq feux du portique, dont seules les couleurs changent ; le public (gp-public.ts) ;
// et la lumière de
// fin d'après-midi du monde, faite des seules lumières et de la brume de la scène (le soleil garde sa direction : les ombres du sol sont cuites).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BARRIERE_EP, BORD, bordure, courbure, demi, DEPART_S, FEUX, grille, LARGE, LONGUEUR, PILOTES, pose, TRONCONS } from '@shared/gp';
import { WORLD } from '@shared/world';
import { materiau, variante } from '../zones/zones';
import { box, colored, cyl, vcFlat, type Part } from './outils';
import { geometriesFoule } from '../personnages/foule';
import { drapeauxGp } from './gp-drapeaux';
import { publicGp } from './gp-public';

const ROUGE = 0xc8282c, BLANC = 0xf2f2ee, NOIR = 0x17181c, BETON = 0xb9b7b0, BETON2 = 0xa9a7a1;
/** Lampe éteinte, rouge (pur, à 1 : au-delà, le rendu le tire au rose) et verte (à 2 : à 1, terne, T756). */
const ETEINT = new THREE.Color(0x2a0806), ALLUME = new THREE.Color(1, 0, 0), VERT = new THREE.Color(0, 2, 0.25);
/** T756 : la rampe des feux, lue depuis la queue de grille : un boîtier d'1,3 m par feu, sous la traverse, au-dessus de la caméra. */
const BOITIER = 1.3, ECART_FEU = 1.5, LAMPE = 0.54, BAS_FEU = 3.4;
const SOIR = { soleil: 0xffc27a, hemi: 0xc9b6d8, brume: 0xe8b98c };
/** Dessus du ruban : au-dessus des bordures (0,12 m) qu'il recouvre là où la piste traverse un trottoir. Les voitures y roulent
 *  (`poserRuban`). MURET : hauteur des murets, depuis la chaussée. */
export const RUBAN = 0.14, MURET = 0.8;
/** Un virage a ses vibreurs et ses murets rouges et blancs au-delà de cette courbure (rayon de 110 m). */
const VIRAGE = 1 / 110;

/** Des quadrilatères à une couleur chacun, dans le repère du rendu : une face vue par face, rien dessous ni derrière. */
class Faces {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private c = new THREE.Color();
  private u = new THREE.Vector3(); private v = new THREE.Vector3();
  /** Coins dans le sens direct vu de dehors : [x, y, z] de la simulation, z la hauteur. */
  quad(a: number[], b: number[], c: number[], d: number[], teinte: number): void {
    const n = this.u.set(b[0] - a[0], b[2] - a[2], -(b[1] - a[1])).cross(this.v.set(d[0] - a[0], d[2] - a[2], -(d[1] - a[1]))).normalize(); this.c.setHex(teinte);
    for (const p of [a, b, c, a, c, d]) { this.pos.push(p[0], p[2], -p[1]); this.nor.push(n.x, n.y, n.z); this.col.push(this.c.r, this.c.g, this.c.b); }
  }
  geometrie(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); for (const [k, t] of [['position', this.pos], ['normal', this.nor], ['color', this.col]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(t, 3)); return g;
  }
}
const en = (s: number, e: number, z: number): number[] => { const q = pose(s, e); return [q.x, q.y, z]; };

/** Les murets : trois faces vues (piste, dessus, dehors), béton clair en ligne droite, rouges et blancs dans les virages. */
function murets(f: Faces): void {
  let raie = 0;
  for (const { s, boite: b } of TRONCONS) {
    const c = b.ca ?? 1, d = b.sa ?? 0, n = Math.ceil(b.hw * 2 / 3), l = b.hw * 2 / n, vif = Math.abs(courbure(s)) > VIRAGE;
    const coin = (u: number, v: number, z: number) => [b.x + c * u - d * v, b.y + d * u + c * v, z];
    for (let k = 0; k < n; k++) {
      const u0 = -b.hw + l * k, u1 = u0 + l, h = BARRIERE_EP, t = raie++ % 2 ? (vif ? BLANC : BETON) : vif ? ROUGE : BETON2;
      f.quad(coin(u0, -h, 0), coin(u1, -h, 0), coin(u1, -h, MURET), coin(u0, -h, MURET), t);
      f.quad(coin(u1, h, 0), coin(u0, h, 0), coin(u0, h, MURET), coin(u1, h, MURET), t);
      f.quad(coin(u0, -h, MURET), coin(u1, -h, MURET), coin(u1, h, MURET), coin(u0, h, MURET), t);
    }
  }
}
/** Les vibreurs : à la corde de chaque virage, une bande en pente douce (3,5 cm au bord) de dents rouges et blanches de 1,5 m. */
function vibreurs(f: Faces): void {
  for (let s = 0, k = 0; s < LONGUEUR; s += 1.5, k++) {
    const c = courbure(s); if (Math.abs(c) < VIRAGE) continue;
    const cote = Math.sign(c), l0 = demi(s), l1 = demi(s + 1.5), z0 = RUBAN + 0.004, z1 = RUBAN + 0.035;
    const a = en(s, cote * (l0 - 1), z0), b = en(s + 1.5, cote * (l1 - 1), z0), d = en(s, cote * (l0 + 0.25), z1), g = en(s + 1.5, cote * (l1 + 0.25), z1), t = k % 2 ? BLANC : ROUGE;
    if (cote > 0) f.quad(a, b, g, d, t); else f.quad(d, g, b, a, t);
  }
}
/** T762 : la carte est celle de la piste la plus large, d'un muret à l'autre (REF). Le long de chaque muret, une bande de RIVE m garde
 *  ses vraies dimensions : la raie, à RAIE de l'axe sur la carte, est partout large de 42 cm et centrée à 20 cm du bord. Entre les deux
 *  bandes, seule la gomme (à GOMME de l'axe, 1,5 m dans un passage serré) s'écarte avec la piste, comme les voitures. */
const REF = LARGE + BORD + BARRIERE_EP, RAIE = LARGE - 0.2, RIVE = 1.6, GOMME = 4;
/** La carte du ruban, en travers de la piste : luminance de l'enrobé (la gomme en fonce deux bandes, les bords s'éclaircissent de
 *  poussière), raies blanches des bords ; aucune ombre cuite. Le long, un ton par plaque d'enrobé. */
function carteRuban(): THREE.DataTexture {
  const l = 64, h = 2048, d = new Uint8Array(l * h * 2), hasard = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < h; j++) {
    const e = Math.abs((j + 0.5) / h - 0.5) * WORLD.halfH * 2; if (e > REF + 0.3) continue;
    const gomme = Math.exp(-(((e - GOMME) / 2.4) ** 2)), bord = Math.max(0, Math.min(1, (e - REF + 3) / 2)), raie = Math.max(0, 1 - Math.abs(e - RAIE) / 0.21);
    for (let i = 0; i < l; i++) {
      const y = 104 - 17 * gomme + 12 * bord + 8 * (hasard(i + 1) - 0.5) + 6 * (hasard(i * 57 + j * 3.7) - 0.5);
      const o = (j * l + i) * 2; d[o] = y + (222 - y) * Math.min(1, raie * 1.6);
    }
  }
  const t = new THREE.DataTexture(d, l, h, THREE.RGFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.unpackAlignment = 1;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const uni = (d: number[], f: THREE.PixelFormat): THREE.DataTexture => { const t = new THREE.DataTexture(new Uint8Array(d), 1, 1, f); t.unpackAlignment = 1; t.needsUpdate = true; return t; };
/** Le ruban : une nappe de 2 m en 2 m d'un muret à l'autre, dont la carte suit la piste (u : l'abscisse, v : l'écart) ;
 *  quatre sommets en travers : les deux murets et les deux rives. */
function ruban(scene: THREE.Scene): THREE.Mesh | null {
  const sol = materiau(scene, 'sol'); if (!sol) return null;
  // chrominance neutre ; masque : tout en asphalte
  const tex = new Map<string, THREE.Texture>([['carte', carteRuban()], ['chroma', uni([128, 128], THREE.RGFormat)], ['masque', uni([0, 0, 255, 0], THREE.RGBAFormat)]]);
  const mat = variante(sol, { nom: 'gp-enrobe', base: 'sol', tex: { map: 'carte', groundC: 'chroma', matMask: 'masque' } }, tex);
  const n = Math.round(LONGUEUR / 2), pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let k = 0; k <= n; k++) for (let j = 0; j < 4; j++) {
    const s = k * LONGUEUR / n, cote = j < 2 ? -1 : 1, rive = j % 3 ? RIVE : 0, q = pose(s, cote * (bordure(s) - rive));
    pos.push(q.x, RUBAN, -q.y); nor.push(0, 1, 0); uv.push(s / (WORLD.halfW * 2), 0.5 + cote * (REF - rive) / (WORLD.halfH * 2));
    if (k < n && j < 3) { const i = k * 4 + j; idx.push(i, i + 4, i + 5, i, i + 5, i + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const o = new THREE.Mesh(g, mat); o.name = 'gp-ruban'; o.receiveShadow = true; return o;
}

export interface DecorGp { montrer(n: boolean): void; /** Nombre de feux allumés, de gauche à droite, rouges ou (T756, au départ) verts. */ allumer(n: number, vert?: boolean): void;
  /** Un pas de `dt` s des deux drapeaux : agités ou au repos. */ agiter(dt: number, vert: boolean, damier: boolean): void }
export function decorGp(scene: THREE.Scene): DecorGp {
  const p: Part[] = [];
  /** Un pavé posé sur le ruban en (x, y), tourné selon le cap h : longueur le long du cap, hauteur, largeur, base à z0. */
  const pave = (x: number, y: number, h: number, l: number, ht: number, ep: number, z0: number, c: number) =>
    p.push([box(l, ht, ep, 0, z0 + ht / 2, 0).rotateY(h).translate(x, RUBAN, -y), c]);
  // la ligne à damier d'un bord à l'autre, le portique au-dessus, d'un muret à l'autre
  const cases = Math.round(demi(DEPART_S) * 2), large = demi(DEPART_S) * 2 / cases, mur = bordure(DEPART_S) + 0.15, carreaux = Math.round(mur * 2 / 0.72), pas = mur * 2 / carreaux;
  for (let k = 0; k < cases; k++) for (let j = 0; j < 2; j++) { const q = pose(DEPART_S + j * 0.8, (k + 0.5 - cases / 2) * large); pave(q.x, q.y, q.h, 0.8, 0.012, large, 0, (k + j) % 2 ? NOIR : BLANC); }
  for (const s of [-1, 1]) { const q = pose(DEPART_S, s * mur); pave(q.x, q.y, q.h, 0.3, BAS_FEU + BOITIER + 0.8, 0.3, 0, NOIR); }
  for (let k = 0; k < carreaux; k++) for (let j = 0; j < 2; j++) { const q = pose(DEPART_S, (k + 0.5 - carreaux / 2) * pas); pave(q.x, q.y, q.h, 0.25, 0.4, pas + 0.03, BAS_FEU + BOITIER + j * 0.4, (k + j) % 2 ? NOIR : BLANC); }
  // Les cases de la grille : un trait devant le nez de chaque voiture et deux retours
  for (let k = 0; k < PILOTES; k++) {
    const g = grille(k), c = Math.cos(g.h), s = Math.sin(g.h);
    const trait = (av: number, lat: number, l: number, ep: number) => pave(g.x + c * av - s * lat, g.y + s * av + c * lat, g.h, l, 0.012, ep, 0, BLANC);
    trait(2.4, 0, 0.18, 2.5); for (const cote of [-1.25, 1.25]) trait(1.8, cote, 1.2, 0.14);
  }
  // Les cinq feux : un boîtier noir sous la traverse, une lampe ronde par boîtier, tournée vers la grille
  const lampes: Part[] = [], depart = pose(DEPART_S);
  for (let k = 0; k < FEUX; k++) {
    const e = (FEUX - 1) / 2 - k, q = pose(DEPART_S, e * ECART_FEU);
    pave(q.x, q.y, q.h, 0.24, BOITIER, ECART_FEU + 0.02, BAS_FEU, NOIR);
    lampes.push([cyl(LAMPE, LAMPE, 0.1, 20).rotateZ(Math.PI / 2).rotateY(depart.h).translate(q.x - Math.cos(depart.h) * 0.16, RUBAN + BAS_FEU + BOITIER / 2, -q.y + Math.sin(depart.h) * 0.16), 0]);
  }
  const f = new Faces(); murets(f); vibreurs(f);
  const m = new THREE.Mesh(mergeGeometries([colored(p), f.geometrie()])!, vcFlat); m.name = 'gp-circuit'; m.visible = false; scene.add(m);
  const enrobe = ruban(scene); if (enrobe) { enrobe.visible = false; enrobe.userData.mobile = true; scene.add(enrobe); }
  const feux = new THREE.Mesh(colored(lampes), vcFlat); feux.name = 'gp-feux'; feux.visible = false; scene.add(feux);
  const corps = geometriesFoule(), foule = publicGp(corps), drapeaux = drapeauxGp(corps); for (const l of corps) for (const g of l) g.dispose();
  for (const o of [foule, drapeaux.maille]) { o.visible = false; o.userData.mobile = true; scene.add(o); }
  const teintes = feux.geometry.attributes.color as THREE.BufferAttribute, parLampe = teintes.count / FEUX;
  let allumes = -1, verts = false;
  const allumer = (n: number, vert = false): void => {
    if (n === allumes && vert === verts) return; allumes = n; verts = vert;
    for (let i = 0; i < teintes.count; i++) { const c = Math.floor(i / parLampe) >= n ? ETEINT : vert ? VERT : ALLUME; teintes.setXYZ(i, c.r, c.g, c.b); }
    teintes.needsUpdate = true;
  };
  // T734 : la course est loin de la place : `mobile` les tient hors des pièces de la place que les lieux cessent de dessiner
  m.userData.mobile = feux.userData.mobile = true;
  allumer(0);

  let jour: { s: THREE.Color; h: THREE.Color; b: THREE.Color } | null = null;
  return {
    allumer, agiter: drapeaux.agiter,
    montrer(n) {
      m.visible = feux.visible = foule.visible = drapeaux.maille.visible = n; drapeaux.reposer(); if (enrobe) enrobe.visible = n;
      const sun = scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight | undefined;
      const hemi = scene.children.find(o => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight | undefined;
      const fog = scene.fog as THREE.Fog | null;
      if (!sun || !hemi || !fog) return;
      if (n && !jour) { jour = { s: sun.color.clone(), h: hemi.color.clone(), b: fog.color.clone() }; sun.color.set(SOIR.soleil); hemi.color.set(SOIR.hemi); fog.color.set(SOIR.brume); }
      else if (!n && jour) { sun.color.copy(jour.s); hemi.color.copy(jour.h); fog.color.copy(jour.b); jour = null; }
    },
  };
}
