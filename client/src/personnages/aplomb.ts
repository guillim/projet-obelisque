// Aplomb (T272) : la tenue debout qui se lit à la caméra du jeu. Les maintiens de T73 (maintiens.ts) portent déjà le poids sur une
// jambe, mais chevilles à 17 cm l'une de l'autre : à 70 px de haut, vu de dos, ce sont deux jambes droites et parallèles, une poupée.
// Ici, sur la pose mêlée de qui est debout à l'arrêt, joueur, autre joueur ou passant (une seule règle), et avant l'appui des pieds :
//   · chevilles à ECART de la ligne médiane (33 cm entre elles : le même écart que les attitudes de la foule, attitudes.ts) ;
//   · bassin porté davantage au-dessus de la jambe d'appui et basculé (la hanche libre descend), poitrine et épaules inclinées
//     dans l'autre sens ; la jambe d'appui reste tendue, la jambe libre part de biais, genou plié, pied ouvert ;
//   · bras qui pendent décollés du corps, coude un peu plié (seulement un bras qui pend : mesuré sur la pose, donc ni une main
//     sur la hanche, ni un geste, ni un objet tenu ne bougent) ;
//   · respiration et léger balancement.
// Le côté d'appui n'est pas tiré ici : il est lu sur la pose (bassin décalé par le maintien), donc tout suit sans à-coup le
// changement de jambe de maintiens.ts. Les pieds ne glissent pas : ce sont les chevilles « du clip » qui sont déplacées, pieds.ts
// tient ensuite chaque pied à sa place dans le monde ; à l'arrêt, le pied qui a fini la marche trop près part se poser par un petit
// pas (Ctx.pas abaisse l'écart qui le déclenche). Les deux pieds sont aux mêmes places quel que soit le côté d'appui : changer de
// jambe ne déplace aucun pied (règle de T73). Pas pour les gens des foules dessinés en personnage complet (Pose.loin) : leur corps
// de foule joue le clip, attitudes.ts règle leur écart sur les deux corps.
import * as THREE from 'three';
import { META } from '../humans-data';
import { B, NB, sstep } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

/** Demi-écart des chevilles (m, repère du modèle) ; bassin : décalage de plus vers l'appui (m) et roulis (rad) ; buste : roulis inverse ;
 *  pied : ouverture de plus du pied d'appui et du pied libre (rad) ; bras : écart et pli du coude (rad) ; pas : écart (m) au-delà duquel
 *  un pied mal placé va se poser ; souffle et balancier : amplitudes (rad, m) et fréquences (Hz). */
export const APLOMB = { ecart: 0.165, bassin: 0.03, roulis: 0.1, buste: 0.055, appui: 0.1, libre: 0.36, bras: 0.1, coude: 0.2, pas: 0.05, tendu: 0.998,
  souffle: 0.012, fSouffle: 0.27, balance: 0.004, fBalance: 0.11 } as const;
/** Décalage du bassin (m) que le maintien donne à plein appui : en dessous, le côté d'appui est une part. */
const PLEIN = 0.035, MONTE = 3, TOMBE = 8, BRAS_BAS = 2.2, BRAS_MONTE = 3, BRAS_GESTE = 6.5;

export const aplomb: FabriqueCouche = k => {
  const { n, Q, P } = k, w0 = new Float32Array(n), wb = new Float32Array(n), wa = new Float32Array(n * 2), ph = new Float32Array(n);
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3(), cib = [new THREE.Vector3(), new THREE.Vector3()];
  const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]], BRAS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
  // (aucun tableau ni itérateur créé par image : t241-alloc)
  const tourne = (axe: THREE.Vector3, a: number, b0: number, b1 = -1, b2 = -1) => { q1.setFromAxisAngle(axe, a); Q[b0].premultiply(q1); if (b1 >= 0) Q[b1].premultiply(q1); if (b2 >= 0) Q[b2].premultiply(q1); };
  const chaine = (R: THREE.Vector3[]) => { for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(vA.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); } };
  return {
    etat: [w0, wb, wa.subarray(0, n), wa.subarray(n), ph],
    etapes: [{ ordre: ORDRE.APLOMB, run(c) {
      const { i, q, R, dt } = c;
      const libre = !q.loin && !q.pente && c.gs === 0 && c.dw === 0 && c.pendu < 0.01 && !q.glisse && !q.grimpe && !q.loop && !q.hang && !((q.lift ?? 0) > 0.01);
      w0[i] = c.fresh ? (libre ? 1 : 0) : libre ? Math.min(1, w0[i] + dt * MONTE) : Math.max(0, w0[i] - dt * TOMBE);
      // en marche lente (part de mouvement au-delà de 0,6) plus rien : on ne marche pas pieds écartés
      const w = sstep(0, 1, w0[i]) * sstep(0, 1, 1 - c.move / 0.6);
      // les bras lâchent leur écart moins vite que les jambes ne partent (BRAS_BAS) : au premier pas ils ne se referment pas d'un coup
      wb[i] = c.fresh || w > wb[i] ? w : Math.max(w, wb[i] - dt * BRAS_BAS);
      // le souffle et le balancier ont la phase de la personne, gardée avec elle quand elle change de place (people.reprend)
      if (c.fresh) ph[i] = ((q.cle ?? i) * 2.399) % 6.2832;
      // dans une étreinte ou bercé, le haut du corps est au geste : seuls les pieds restent écartés
      const haut = 1 - Math.max(c.calin, c.berce), wh = w * haut;
      if (w < 0.002 && wb[i] < 0.002 && wa[i] < 0.002 && wa[i + n] < 0.002) return;
      // côté d'appui lu sur la pose : −1 à 1, du signe de z ; lissé aux bouts
      const u = Math.max(-1, Math.min(1, (P[B.pelvis].z - R[B.pelvis].z) / PLEIN)), s = u * (1.5 - 0.5 * u * u), fz = ph[i];
      // chevilles voulues : celles du clip, écartées jusqu'à ECART (jamais resserrées)
      for (let m = 0; m < 2; m++) { const f = JAMBES[m][2], sg = Math.sign(R[f].z); cib[m].copy(P[f]); cib[m].z += w * sg * Math.max(0, APLOMB.ecart - sg * P[f].z); }
      // bras qui pendent (avant-bras et bras vers le bas) : décollés du corps, coude plié. Le poids de chaque bras suit la mesure à
      // vitesse bornée : un geste qui prend le bras le reprend en 0,15 s (BRAS_GESTE), avant le contact d'un coup, sans à-coup
      for (let m = 0; m < 2; m++) {
        const G = BRAS[m], ep = G[0], co = G[1], ma = G[2], j = i + m * n;
        const cible = sstep(0.8, 0.96, -vA.copy(P[ma]).sub(P[co]).normalize().y) * sstep(0.85, 0.97, -vB.copy(P[co]).sub(P[ep]).normalize().y) * wb[i] * haut;
        const bas = wa[j] = c.fresh ? cible : cible > wa[j] ? Math.min(cible, wa[j] + dt * BRAS_MONTE) : Math.max(cible, wa[j] - dt * BRAS_GESTE);
        if (bas < 0.002) continue;
        tourne(X, -Math.sign(R[ep].z) * APLOMB.bras * bas, ep, co, ma); tourne(Z, APLOMB.coude * bas, co, ma);
      }
      if (w < 0.002) { chaine(R); return; }
      // bassin : vers l'appui, hanche libre plus basse ; buste et épaules dans l'autre sens ; souffle, balancier
      const sou = Math.sin(c.t * 6.2832 * APLOMB.fSouffle + fz) * APLOMB.souffle * wh;
      P[B.pelvis].z += wh * (s * APLOMB.bassin + Math.sin(c.t * 6.2832 * APLOMB.fBalance + fz * 1.7) * APLOMB.balance);
      tourne(X, -wh * s * APLOMB.roulis, B.pelvis); tourne(X, -wh * s * APLOMB.roulis * 0.4, B.spine_01);
      tourne(X, wh * s * APLOMB.buste, B.spine_03, B.clavicle_l, B.clavicle_r); tourne(X, wh * s * APLOMB.buste * 0.4, B.neck_01);
      tourne(Z, -sou, B.spine_02, B.spine_03); tourne(Z, -sou * 0.6, B.clavicle_l, B.clavicle_r);
      chaine(R);
      // aucune jambe plus que tendue : le bassin descend de ce qui manque à la plus courte
      let bas = 0;
      for (let m = 0; m < 2; m++) {
        const G = JAMBES[m], th = G[0], ca = G[1], ft = G[2], L = (R[ca].distanceTo(R[th]) + R[ft].distanceTo(R[ca])) * APLOMB.tendu, H = P[th], dx = cib[m].x - H.x, dz = cib[m].z - H.z, h2 = L * L - dx * dx - dz * dz;
        bas = Math.max(bas, H.y - cib[m].y - Math.sqrt(Math.max(1e-4, h2)));
      }
      if (bas > 0) for (let b = 0; b < NB; b++) P[b].y -= bas;
      for (let m = 0; m < 2; m++) {
        const G = JAMBES[m], th = G[0], ca = G[1], ft = G[2], bl = G[3], H = P[th], K = P[ca], sg = Math.sign(R[ft].z), ouvre = -sg * w * (APLOMB.appui + (APLOMB.libre - APLOMB.appui) * 0.5 * (1 - s * sg));
        // jambe à deux os vers la cheville voulue (comme pieds.ts) : plier le genou à la bonne distance, puis tourner depuis la hanche
        const a = K.distanceTo(H), b = P[ft].distanceTo(K), d = Math.max(Math.abs(a - b) + 1e-3, Math.min((a + b) * 0.999, cib[m].distanceTo(H)));
        vA.copy(H).sub(K); vB.copy(P[ft]).sub(K); vN.crossVectors(vA, vB);
        if (vN.lengthSq() > 1e-10) { q2.setFromAxisAngle(vN.normalize(), Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))) - vA.angleTo(vB)); Q[ca].premultiply(q2); }
        vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(K).sub(H); vT.copy(cib[m]).sub(H).normalize(); q2.setFromUnitVectors(vA.normalize(), vT);
        Q[th].premultiply(q2); Q[ca].premultiply(q2);
        // le genou suit à moitié l'ouverture du pied (autour de la ligne hanche → cheville), le pied s'ouvre autour de la verticale
        q2.setFromAxisAngle(vT, ouvre * 0.5 * Math.sign(vT.y)); Q[th].premultiply(q2); Q[ca].premultiply(q2);
        q2.setFromAxisAngle(Y, ouvre); Q[ft].premultiply(q2); Q[bl].premultiply(q2);
        P[ca].copy(vA.copy(R[ca]).sub(R[th]).applyQuaternion(Q[th])).add(H); P[ft].copy(vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca])).add(P[ca]); P[bl].copy(vA.copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft])).add(P[ft]);
      }
      if (w > 0.9) c.pas = APLOMB.pas * c.ex;
    } }],
  };
};
