// Glisse du monde de Noël (calculé, le pack n'a pas de clip) : patins et skis de fond (pas de patineur : glisse sur une jambe, poussée de côté ; à skis, les deux bâtons à chaque pas), pirouette, assis
// sur le scooter des neiges. Les pieds visent un point sous la hanche (deux os, genou devant), les bras une direction ; le tout se fond avec
// l'allure de base au poids `w`. Rien ne rebondit (Paul, 23 déc.) : la hauteur du bassin est tenue, les pieds viennent chercher la glace, et
// toutes les pistes sont lissées, sans arrêt sur une clé. Repère du corps : avant (x), haut (y), droite (z).
import * as THREE from 'three';
import { B, eul, SUB, sstep } from './squelette';
import { ORDRE, parProfil, type FabriqueCouche } from './couche';

/** Pose.glisse : 1 patins, 2 skis de fond, 3 assis au guidon. */
export const G_PATINS = 1, G_SKIS = 2, G_ASSIS = 3;
/** Durée d'un cycle complet (deux poussées), en secondes. */
export const CYCLE = { 1: 1.8, 2: 1.28, 3: 1 } as const;
/** Pas de patineur : le corps va d'une jambe à l'autre. Écart de côté (m, vers la droite) et lacet (rad, vers la gauche) à l'instant ph du cycle, écrits dans `dans`. */
export function balancier(G: number, ph: number, f: number, v: number, dans: { cote: number; lacet: number }): void {
  const A = (G === G_PATINS ? 0.24 : 0.2) * f * Math.min(1, v / 4), a = ph * 6.28319; dans.cote = -A * Math.cos(a); dans.lacet = -Math.min(0.3, Math.atan2(A * 6.28319 / CYCLE[G === G_PATINS ? 1 : 2], Math.max(2.5, v))) * Math.sin(a);
}
/** Instant de la poussée des deux bâtons (0 : plantés, 0,42 : bras tendus derrière), une par jambe. */
export const batons = (ph: number) => ((ph - 0.14) * 2 + 1) % 1;
type D = readonly [number, number, number];
type Piste = readonly (readonly [number, D])[];
/** Piste fermée de clés [instant, valeur], fondue en une courbe continue : 96 points, chaque valeur moyennée avec ses voisines (cloche de largeur `s`). */
const NP = 96;
function courbe(K: Piste, s = 0.045): Float32Array {
  const lu = (u: number, j: number) => { let i = K.length - 1; while (i >= 0 && u < K[i][0]) i--; const [t0, a] = i < 0 ? [K[K.length - 1][0] - 1, K[K.length - 1][1]] as const : K[i], [t1, b] = i + 1 < K.length ? K[i + 1] : [1 + K[0][0], K[0][1]] as const; return a[j] + (b[j] - a[j]) * (u - t0) / (t1 - t0); };
  return Float32Array.from({ length: NP * 3 }, (_, q) => { let so = 0, w = 0; for (let k = -16; k <= 16; k++) { const g = Math.exp(-((k / NP / s) ** 2) / 2); so += g * lu(((q / 3 | 0) / NP + k / NP + 1) % 1, q % 3); w += g; } return so / w; });
}
function piste(T: Float32Array, u: number, out: THREE.Vector3): THREE.Vector3 {
  const x = u * NP, i = Math.floor(x) % NP, f = x - Math.floor(x), a = i * 3, b = (i + 1) % NP * 3; return out.set(T[a] + (T[b] - T[a]) * f, T[a + 1] + (T[b + 1] - T[a + 1]) * f, T[a + 2] + (T[b + 2] - T[a + 2]) * f);
}
/** Levée du pied (longueurs de jambe) : à plat de la pose à la fin de la poussée (u de 0 à 0,56), puis une seule cloche ; un pied au moins reste toujours sur la glace. */
const leve = (u: number, h: number) => (u < 0.56 ? 0 : h * Math.sin(Math.PI * (u - 0.56) / 0.44) ** 2);
/** Hauteur des hanches au-dessus des chevilles (longueurs de jambe) : à l'élan, en poussée. */
const HANCHE: Record<number, [number, number]> = { 1: [0.86, 0.79], 2: [0.88, 0.825] };
// Cheville par rapport à la hanche, en longueurs de jambe ; z vers l'extérieur (y : voir leve). Pas de patineur : le pied se pose sous le corps, glisse,
// pousse de côté jusqu'à la jambe tendue, puis revient derrière au ras du sol. Même dessin à skis, moins ouvert.
const PAS_PATIN = courbe([[0, [0.12, 0, -0.08]], [0.2, [0.1, 0, -0.04]], [0.36, [0.03, 0, 0.12]], [0.54, [-0.16, 0, 0.58]], [0.66, [-0.36, 0, 0.5]], [0.82, [-0.34, 0, 0.1]], [0.94, [0.02, 0, -0.07]]]);
const PAS_SKI = courbe([[0, [0.12, 0, -0.03]], [0.2, [0.09, 0, -0.01]], [0.36, [0.02, 0, 0.12]], [0.54, [-0.14, 0, 0.5]], [0.66, [-0.24, 0, 0.44]], [0.82, [-0.14, 0, 0.14]], [0.94, [0.06, 0, 0]]]);
const ELAN: Record<number, [D, D]> = { 1: [[0.1, 0, 0.05], [-0.06, 0, 0.07]], 2: [[0.09, 0, 0.06], [0.0, 0, 0.06]] };
// Bras (haut, avant-bras) des patins : devant, derrière, en élan ; au guidon
const BRAS: Record<number, [D, D][]> = {
  1: [[[0.6, -0.66, 0.02], [0.66, 0.1, -0.72]], [[-0.72, -0.5, 0.5], [-0.62, -0.6, 0.5]], [[0.02, -0.86, 0.5], [0.42, -0.72, 0.4]]],
  3: [[[0.62, -0.72, 0.26], [0.9, -0.2, 0.12]], [[0.62, -0.72, 0.26], [0.9, -0.2, 0.12]], [[0.62, -0.72, 0.26], [0.9, -0.2, 0.12]]],
};
// À skis, les deux bras ensemble : bâtons plantés mains au visage, traction, poussée tendue derrière la hanche, retour
const POUSSEE = [
  courbe([[0, [0.78, -0.5, 0.3]], [0.2, [0.3, -0.88, 0.32]], [0.42, [-0.74, -0.62, 0.22]], [0.66, [-0.05, -0.95, 0.3]], [0.86, [0.66, -0.7, 0.26]]], 0.07),
  courbe([[0, [0.62, 0.76, -0.06]], [0.2, [0.92, -0.32, 0]], [0.42, [-0.8, -0.58, 0.12]], [0.66, [0.5, -0.84, 0.1]], [0.86, [0.86, 0.36, -0.02]]], 0.07),
], TENUS: [D, D] = [[0.34, -0.9, 0.24], [0.94, -0.16, 0.02]];
/** Schuss (Paul, 26 déc. : « le schuss est chom ») : l'œuf du descendeur. Hanches basses (longueurs de jambe), dos presque à plat, skis parallèles,
 *  mains jointes devant le menton ; les bâtons passent sous les bras (jeu/noel.ts). Aux patins, demi-œuf du patineur de vitesse, un bras dans le dos. */
const BAS = 0.37, DOS = 0.98, PIEDS: D = [0.17, 0, 0.055], OEUF: [D, D] = [[0.62, -0.78, 0.06], [0.88, 0.42, -0.3]], DANS_LE_DOS: [D, D] = [[-0.62, -0.62, 0.42], [-0.3, 0.02, -0.92]];
/** Hauteur des hanches : basse en poussée, avec un souffle d'un centimètre d'une jambe à l'autre. */
const hanches = (G: number, ph: number, f: number, to: number) => { const [e, p] = HANCHE[G], h = e + (p - e) * f + 0.008 * f * Math.cos(ph * 12.56637); return h + (0.97 - h) * to; };
export const glisse: FabriqueCouche = k => {
  const { n, rest, Q, P } = k, allure = { move: 0 }, poids = new Float32Array(n), genre = new Uint8Array(n), force = new Float32Array(n), toupie = new Float32Array(n), phase = new Float32Array(n), schuss = new Float32Array(n);
  const J = [[B.thigh_r, B.calf_r, B.foot_r, B.ball_r], [B.thigh_l, B.calf_l, B.foot_l, B.ball_l]], A = [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]];
  const repos = parProfil(rest, R => ({ j: J.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]), l: [R[J[0][0]].distanceTo(R[J[0][1]]), R[J[0][1]].distanceTo(R[J[0][2]])], h: J.map(([a]) => R[a].clone().sub(R[B.pelvis])), a: A.map(([a, b, c]) => [R[b].clone().sub(R[a]).normalize(), R[c].clone().sub(R[b]).normalize()]) }));
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), g = new THREE.Vector3(), p = new THREE.Vector3();
  const jambe = (R: ReturnType<typeof repos>, s: number, cible: THREE.Vector3, w: number, lacet: number, pointe: number) => {
    const [l1, l2] = R.l, L = l1 + l2, d = Math.min(cible.length(), 0.995) * L, u = c1.copy(cible).normalize(), sg = s ? -1 : 1;
    const co = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), si = Math.sqrt(1 - co * co); p.set(1, 0.12, 0.16 * sg); p.addScaledVector(u, -p.dot(u)).normalize();
    g.copy(u).multiplyScalar(co).addScaledVector(p, si); qa.setFromUnitVectors(R.j[s][0], g); Q[J[s][0]].slerp(qa, w);
    c2.copy(u).multiplyScalar(d).addScaledVector(g, -l1).normalize(); qa.setFromUnitVectors(R.j[s][1], c2); Q[J[s][1]].slerp(qa, w);
    eul(qa, 0, -lacet * sg, pointe); Q[J[s][2]].slerp(qa, w); Q[J[s][3]].slerp(qa, w);
  };
  return { etat: [poids, genre, force, toupie, phase, schuss], etapes: [
    { ordre: ORDRE.LISSAGE, run(c) { const { i, q } = c, on = q.glisse && !q.hug && q.act === undefined && !(q.tilt && q.tilt > 0.05); if (q.glisse) genre[i] = q.glisse;
      poids[i] += ((on ? 1 : 0) - poids[i]) * c.ease(q.act !== undefined || q.tilt ? 20 : 9); force[i] += ((q.gPousse ?? 0) - force[i]) * c.ease(5); toupie[i] += ((q.vrille ?? 0) - toupie[i]) * c.ease(4); phase[i] = q.gPhase ?? 0; schuss[i] += ((q.schuss ?? 0) - schuss[i]) * c.ease(7); } },
    // la course à pied ne joue plus dessous (bassin, envol, épaules) ; l'inclinaison en virage la retrouve ensuite
    { ordre: ORDRE.ALLURE + 0.5, run(c) { allure.move = c.move; c.move *= 1 - poids[c.i]; } },
    { ordre: ORDRE.DEMARCHE + 0.5, run(c) { c.move = allure.move; } },
    { ordre: ORDRE.TENUE - 1, run(c) {
      const { i, pf, q } = c, w = poids[i]; if (w < 0.01) return;
      const G = genre[i], R = repos(pf), f = G === G_ASSIS ? 0 : force[i], to = G === G_PATINS ? sstep(2, 7, toupie[i]) : 0, ph = phase[i], v = Math.min(1, c.sp / 9);
      // buste : penché vers l'avant avec la vitesse, il va et vient sur la jambe d'appui ; la tête regarde devant
      const wb = batons(ph), plie = G === G_SKIS ? (0.5 - 0.5 * Math.cos((wb - 0.04) * 6.28319)) * f : 0, pen = (G === G_ASSIS ? 0.2 : (G === G_SKIS ? 0.3 : 0.34) + 0.22 * v * (0.4 + 0.6 * f) + 0.13 * plie) * (1 - to) + DOS * schuss[i], bal = G === G_ASSIS ? 0 : Math.sin(ph * 6.28319 - 0.3) * f * (1 - to), rou = (G === G_PATINS ? 0.17 : 0.1) * bal, tor = (G === G_PATINS ? -0.24 : -0.08) * bal;
      eul(qb, rou + (G === G_ASSIS ? (q.assisRoulis ?? 0) * 0.5 : 0), tor, -pen); for (const o of SUB[B.spine_01]) Q[o].slerp(qa.copy(qb).multiply(Q[o]), w);
      eul(qb, -rou * 0.8, -tor * 0.8, pen * 0.85); for (const o of SUB[B.neck_01]) Q[o].slerp(qa.copy(qb).multiply(Q[o]), w);
      // bassin droit, qui roule un peu vers la jambe d'appui
      if (G !== G_ASSIS) { eul(qb, rou * 0.4, tor * 0.4, -0.12 * (1 - to)); Q[B.pelvis].slerp(qb, w); P[B.pelvis].x += (c.R[B.pelvis].x - P[B.pelvis].x) * w; P[B.pelvis].z += (c.R[B.pelvis].z - P[B.pelvis].z) * w; }
      const H = G === G_ASSIS ? 0 : hanches(G, ph, f, to) - BAS * schuss[i];
      for (let s = 0; s < 2; s++) {
        const sg = s ? -1 : 1, u = (ph + s * 0.5) % 1;
        if (G === G_ASSIS) { p.set(0.5, -0.58, 0.2 * sg); jambe(R, s, p.clone(), w, 0.1, 0); }
        else {
          const e = ELAN[G][s]; piste(G === G_PATINS ? PAS_PATIN : PAS_SKI, u, g); const lv = leve(u, G === G_PATINS ? 0.17 : 0.1) * f; g.y = lv; g.lerp(c1.set(e[0], 0, e[2]), 1 - f); if (G === G_SKIS) g.lerp(c1.set(PIEDS[0], 0, PIEDS[2]), schuss[i]); g.y = lv * (G === G_SKIS ? 1 - schuss[i] : 1);
          if (to > 0) g.lerp(c1.set(s ? 0.2 : 0, s ? 0.25 : 0, s ? -0.08 : 0), to);                 // pirouette : bien droit sur une jambe, l'autre repliée
          // la hanche a bougé avec le bassin : la cheville vise quand même son point au-dessus de la glace
          const cible = g.clone(); cible.z *= sg; cible.y -= H; p.copy(R.h[s]).applyQuaternion(Q[B.pelvis]).sub(R.h[s]).divideScalar(R.l[0] + R.l[1]); cible.sub(p);
          const pousse = Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.24) / 0.66))) ** 2 * f * (1 - to), talon = lv / 0.17;
          jambe(R, s, cible, w, G === G_SKIS ? 0.05 + 0.26 * pousse : 0.1 + 0.5 * pousse, -0.45 * talon);
        }
        // bras : à l'opposé de la jambe du même côté
        if (G === G_SKIS) {
          for (let o = 0; o < 2; o++) { const e = TENUS[o]; piste(POUSSEE[o], wb, g); g.lerp(c1.set(e[0], e[1], e[2]), 1 - f).lerp(c1.set(OEUF[o][0], OEUF[o][1], OEUF[o][2]), schuss[i]).normalize(); g.z *= sg; qa.setFromUnitVectors(R.a[s][o], g); Q[A[s][o]].slerp(qa, w); if (o) Q[A[s][2]].slerp(qa, w); }
          continue;
        }
        const av = 0.5 + 0.5 * Math.cos((u - 0.55) * 6.28319), T = BRAS[G];
        for (let o = 0; o < 2; o++) {
          const m = (j: number) => T[0][o][j] * av + T[1][o][j] * (1 - av), e = T[2][o]; g.set(m(0) + (e[0] - m(0)) * (1 - f), m(1) + (e[1] - m(1)) * (1 - f), m(2) + (e[2] - m(2)) * (1 - f)).normalize();
          if (s && schuss[i] > 0.01 && G === G_PATINS) g.lerp(c1.set(DANS_LE_DOS[o][0], DANS_LE_DOS[o][1], DANS_LE_DOS[o][2]), Math.min(1, schuss[i] * 1.8)).normalize();
          if (to > 0) g.lerp(o ? c1.set(0.45, 0.35, -0.85) : c1.set(0.5, -0.8, 0.25), to).normalize();
          g.z *= sg; qa.setFromUnitVectors(R.a[s][o], g); Q[A[s][o]].slerp(qa, w); if (o) Q[A[s][2]].slerp(qa, w);
        }
      }
    } },
    // hauteur tenue : le bassin ne suit plus le pied le plus bas, il garde la sienne ; les lames restent sur la glace
    { ordre: ORDRE.APPUI + 0.5, run(c) {
      const { i, R } = c, G = genre[i], w = poids[i] * (1 - c.gs); if (w < 0.01 || G === G_ASSIS) return;
      const q = repos(c.pf), to = G === G_PATINS ? sstep(2, 7, toupie[i]) : 0, y = R[B.foot_r].y + (hanches(G, phase[i], force[i], to) - BAS * schuss[i]) * (q.l[0] + q.l[1]) - q.h[0].y, d = (y - P[B.pelvis].y) * w;
      for (const v of P) v.y += d;
    } },
    // lames à plat : le corps entier ne pique ni ne se cabre (le buste s'en charge) ; il se couche seulement vers l'intérieur du virage
    { ordre: ORDRE.RACINE - 0.5, run(c) { const w = poids[c.i]; if (w < 0.01) return; c.pitch *= 1 - w; c.lean *= 1 - w * (genre[c.i] === G_PATINS ? 0.1 : 0.55); } },
  ] };
};
