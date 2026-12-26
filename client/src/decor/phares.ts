// T257 — Phares et feux des voitures, la nuit du festival seulement : la lumière des phares sur la chaussée (deux nappes chaudes
// qui se rejoignent devant la voiture, étirées vers l'avant) et un voile rouge derrière, plus fort au freinage.
//
// Un seul maillage pour toutes les voitures, un appel de dessin, créé au premier passage de nuit (rien au chargement, rien de
// jour) : des éventails de triangles en couleurs de sommets, additifs, sur le programme des flaques des réverbères
// (`nuit-flaques` : même matière, mêmes attributs), donc aucun programme ni texture de plus. Trois éventails se recouvrent
// devant la voiture (une nappe large et une par phare) : leurs lumières s'ajoutent, d'où deux taches distinctes près du
// pare-chocs qui se fondent en une seule plus loin. Essayé d'abord en mélange multiplicatif (l'image × (1 + lumière), qui garde
// joints et peinture) : le sol de nuit n'a presque pas de rouge, la nappe restait faible et verdâtre.
//
// Les sommets sont écrits par le processeur à chaque image, dans la pose même de la voiture (aucun retard), puis ramenés vers la
// caméra le long de la ligne de visée jusqu'à `PHARES.h` au-dessus de la chaussée : la nappe passe ainsi au-dessus des dalles
// (10 cm) et des bordures (12 cm) sans bouger à l'écran, et tout ce qui est plus haut la cache.
import * as THREE from 'three';
import { ECLAIRS_U, poserEclairs } from './eclairs';
import { halfX, halfY, revSolides, STATICS, staticGap, staticZ, WORLD } from '../../../shared/world';

/** Réglages. Couleurs en sRGB, force : part de la couleur ajoutée à l'image au centre d'un éventail. */
export const PHARES = {
  nuit: false,
  /** hauteur (m) où la nappe est ramenée le long de la ligne de visée : au-dessus des dalles et des bordures */
  h: 0.16,
  /** au-delà de `loin` m de la caméra, plus de nappe ; fondu sur les `fondu` derniers mètres (aucune bascule) */
  loin: 100, fondu: 24,
  /** allumage et extinction (s), temps pendant lequel une voiture sans conducteur qui vient de rouler reste allumée (s) */
  monte: 0.35, veille: 6,
  /** nappe large, nappe d'un phare, voile rouge (au repos, au freinage) */
  large: { c: 0xffc878, a: 0.34 }, phare: { c: 0xffdca0, a: 0.3 }, rouge: { c: 0xff1c0c, a: 0.05, frein: 0.2 },
  /** halos des feux, la nuit : phares (× la teinte du jour), feux arrière en veille (1 au freinage, 0,05 le jour) */
  haloAvant: 3.5, haloArriere: 0.5,
  /** teinte par instance des feux arrière allumés (4 au freinage, 1 éteints) */
  feuVeille: 2.2,
  /** portée (m, depuis le milieu de la voiture) quand rien ne l'arrête ; part gardée contre un mur */
  portee: 58, serre: 0.04,
  /** T395 : vitesse (m/s) à laquelle la lumière du sol regagne sa portée quand le solide s'écarte */
  ouvre: 25,
  /** T395 : le sol de la place prend lui-même la lumière des phares (decor/sol-nuit.ts) ; les éventails de devant ne servent plus que hors
   *  d'elle (rues, pont) et se fondent sur ces derniers mètres avant son bord (m) */
  seuil: 16,
};

/** Éventails d'une voiture : [avance du centre (m, depuis le phare ou le feu), demi-largeur, vers l'avant, vers l'arrière,
 *  évasement vers l'avant, segments, niveaux des anneaux], anneau par anneau [rayon relatif, niveau]. */
interface Eventail { c: number; w: number; av: number; ar: number; ev: number; seg: number; anneaux: readonly (readonly [number, number])[] }
const ANNEAUX = [[0.45, 0.6], [1, 0.2], [1.4, 0]] as const;
export const EVENTAILS: readonly Eventail[] = [
  { c: 13, w: 7, av: 30, ar: 10.4, ev: 0.45, seg: 10, anneaux: ANNEAUX },        // nappe large
  { c: 8, w: 3, av: 20, ar: 6.2, ev: 0.3, seg: 8, anneaux: ANNEAUX },      // phare gauche
  { c: 8, w: 3, av: 20, ar: 6.2, ev: 0.3, seg: 8, anneaux: ANNEAUX },      // phare droit
  { c: -1.3, w: 1.3, av: 1.5, ar: 2.2, ev: 0, seg: 6, anneaux: [[0.5, 0.5], [1.15, 0]] },   // feu arrière gauche
  { c: -1.3, w: 1.3, av: 1.5, ar: 2.2, ev: 0, seg: 6, anneaux: [[0.5, 0.5], [1.15, 0]] },   // feu arrière droit
];
/** Genre de feux : deux phares (voitures, et la monoplace depuis T430 : deux blocs au bout de l'aileron avant), un seul (moto). */
export const DEUX = 0, UN = 1;

// --- Gabarit : sommets d'une voiture dans son repère (avance, écart), niveau (0 à 1), éventail ---
const gab = (() => {
  const lf: number[] = [], ls: number[] = [], nv: number[] = [], ev: number[] = [], idx: number[] = [];
  for (const [k, e] of EVENTAILS.entries()) {
    const o = lf.length;
    lf.push(0); ls.push(0); nv.push(1); ev.push(k);
    for (const [r, n] of e.anneaux) for (let s = 0; s < e.seg; s++) {
      const a = s / e.seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      lf.push(ca * r * (ca >= 0 ? e.av : e.ar)); ls.push(sa * r * e.w * (1 + e.ev * Math.max(0, ca))); nv.push(n); ev.push(k);
    }
    for (let s = 0; s < e.seg; s++) { const s1 = (s + 1) % e.seg; idx.push(o, o + 1 + s1, o + 1 + s); }
    for (let a = 1; a < e.anneaux.length; a++) for (let s = 0; s < e.seg; s++) {
      const s1 = (s + 1) % e.seg, i0 = o + 1 + (a - 1) * e.seg, i1 = o + 1 + a * e.seg;
      idx.push(i0 + s, i0 + s1, i1 + s1, i0 + s, i1 + s1, i1 + s);
    }
  }
  return { lf: Float32Array.from(lf), ls: Float32Array.from(ls), nv: Float32Array.from(nv), ev: Uint8Array.from(ev), idx, n: lf.length };
})();
/** Sommets et triangles de la nappe d'une voiture. */
export const SOMMETS = gab.n, TRIANGLES = gab.idx.length / 3;
/** Voitures éclairées à la fois (les premières de la flotte à moins de `PHARES.loin` de la caméra). */
export const PLACES = 14;

// --- Ce qui arrête le faisceau : les solides hauts et larges (murs, palais, pavillons, socles), sur une grille de 1 m ---
const MARGE = 12, GW = Math.ceil(2 * (WORLD.halfW + MARGE)), GH = Math.ceil(2 * (WORLD.halfH + MARGE));
let grille: Uint8Array | null = null, grilleN = -1;
function batir(): Uint8Array {
  const g = grille ?? new Uint8Array(GW * GH); g.fill(0);
  for (let k = 0; k < STATICS.length; k++) {
    const s = STATICS[k], rx = s.kind === 'circle' ? s.r : halfX(s), ry = s.kind === 'circle' ? s.r : halfY(s);
    // ni les potelets, ni les mâts, ni ce qui est plus bas qu'un phare
    if (staticZ(s) < 0.9 || Math.max(rx, ry) < 0.9) continue;
    const x0 = Math.max(0, Math.floor(s.x - rx - 1 + WORLD.halfW + MARGE)), x1 = Math.min(GW - 1, Math.ceil(s.x + rx + 1 + WORLD.halfW + MARGE));
    const y0 = Math.max(0, Math.floor(s.y - ry - 1 + WORLD.halfH + MARGE)), y1 = Math.min(GH - 1, Math.ceil(s.y + ry + 1 + WORLD.halfH + MARGE));
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++)
      if (staticGap(s, gx + 0.5 - WORLD.halfW - MARGE, gy + 0.5 - WORLD.halfH - MARGE) <= 0.6) g[gy * GW + gx] = 1;
  }
  grilleN = revSolides(); return grille = g;
}
const plein = (g: Uint8Array, x: number, y: number): boolean => {
  const gx = Math.floor(x + WORLD.halfW + MARGE), gy = Math.floor(y + WORLD.halfH + MARGE);
  return gx >= 0 && gy >= 0 && gx < GW && gy < GH && g[gy * GW + gx] === 1;
};
/** Distance (m) depuis (x, y), le long du cap h, au premier solide haut devant la voiture (trois rayons : l'axe et les deux
 *  phares) ; `PHARES.portee` si rien. La grille suit `STATICS` (les pièces du festival n'y sont que de nuit). */
export function portee(x: number, y: number, h: number, depuis = 2): number {
  const g = grille && grilleN === revSolides() ? grille : batir(), c = Math.cos(h), s = Math.sin(h);
  for (let d = depuis; d < PHARES.portee; d += 1) for (let r = -1; r <= 1; r++)
    if (plein(g, x + c * d + s * r * 0.9, y + s * d - c * r * 0.9)) return d;
  return PHARES.portee;
}

// --- État par voiture de la flotte ---
interface Feu { x: number; y: number; h: number; genre: number; hx: number; hz: number; tx: number; tz: number; ech: number; nv: number; frein: number; q: number; r: number; veille: number; vu: boolean }
const feux: Feu[] = [];
let actifs: number[] = [];
const feu = (i: number): Feu => feux[i] ??= { x: 0, y: 0, h: 0, genre: 0, hx: 0, hz: 0, tx: 0, tz: 0, ech: 1, nv: 0, frein: 0, q: 1, r: 0, veille: 0, vu: false };

/** Début d'une image de la flotte : aucune voiture suivie. */
export function debutPhares(): void { actifs.length = 0; }

/** Niveau (0 à 1) des feux de la voiture `i` à la dernière image ; 0 de jour. */
export const niveauPhare = (i: number): number => PHARES.nuit && feux[i] ? feux[i].nv : 0;

/** Une voiture qui roule (ni garée ni coque), à chaque image de nuit : sa pose de rendu, ses feux (`genre`, phares à (hx, ±hz),
 *  feux arrière à (tx, ±tz)), `conduite` (quelqu'un au volant), |vitesse|, `eteinte` (épave, looping), freinage, taille (`fond`).
 *  Renvoie le niveau des feux (0 à 1), continu : il monte et descend en `PHARES.monte` s. */
export function phareVoiture(i: number, x: number, y: number, h: number, genre: number, hx: number, hz: number, tx: number, tz: number,
  conduite: boolean, v: number, eteinte: boolean, frein: number, ech: number, dt: number): number {
  const f = feu(i);
  f.x = x; f.y = y; f.h = h; f.genre = genre; f.hx = hx; f.hz = hz; f.tx = tx; f.tz = tz; f.ech = ech;
  if (v > 0.5) f.veille = PHARES.veille; else f.veille = Math.max(0, f.veille - dt);
  const allume = !eteinte && (conduite || f.veille > 0), pas = dt / PHARES.monte;
  // la portée se cherche pour les voitures allumées seulement ; elle se resserre et se rouvre sans saut
  if (allume || f.nv > 0) {
    const cible = Math.max(PHARES.serre, Math.min(1, (portee(x, y, h) - hx) / (PHARES.portee - hx)));
    f.q = f.vu && f.nv > 0 ? f.q + (cible - f.q) * Math.min(1, dt * 9) : cible;
    // T395 : la lumière du sol s'arrête net à sa portée : dans un virage, le bord d'un mur la rouvrait de 9 m par image, un éclair
    const bout = PHARES.portee * cible; f.r = f.vu && f.nv > 0 ? (bout < f.r ? f.r + (bout - f.r) * Math.min(1, dt * 9) : Math.min(bout, f.r + PHARES.ouvre * dt)) : bout;
  }
  f.nv = allume ? Math.min(1, f.nv + pas) : Math.max(0, f.nv - pas);
  f.frein += (frein - f.frein) * Math.min(1, dt * 14);
  f.vu = true;
  if (f.nv > 0) actifs.push(i);
  return f.nv;
}

// --- Maillage ---
let maille: THREE.Mesh | null = null;
const plage = { start: 0, count: 0 }, plageC = { start: 0, count: 0 };
const force = new Float32Array(5), teintes = new Float32Array(15), coul = new THREE.Color();
for (const [k, c] of [PHARES.large.c, PHARES.phare.c, PHARES.phare.c, PHARES.rouge.c, PHARES.rouge.c].entries()) { coul.setHex(c); teintes[k * 3] = coul.r; teintes[k * 3 + 1] = coul.g; teintes[k * 3 + 2] = coul.b; }

/** Matière des nappes : celle des flaques des réverbères (mêmes paramètres, donc même programme). */
export function matierePhares(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false,
    blending: THREE.AdditiveBlending });
}
function creer(scene: THREE.Scene): THREE.Mesh {
  const geo = new THREE.BufferGeometry(), n = PLACES * SOMMETS, col = new Float32Array(n * 4), nor = new Float32Array(n * 3), idx: number[] = [];
  for (let k = 0; k < n; k++) { const e = gab.ev[k % SOMMETS]; col[k * 4] = teintes[e * 3]; col[k * 4 + 1] = teintes[e * 3 + 1]; col[k * 4 + 2] = teintes[e * 3 + 2]; nor[k * 3 + 1] = 1; }
  for (let p = 0; p < PLACES; p++) for (const i of gab.idx) idx.push(p * SOMMETS + i);
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), c = new THREE.BufferAttribute(col, 4);
  pos.setUsage(THREE.DynamicDrawUsage); c.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos); geo.setAttribute('color', c); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx); geo.setDrawRange(0, 0);
  const m = new THREE.Mesh(geo, matierePhares());
  // juste après la peinture de la chaussée (−5), avant tout autre transparent : les vitres et les fumées se dessinent par-dessus
  m.name = 't257-phares'; m.frustumCulled = false; m.renderOrder = -4; m.visible = false; m.matrixAutoUpdate = false;
  scene.add(m); return m;
}

/** Appelé par `eclairer` (decor/nuit.ts) à chaque changement de monde : les feux ne s'allument qu'à la nuit du festival. Le
 *  maillage est créé au premier passage de nuit. */
export function pharesDeNuit(on: boolean, scene: THREE.Scene | null = null): void {
  PHARES.nuit = on;
  if (on && scene && (!maille || maille.parent !== scene)) maille = creer(scene);
  if (maille && !on) { maille.visible = false; maille.geometry.setDrawRange(0, 0); }
  if (!on) { eclairs.n = 0; ECLAIRS_U.uPharesN.value = 0; }
  if (!on) for (const f of feux) if (f) { f.nv = 0; f.veille = 0; f.vu = false; }
}

/** Maillage des nappes (null tant que la nuit n'a pas été vue). */
export const maillagePhares = (): THREE.Mesh | null => maille;

/** Part des éventails de devant pour une voiture en (x, y) : 1 hors de la place, 0 à `seuil` m du bord et au-delà. */
const hors = (x: number, y: number) => { const d = Math.max(Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH); return Math.max(0, Math.min(1, 1 + d / PHARES.seuil)); };
/** Les phares allumés de l'image, pour le sol (decor/sol-nuit.ts) et pour ce qui se tient devant : pose, avance du nez, portée (m) jusqu'au
 *  premier solide, niveau fondu avec la distance. Places réutilisées, les plus proches de la caméra d'abord servies par `actifs`. */
export interface Eclair { x: number; y: number; h: number; nez: number; portee: number; nv: number;
  /** T430 : voitures devant, `nc` triplets [avance depuis le nez, écart à gauche, demi-largeur] : elles coupent la lumière du sol */ nc: number; caches: Float32Array }
const CACHES = 3;
const eclairs = { n: 0, l: Array.from({ length: PLACES }, (): Eclair => ({ x: 0, y: 0, h: 0, nez: 0, portee: 0, nv: 0, nc: 0, caches: new Float32Array(CACHES * 3) })) };
export const eclairsPhares = () => eclairs;
/** Les voitures suivies qui se tiennent dans le faisceau de `f`, à moins de 30 m. */
function coupures(f: Feu, e: Eclair, ch: number, sh: number): void {
  e.nc = 0;
  for (let i = 0; i < feux.length && e.nc < CACHES; i++) {
    const o = feux[i]; if (!o || o === f || !o.vu) continue;
    const dx = o.x - f.x, dy = o.y - f.y, a = dx * ch + dy * sh - e.nez, l = dy * ch - dx * sh; if (a < 1 || a > 30 || Math.abs(l) > 3 + 0.3 * a) continue;
    const t = Math.abs(Math.sin(o.h - f.h)), k = e.nc++ * 3; e.caches[k] = a; e.caches[k + 1] = l; e.caches[k + 2] = (o.genre === UN ? 0.35 : 0.9) + 1.3 * t;
  }
}

/** Écrit les nappes des voitures suivies depuis `debutPhares`, pour une caméra en `cam` (repère du rendu). Renvoie leur nombre. */
export function poserPhares(cam: THREE.Vector3): number {
  if (!maille) return 0;
  const geo = maille.geometry, pa = geo.attributes.position as THREE.BufferAttribute, ca = geo.attributes.color as THREE.BufferAttribute;
  const pos = pa.array as Float32Array, col = ca.array as Float32Array, t = Math.min(0.6, PHARES.h / Math.max(0.3, cam.y));
  let n = 0; eclairs.n = 0;
  for (let a = 0; a < actifs.length && n < PLACES; a++) {
    const f = feux[actifs[a]], dx = f.x - cam.x, dz = -f.y - cam.z, d = Math.sqrt(dx * dx + dz * dz);
    const k = f.nv * f.ech * Math.min(1, (PHARES.loin - d) / PHARES.fondu);
    if (k <= 0.004) continue;
    const ch = Math.cos(f.h), sh = Math.sin(f.h), kAv = k, kEv = kAv * hors(f.x, f.y), un = f.genre !== DEUX;
    if (kAv > 0) { const e = eclairs.l[eclairs.n++]; e.x = f.x; e.y = f.y; e.h = f.h; e.nez = f.hx * f.ech; e.portee = f.r; e.nv = kAv; coupures(f, e, ch, sh); }
    // force des cinq éventails ; moto : un seul phare, dans l'axe
    force[0] = PHARES.large.a * kEv; force[1] = PHARES.phare.a * kEv * (un ? 1.5 : 1); force[2] = un ? 0 : force[1];
    force[3] = force[4] = (PHARES.rouge.a + (PHARES.rouge.frein - PHARES.rouge.a) * f.frein) * k;
    const o = n * SOMMETS;
    for (let v = 0; v < SOMMETS; v++) {
      const e = gab.ev[v], E = EVENTAILS[e], avant = e < 3, larg = un && e === 0 ? 0.75 : 1;
      // centre de l'éventail : devant le phare ou derrière le feu, de son côté
      const cf = (avant ? f.hx : f.tx) + E.c, cs = e === 0 || (un && avant) ? 0 : (e % 2 ? -1 : 1) * (avant ? f.hz * 1.3 : f.tz * 0.7);
      // éventail éteint (second phare de la moto) : replié sur son centre, aucun pixel
      const vif = force[e] > 0 ? 1 : 0;
      let lf = (cf + gab.lf[v] * vif) * f.ech;
      const ls = (cs + gab.ls[v] * larg * vif) * f.ech;
      // un solide devant : le faisceau se resserre vers la voiture
      if (avant && lf > f.hx) lf = f.hx + (lf - f.hx) * f.q;
      const wx = f.x + ch * lf + sh * ls, wz = -(f.y + sh * lf - ch * ls), i3 = (o + v) * 3;
      pos[i3] = wx + (cam.x - wx) * t; pos[i3 + 1] = cam.y * t; pos[i3 + 2] = wz + (cam.z - wz) * t;
      col[(o + v) * 4 + 3] = force[e] * gab.nv[v];
    }
    n++;
  }
  poserEclairs(eclairs.l, eclairs.n, cam.x, cam.z);
  geo.setDrawRange(0, n * TRIANGLES * 3); maille.visible = PHARES.nuit && n > 0;
  if (n > 0) {
    // seule la part écrite part vers la carte graphique (plages réutilisées : rien n'est créé par image)
    plage.count = n * SOMMETS * 3; plageC.count = n * SOMMETS * 4;
    pa.updateRanges.length = 0; ca.updateRanges.length = 0; pa.updateRanges.push(plage); ca.updateRanges.push(plageC);
    pa.needsUpdate = true; ca.needsUpdate = true;
  }
  return n;
}
