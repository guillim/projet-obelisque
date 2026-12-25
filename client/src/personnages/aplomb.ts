// Aplomb (T272) : la tenue debout qui se lit à la caméra du jeu. Les maintiens de T73 (maintiens.ts) portent déjà le poids sur une
// jambe, mais chevilles à 17 cm l'une de l'autre : à 70 px de haut, vu de dos, ce sont deux jambes droites et parallèles, une poupée.
// Ici, sur la pose mêlée de qui est debout à l'arrêt, joueur, autre joueur ou passant (une seule règle), et avant l'appui des pieds :
//   · chevilles écartées (ecartDe : 33 cm entre elles au plus, comme les attitudes de la foule, jamais plus que la largeur des épaules) ;
//   · bassin porté au-dessus de la jambe d'appui et basculé (la hanche libre descend), poitrine et épaules inclinées dans l'autre
//     sens ; la jambe d'appui reste tendue, la jambe libre part de biais, genou plié, pied ouvert ;
//   · bras qui pendent décollés du corps, coude un peu plié (seulement un bras qui pend : mesuré sur la pose, donc ni une main
//     sur la hanche, ni un geste, ni un objet tenu ne bougent) ;
//   · respiration et léger balancement.
// Le côté d'appui est lu sur la pose (bassin décalé par le maintien), donc tout suit le changement de jambe de maintiens.ts ; un
// maintien au bassin centré (attente simple, bras croisés) reçoit un côté fixe par personne : pieds écartés sans appui, c'est
// la pose du cow-boy. Trois parts, rendues séparément :
//   · les pieds : l'écart et l'ouverture demandés à pieds.ts (Ctx.ecart, ouvG, ouvD), qui ne les change que pied en l'air, au départ
//     d'un petit pas ou sur une personne nouvelle. Un pied posé ne glisse donc jamais, ni quand l'aplomb vient, ni quand il part ;
//   · le corps (bassin, bascule, genoux) : rendu en 0,15 s à tout geste qui prend le corps (coup donné ou reçu, étreinte, bercement,
//     danse, coup de batte, selfie à deux), revenu en 0,3 s après ; les pieds restent où ils sont posés ;
//   · le buste et les bras : rendus aussi aux gestes d'un bras (salut, selfie, téléphone, crêpe tendue), où jambes et bassin restent.
// Le petit pas d'installation (Ctx.pas) ne part qu'une fois debout depuis APLOMB.attente s ; dans une étreinte les pieds reviennent
// à l'écart du clip, par un petit pas pour qui ne bougeait pas. Pas pour les gens des foules dessinés en personnage complet (Pose.loin) : leur
// corps de foule joue le clip, attitudes.ts règle leur écart sur les deux corps.
import * as THREE from 'three';
import { E_DANCE, E_HELLO } from '@shared/emote';
import { META } from '../humans-data';
import { B, NB, sstep } from './squelette';
import { ORDRE, type FabriqueCouche } from './couche';

/** Demi-écart des chevilles au plus (m, repère du modèle) et sa part de la demi-largeur des épaules ; bassin : décalage de plus vers l'appui
 *  (m), hanche d'appui au-delà de sa cheville (m) et roulis (rad) ; buste : roulis inverse ; pied : ouverture du pied d'appui et du pied
 *  libre (rad) ; bras : écart et pli du coude (rad) ; pas : ce qui doit manquer à l'écart d'un pied posé (m) pour qu'il aille se poser à sa place, attente : s debout
 *  avant ce pas ; souffle et balancier : amplitudes (rad, m) et fréquences (Hz). */
export const APLOMB = { ecart: 0.165, epaules: 0.79, bassin: 0.03, dehors: 0.015, roulis: 0.1, buste: 0.055, appui: 0.1, libre: 0.36, bras: 0.1, coude: 0.2, pas: 0.015, attente: 0.5, tendu: 0.998,
  souffle: 0.012, fSouffle: 0.27, balance: 0.004, fBalance: 0.11 } as const;
/** Demi-écart des chevilles d'un corps (m, repère du modèle), d'après son squelette de repos : pas plus large que ses épaules
 *  (hommes du paquet 0,165, femmes 0,136 ; profils de secours 0,12 à 0,145). */
export const ecartDe = (R: THREE.Vector3[]) => Math.min(APLOMB.ecart, APLOMB.epaules * Math.abs(R[B.upperarm_l].z));
/** Décalage du bassin (m) et roulis (rad) que le maintien donne à plein appui : en dessous, l'aplomb fournit le reste. Poids par
 *  seconde : l'aplomb vient (MONTE) et part (TOMBE) ; un geste prend le corps (GESTE), le corps revient s'installer (RETOUR : le
 *  bassin ne va pas plus vite que dans un changement de jambe) ; côté d'appui (COTE : d'un côté à l'autre en 1,7 s). */
const PLEIN = 0.035, ROULIS_CLIP = 0.06, MONTE = 3, TOMBE = 8, GESTE = 6.5, RETOUR = 0.8, COTE = 1.2, BRAS_BAS = 2.2, BRAS_MONTE = 3, BRAS_GESTE = 6.5;

export const aplomb: FabriqueCouche = k => {
  const { n, Q, P } = k, w0 = new Float32Array(n), wg = new Float32Array(n), wu = new Float32Array(n), wb = new Float32Array(n), wa = new Float32Array(n * 2), ph = new Float32Array(n), ts = new Float32Array(n), wc = new Float32Array(n), sd = new Float32Array(n);
  const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3(), cib = [new THREE.Vector3(), new THREE.Vector3()];
  const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]], BRAS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
  // (aucun tableau ni itérateur créé par image : t241-alloc)
  const tourne = (axe: THREE.Vector3, a: number, b0: number, b1 = -1, b2 = -1) => { q1.setFromAxisAngle(axe, a); Q[b0].premultiply(q1); if (b1 >= 0) Q[b1].premultiply(q1); if (b2 >= 0) Q[b2].premultiply(q1); };
  const chaine = (R: THREE.Vector3[]) => { for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(vA.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); } };
  const suit = (a: Float32Array, i: number, pris: boolean, fresh: boolean, dt: number) => { a[i] = fresh ? (pris ? 1 : 0) : pris ? Math.min(1, a[i] + dt * GESTE) : Math.max(0, a[i] - dt * MONTE); return sstep(0, 1, a[i]); };
  return {
    etat: [w0, wg, wu, wb, wa.subarray(0, n), wa.subarray(n), ph, ts, wc, sd],
    etapes: [{ ordre: ORDRE.APLOMB, run(c) {
      const { i, q, R, dt } = c;
      const libre = !q.loin && !q.pente && c.gs === 0 && c.dw === 0 && c.pendu < 0.01 && !q.glisse && !q.grimpe && !q.loop && !q.hang && !((q.lift ?? 0) > 0.01);
      w0[i] = c.fresh ? (libre ? 1 : 0) : libre ? Math.min(1, w0[i] + dt * MONTE) : Math.max(0, w0[i] - dt * TOMBE);
      // le geste qui prend le corps le reçoit en entier, jambes comprises ; celui d'un bras reçoit le buste (rien à rendre à qui tombe,
      // pend ou grimpe : l'aplomb est déjà parti, et ACT_FALL ne doit rien changer à une chute en avant)
      const geste = libre && (q.act !== undefined || q.emo === E_DANCE || q.batteT !== undefined || !!q.huddle), enlace = Math.max(c.calin, c.berce), corps = Math.max(suit(wg, i, geste, c.fresh, dt), enlace);
      const unBras = suit(wu, i, !!q.selfie || q.emo === E_HELLO || !!q.tel || !!q.sert, c.fresh, dt);
      // en marche lente (part de mouvement au-delà de 0,6) plus rien : on ne marche pas pieds écartés
      const tient = sstep(0, 1, w0[i]), debout = tient * sstep(0, 1, 1 - c.move / 0.6), cc = geste ? 0 : debout;
      // le corps s'installe lentement (RETOUR), au sortir d'un geste comme à l'arrêt ; il est rendu vite au geste, tout de suite à la marche
      // (l'étreinte et le bercement le prennent à leur propre pas : Ctx.calin, Ctx.berce)
      wc[i] = Math.min(1 - enlace, c.fresh ? cc : cc > wc[i] ? Math.min(cc, wc[i] + dt * RETOUR) : geste ? Math.max(cc, wc[i] - dt * GESTE) : cc);
      const w = sstep(0, 1, wc[i]), wh = w * (1 - unBras);
      // pieds : écartés debout. Dans une étreinte ils reviennent à l'écart du clip (celui de calin.ts, Ctx.large), comme avant T272 : les
      // pieds des deux s'intercalent, ce qui demande la même largeur des deux côtés et des pieds droits (à 16,5 cm, ouverts, le pied de
      // l'un pointait sur celui de l'autre : 0,4 à 2,1 cm entre eux sur le paquet). Qui arrive pose ses pieds serrés ; qui était debout sans
      // bouger les ramène d'un petit pas dès le début du geste, et les deux s'écartent de nouveau après (Ctx.pas)
      const e = ecartDe(R), enlaces = !!q.hug, wp = tient * Math.max(debout, c.calin), ec = enlaces ? 0 : tient * e * debout, wo = enlaces ? 0 : tient * debout;
      // côté d'appui lu sur la pose : −1 à 1, du signe de z, lissé aux bouts ; bassin centré : le côté de la personne
      const hors = P[B.pelvis].z - R[B.pelvis].z, u = Math.max(-1, Math.min(1, hors / PLEIN)), us = u * (1.5 - 0.5 * u * u), sv = us + (1 - Math.abs(us)) * ((q.cle ?? i) & 1 ? 1 : -1);
      // le côté suit à vitesse bornée : un passage de maintien qui traverse le bassin en une demi-seconde ne le fait pas courir
      const s = sd[i] = c.fresh ? sv : sd[i] + Math.max(-dt * COTE, Math.min(dt * COTE, sv - sd[i]));
      // ouverture voulue des pieds : celle de l'appui et de la jambe libre, prise par le pied au moment où il se pose
      const oG = -Math.sign(R[B.foot_l].z), oD = -Math.sign(R[B.foot_r].z), dO = (APLOMB.libre - APLOMB.appui) * 0.5;
      c.ecart = ec * c.ex; c.ouvG = wo * oG * (APLOMB.appui + dO * (1 + s * oG)); c.ouvD = wo * oD * (APLOMB.appui + dO * (1 + s * oD));
      ts[i] = c.fresh || debout < 0.9 || corps > 0.01 ? 0 : ts[i] + dt;
      if (ts[i] >= APLOMB.attente || enlaces) c.pas = APLOMB.pas * c.ex;
      // les bras lâchent leur écart moins vite que les jambes ne partent (BRAS_BAS) : au premier pas ils ne se referment pas d'un coup
      wb[i] = c.fresh || debout > wb[i] ? debout : Math.max(debout, wb[i] - dt * BRAS_BAS);
      // le souffle et le balancier ont la phase de la personne, gardée avec elle quand elle change de place (people.reprend)
      if (c.fresh) ph[i] = ((q.cle ?? i) * 2.399) % 6.2832;
      if (wp < 0.002 && wb[i] < 0.002 && wa[i] < 0.002 && wa[i + n] < 0.002) return;
      const fz = ph[i];
      // chevilles du clip, où ce pas les laisse (pieds.ts les écarte ensuite) ; cib.z : la place écartée, pour la longueur des jambes
      for (let m = 0; m < 2; m++) cib[m].copy(P[JAMBES[m][2]]);
      // bras qui pendent (avant-bras et bras vers le bas) : décollés du corps, coude plié. Le poids de chaque bras suit la mesure à
      // vitesse bornée : un geste qui prend le bras le reprend en 0,15 s (BRAS_GESTE), avant le contact d'un coup, sans à-coup
      for (let m = 0; m < 2; m++) {
        const G = BRAS[m], ep = G[0], co = G[1], ma = G[2], j = i + m * n;
        const cible = sstep(0.8, 0.96, -vA.copy(P[ma]).sub(P[co]).normalize().y) * sstep(0.85, 0.97, -vB.copy(P[co]).sub(P[ep]).normalize().y) * wb[i] * (1 - corps);
        const bas = wa[j] = c.fresh ? cible : cible > wa[j] ? Math.min(cible, wa[j] + dt * BRAS_MONTE) : Math.max(cible, wa[j] - dt * BRAS_GESTE);
        if (bas < 0.002) continue;
        tourne(X, -Math.sign(R[ep].z) * APLOMB.bras * bas, ep, co, ma); tourne(Z, APLOMB.coude * bas, co, ma);
      }
      if (wp < 0.002) { chaine(R); return; }
      if (w >= 0.002) {
        // bassin : jusqu'à porter la hanche d'appui un peu au-delà de sa cheville, hanche libre plus basse ; buste et épaules dans l'autre
        // sens ; souffle, balancier
        const decal = Math.max(PLEIN, Math.min(PLEIN + APLOMB.bassin, e + APLOMB.dehors - Math.abs(R[B.thigh_l].z))), sou = Math.sin(c.t * 6.2832 * APLOMB.fSouffle + fz) * APLOMB.souffle * wh;
        P[B.pelvis].z += w * (s * decal - hors + Math.sin(c.t * 6.2832 * APLOMB.fBalance + fz * 1.7) * APLOMB.balance);
        const roulis = w * (s * APLOMB.roulis + (s - us) * ROULIS_CLIP);
        tourne(X, -roulis, B.pelvis); tourne(X, -roulis * 0.4, B.spine_01);
        tourne(X, wh * s * APLOMB.buste, B.spine_03, B.clavicle_l, B.clavicle_r); tourne(X, wh * s * APLOMB.buste * 0.4, B.neck_01);
        tourne(Z, -sou, B.spine_02, B.spine_03); tourne(Z, -sou * 0.6, B.clavicle_l, B.clavicle_r);
      }
      chaine(R);
      // aucune jambe plus que tendue vers sa cheville écartée : le bassin descend de ce qui manque à la plus courte
      let bas = 0;
      for (let m = 0; m < 2; m++) {
        const G = JAMBES[m], th = G[0], ca = G[1], ft = G[2], sg = Math.sign(R[ft].z), L = (R[ca].distanceTo(R[th]) + R[ft].distanceTo(R[ca])) * APLOMB.tendu, H = P[th];
        const dx = cib[m].x - H.x, dz = cib[m].z + sg * Math.max(0, e * wp - sg * cib[m].z) - H.z, h2 = L * L - dx * dx - dz * dz;
        bas = Math.max(bas, H.y - cib[m].y - Math.sqrt(Math.max(1e-4, h2)));
      }
      if (bas <= 0 && w < 0.002) return;
      if (bas > 0) for (let b = 0; b < NB; b++) P[b].y -= bas;
      for (let m = 0; m < 2; m++) {
        const G = JAMBES[m], th = G[0], ca = G[1], ft = G[2], bl = G[3], H = P[th], K = P[ca], sg = Math.sign(R[ft].z), ouvre = -sg * w * (APLOMB.appui + (APLOMB.libre - APLOMB.appui) * 0.5 * (1 - s * sg));
        // jambe à deux os vers la cheville du clip (comme pieds.ts) : plier le genou à la bonne distance, puis tourner depuis la hanche
        const a = K.distanceTo(H), b = P[ft].distanceTo(K), d = Math.max(Math.abs(a - b) + 1e-3, Math.min((a + b) * 0.999, cib[m].distanceTo(H)));
        vA.copy(H).sub(K); vB.copy(P[ft]).sub(K); vN.crossVectors(vA, vB);
        if (vN.lengthSq() > 1e-10) { q2.setFromAxisAngle(vN.normalize(), Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))) - vA.angleTo(vB)); Q[ca].premultiply(q2); }
        vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(K).sub(H); vT.copy(cib[m]).sub(H).normalize(); q2.setFromUnitVectors(vA.normalize(), vT);
        Q[th].premultiply(q2); Q[ca].premultiply(q2);
        // le genou suit à moitié l'ouverture du pied (autour de la ligne hanche → cheville) ; le pied lui-même est tourné par pieds.ts
        q2.setFromAxisAngle(vT, ouvre * 0.5 * Math.sign(vT.y)); Q[th].premultiply(q2); Q[ca].premultiply(q2);
        P[ca].copy(vA.copy(R[ca]).sub(R[th]).applyQuaternion(Q[th])).add(H); P[ft].copy(vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca])).add(P[ca]); P[bl].copy(vA.copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft])).add(P[ft]);
      }
    } }],
  };
};
