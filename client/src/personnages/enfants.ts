// Rendu des enfants et de leurs parents devant les vitrines (T482, comportements.md, personnages.md), touchés ou non. Deux lots (lots.ts), un
// par modèle du paquet dont ils portent les textures : h5 (garçons, pères) et f1 (filles, mères), donc deux appels de dessin en tout, avec
// le matériau de la foule et son programme. À sa vitrine, chacun suit les gestes de shared/comportements/enfants.ts, sur les clips
// d'attente. Sorti de la foule (un coup, une voiture), il a la pose que le personnage complet aurait (rendu.ts, `corpsPose` : titubement, chute,
// relevé, marche), reportée sur son propre squelette ; le passage de l'une à l'autre est fondu.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { specX, specY, type Crowd } from '@shared/concert';
import { ACCROUPI, estEnfant, FILLE, GARCON, GENS, geste, gesteDe, tirage, type Personne } from '@shared/comportements/enfants';
import { META } from '../humans-data';
import { YEUX_META } from '../yeux-data';
import { deuxOs } from './deux-os';
import { adulte, cartable, casquette, coiffure, COUETTES, CRANE, craneDe, decoudre, enfantiner, jupe, MOP, poserTete, proportions, QUEUE } from './enfants-corps';
import { envoyerLignes } from './envoi';
import { FOULE, TENUE } from './foule';
import { poserFin } from './foule-fine';
import { boutABout, Fiches, Lot, lotir, type Plan } from './lots';
import { texturerFoule } from './materiaux';
import { grainePromeneur, graineTenue, motifDe } from './motifs';
import type { CartesProche, Proche } from './proches';
import { B, CLIPS, creerMelange, miroir, NB, sstep, tourner, type Clip } from './squelette';
import { teintes } from './tenues';

const ROW = (NB * 3 + 1) * 4, V = THREE.Vector3;
/** Au-delà de PORTEE m rien n'est dessiné ; sur le dernier cinquième ils s'enfoncent (comme zones/recul.ts). */
export const PORTEE = 80;
/** Longueur des jambes d'un enfant, pour un adulte de 1 : sa foulée, à la même vitesse, est plus vive d'autant. */
export const JAMBE_ENFANT = 0.66;
/** Niveau de détail : [distance (m), rang parmi ceux en vue] pour ≈ 1 200, 750 et 300 triangles, puis 110 ; marges pour le garder. */
const PALIERS: readonly (readonly [number, number])[] = [[3.5, 1], [6, 1], [16, 6]], GARDE_M = 0.7, GARDE_R = 2;
export function niveauEnfant(d: number, rang: number, avant: number): number {
  for (let n = 0; n < 3; n++) { const g = avant <= n; if (d < PALIERS[n][0] + (g ? GARDE_M : -GARDE_M) && rang < PALIERS[n][1] + (g ? GARDE_R : 0)) return n; }
  return 3;
}
// Tenues d'enfants : hauts gais, bas, casquettes et cartables ; aucune près d'une peau (tenues.ts, t371-peau)
export const HAUTS_ENFANT = teintes([0xe9e6de, 0xcf2030, 0xf2dc3c, 0x38b4ac, 0x9dbfdc, 0x2c3b68, 0xd98cc8, 0x5b7fa8, 0x9fd8c0]);
export const BAS_ENFANT = teintes([0x2f3b5c, 0x8eb0d6, 0x5f6b78, 0x7c8454, 0xe4e2da]);
export const SACS_ENFANT = teintes([0x2c3b68, 0xcf2030, 0x2f6b52, 0x7a5a9a, 0x38b4ac]);
const CHEVEUX = teintes([0x2b211b, 0x54382a, 0x9a8058, 0x3e2b20, 0x1b1512]);

/** Pose d'une personne qu'un autre rendu calcule (rendu.ts) : rotations et places des os au repos R, corrections C, racine M. */
export interface CorpsPose { Q: THREE.Quaternion[]; P: THREE.Vector3[]; R: THREE.Vector3[]; C: THREE.Quaternion[]; M: THREE.Matrix4 }
interface Corps { p: Personne; i: number; R: THREE.Vector3[]; S: Float32Array; clip: Clip; ph: number; haut: number; bas: number; motif: number; chev: number; peau: number; coiffe: number; robe: boolean; sac: number; casq: number; voisin: number; niveau: number; d: number; vu: boolean
  /** où il est, son cap et sa taille dessinés ; `ca` : à sa place et tourné vers la vitrine (1), écarté (0) */ x: number; y: number; h: number; ex: number; ey: number; ca: number; sorti: CorpsPose | null
  /** dernière pose dessinée, et part qu'il en reste dans un passage */ Q: THREE.Quaternion[]; bassin: THREE.Vector3; reste: number; avant: boolean; t: number }
interface Modele { rang: number; slot: number; mat: THREE.Material; lot: Lot; f: Fiches; geos: THREE.BufferGeometry[]; n: number[]; J: THREE.Vector3[]; C: THREE.Quaternion[]; sommet: number }
/** Pièces de chaque lot : enfant (4 niveaux), adulte (3), puis ce qui se porte . */
const ADULTE = 4, COIFFE = 7, CASQUE = 11, SAC = 12, JUPE = 13, NOMS = ['h5', 'f1'] as const;
/** Durée (s) du passage de ses gestes à la pose d'un corps touché, et retour. */
const PASSE = 0.22;

export interface Enfants {
  /** Le modèle `rang` du paquet vient d'être posé : son squelette, ses corrections, ses sommets, ses textures. */
  fin(rang: number, mod: Proche, C: THREE.Quaternion[], cartes: CartesProche): void;
  /** Le rang (FOULE) du modèle que porte la personne de vitrine p. */
  modele(p: Personne): number;
  /** Une image. t : horloge des gestes, tp : du rendu ; `tenues` : celles de la foule, où sont celles des parents ; `sorti` : la pose de qui a
   *  quitté la foule, null pour qui n'est pas dessiné ; `ombre` : tache au sol (x, y, hauteur, longueur de 0 à 1). */
  dessiner(champ: THREE.Frustum, cam: THREE.Vector3, t: number, tp: number, foule: Crowd, tenues: Float32Array, sorti: (i: number) => CorpsPose | null, ombre: (x: number, y: number, g: number, k: number) => void): void;
  /** Tests et mesures. */
  etat(): { tris: number; gens: number; appels: number; niveaux: number[] };
  /** Tests : articulations de la personne n à sa dernière image, dans le monde du rendu ; null : pas dessinée. */
  os(n: number): THREE.Vector3[] | null;
  /** Tests : pièces dessinées de la personne n à la dernière image, et ses os (trois lignes de matrice par os). */
  pieces(n: number): { rang: number; geo: THREE.BufferGeometry; os: Float32Array }[];
}

export function creerEnfants(scene: THREE.Scene, geos: readonly (readonly THREE.BufferGeometry[])[], materiau: (slot: number, os: THREE.DataTexture) => THREE.Material, plan: Plan, corrections: (slot: number) => THREE.Quaternion[]): Enfants {
  const cap = Math.max(1, GENS.length), data = new Float32Array(ROW * cap);
  const os = new THREE.DataTexture(data, NB * 3 + 1, cap, THREE.RGBAFormat, THREE.FloatType); os.needsUpdate = true;
  const M = new THREE.Matrix4(), unir = (geo: THREE.BufferGeometry[]) => boutABout(geo, 'aClasse', geo.map((_, j) => j));
  // les cheveux sans texture (la coiffure d'adulte des corps de foule) ne sont pas à un enfant
  const sansCheveux = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const q = g.clone(), u = g.getAttribute('aUv'), k = g.getAttribute('aClasse'), i0 = g.index!.array, l: number[] = [];
    for (let t = 0; t < i0.length; t += 3) if (!(u.getX(i0[t + 2]) < 0 && k.getX(i0[t + 2]) === 3)) l.push(i0[t], i0[t + 1], i0[t + 2]); q.setIndex(l); return q; };
  const forme = (g: THREE.BufferGeometry, J: THREE.Vector3[], rang: number, fille: boolean, niveau: number) => { enfantiner(g.getAttribute('position').array as Float32Array, g.getAttribute('normal').array as Float32Array, g.getAttribute('aOs').array, J, fille); return poserTete(g, YEUX_META.modeles[rang], J, fille, niveau); };
  const ms: Modele[] = NOMS.map((nom, m) => {
    const slot = FOULE.findIndex(mo => mo.nom === nom), mo = FOULE[slot], mat = materiau(slot, os), lum = mo.lum[0], J = mo.joints.map(j => new V(j[0], j[1], j[2])), fille = m === 1, oeil = YEUX_META.modeles[mo.rang];
    const enf = [0, 1, 2].map(t => forme(sansCheveux(geos[slot][t]), J, mo.rang, fille, t + 1)), p0 = enf[0].getAttribute('position').array, o0 = enf[0].getAttribute('aOs').array, tete = craneDe(oeil), sommet = oeil.y + CRANE;
    const liste = [enf[0], ...enf, ...geos[slot].map(g => decoudre(g, J)), ...(fille ? [QUEUE, COUETTES] : [MOP, MOP]).flatMap(c => [true, false].map(fin => coiffure(tete, oeil, c, mo.lum[2], fin))), casquette(tete, oeil, lum, mo.lum[2]), cartable(p0, o0, J, lum),
      ...(fille ? [jupe(p0, o0, J, lum, true), jupe(p0, o0, J, lum, false)] : [])];
    const f = new Fiches(cap, 6, liste.length); lotir(mat, plan, f);
    const q = unir(liste), lot = new Lot(`lot-enfants-${m}`, q.g, mat, q.debuts, q.nombres, -4); scene.add(lot);
    return { rang: mo.rang, slot, mat, lot, f, geos: liste, n: liste.map(() => 0), J, C: corrections(slot), sommet };
  });

  const APPUIS = [CLIPS.pose_appui, miroir(CLIPS.pose_appui), CLIPS.idle, miroir(CLIPS.pose_appui)], corps: Corps[] = [];
  /** Tenue, squelette et voisin de chacun. */
  const habiller = () => { corps.length = 0; for (const p of GENS) {
    const m = ms[p.genre & 1], enfant = estEnfant(p), g = enfant ? proportions(m.J, m.sommet, p.taille, p.genre === FILLE) : adulte(m.J), r = (k: number) => tirage(p.n, 20 + k), choix = (t: Float32Array, k: number) => Math.floor(r(k) * t.length / 3) * 3;
    // celui à qui l'on tient la main, sinon le plus proche de la même vitrine
    let voisin = p.avec, d = 9; if (voisin < 0) GENS.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.y - p.y); if (q !== p && q.v === p.v && e < d) { d = e; voisin = i; } });
    corps.push({ p, i: -1, R: g.R, S: g.S, clip: APPUIS[Math.floor(r(0) * 4)], ph: r(1), haut: choix(HAUTS_ENFANT, 2), bas: choix(BAS_ENFANT, 3), motif: motifDe(grainePromeneur(p.n * 7 + 3)), chev: choix(CHEVEUX, 4), peau: 0.86 + 0.14 * r(5),
      coiffe: r(6) < 0.5 ? 0 : 2, robe: p.genre === FILLE && r(7) < 0.6, sac: enfant && r(8) < 0.4 ? choix(SACS_ENFANT, 9) : -1, casq: p.genre === GARCON && r(10) < 0.4 ? choix(SACS_ENFANT, 11) : -1, voisin, niveau: 3, d: 0, vu: false,
      x: p.x, y: p.y, h: p.h, ex: 1, ey: 1, ca: 1, sorti: null, Q: Array.from({ length: NB }, () => new THREE.Quaternion()), bassin: new V(), reste: 0, avant: false, t: -1e9 });
  } };
  habiller();

  const mix = creerMelange(), acc = mix.acc, o4 = NB * 4, Q = Array.from({ length: NB }, () => new THREE.Quaternion()), P = Array.from({ length: NB }, () => new V());
  const v = new V(), v2 = new V(), cible = new V(), pole = new V(), q = new THREE.Quaternion(), AX = new V(1, 0, 0), AY = new V(0, 1, 0), AZ = new V(0, 0, 1), g = geste(), pieds = [new V(), new V()];
  const BRAS = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]], JAMBES = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]];
  const chaine = (R: THREE.Vector3[]) => { for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); } };
  /** Un point du lieu dans le repère du corps (x devant, z à droite). */
  const local = (c: Corps, x: number, y: number, z: number, out: THREE.Vector3) => { const k = Math.cos(c.h), s = Math.sin(c.h), dx = (x - c.x) / c.ex, dy = (y - c.y) / c.ex; return out.set(dx * k + dy * s, z / c.ey, dx * s - dy * k); };
  /** Le bras `cote` (0 droit) vers `cible`, au poids w. */
  const bras = (R: THREE.Vector3[], cote: number, w: number, px: number, py: number, pz: number) => { if (w <= 0.001) return; const [a, b, e] = BRAS[cote]; cible.sub(P[e]).multiplyScalar(w).add(P[e]); deuxOs(P, Q, R, a, b, e, cible, pole.set(px, py, pz), true); };
  const epaule = (cote: number, x: number, y: number, z: number) => cible.copy(P[BRAS[cote][0]]).add(v.set(x, y, z));
  const portee = (R: THREE.Vector3[], c: number) => R[BRAS[c][0]].distanceTo(R[BRAS[c][1]]) + R[BRAS[c][1]].distanceTo(R[BRAS[c][2]]);
  const tete = (os0: number, tang: number, lac: number) => { tourner(Q, os0, q.setFromAxisAngle(AZ, tang)); tourner(Q, os0, q.setFromAxisAngle(AY, lac)); };

  /** Ses gestes à l'instant t : rotations Q et places P des os dans le repère du corps, pieds au sol à 0. */
  const gestes = (c: Corps, C: THREE.Quaternion[], t: number): void => {
    const { p, R, ca } = c, k = p.taille, hip = R[B.pelvis].y, av = c.voisin >= 0 ? corps[c.voisin] : null, lien = av ? ca * av.ca : 0;
    gesteDe(p, t, g); g.montre *= ca; g.penche *= ca; g.pointe *= ca; g.bras *= ca; g.saut *= ca; g.plie *= ca; g.vers *= lien;
    acc.fill(0); mix.wsum = 0; mix.add(c.clip, (t / c.clip.dur + c.ph) * c.clip.n, 1);
    for (let b = 0; b < NB; b++) Q[b].set(acc[b * 4], acc[b * 4 + 1], acc[b * 4 + 2], acc[b * 4 + 3]).normalize().multiply(C[b]);
    const acr = p.role === ACCROUPI ? ca : 0;
    // bras qui pendent un peu décollés (T350), buste penché vers la vitrine
    for (let m = 0; m < 2; m++) { q.setFromAxisAngle(AX, (m ? 1 : -1) * 0.1); for (const b of BRAS[m]) Q[b].premultiply(q); q.setFromAxisAngle(AZ, 0.18); Q[BRAS[m][1]].premultiply(q); Q[BRAS[m][2]].premultiply(q); }
    const penche = 0.02 + 0.18 * acr + 0.9 * g.penche + 0.12 * g.plie + 0.04 * g.montre; tourner(Q, B.spine_01, q.setFromAxisAngle(AZ, -penche * 0.6)); tourner(Q, B.spine_03, q.setFromAxisAngle(AZ, -penche * 0.4));
    // la tête : le regard va d'un objet à l'autre dans la vitrine, puis au voisin ; elle rattrape le penchant du buste
    const oeil = (1 - 0.32 * acr - 0.18 * g.penche) * 0.92 * k, vise = Math.atan2(g.rz - oeil, Math.hypot(g.rx, g.ry)); const cote = -Math.max(-0.9, Math.min(0.9, Math.atan2(g.rx, g.ry) + p.cap)) * ca; let lac = cote, tang = Math.max(-0.5, Math.min(0.55, vise)) * ca + penche * (1 - 0.35 * g.penche);
    if (av && g.vers > 0) { local(c, av.x, av.y, 0, v2); const dz = (av.p.role === ACCROUPI ? 0.62 : 0.92) * av.p.taille - oeil, e = Math.hypot(v2.x, v2.z), l = Math.max(-1, Math.min(1, Math.atan2(-v2.z, v2.x))), h = Math.max(-0.55, Math.min(0.5, Math.atan2(dz, e))) + penche; lac += (l - lac) * g.vers; tang += (h - tang) * g.vers; }
    tete(B.neck_01, tang * 0.4, lac * 0.4); tete(B.head, tang * 0.6, lac * 0.6);
    P[B.pelvis].set(R[B.pelvis].x + acc[o4] * hip, R[B.pelvis].y + acc[o4 + 1] * hip, R[B.pelvis].z + acc[o4 + 2] * hip); chaine(R);
    let bas = 1e9; for (const l of JAMBES) bas = Math.min(bas, P[l[2]].y - R[l[2]].y, P[l[3]].y - R[l[3]].y); for (const u of P) u.y -= bas;
    // jambes : les pieds gardent leur place ; le bassin descend (appel d'un bond, accroupi) ou monte (pointe des pieds)
    pieds[0].copy(P[JAMBES[0][2]]); pieds[1].copy(P[JAMBES[1][2]]);
    P[B.pelvis].y -= acr * hip * 0.56 + 0.1 * k * g.penche + g.plie * 0.075 * k - g.pointe * 0.042 * k; P[B.pelvis].x -= 0.1 * acr + g.plie * 0.03 + 0.15 * k * g.penche; chaine(R);
    for (let m = 0; m < 2; m++) { const [a, b, e, o] = JAMBES[m], s = m ? -1 : 1, but = pieds[m];
      but.lerp(v.set(m ? 0.13 : -0.2, R[e].y + (m ? 0 : 0.07), s * 0.12), acr); but.y += g.pointe * 0.042 * k;
      deuxOs(P, Q, R, a, b, e, but, pole.set(1, 0.5 * acr, s * (0.12 + 0.12 * acr)), false);
      const talon = (m ? 0 : 0.75) * acr + g.pointe * 0.42 + g.saut * 4;
      if (talon > 0) { Q[e].premultiply(q.setFromAxisAngle(AZ, -talon)); if (g.saut > 0) Q[o].premultiply(q); } P[o].copy(v.copy(R[o]).sub(R[e]).applyQuaternion(Q[e])).add(P[e]); }
    // bras, du plus tenu au plus libre
    if (g.penche > 0) for (let m = 0; m < 2; m++) { const s = m ? -1 : 1; cible.copy(P[JAMBES[m][1]]).lerp(P[JAMBES[m][0]], 0.12).add(v.set(0.03 * k, 0.05 * k, s * 0.045 * k)); bras(R, m, g.penche, -0.4, -0.3, s); }
    let libre = p.role === ACCROUPI ? -1 : p.n & 1;
    if (p.avec >= 0 && av && lien > 0) {
      if (p.role === ACCROUPI) { // une main dans le dos de l'enfant, l'autre sur le genou ou montrant
        local(c, av.x - Math.cos(av.h) * 0.12, av.y - Math.sin(av.h) * 0.12, 0.56 * av.p.taille, cible); const m = cible.z > 0 ? 0 : 1, o = 1 - m, s = o ? -1 : 1; bras(R, m, lien, -0.2, -0.6, -s);
        cible.copy(P[JAMBES[o][1]]).add(v.set(0.02, 0.07, 0)); bras(R, o, lien * (1 - g.montre), -0.2, -0.3, s); epaule(o, 0.48, 0.2, s * 0.1); bras(R, o, g.montre, -0.2, -1, s * 0.5);
      } else { // main dans la main : un point entre les deux, plus près du grand
        const grand = k > av.p.taille, G = grand ? c : av, D = grand ? av : c; local(c, av.x, av.y, 0, v2); const m = v2.z > 0 ? 0 : 1; libre = 1 - m;
        local(c, G.x + (D.x - G.x) * 0.42, G.y + (D.y - G.y) * 0.42, D.p.taille * 0.8 + 0.012 * Math.sin(t * 1.3 + Math.min(p.n, av.p.n)) + (grand ? 0.045 : -0.05), cible); bras(R, m, lien, -0.6, -0.6, m ? -1 : 1);
      }
    }
    if (g.montre > 0 && libre >= 0) { const s = libre ? -1 : 1; v2.set(Math.cos(cote) * Math.cos(vise), Math.sin(vise) * 0.8, -Math.sin(cote)).normalize().multiplyScalar(portee(R, libre) * 0.96); epaule(libre, v2.x, v2.y, v2.z); bras(R, libre, g.montre, -0.2, -1, s * 0.6); }
    if (g.bras > 0) for (let m = 0; m < 2; m++) { const s = m ? -1 : 1; epaule(m, 0.13 * k, (0.1 + 0.03 * Math.sin(t * 13 + m * 2)) * k, s * 0.07 * k); bras(R, m, g.bras, -0.3, -1, s * 0.9); }
    if (g.saut > 0) for (const u of P) u.y += g.saut;
  };
  /** La pose d'un corps touché, sur son squelette : mêmes rotations, le bassin à la même part de sa hauteur, le pied le plus bas aussi ;
   *  couché, ni la tête (plus grande) ni une main ne rentre dans le sol. */
  const reporter = (c: Corps, C: THREE.Quaternion[], o: CorpsPose): void => {
    const R = c.R, k = R[B.pelvis].y / o.R[B.pelvis].y;
    for (let b = 0; b < NB; b++) Q[b].copy(o.Q[b]).multiply(q.copy(o.C[b]).invert()).multiply(C[b]);
    P[B.pelvis].copy(o.P[B.pelvis]).sub(o.R[B.pelvis]).multiplyScalar(k).add(R[B.pelvis]); chaine(R);
    let a = 1e9, b0 = 1e9; for (const l of JAMBES) for (let j = 2; j < 4; j++) { a = Math.min(a, o.P[l[j]].y - o.R[l[j]].y); b0 = Math.min(b0, P[l[j]].y - R[l[j]].y); }
    let dy = a * k - b0; const crane = v2.set(0.02, 0.09, 0).applyQuaternion(Q[B.head]).y + P[B.head].y + dy; if (crane < 0.1) dy += 0.1 - crane;
    let sol = 0.02; for (const u of P) sol = Math.min(sol, u.y + dy); dy += 0.02 - sol; for (const u of P) u.y += dy;
  };
  const poser = (c: Corps, t: number, tp: number): void => {
    const C = ms[c.p.genre & 1].C, dt = tp - c.t, neuf = !(dt >= 0 && dt < 0.5), sorti = c.sorti !== null; c.t = tp;
    if (sorti) reporter(c, C, c.sorti!); else gestes(c, C, t);
    if (neuf) c.reste = 0; else if (sorti !== c.avant) c.reste = 1; else c.reste = Math.max(0, c.reste - dt / PASSE);
    c.avant = sorti;
    // le passage : ce qui reste de la dernière pose dessinée fond à chaque image
    if (c.reste > 0 && dt > 0) { const w = c.reste * Math.exp(-dt / PASSE * 2); for (let b = 0; b < NB; b++) Q[b].slerp(c.Q[b], w); P[B.pelvis].lerp(c.bassin, w); chaine(c.R); }
    for (let b = 0; b < NB; b++) c.Q[b].copy(Q[b]); c.bassin.copy(P[B.pelvis]);
  };
  const ligne = (c: Corps, l: number): void => {
    const J = ms[c.p.genre & 1].J, S = c.S;
    for (let b = 0; b < NB; b++) {
      const { x: qx, y: qy, z: qz, w: qw } = Q[b], k = l * ROW + b * 12, s = b * 9, j = J[b];
      for (let i = 0; i < 3; i++) {
        const a = i === 0 ? 1 - 2 * (qy * qy + qz * qz) : i === 1 ? 2 * (qx * qy + qz * qw) : 2 * (qx * qz - qy * qw), d = i === 0 ? 2 * (qx * qy - qz * qw) : i === 1 ? 1 - 2 * (qx * qx + qz * qz) : 2 * (qy * qz + qx * qw), e = i === 0 ? 2 * (qx * qz + qy * qw) : i === 1 ? 2 * (qy * qz - qx * qw) : 1 - 2 * (qx * qx + qy * qy);
        const x = a * S[s] + d * S[s + 3] + e * S[s + 6], y = a * S[s + 1] + d * S[s + 4] + e * S[s + 7], z = a * S[s + 2] + d * S[s + 5] + e * S[s + 8];
        data[k + i * 4] = x; data[k + i * 4 + 1] = y; data[k + i * 4 + 2] = z; data[k + i * 4 + 3] = (i === 0 ? P[b].x : i === 1 ? P[b].y : P[b].z) - x * j.x - y * j.y - z * j.z;
      }
    }
  };
  /** Une instance de la pièce j du modèle m : matrice M, ligne d'os, teintes (haut, bas, cheveux : tableau et rang). */
  const ajouter = (m: Modele, j: number, l: number, H: Float32Array, h: number, L: Float32Array, b: number, motif: number, K: Float32Array, c: number, peau: number) => {
    const k = m.n[j]++, o = m.f.ou(j, k), d = m.f.data; m.f.matrice(o, M.elements, 0);
    for (let i = 0; i < 3; i++) { d[o + 12 + i] = H[h + i]; d[o + 16 + i] = L[b + i]; d[o + 20 + i] = K[c + i]; } d[o + 15] = l; d[o + 19] = motif; d[o + 23] = peau;
  };
  const boule = new THREE.Sphere(new V(), 1), ordre: Corps[] = [], monde = new Map<number, THREE.Matrix4>(), parDistance = (a: Corps, b: Corps) => a.d - b.d;
  return {
    fin(rang, mod, C, cartes) {
      const m = ms.find(x => x.rang === rang); if (!m) return;
      m.C = C; m.J = mod.joints; texturerFoule(m.mat, cartes.c, cartes.r, 1);
      const g0 = geos[m.slot][0].clone(); poserFin(mod, m.slot, geos[m.slot][0], g0, g0.clone()); m.geos[0] = forme(g0, m.J, m.rang, m === ms[1], 0);
      const u = unir(m.geos); m.lot.geometry.dispose(); m.lot.geometry = u.g; m.lot.morceaux(u.debuts, u.nombres); habiller();
    },
    modele: p => ms[p.genre & 1].slot,
    dessiner(champ, cam, t, tp, foule, tenues, sorti, ombre) {
      for (const m of ms) m.n.fill(0); ordre.length = 0; let nl = 0; const de = foule.vitr ?? foule.n;
      for (let n = 0; n < corps.length; n++) {
        const c = corps[n], i = de + n, p = c.p; c.i = i; c.sorti = null;
        if (foule.out[i]) { c.sorti = sorti(i); if (!c.sorti) { c.vu = false; c.ca = 0; continue; } const e = c.sorti.M.elements; c.x = e[12]; c.y = -e[14]; c.h = Math.atan2(-e[2], e[0]); }
        else { c.x = specX(foule, i); c.y = specY(foule, i); c.h = foule.h[i]; }
        c.d = Math.hypot(c.x - cam.x, c.y + cam.z); if (c.d > PORTEE) { c.vu = false; continue; }
        // à sa place : il suit la vitrine ; écarté ou tourné ailleurs, ses mains la quittent, en un quart de seconde au plus vite
        const but = c.sorti ? 0 : (1 - sstep(0.04, 0.2, Math.hypot(c.x - p.x, c.y - p.y))) * (1 - sstep(0.1, 0.4, Math.abs(Math.atan2(Math.sin(c.h - p.h), Math.cos(c.h - p.h))))), dt = tp - c.t;
        c.ca = dt >= 0 && dt < 0.5 ? c.ca + Math.max(-4 * dt, Math.min(2.5 * dt, but - c.ca)) : but;
        // contre l'objectif, il n'est pas dessiné
        boule.center.set(c.x, groundAt(c.x, c.y) + 0.8, -c.y); boule.radius = 1.3; c.vu = c.d > (c.vu ? 0.8 : 1.1) && champ.intersectsSphere(boule); if (c.vu) ordre.push(c);
      }
      ordre.sort(parDistance);
      for (let r = 0; r < ordre.length; r++) {
        const c = ordre[r], p = c.p, m = ms[p.genre & 1], n = c.niveau = niveauEnfant(c.d, r, c.niveau), sol = groundAt(c.x, c.y), l = nl++, o = c.i * TENUE, enfant = estEnfant(p);
        if (!enfant) { c.ex = tenues[o + 11]; c.ey = tenues[o + 10]; }
        poser(c, t, tp); ligne(c, l);
        const e = M.elements; if (c.sorti) M.copy(c.sorti.M); else { M.makeRotationY(c.h); for (let i = 0; i < 3; i++) { e[i] *= c.ex; e[4 + i] *= c.ey; e[8 + i] *= c.ex; } e[12] = c.x; e[13] = sol; e[14] = -c.y; } e[13] -= 2 * sstep(PORTEE * 0.8, PORTEE, c.d);
        let w = monde.get(p.n); if (!w) monde.set(p.n, w = new THREE.Matrix4()); w.copy(M);
        if (!enfant) ajouter(m, ADULTE + Math.max(0, n - 1), l, tenues, o, tenues, o + 3, motifDe(graineTenue(tenues, o)), tenues, o + 6, tenues[o + 9]);
        else {
          const loin = n > 0 ? 1 : 0, H = HAUTS_ENFANT, L = BAS_ENFANT, S = SACS_ENFANT, K = CHEVEUX; ajouter(m, n, l, H, c.haut, L, c.bas, c.robe ? 0 : c.motif, K, c.chev, c.peau);
          if (c.casq < 0 || n > 2) ajouter(m, COIFFE + (p.genre === FILLE ? c.coiffe : 0) + loin, l, H, 0, L, 0, 0, K, c.chev, 1); else ajouter(m, CASQUE, l, S, c.casq, L, 0, 0, K, c.chev, 1);
          if (c.robe) ajouter(m, JUPE + loin, l, H, c.haut, L, 0, 0, K, 0, 1);
          if (c.sac >= 0 && n < 3) ajouter(m, SAC, l, S, c.sac, L, 0, 0, K, 0, 1);
        }
        if (c.d < 45) ombre(c.x, c.y, sol, (p.role === ACCROUPI ? 1 - 0.4 * c.ca : 1) * p.taille / 1.75 * (1 - sstep(30, 45, c.d)));
      }
      for (const m of ms) for (let j = 0; j < m.n.length; j++) { m.lot.compter(j, m.n[j]); if (m.n[j]) m.f.envoyer(j, m.n[j]); }
      if (nl) envoyerLignes(os, nl, ROW);
    },
    etat: () => ({ tris: ms.reduce((s, m) => s + m.n.reduce((a, k, j) => a + k * m.geos[j].index!.count / 3, 0), 0), gens: ordre.length, appels: ms.filter(m => m.lot.visible).length, niveaux: ordre.map(c => c.niveau) }),
    os(n) { const c = corps[n], w = monde.get(n); if (!c?.vu || !w) return null; P[B.pelvis].copy(c.bassin); for (let b = 0; b < NB; b++) Q[b].copy(c.Q[b]); chaine(c.R); return P.map(u => u.clone().applyMatrix4(w)); },
    pieces(n) { const l = ordre.indexOf(corps[n]), m = ms[corps[n].p.genre & 1], r: { rang: number; geo: THREE.BufferGeometry; os: Float32Array }[] = []; if (l >= 0) m.geos.forEach((geo, rang) => { for (let k = 0; k < m.n[rang]; k++) if (m.f.data[m.f.ou(rang, k) + 15] === l) r.push({ rang, geo, os: data.subarray(l * ROW, (l + 1) * ROW) }); }); return r; },
  };
}
