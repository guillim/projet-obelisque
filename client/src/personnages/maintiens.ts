// Maintiens à l'arrêt (T73), au service de locomotion.ts : qui se tient comment, et le passage d'un maintien à l'autre.
// Les clips sont écrits dans tools/anim/retarget.py (posture) ; leurs miroirs sont faits ici. Dès qu'elle s'arrête, une personne a le poids
// sur une jambe et les bras le long du corps ; la plupart prennent aussitôt un maintien à bras (main sur la hanche, bras croisés…), les
// autres après IDLE_WAIT s. Le maintien est tiré par personne et par créneau de temps : deux voisins ne font pas pareil.
// Un changement de maintien est un passage (état par personne : de, vers, avancement u) et jamais un fondu direct quand une main devrait
// traverser le corps : il passe alors par PASSE, bras écartés (DETOUR), ou d'abord par l'appui simple (RELAIS). `Pose.maintien` impose
// un maintien par ce même chemin.
import * as THREE from 'three';
import { B, CLIPS, FS, sstep, miroir, type Clip, type Melange } from './squelette';
import type { Ctx } from './couche';

const m = miroir;
/** Maintiens, par rang (`Pose.maintien`) : appui gauche et droit, main sur la hanche (2, 3), main à la poche (4, 5), mains dans le dos,
 *  mains sur les hanches, bras croisés (8, 9), attente simple, parle (11, 12). */
const M: Clip[] = [CLIPS.pose_appui, m(CLIPS.pose_appui), CLIPS.pose_hanche, m(CLIPS.pose_hanche), CLIPS.pose_poche, m(CLIPS.pose_poche), CLIPS.pose_dos,
  CLIPS.pose_hanches, CLIPS.idle_bras, m(CLIPS.idle_bras), CLIPS.idle, CLIPS.idle_parle, m(CLIPS.idle_parle)];
const PASSE = CLIPS.pose_passe, DOS = 6, PARLE = 11;
/** Bras tenus (hors du long du corps) : au premier pas ils lâchent le maintien plus lentement que les jambes ne partent. */
const TENU = M.map((_, r) => r >= 2 && r !== 10);
/** Tirage des maintiens à bras (−1 : reste en appui simple). */
const GESTES = [-1, 2, 3, 4, 5, 6, 7, 8, 9, -1, 10];
/** Mains devant la poitrine (bras croisés, parle) : on n'y vient et on n'en part que par l'appui simple, bras le long du corps (RELAIS) :
 *  fondues avec une main posée ou dans le dos, elles traversaient le ventre. */
const DEVANT = M.map((_, r) => r === 8 || r === 9 || r >= PARLE);
/** Passage par les bras écartés (PASSE) : tout changement qui touche aux mains dans le dos, pour qu'elles contournent les hanches.
 *  Les autres paires se fondent directement ; chaque paire est vérifiée par test/postures.mjs. */
const DETOUR = (a: number, b: number) => a !== b && (a === DOS || b === DOS);
// Créneaux (s) : appui (changement de jambe) et maintien à bras ; part des arrêts où le maintien à bras vient dès l'arrêt ; attente sinon,
// et pour un joueur (sobre) ; durées des passages (s) : entre appuis, vers ou depuis la parole, autres, et facteur du détour ; lâcher des bras
const T_APPUI = 9, D_APPUI = 8, T_GESTE = 17, D_GESTE = 11, TOT = 0.7, IDLE_WAIT = 3.5, SOBRE_WAIT = 2, P_APPUI = 1.8, P_PARLE = 0.8, P_BRAS = 1.2, P_DETOUR = 1.45, LACHE = 0.55, RATTRAPE = 0.3;
const BRAS = [B.clavicle_l, B.upperarm_l, B.lowerarm_l, B.hand_l, B.clavicle_r, B.upperarm_r, B.lowerarm_r, B.hand_r];
// Tirage stable par personne et par créneau, dans [0, 1[
export const alea = (i: number, k: number) => { let h = Math.imul(i * 2 + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };

export function creerMaintiens(n: number, mix: Melange, Q: THREE.Quaternion[]) {
  // par personne : passage en cours (de → vers, u : 1 = arrivé), temps passé immobile, part des bras tenue au départ
  const de = new Int8Array(n), vers = new Int8Array(n), u = new Float32Array(n).fill(1), still = new Float32Array(n), ga = new Float32Array(n);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  // poids des trois clips du passage en cours (départ, bras écartés, arrivée) et part du maintien dans le mélange de cette pose
  let wa = 0, wp = 0, wb = 1, part = 0;
  const appui = (cle: number, tm: number) => (cle + Math.floor(tm / (T_APPUI + cle * 5 % D_APPUI) + cle * 0.37)) & 1;
  const voulu = (i: number, c: Ctx, cle: number, tm: number) => {
    const q = c.q;
    if (q.maintien !== undefined) return q.maintien % M.length;
    if (q.parle) return PARLE + (cle & 1);
    const kg = Math.floor(tm / (T_GESTE + cle * 3 % D_GESTE) + cle * 0.61), g = GESTES[Math.floor(alea(cle, kg) * GESTES.length)];
    return g >= 0 && still[i] >= (q.sobre ? SOBRE_WAIT : alea(cle, kg + 4096) < TOT ? 0 : IDLE_WAIT) ? g : appui(cle, tm);
  };
  // prochaine étape de a vers b : l'appui simple d'abord, si l'un des deux a les mains devant la poitrine
  const relais = (a: number, b: number, cle: number, tm: number) => (DEVANT[a] || DEVANT[b]) && a > 1 && b > 1 && (a >> 1 !== b >> 1 || a >= PARLE) ? appui(cle, tm) : b;
  const poids = (i: number) => {
    const s = sstep(0, 1, u[i]);
    if (s >= 1) { wa = wp = 0; wb = 1; } else if (DETOUR(de[i], vers[i])) { wa = (1 - s) ** 3; wb = s ** 3; wp = 1 - wa - wb; } else { wa = 1 - s; wp = 0; wb = s; }
  };
  // un os d'un clip en boucle à l'image f (interpolé, raccord de boucle compris), ajouté à qa avec le poids w, dans l'hémisphère de qa
  const os = (cl: Clip, f: number, b: number, w: number) => {
    const i0 = ((Math.floor(f) % cl.n) + cl.n) % cl.n, fr = f - Math.floor(f), d = cl.data, a = i0 * FS + b * 4, e = ((i0 + 1) % cl.n) * FS + b * 4;
    qb.set(d[a] + (d[e] - d[a]) * fr, d[a + 1] + (d[e + 1] - d[a + 1]) * fr, d[a + 2] + (d[e + 2] - d[a + 2]) * fr, d[a + 3] + (d[e + 3] - d[a + 3]) * fr);
    const sg = qa.dot(qb) < 0 ? -w : w; qa.set(qa.x + qb.x * sg, qa.y + qb.y * sg, qa.z + qb.z * sg, qa.w + qb.w * sg);
  };
  const allant = (i: number) => 0.85 + (i % 5) * 0.06, phase = (i: number, t: number) => t * allant(i) + i * 1.37;
  // B197 : endroit imposé dans la boucle (Pose.maintienT, 0..1 ; −1 : l'horloge de la pose), pour le maintien d'arrivée (tb) et celui
  // que l'on quitte (ta, figé au début du passage : la boucle d'où l'on vient ne saute pas si la boucle imposée change de durée)
  const ta = new Float32Array(n).fill(-1), tb = new Float32Array(n).fill(-1), seul = new Uint8Array(n);
  const img = (cl: Clip, f: number, it: number) => f >= 0 ? f * cl.n : it / cl.dur * cl.n;
  return {
    /** état par personne (couche.ts, `etat`) */
    etat: [de, vers, u, still, ga, ta, tb, seul],
    /** Étape BASE : avance le passage de la personne et ajoute ses clips au mélange avec le poids w0 (part « debout »). */
    base(c: Ctx, w0: number, boucle: boolean) {
      const { i, q, dt, move, sol } = c, cle = q.cle ?? i, tm = q.heure ?? c.t, debout = move < 0.15 && sol === 0;
      if (c.fresh) { still[i] = q.speed < 0.05 && !q.sobre ? IDLE_WAIT : 0; de[i] = vers[i] = debout && !q.sobre ? voulu(i, c, cle, tm) : appui(cle, tm); u[i] = 1; }
      else {
        still[i] = move > 0.02 || sol > 0 ? 0 : still[i] + dt;
        if (debout) {
          if (u[i] >= 1) { const v = voulu(i, c, cle, tm); if (v !== vers[i]) { de[i] = vers[i]; ta[i] = tb[i]; vers[i] = relais(de[i], v, cle, tm); u[i] = 0; } }
          if (u[i] < 1) { const a = de[i], b = vers[i], d = a < 2 && b < 2 ? P_APPUI : a >= PARLE || b >= PARLE ? P_PARLE : P_BRAS; u[i] = Math.min(1, u[i] + dt / (DETOUR(a, b) ? d * P_DETOUR : d)); }
        } else if (w0 < 0.002 && ga[i] < 0.004) { de[i] = vers[i] = appui(cle, tm); u[i] = 1; }   // en marche, maintien lâché : le prochain arrêt repart de l'appui simple
      }
      // T241 : endroit qui n'est plus imposé (la personne sort d'une foule, ou fait des pas parce qu'on la pousse) : la boucle continue de là où
      // elle en est ; imposé de nouveau alors qu'elle se voit, elle le rejoint à RATTRAPE au lieu d'y sauter (tête : 4° en une image)
      const place = q.maintienT, libreT = tb[i] >= 0 && !c.fresh ? (tb[i] + dt * allant(i) / M[vers[i]].dur) % 1 : -1;
      if (place === undefined) { tb[i] = libreT; seul[i] = 1; }
      else {
        const e = place - libreT - Math.round(place - libreT), r = RATTRAPE * dt;
        if (libreT < 0 || !seul[i] || w0 < 0.1 || Math.abs(e) <= r) { tb[i] = place; seul[i] = 0; } else tb[i] = (libreT + Math.sign(e) * r + 1) % 1;
      }
      if (c.fresh) ta[i] = tb[i];
      part = boucle ? 0 : w0;
      // une boucle (danse) reprend les bras sur-le-champ, raccord.ts fond le passage : relâcher peu à peu un maintien sur un clip
      // qui bouge passait de l'autre côté de l'épaule d'une image à l'autre (main à 0,5 m, T114)
      if (boucle) ga[i] = 0;
      if (part < 0.002) return;
      poids(i); const it = phase(i, c.t), a = M[de[i]], b = M[vers[i]];
      if (wa > 0) mix.add(a, img(a, ta[i], it), w0 * wa);
      if (wp > 0) mix.add(PASSE, it / PASSE.dur * PASSE.n, w0 * wp);
      mix.add(b, img(b, tb[i], it), w0 * wb);
    },
    /** Étape BRAS : au premier pas les bras gardent le maintien un instant et le lâchent en LACHE s. Mêlés à la marche avec le reste du corps,
     *  ils retombaient en un dixième de seconde (et avant T73 les bras croisés tombaient en une image). */
    bras(c: Ctx) {
      const { i } = c, vif = (1 - c.sol) * (1 - c.berce), cible = TENU[vers[i]] || u[i] < 1 && TENU[de[i]] ? part * vif : 0;
      ga[i] = c.fresh || cible >= ga[i] ? cible : Math.max(cible, ga[i] - c.dt / LACHE);
      const w = (ga[i] - cible) / Math.max(1e-3, 1 - cible) * vif;
      if (w < 0.004) return;
      poids(i); const it = phase(i, c.t), a = M[de[i]], b = M[vers[i]];
      // à indice : un `for…of` crée un itérateur à chaque image (T1431)
      for (let n = 0; n < BRAS.length; n++) {
        const k = BRAS[n];
        qa.set(0, 0, 0, 0); os(b, img(b, tb[i], it), k, wb);
        if (wa > 0) os(a, img(a, ta[i], it), k, wa);
        if (wp > 0) os(PASSE, it / PASSE.dur * PASSE.n, k, wp);
        Q[k].slerp(qa.normalize(), w);
      }
    },
  };
}
