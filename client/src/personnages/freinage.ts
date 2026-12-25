// Freinage du corps (T411) : qui s'arrête en courant absorbe son élan. Bassin en retrait et plus bas, buste en arrière, un pied devant,
// bras écartés qui rattrapent l'équilibre, puis le buste bascule un peu vers l'avant et le corps se redresse dans l'attente. La
// simulation (shared/walker.ts : 34 m/s², 0,18 s pour 6,2 m/s) n'est ni lue ni changée : tout vient de la vitesse de la pose, donc la
// même règle vaut pour le joueur, les autres joueurs et les passants, sans rien de plus sur le réseau.
import * as THREE from 'three';
import { META } from '../humans-data';
import { AX, AZ, B, NB, tourner } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

/** Réglages à pleine force (sprint de 10 m/s) ; exportés pour le test. Longueurs en m, angles en rad. */
export const FREINAGE = {
  /** élan perdu (m/s) sous lequel rien ne se passe (la marche en perd 1,7 au plus) et au-delà duquel la force est entière ; OUBLI : ce que l'élan
   *  perdu s'efface (1/s) : ralentir doucement n'est pas freiner */
  rien: 2, plein: 7.5, oubli: 1.5,
  recul: 0.17, bas: 0.13, buste: 0.47, bascule: 0.24, pied: 0.2, avance: 0.03,
  ecarte: 0.55, leve: 0.35, coude: 0.45,
};
// Vitesses de suivi (1/s) des ressorts sans rebond : prise, retour au calme, corps rendu (repartir, coup donné ou reçu, chute), et
// rendu plus doucement à ce qui commence lentement (câlin, trottinette, siège, patins, ballon)
const PREND = 26, POSE = 11, REND = 30, REND_DOUX = 18;
// arrêté (m/s) ; reparti : plus vite de REPART que le plus bas de l'arrêt ; une vitesse tenue TENU s sans baisser n'est plus un freinage
// (un joueur distant arrive par paliers de 66 ms, l'intervalle des instantanés)
const V_ARRET = 0.5, REPART = 0.4, TENU = 0.1, V_PIED = 1.2;
// voies, valeur et vitesse de chacune : recul et descente du bassin, buste, bras écartés (gauche, droit), bras levés (gauche, droit), pied
// avancé, descente de plus quand une jambe manque de longueur (BAS_MAX au plus : la cheville du clip file, le bassin ne la suit pas d'un coup)
const BAS_MAX = 0.06, RECUL = 0, BAS = 1, BUSTE = 2, ECARTE = 3, LEVE = 5, PIED = 7, MANQUE = 8, NV = 9, LIBRE = 0, FREINE = 1, CALME = 2;

export const freinage: FabriqueCouche = k => {
  const { n, Q, P } = k;
  // vp : vitesse à l'image précédente ; el : élan perdu ; am : force de l'arrêt en cours ; ts : temps depuis la dernière baisse, puis depuis l'arrêt ;
  // mn : vitesse la plus basse de l'arrêt ; et : état ; dv : pied de devant (1 gauche, -1 droit, 0 pas encore choisi)
  const vp = new Float32Array(n), el = new Float32Array(n), am = new Float32Array(n), ts = new Float32Array(n), mn = new Float32Array(n), mq = new Float32Array(n), et = new Uint8Array(n), dv = new Int8Array(n), z = new Float32Array(n * NV * 2);
  const but = new Float32Array(NV), q1 = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3(), cib = [new THREE.Vector3(), new THREE.Vector3()];
  const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]], BRAS = [[B.upperarm_l, B.lowerarm_l], [B.upperarm_r, B.lowerarm_r]];
  const tourne = (axe: THREE.Vector3, a: number, b: number) => { q1.setFromAxisAngle(axe, a); tourner(Q, b, q1); };
  return {
    etat: [vp, el, am, ts, mn, mq, et, dv, z],
    etapes: [{ ordre: ORDRE.APLOMB, run(c) {
      const { i, q, R, dt } = c, v = q.speed, o = i * NV * 2, F = FREINAGE;
      if (c.fresh) { vp[i] = mn[i] = v; mq[i] = el[i] = am[i] = ts[i] = 0; et[i] = LIBRE; for (let m = 0; m < NV * 2; m++) z[o + m] = 0; return; }
      const pris = c.gs > 0 || c.dw > 0 || c.pendu > 0.01 || c.tilt > 0 || (q.lift ?? 0) > 0.01 || q.act !== undefined || q.ax !== undefined || q.hug || q.lull || q.grimpe !== undefined || !!q.elan
        || q.batteT !== undefined || !!q.huddle || !!q.glisse || !!q.trott || !!q.assise || q.wagon !== undefined || (q.loop ?? -1) >= 0;
      const baisse = vp[i] - v; vp[i] = v; mn[i] = et[i] === LIBRE ? v : Math.min(mn[i], v);
      // repartir, ou tout ce qui prend le corps, le rend aussitôt ; une vitesse qui ne baisse plus sans arrêt (course vers la marche) aussi
      if (pris || v > mn[i] + REPART || et[i] === FREINE && v > V_ARRET && ts[i] > TENU) { et[i] = LIBRE; el[i] = 0; }
      else {
        el[i] = Math.max(0, el[i] + Math.max(0, baisse) - el[i] * F.oubli * dt);
        const a = Math.min(1, (el[i] - F.rien) / (F.plein - F.rien));
        if (et[i] === LIBRE && a > 0 && baisse > 0) { et[i] = FREINE; am[i] = 0; ts[i] = 0; if (Math.abs(z[o + PIED * 2]) < 0.005) dv[i] = 0; }
        if (et[i] === FREINE) {
          am[i] = Math.max(am[i], a); ts[i] = baisse > 0.005 ? 0 : ts[i] + dt;
          if (v <= V_ARRET) { et[i] = CALME; ts[i] = 0; }
        } else if (et[i] === CALME) ts[i] += dt;
      }
      // rien en cours ni à rendre : presque tout le monde, presque toujours
      if (et[i] === LIBRE && am[i] === 0) return;
      const A = am[i], T = 0.75 + 0.5 * A, u = ts[i] / T;
      let w = q.hug || q.lull || q.trott || q.assise || q.glisse || q.huddle || q.hang ? REND_DOUX : REND;
      but.fill(0);
      if (et[i] !== LIBRE) {
        // en freinant et juste après : tout en arrière ; puis la bascule vers l'avant, genoux encore pliés ; puis plus rien
        const tenu = et[i] === FREINE || u < 0.16, tombe = !tenu && u < 0.48; w = tenu ? PREND : POSE;
        if (tenu) { but[RECUL] = -F.recul * A; but[BAS] = F.bas * A; but[BUSTE] = F.buste * A; }
        else if (tombe) { but[RECUL] = F.avance * A; but[BAS] = F.bas * 0.8 * A; but[BUSTE] = -F.bascule * A; }
        // le pied de devant : celui qui l'est déjà ; s'ils sont côte à côte, celui qui est en l'air (l'autre est tenu au sol)
        if (v < V_PIED && !dv[i]) { const G = P[B.foot_l], D = P[B.foot_r]; dv[i] = (Math.abs(G.x - D.x) > 0.25 ? G.x > D.x : G.y - R[B.foot_l].y > D.y - R[B.foot_r].y) ? 1 : -1; }
        if (dv[i] && u < 0.5) but[PIED] = F.pied * A;
        if (tenu || tombe) for (let m = 0; m < 2; m++) {
          // le bras opposé au pied de devant vient plus en avant, l'autre plus sur le côté ; la main droite qui tient quelque chose le garde
          const b = (tenu ? 1 : 0.35) * A, av = dv[i] === (m ? 1 : -1) ? 1 : 0;
          if (m && (q.hold || q.tel || q.selfie || q.sert || q.batte)) break;
          but[ECARTE + m] = b * (1 - 0.25 * av); but[LEVE + m] = b * (0.4 + av);
        }
        if (et[i] === CALME && u > 1.2) { et[i] = LIBRE; el[i] = 0; }
      }
      but[MANQUE] = et[i] === LIBRE ? 0 : mq[i];
      let fort = 0; const e = Math.exp(-w * dt);
      for (let m = 0; m < NV; m++) {
        const j = o + m * 2, d = z[j] - but[m], t = (z[j + 1] + w * d) * dt;
        z[j] = but[m] + (d + t) * e; z[j + 1] = (z[j + 1] - w * t) * e; fort = Math.max(fort, Math.abs(z[j]));
      }
      if (et[i] === LIBRE && fort < 1e-4) { am[i] = 0; for (let m = 0; m < NV * 2; m++) z[o + m] = 0; }
      const s = 1 - Math.max(c.gs, c.dw);
      if (fort < 1e-4 || s <= 0) return;
      for (let m = 0; m < 2; m++) cib[m].copy(P[JAMBES[m][2]]);
      // pied avancé, l'autre un peu en arrière : pieds.ts le prend comme la place du clip (le pied en l'air s'y pose, un pied tenu ne bouge pas)
      cib[0].x += z[o + PIED * 2] * s * (dv[i] >= 0 ? 1 : -0.5); cib[1].x += z[o + PIED * 2] * s * (dv[i] >= 0 ? -0.5 : 1);
      P[B.pelvis].x += z[o + RECUL * 2] * s; P[B.pelvis].y -= (z[o + BAS * 2] + z[o + MANQUE * 2]) * s;
      // buste : le tiers au bassin, le reste le long de la colonne ; la nuque et la tête gardent le regard à l'horizon
      const b = z[o + BUSTE * 2] * s;
      tourne(AZ, b * 0.3, B.pelvis); tourne(AZ, b * 0.35, B.spine_01); tourne(AZ, b * 0.35, B.spine_03); tourne(AZ, -b * 0.35, B.neck_01); tourne(AZ, -b * 0.35, B.head);
      for (let m = 0; m < 2; m++) {
        const G = BRAS[m], x = z[o + (ECARTE + m) * 2] * s;
        tourne(AX, -Math.sign(R[G[0]].z) * F.ecarte * x, G[0]); tourne(AZ, F.leve * z[o + (LEVE + m) * 2] * s, G[0]); tourne(AZ, F.coude * x, G[1]);
      }
      for (let g = 1; g < NB; g++) { const pa = META.parent[g]; P[g].copy(vA.copy(R[g]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
      // jambes : les chevilles restent où elles étaient ; mq : ce qu'il manque de longueur à la plus courte
      let bas = 0;
      for (let m = 0; m < 2; m++) {
        const G = JAMBES[m], L = (R[G[1]].distanceTo(R[G[0]]) + R[G[2]].distanceTo(R[G[1]])) * 0.995, H = P[G[0]], dx = cib[m].x - H.x, dz = cib[m].z - H.z;
        bas = Math.max(bas, H.y - cib[m].y - Math.sqrt(Math.max(1e-4, L * L - dx * dx - dz * dz)));
      }
      mq[i] = Math.max(0, Math.min(BAS_MAX, bas + z[o + MANQUE * 2]));
      for (let m = 0; m < 2; m++) {
        const G = JAMBES[m], th = G[0], ca = G[1], ft = G[2], bl = G[3], H = P[th], K = P[ca];
        // le genou plie dans son plan du moment (comme pieds.ts), puis la jambe tourne depuis la hanche ; le pied garde son assiette
        const la = K.distanceTo(H), lb = P[ft].distanceTo(K), d = Math.max(Math.abs(la - lb) + 1e-3, Math.min((la + lb) * 0.999, cib[m].distanceTo(H)));
        vA.copy(H).sub(K); vB.copy(P[ft]).sub(K); vN.crossVectors(vA, vB);
        const qf = Q[ft], qx = qf.x, qy = qf.y, qz = qf.z, qw = qf.w;
        if (vN.lengthSq() > 1e-10) { q1.setFromAxisAngle(vN.normalize(), Math.acos(Math.max(-1, Math.min(1, (la * la + lb * lb - d * d) / (2 * la * lb)))) - vA.angleTo(vB)); Q[ca].premultiply(q1); }
        vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(K).sub(H); q1.setFromUnitVectors(vA.normalize(), vT.copy(cib[m]).sub(H).normalize());
        Q[th].premultiply(q1); Q[ca].premultiply(q1); qf.set(qx, qy, qz, qw);
        P[ca].copy(vA.copy(R[ca]).sub(R[th]).applyQuaternion(Q[th])).add(H); P[ft].copy(vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca])).add(P[ca]); P[bl].copy(vA.copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft])).add(P[ft]);
      }
    } }],
  };
};
