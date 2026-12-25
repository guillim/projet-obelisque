// À plat ventre, relâché (T171, B326 ; aide de chute.ts, pas une couche). Le clip « chute_av » finit sur les mains qui ont amorti :
// coudes levés comme au départ d'une pompe, poitrine et tête à dix centimètres du sol, la même pose pour tout le monde. Une fois la
// personne posée, chute.ts appelle `relache` : le buste descend jusqu'à ce que la poitrine du modèle affiché touche le sol, la tête se
// pose sur la joue, et les bras s'étalent, coudes et mains à terre (un bras plié près de la tête du côté où le visage est tourné,
// l'autre le long du corps paume en l'air, ou les deux pliés de part et d'autre de la tête). Tout est mesuré sur le maillage de repos
// du corps affiché (profils et modèles du paquet) : quelques sommets de devant par os, déplacés avec leur os dominant.
// La moitié des gens tombe en miroir (`miroirVentre` : clips retournés par `miroir`, squelette.ts ; visage et bras de l'autre côté).
// Au relevé les mains reviennent où elles ont amorti avant que le clip ne pousse dessus (`attente` dans chute.ts).
import * as THREE from 'three';
import { META } from '../humans-data';
import { B, NB, tourner } from './squelette';
import type { Ctx, Noyau } from './couche';
import { alea } from './maintiens';

/** La personne de clé `cle` tombe en miroir (une sur deux) ; la même sur tous les téléphones pour un joueur (Pose.cle). */
export const miroirVentre = (cle: number) => alea(cle, 171) < 0.5;
/** Étalement des bras : 0 un bras plié près de la tête et l'autre le long du corps, 1 les deux pliés près de la tête. */
export const etaleVentre = (cle: number) => alea(cle, 172) < 0.4 ? 1 : 0;

// Directions au sol (part le long du buste vers la tête, part vers le côté du bras) : bras puis avant-bras
const HAUT = [0.3, 0.95, 0.9, -0.42], HAUT2 = [0.05, 1, 0.98, -0.2], LONG = [-0.55, 0.83, -0.97, -0.22];
// Sommets pris par os et par direction pour trouver le point le plus bas ; bornes des corrections (rad) du buste, du cou, de la cuisse, du tibia, du pied
const PAR_OS = 6, TRANCHES = 3, PAR_TRANCHE = 3, CHEVILLE = 0.08, BUSTE = [-0.25, 0.4], COU = [-0.3, 0.55], CUISSE = [-0.3, 0.3], TIBIA = [-0.35, 0.35], PIED = [-0.8, 0.8];
const TRONC = ['pelvis', 'spine_01'], POITRINE = ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'];
type D3 = [number, number, number];
const DEVANT: D3[] = [[1, 0, 0], [0.8, 0, 0.6], [0.8, 0, -0.6]];
const AUTOUR: D3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.6, 0.6, 0.6], [0.6, 0.6, -0.6], [0.6, -0.6, 0.6], [0.6, -0.6, -0.6], [-0.6, 0.6, 0.6], [-0.6, 0.6, -0.6], [-0.6, -0.6, 0.6], [-0.6, -0.6, -0.6], [0.7, 0, 0.7], [0.7, 0, -0.7], [0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7]];
type Bras = { main: Float32Array; up: number; lo: number; ha: number; sz: number; a0: THREE.Vector3; f0: THREE.Vector3; iF: THREE.Matrix4; iH: THREE.Matrix4; coude: number; paume: number; dos: number };
type Gabarit = { tronc: Float32Array; poitrine: Float32Array; tete: Float32Array; jambes: { os: number[]; cuisse: Float32Array; tibia: Float32Array; pied: Float32Array }[]; bras: Bras[] };

export function creerVentre(k: Noyau) {
  const { rest, corr, Q, P, geo } = k, table: Gabarit[] = [];
  const v = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), ax = new THREE.Vector3(), dU = new THREE.Vector3(), dF = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(), z = new THREE.Vector3();
  const q = new THREE.Quaternion(), qU = new THREE.Quaternion(), qS = new THREE.Quaternion(), qH = new THREE.Quaternion(), M = new THREE.Matrix4(), bas = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0), t2 = new THREE.Vector3(), q0 = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];

  const mesurer = (pf: number): Gabarit => {
    const R = rest[pf], C = corr[pf], C0 = corr[0], { pos, bi, bw } = geo(pf), nv = pos.length / 3;
    // sommets rangés par os dominant, en une passe : ensuite chaque os ne relit que les siens (moins d'une milliseconde par corps)
    const parOs: number[][] = Array.from({ length: NB }, () => []);
    for (let i = 0; i < nv; i++) { let m = 0, o = 0; for (let j = 0; j < 4; j++) if (bw[i * 4 + j] > m) { m = bw[i * 4 + j]; o = bi[i * 4 + j]; } parOs[o].push(i); }
    // les PAR_OS sommets les plus avancés de chaque os le long de chaque direction : [os, x, y, z par rapport à l'os]
    // `vers` : os du bout d'un membre. T303 : le membre est alors coupé en TRANCHES le long de son os et chaque tranche donne ses
    // sommets. Sans cela les plus avancés d'une cuisse large ou d'un short sont tous du même bout (la hanche d'un homme fort, l'ourlet
    // au genou) : rien ne représentait le reste du membre, qui passait sous le sol de 6 à 7 cm une fois la jambe tournée.
    const devant = (noms: string[], dirs: D3[], vers = -1) => {
      const out: number[] = [], vus = new Set<number>(), nt = vers < 0 ? 1 : TRANCHES, par = vers < 0 ? PAR_OS : PAR_TRANCHE;
      for (const nom of noms) for (let tr = 0; tr < nt; tr++) for (const [dx, dy, dz] of dirs) {
        const o = B[nom], meilleurs: number[] = [], h: number[] = [];
        if (vers >= 0) v.copy(R[vers]).sub(R[o]).divideScalar(R[vers].distanceToSquared(R[o]));
        for (const i of parOs[o]) {
          if (vers >= 0 && Math.max(0, Math.min(nt - 1, Math.floor(((pos[i * 3] - R[o].x) * v.x + (pos[i * 3 + 1] - R[o].y) * v.y + (pos[i * 3 + 2] - R[o].z) * v.z) * nt))) !== tr) continue;
          const d = pos[i * 3] * dx + pos[i * 3 + 1] * dy + pos[i * 3 + 2] * dz; let r = h.length; while (r > 0 && h[r - 1] < d) r--;
          if (r < par) { h.splice(r, 0, d); meilleurs.splice(r, 0, i); if (h.length > par) { h.pop(); meilleurs.pop(); } }
        }
        for (const i of meilleurs) if (!vus.has(i)) { vus.add(i); out.push(o, pos[i * 3] - R[o].x, pos[i * 3 + 1] - R[o].y, pos[i * 3 + 2] - R[o].z); }
      }
      return new Float32Array(out);
    };
    const bras = (up: number, lo: number, ha: number): Bras => {
      const a0 = R[lo].clone().sub(R[up]).normalize(), f0 = R[ha].clone().sub(R[lo]).normalize(), sz = Math.sign(R[up].z) || 1, Lu = R[lo].distanceTo(R[up]);
      // creux du coude (devant) et paume (vers le corps) au repos : directions du profil 0 ramenées par la correction de pose de repos, comme calin.ts
      const vers = (b: number, x: number, zz: number, axe: THREE.Vector3) => { const w = new THREE.Vector3(x, 0, zz).applyQuaternion(C0[b]).applyQuaternion(C[b].clone().invert()); return w.addScaledVector(axe, -w.dot(axe)).normalize(); };
      const n0 = vers(up, 1, 0, a0), p0 = vers(ha, 0, -sz, f0);
      let coude = 0.03, paume = 0.01, dos = 0.01;
      for (const i of parOs[up]) { const w = v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(R[up]), l = w.dot(a0); if (l > Lu * 0.75) coude = Math.max(coude, Math.min(0.07, w.addScaledVector(a0, -l).length())); }
      for (const i of parOs[ha]) { const d = v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(R[ha]).dot(p0); paume = Math.max(paume, d); dos = Math.max(dos, -d); }
      return { main: devant([META.bones[ha]], AUTOUR), up, lo, ha, sz, a0, f0, iF: new THREE.Matrix4().makeBasis(a0, n0, a0.clone().cross(n0)).transpose(), iH: new THREE.Matrix4().makeBasis(f0, p0, f0.clone().cross(p0)).transpose(), coude, paume: Math.min(paume, 0.06), dos: Math.min(dos, 0.05) };
    };
    // T303 : ce qui entoure la cheville (tige d'une chaussure épaisse au bout d'un mollet nu) descend avec le tibia et ne peut plus être
    // relevé par le pied, trop près de son pivot : ces sommets du pied comptent donc aussi quand on pose le tibia
    const jambe = (c: string) => {
      const pied = devant(['foot_' + c, 'ball_' + c], AUTOUR), tibia = [...devant(['calf_' + c], DEVANT, B['foot_' + c])];
      for (let o = 0; o < pied.length; o += 4) if (pied[o] === B['foot_' + c] && Math.hypot(pied[o + 1], pied[o + 3]) < CHEVILLE) tibia.push(pied[o], pied[o + 1], pied[o + 2], pied[o + 3]);
      return { os: ['thigh_', 'calf_', 'foot_', 'ball_'].map(nm => B[nm + c]), cuisse: devant(['thigh_' + c], DEVANT, B['calf_' + c]), tibia: new Float32Array(tibia), pied };
    };
    return { tronc: devant(TRONC, DEVANT), poitrine: devant(POITRINE, DEVANT), tete: devant(['head', 'neck_01'], AUTOUR), jambes: ['l', 'r'].map(jambe),
      bras: [bras(B.upperarm_l, B.lowerarm_l, B.hand_l), bras(B.upperarm_r, B.lowerarm_r, B.hand_r)] };
  };
  // point le plus bas d'un jeu de sommets, chacun déplacé avec son os ; rendu dans `bas`
  const plusBas = (e: Float32Array) => {
    let y = 1e9;
    for (let o = 0; o < e.length; o += 4) { const b = e[o]; v.set(e[o + 1], e[o + 2], e[o + 3]).applyQuaternion(Q[b]).add(P[b]); if (v.y < y) { y = v.y; bas.copy(v); } }
    return y;
  };
  const chaine = (R: THREE.Vector3[], de: number) => { for (let b = Math.max(1, de); b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); } };
  // penche un os et ses descendants de `a` rad vers le sol, autour de l'axe horizontal perpendiculaire à `vers`
  const baisse = (R: THREE.Vector3[], b: number, vers: THREE.Vector3, a: number) => { q.setFromAxisAngle(ax.crossVectors(Y, vers).normalize(), a); tourner(Q, b, q); chaine(R, b); };

  // Tourne l'os `pivot` et ses descendants, vers le sol ou vers le haut, jusqu'à ce que le premier de ses sommets touche le niveau y0 ;
  // `loin` : l'os du bout, qui donne la direction ; les sommets à moins de 8 cm du pivot ne comptent pas (tourner ne les déplace pas).
  // Rend l'angle (rad, borné).
  const pose = (R: THREE.Vector3[], e: Float32Array, pivot: number, loin: number, y0: number, bornes: number[], w: number, impose?: number) => {
    const d = t2.copy(P[loin]).sub(P[pivot]).setY(0); if (d.lengthSq() < 1e-4) d.copy(t); d.normalize();
    let a = impose ?? 9;
    if (impose === undefined) {
      for (let o = 0; o < e.length; o += 4) { const b = e[o]; v.set(e[o + 1], e[o + 2], e[o + 3]).applyQuaternion(Q[b]).add(P[b]); const l = (v.x - P[pivot].x) * d.x + (v.z - P[pivot].z) * d.z; if (l > 0.08) a = Math.min(a, (v.y - y0) / l); }
      a = a === 9 ? 0 : Math.max(bornes[0], Math.min(bornes[1], Math.atan(a)));
    }
    baisse(R, pivot, d, a * w);
    return a;
  };
  // bras et avant-bras vers le coude à la hauteur yE et le poignet à yW, main à plat ; résultat dans qU, qS, qH
  const viser = (a: Bras, R: THREE.Vector3[], d: number[], long: boolean, yE: number, yW: number) => {
    const S = P[a.up], Lu = R[a.lo].distanceTo(R[a.up]), Lf = R[a.ha].distanceTo(R[a.lo]);
    const uy = Math.max(-0.9, Math.min(0.9, (yE - S.y) / Lu)); dU.copy(t).multiplyScalar(d[0]).addScaledVector(s, d[1] * a.sz).normalize().multiplyScalar(Math.sqrt(1 - uy * uy)); dU.y = uy;
    const fy = Math.max(-0.9, Math.min(0.9, (yW - yE) / Lf)); dF.copy(t).multiplyScalar(d[2]).addScaledVector(s, d[3] * a.sz).normalize().multiplyScalar(Math.sqrt(1 - fy * fy)); dF.y = fy;
    n.copy(dF).addScaledVector(dU, -dF.dot(dU)); if (n.lengthSq() < 1e-4) n.copy(Y).addScaledVector(dU, -dU.y); n.normalize();
    qU.setFromRotationMatrix(M.makeBasis(dU, n, z.crossVectors(dU, n)).multiply(a.iF));
    // bras plié : la main à demi tournée vers la tête, ses doigts repliés de côté plutôt que plantés dans le sol
    if (long) p.set(0, 1, 0); else p.set(0, -0.75, 0).addScaledVector(s, -0.65 * a.sz);
    p.addScaledVector(dF, -p.dot(dF)).normalize();
    qH.setFromRotationMatrix(M.makeBasis(dF, p, z.crossVectors(dF, p)).multiply(a.iH));
    // avant-bras : la moitié de la torsion de la main
    qS.setFromUnitVectors(v.copy(a.f0).applyQuaternion(qU), dF).multiply(qU).slerp(qH, 0.5);
  };
  const poserBras = (a: Bras, R: THREE.Vector3[]) => { P[a.lo].copy(v.copy(R[a.lo]).sub(R[a.up]).applyQuaternion(Q[a.up])).add(P[a.up]); P[a.ha].copy(v.copy(R[a.ha]).sub(R[a.lo]).applyQuaternion(Q[a.lo])).add(P[a.lo]); };

  /** Pose relâchée au poids `w` (0 à 1), après l'appui du cœur (les os sont posés, P à jour) ; `mir` : en miroir ; `etale` : voir etaleVentre.
   *  `tenu` garde par personne les angles du buste et du cou ; `fige` les reprend tels quels (coup reçu au sol : le sursaut du dos reste visible). */
  function relache(c: Ctx, w: number, mir: boolean, etale: number, tenu: Float32Array, fige: boolean): void {
    const R = c.R, g = table[c.pf] ??= mesurer(c.pf), o = c.i * 2;
    t.copy(P[B.neck_01]).sub(P[B.pelvis]); t.y = 0; if (t.lengthSq() < 1e-4) return; t.normalize(); s.crossVectors(t, Y);
    // le ventre donne le niveau du sol ; la poitrine, la tête (sur la joue), les genoux et les pieds y descendent ou y remontent
    const y0 = plusBas(g.tronc);
    tenu[o] = pose(R, g.poitrine, B.spine_01, B.neck_01, y0, BUSTE, w, fige ? tenu[o] : undefined);
    tenu[o + 1] = pose(R, g.tete, B.neck_01, B.head, y0, COU, w, fige ? tenu[o + 1] : undefined);
    for (const j of g.jambes) { pose(R, j.cuisse, j.os[0], j.os[1], y0, CUISSE, w); pose(R, j.tibia, j.os[1], j.os[2], y0, TIBIA, w); pose(R, j.pied, j.os[2], j.os[3], y0, PIED, w); }
    // bras : coude et main à terre, par deux directions ; le creux du coude regarde l'avant-bras, la paume le sol (bras plié) ou le ciel
    // (bras le long du corps). Posés une première fois en entier pour lire le point le plus bas de la main, puis au poids w.
    let bas0 = Math.min(plusBas(g.tronc), plusBas(g.poitrine), plusBas(g.tete));
    for (const j of g.jambes) bas0 = Math.min(bas0, plusBas(j.cuisse), plusBas(j.tibia), plusBas(j.pied));
    for (const a of g.bras) {
      const cote = a.sz < 0 !== mir, long = etale === 0 && !cote, d = long ? LONG : cote ? HAUT : HAUT2, yE = y0 + a.coude, yW = y0 + (long ? a.dos : a.paume);
      q0[0].copy(Q[a.up]); q0[1].copy(Q[a.lo]); q0[2].copy(Q[a.ha]);
      viser(a, R, d, long, yE, yW); Q[a.up].copy(qU); Q[a.lo].copy(qS); Q[a.ha].copy(qH); poserBras(a, R);
      viser(a, R, d, long, yE, yW + y0 - plusBas(a.main));
      Q[a.up].copy(q0[0]).slerp(qU, w); Q[a.lo].copy(q0[1]).slerp(qS, w); Q[a.ha].copy(q0[2]).slerp(qH, w); poserBras(a, R);
      bas0 = Math.min(bas0, plusBas(a.main), P[a.lo].y - a.coude);
    }
    // le tout repose sur le sol par son point le plus bas (le cœur l'avait posé par ses os, à un rayon près)
    for (let b = 0; b < NB; b++) P[b].y -= bas0 * w;
  }
  return { relache, preparer(pf: number): void { table[pf] ??= mesurer(pf); } };
}
