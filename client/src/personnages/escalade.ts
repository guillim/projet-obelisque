// Escalade (T56c) : les gestes de shared/escalade.ts dessinés sur le corps — enjamber, prendre appui d'une main, grimper à deux
// mains, sauter un poteau à saute-mouton, sauter en bas, et l'amorti de l'arrivée. Une seule étape, après l'appui des pieds et le cap : tout est posé dans le
// monde (repère du geste : σ le long du geste depuis le bord touché, λ vers la droite, η au-dessus du départ), puis ramené au
// repère du modèle. La main posée ne quitte donc pas le bord, et un pied suit soit un pas en équerre (monter, puis avancer),
// soit la courbe même de la simulation décalée dans le temps : ce que la règle fait passer au-dessus de l'obstacle, le pied le passe.
// Calculé, sans clip : la hauteur, le bord et la distance changent à chaque obstacle.
import * as THREE from 'three';
import { APPUI, AUCUN, coursGeste, DESCENDRE, ENJAMBER, hauteurGeste, type VueGrimpe } from '@shared/escalade';
import { META } from '../humans-data';
import { B, NB, eul, sstep, tourner } from './squelette';
import { ORDRE, type Ctx, type FabriqueCouche } from './couche';
import { FIN_COUP } from './batte';
import { hypot } from '@shared/maths';

// État par personne : âge du geste vu (s), dernier avancement, dernier geste, jambe d'attaque (0 gauche, 1 droite), chevilles au
// départ (σ, λ, η × 2), puis la fin : temps écoulé (−1 : rien), durée et amorti (m) du retour à la pose normale ; enfin le milieu
// de l'obstacle franchi (σ) : la règle donne le bord de l'emprise au sol, le dessus dessiné d'une clôture ou d'une barrière est au milieu.
// Dernier : la hauteur de la racine à la dernière image du geste (la règle finit sa descente d'un pas, le corps dessiné non).
// Puis le dessus en pente sous un corps debout là-haut (capot d'une voiture, T147) : poids, écart à la racine, pente (monde) ;
// enfin l'élan : la part des bras déjà tendus vers l'obstacle pendant que la règle compte la poussée, avant le geste (EL le bras
// gauche, EL + 1 le droit).
const NE = 23, EL = 19, RETENUE = 21, AGE = 0, VU = 1, MV = 2, ATT = 3, DEP = 4, QUEUE = 10, DUREE = 11, AMORTI = 12, MILIEU = 13, RACINE = 14, PW = 15, PDZ = 16, PGX = 17, PGY = 18;
// /s : vitesse à laquelle l'élan rend les bras à un coup ou à tout geste qui prend le corps (celle du téléphone et de la crêpe)
const FRAPPE = 6.5;
// Pose voulue : bassin (écart, repère du modèle), tangage et roulis du buste, chevilles, mains, poids des mains, poids des pieds,
// côté vers lequel plie chaque genou (devant un obstacle, les genoux s'ouvrent au lieu d'y entrer)
// puis la part du « venir vers la prise » : le corps suit ses mains tant qu'il se hisse, plus quand il les dépasse ; enfin
// TEND : hors de portée, le bras reste tendu vers la prise au lieu de la lâcher (on tend les mains vers le poteau avant d'y être)
// ASSIETTE : pointe du pied baissée (rad) ; 0 : pied à plat, comme posé (T147 : le pied ne garde plus l'assiette du clip dessous)
// PLAT : part de la main posée à plat sur le dessus (elle suit l'avant-bras sinon) ; VERS : direction des doigts (repère du modèle)
const NS = 32, TENU = 31, PLAT = 26, VERS = 28, TANG = 3, ROUL = 4, PIED = 5, MAIN = 11, PM = 17, PP = 19, GENOU = 20, VIENT = 22, TEND = 23, ASSIETTE = 24, OUVERT = 0.25, LACHE = 0.15;
// ENTREE : un geste vu en cours de route (personne qui apparaît) se pose en ce temps ; SUITE : ce qui reste du geste précédent
// s'efface en ce temps sous le suivant ; COUPE : retour d'un geste interrompu
const HAUT_MAIN = 0.045, PRISE = 0.985, VENIR = 0.35, ENTREE = 0.08, SUITE = 0.18, COUPE = 0.45;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const borne = (x: number) => Math.max(0, Math.min(1, x));

export const escalade: FabriqueCouche = k => {
  const { n, Q, P } = k;
  const et = new Float32Array(n * NE), fin = new Float32Array(n * NS), S = new Float32Array(NS);
  for (let i = 0; i < n; i++) et[i * NE + QUEUE] = -1;
  const JAMBES = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]];
  const BRAS = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]];
  const LIBRE = META.bones.map(nm => !/foot|ball/.test(nm));
  const vT = new THREE.Vector3(), vD = new THREE.Vector3(), vN = new THREE.Vector3(), vM = new THREE.Vector3(), vE = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const base = [new THREE.Vector3(), new THREE.Vector3()], pole = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  // Repère du geste ↔ repère du modèle, pour l'image en cours
  // monte : ce que la racine a déjà pris de hauteur et que la pose du dessous, qui s'efface, ne doit pas suivre (T246)
  let monte = 0;
  let ch = 1, sh = 0, rx = 0, ry = 0, ex = 0, ey = 0, dx = 1, dy = 0, dz = 0, kx = 1, ky = 1;
  const versModele = (out: THREE.Vector3, s: number, l: number, e: number) => {
    const X = ex + s * dx + l * dy - rx, Y = ey + s * dy - l * dx - ry;
    return out.set((X * ch + Y * sh) / kx, (e - dz) / ky, (X * sh - Y * ch) / kx);
  };
  // paume au repos, par corps et par main, et axe de l'avant-bras : la main posée tourne la paume vers le dessus, les doigts vers
  // l'intérieur (T246 ; comme calin.ts, directions du profil 0 ramenées par la correction de pose de repos)
  const paumes: THREE.Matrix4[][] = [];
  const repos = (pf: number) => paumes[pf] ??= BRAS.map(([, la, ha]) => {
    const R = k.rest[pf], f = R[ha].clone().sub(R[la]).normalize(), p = new THREE.Vector3(0, 0, -(Math.sign(R[ha].z) || 1)).applyQuaternion(k.corr[0][ha]).applyQuaternion(k.corr[pf][ha].clone().invert());
    p.addScaledVector(f, -p.dot(f)).normalize();
    return new THREE.Matrix4().makeBasis(f, p, f.clone().cross(p)).transpose();
  });
  const hM = new THREE.Matrix4(), vP = new THREE.Vector3(), vX = new THREE.Vector3();
  const versGeste = (v: THREE.Vector3, out: Float32Array, o: number) => {
    const X = (v.x * ch + v.z * sh) * kx + rx - ex, Y = (v.x * sh - v.z * ch) * kx + ry - ey;
    out[o] = X * dx + Y * dy; out[o + 1] = X * dy - Y * dx; out[o + 2] = v.y * ky + dz;
  };
  // chevilles de la pose en cours dans le repère du geste, et ce qui reste du geste précédent quand un autre s'enchaîne (bassin, buste)
  // et des bras (T147 : cible de chaque main dans le repère du modèle, puis son poids), qui traînaient encore
  const prise = new Float32Array(3), ici = new Float32Array(6), reste = new Float32Array(n * 5), resteB = new Float32Array(n * 8);
  const fk = (R: THREE.Vector3[]) => { for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(vT.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); } };
  // Membre à deux os vers une cible : le milieu (genou, coude) du côté de `pole` ; la main suit l'avant-bras, le pied garde son assiette
  const membre = (R: THREE.Vector3[], a: number, b: number, e: number, cible: THREE.Vector3, suit: boolean) => {
    const A = P[a], la = R[b].distanceTo(R[a]), lb = R[e].distanceTo(R[b]);
    vD.copy(cible).sub(A); const d0 = vD.length() || 1e-6, d = Math.max(Math.abs(la - lb) + 1e-3, Math.min((la + lb) * 0.999, d0)); vD.multiplyScalar(1 / d0);
    const ca = (la * la + d * d - lb * lb) / (2 * la * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    vN.copy(pole).addScaledVector(vD, -pole.dot(vD)); if (vN.lengthSq() < 1e-8) vN.set(0, 0, 1); vN.normalize();
    vM.copy(A).addScaledVector(vD, la * ca).addScaledVector(vN, la * sa); vE.copy(A).addScaledVector(vD, d);
    v1.copy(R[b]).sub(R[a]).applyQuaternion(Q[a]).normalize(); qa.setFromUnitVectors(v1, v2.copy(vM).sub(A).normalize()); Q[a].premultiply(qa); Q[b].premultiply(qa);
    v1.copy(R[e]).sub(R[b]).applyQuaternion(Q[b]).normalize(); qb.setFromUnitVectors(v1, v2.copy(vE).sub(vM).normalize()); Q[b].premultiply(qb);
    if (suit) Q[e].premultiply(qa).premultiply(qb);
    P[b].copy(vM); P[e].copy(vE);
  };

  // La pose voulue à l'avancement t, écrite dans S (poids des pieds à part)
  const voulue = (c: Ctx, g: VueGrimpe, o: number) => {
    const R = c.R, t = g.t, h = g.h, att = et[o + ATT], tr = 1 - att, hp = P[B.pelvis].y * ky, bosse = Math.sin(Math.PI * t), mi = et[o + MILIEU];
    const sg = [Math.sign(R[B.foot_l].z) || -1, Math.sign(R[B.foot_r].z) || 1], ah = [R[B.foot_l].y * ky, R[B.foot_r].y * ky], cote = sg[att];
    // la racine dans le repère du geste
    const sr = (rx - ex) * dx + (ry - ey) * dy, lr = (rx - ex) * dy - (ry - ey) * dx;
    const z = (u: number) => hauteurGeste(g, borne(u)) - g.z0;
    // chemin (m) entre l'avancement t et l'avancement u : la règle ne va pas à vitesse constante (T246)
    const cours = coursGeste(g, t), chemin = (u: number) => (coursGeste(g, borne(u)) - cours) * g.l;
    const A = (j: number, a: number) => et[o + DEP + j * 3 + a];
    const pied = (j: number, s: number, l: number, e: number) => { versModele(vT, s, l, e).toArray(S, PIED + j * 3); };
    // le bord n'est pas toujours en travers du geste (abord en biais) : à λ de côté, il est d'autant plus près ou plus loin (T246)
    const ns = Math.max(0.5, g.nx * dx + g.ny * dy), nl = g.nx * dy - g.ny * dx, bord = (l: number) => -l * nl / ns;
    const main = (a: number, s: number, l: number, e: number, w: number) => { versModele(vT, s, l, e + HAUT_MAIN).toArray(S, MAIN + a * 3); S[PM + a] = w; };
    // pas en équerre depuis la place du départ : monter d'abord, avancer ensuite, rien ne traverse l'arête
    const equerre = (j: number, u: number, bs: number, bl: number, be: number) => {
      const s = borne(u), av = sstep(0.35, 1, s), e0 = lerp(A(j, 2), ah[j], sstep(0, 0.2, t));
      pied(j, lerp(A(j, 0), bs, av), lerp(A(j, 1), bl, av), lerp(e0, be + ah[j], sstep(0, 0.55, s)) + 0.06 * Math.sin(Math.PI * s));
    };
    // pied qui franchit, en avance ou en retard de (u − t) du chemin sur la racine, écarté de `lat`. Il monte d'abord, retenu devant
    // l'obstacle (la pointe n'y arrive qu'une fois au-dessus du dessus), puis rattrape sa place ; il ne redescend qu'une fois le talon
    // passé, selon sa place et non le temps, et finit de descendre après le geste (l'arrivée). En courant, le pied part de la foulée
    // en cours, qui avance avec le corps, et non d'un point resté en arrière.
    const courbe = (j: number, u: number, lat: number, haut: number, part: number) => {
      const s0 = sr + chemin(u), s = s0 - Math.max(0, s0 + 0.25) * (1 - sstep(0.38, 0.56, t)), e = (h + haut) * sstep(0, 0.45, t) * (1 - sstep(2 * mi + 0.3, 2 * mi + 1.1, s));
      // la hauteur part de celle du départ (celle de la pose en cours monte avec la racine, que la règle lève d'un coup : la
      // rattraper en quatre images faisait sauter le pied de 12 cm, T147)
      pied(j, lerp(Math.min(ici[j * 3], Math.max(A(j, 0), -0.25)), s, part), lerp(ici[j * 3 + 1], lr + sg[j] * 0.09 + lat, part), lerp(A(j, 2), e + ah[j], sstep(0, 0.3, t)));
      S[ASSIETTE + j] = 0.3 * bosse;
    };
    // main qui a lâché (part k) : elle ne rend pas le bras au clip d'un coup, elle traîne près de la hanche, en arrière ; le poids
    // reste et la fin du geste l'efface (T147)
    const traine = (a: number, s: number, l: number, e: number, k: number, w: number, s2: number, l2: number, e2: number) => main(a, lerp(s, s2 - 0.1, k), lerp(l, l2 + sg[a] * 0.27, k), lerp(e, e2 - 0.1, k), w);
    versGeste(P[B.foot_l], ici, 0); versGeste(P[B.foot_r], ici, 3);
    let ps = 0, pl = 0, hv = hp, tang = 0, roul = 0;
    S[PM] = S[PM + 1] = 0; S[PLAT] = S[PLAT + 1] = 0; S[VERS] = (g.nx * ch + g.ny * sh) / kx; S[VERS + 1] = 0; S[VERS + 2] = (g.nx * sh - g.ny * ch) / kx; S[VIENT] = 1; S[TEND] = 0; S[ASSIETTE] = S[ASSIETTE + 1] = 0; S[GENOU] = sg[0] * OUVERT; S[GENOU + 1] = sg[1] * OUVERT; et[o + DUREE] = 0.25; et[o + AMORTI] = 0;
    if (g.mv === DESCENDRE) {
      // au bord : fléchir ; en l'air : jambes un peu repliées, puis tendues vers le sol ; l'amorti vient après
      const ub = g.b, vol = borne((t - ub) / (1 - ub)), av = sstep(0, Math.max(0.08, ub), t), part = sstep(0, 0.25, t), rep = Math.sin(Math.PI * vol);
      hv = hp + z(t) - (0.14 * av * (1 - sstep(0, 0.4, vol)) + 0.05 * rep + 0.1 * sstep(0.5, 1, vol));
      tang = 0.22 * av * (1 - 0.4 * vol);
      for (let j = 0; j < 2; j++) pied(j, lerp(A(j, 0), sr + (j === att ? 0.07 : -0.07), part), lerp(A(j, 1), lr + sg[j] * 0.1, part), lerp(A(j, 2), z(t) + ah[j] + (j === att ? 0.12 : 0.07) * rep, part));
      // les bras s'écartent pendant la chute (ils gardaient le clip de marche ou de repos), repère du corps : rien ne tire le corps
      for (let a = 0; a < 2; a++) main(a, sr + 0.1, lr + sg[a] * (0.3 + 0.14 * rep), hv - 0.12 + 0.2 * rep, sstep(0, 0.3, t) * Math.min(1, h / 0.6));
      S[VIENT] = 0; S[TEND] = 1; S[ASSIETTE] = S[ASSIETTE + 1] = 0.3 * rep;
      et[o + DUREE] = 0.42; et[o + AMORTI] = Math.min(0.2, 0.07 + 0.09 * h);
    } else if (g.z1 > g.z0 && h <= 0.75) {
      // marche haute : le pied d'attaque se pose là-haut, le corps passe dessus, l'autre pied suit
      // selon la place et non le temps : pris en courant, le corps est plus tôt au-dessus, et le mollet resté derrière entrait dans la pierre
      const u = Math.max(t, cours);
      equerre(att, (u - 0.02) / 0.46, 0.2, A(att, 1), h);
      equerre(tr, (u - 0.45) / 0.52, sr + 0.02, lr + sg[tr] * 0.09, h);
      hv = hp + h * sstep(0.3, 0.95, u) - 0.05 * bosse; tang = 0.3 * bosse * Math.min(1, h / 0.5);
    } else if (g.z1 > g.z0) {
      // rétablissement : deux mains sur le bord, on se hisse bras tendus, un pied monte, on se redresse
      const a = sstep(0.12, 0.45, t), b = sstep(0.5, 0.97, t), bas = hp - 0.1 * sstep(0, 0.12, t), w = sstep(0.02, 0.18, t) * (1 - sstep(0.6, 0.78, t));
      hv = lerp(lerp(bas, Math.max(bas, h + 0.12), a), h + hp, b);
      ps = (Math.min(sr, -0.27) - sr) * (1 - sstep(0.5, 0.75, t));
      equerre(att, (t - 0.18) / 0.42, 0.17, A(att, 1), h);
      // l'autre jambe pend sous le bassin devant l'obstacle, puis se replie et passe le bord, la hauteur d'abord
      const pend = sstep(0.12, 0.4, t), s2 = borne((t - 0.5) / 0.47), av = sstep(0.4, 1, s2);
      pied(tr, lerp(lerp(A(tr, 0), Math.min(sr + ps - 0.12, -0.26), pend), sr + 0.02, av), lerp(A(tr, 1), lr + sg[tr] * 0.09, Math.max(pend, av)),
        lerp(lerp(lerp(A(tr, 2), ah[tr], sstep(0, 0.2, t)), Math.max(ah[tr], hv - 0.8 * hp), pend), h + ah[tr], sstep(0, 0.5, s2)) + 0.05 * Math.sin(Math.PI * s2));
      S[GENOU + att] = sg[att] * lerp(OUVERT, 1.1, sstep(0.2, 0.35, t) * (1 - sstep(0.6, 0.75, t)));
      S[GENOU + tr] = sg[tr] * lerp(OUVERT, 1.1, sstep(0.25, 0.45, t) * (1 - sstep(0.75, 0.95, t)));
      tang = 0.65 * sstep(0.1, 0.45, t) * (1 - sstep(0.6, 0.98, t));
      for (let a = 0; a < 2; a++) { main(a, 0.06 + bord(sg[a] * 0.2), sg[a] * 0.2, h, w); S[PLAT + a] = w; }
    } else if (g.mv === ENJAMBER) {
      // enjamber : la jambe d'attaque passe en avance, l'autre suit en retard, le bassin monte peu
      const d = Math.min(0.3, 0.3 / (g.l || 1)), part = sstep(0, 0.2, t);
      courbe(att, t + d * (0.8 * bosse * sstep(0.15, 0.4, t) + 0.3 * t), 0, 0, part);
      courbe(tr, t - d * (0.35 * sstep(0, 0.15, t) + 0.65 * bosse), 0, 0, part);
      hv = hp + 0.4 * z(t); tang = 0.12 * bosse;
      et[o + AMORTI] = 0.03;
    } else if (g.mv === APPUI && g.pr > 0) {
      // saute-mouton par-dessus un poteau (borne, potelet) : les deux mains sur sa tête, le bassin passe au-dessus, une jambe de
      // chaque côté. Tout suit la place du corps par rapport au poteau (q, m), pas le temps : à la marche comme en courant, les
      // mains tiennent la tête tant que les épaules sont au-dessus et la lâchent quand le bassin la passe.
      const cs = (g.px - ex) * dx + (g.py - ey) * dy, cl = (g.px - ex) * dy - (g.py - ey) * dx, q = sr - cs, qf = q + chemin(1);
      const leve = sstep(0, 0.36, t), passe = sstep(0.1, Math.max(0.25, qf - 0.03), q), ecart = leve * (1 - passe), part = sstep(0, 0.4, t);
      // T147 : les mains viennent dès le début, bras tendus ; le buste se redresse pendant que le bassin arrive au-dessus (il
      // restait couché jusqu'au lâcher) ; les mains poussent et restent en arrière (`lache`) au lieu de revenir au clip d'un coup
      const w = sstep(0, 0.3, t), lache = sstep(0.04, 0.6, q), tenu = w * (1 - sstep(0.04, 0.4, q));
      // le corps se centre sur le poteau le temps de le passer (abordé jusqu'à 0,25 m de côté)
      pl = (cl - lr) * leve * (1 - passe);
      // le buste se couche assez pour que les mains atteignent la tête du poteau, selon les bras et le buste de chacun
      const haut = Math.max(hp + 0.08, h + 0.2), bras = (R[B.lowerarm_l].distanceTo(R[B.upperarm_l]) + R[B.hand_l].distanceTo(R[B.lowerarm_l])) * ky;
      const couche = Math.acos(Math.max(0.2, Math.min(0.95, (0.9 * bras - (haut - h - HAUT_MAIN)) / ((R[B.upperarm_l].y - R[B.pelvis].y) * ky))));
      hv = lerp(hp, haut, ecart);
      tang = lerp(0.25 * ecart, couche * (1 - 0.35 * sstep(-0.05, 0.3, q)), tenu);
      for (let j = 0; j < 2; j++) {
        // comme `courbe` : le pied part de la foulée en cours, qui avance avec le corps ; sa hauteur, de celle du départ (celle de
        // la pose en cours monte avec la racine, que la règle lève d'un coup)
        pied(j, lerp(ici[j * 3], sr + (j === att ? 0.08 : -0.02) + 0.1 * ecart, part), lerp(ici[j * 3 + 1], lr + pl + sg[j] * (0.09 + 0.25 * ecart), part),
          lerp(A(j, 2), ah[j] + (hv - hp) + 0.26 * ecart, part));
        S[GENOU + j] = sg[j] * lerp(OUVERT, 1.1, ecart); S[ASSIETTE + j] = 0.35 * ecart;
      }
      // les doigts coiffent la tête du poteau
      for (let a = 0; a < 2; a++) { traine(a, cs, cl + sg[a] * 0.055, h, lache, w, sr, lr + pl, hv); S[PLAT + a] = w * (1 - sstep(0, 0.4, lache)); }
      S[VERS + 1] = -0.4;
      S[VIENT] = 0; S[TEND] = 1;
      et[o + DUREE] = 0.3; et[o + AMORTI] = 0.07;
    } else if (g.mv === APPUI) {
      // appui d'une main : le buste se couche sur le bras planté, les deux jambes passent groupées de l'autre côté
      // un appui pris en courant dure peu : les jambes s'écartent moins, le buste se couche moins
      const bout = sr + chemin(1) - 2 * mi, vif = Math.min(1, g.dur / 0.5), m = sstep(0, 0.4, t) * (1 - sstep(0.62, 1, t)), d = Math.min(0.25, 0.22 / (g.l || 1)), part = sstep(0, 0.3, t), pose = h >= 0.7;
      courbe(att, t + d * 0.6 * bosse * sstep(0.15, 0.4, t), (cote * 0.4 * vif - sg[att] * 0.09) * m, 0.04, part);
      courbe(tr, t - d * (0.25 * sstep(0, 0.15, t) + 0.5 * bosse), (cote * 0.28 * vif - sg[tr] * 0.09) * m, 0.04, part);
      // le bassin reste haut tant que les genoux sont au-dessus de l'obstacle : sa descente suit la place, pas le temps
      hv = lerp(hp, Math.max(hp - 0.04, h + 0.3), sstep(0, 0.4, t) * (1 - sstep(2 * mi + 0.15, 2 * mi + Math.max(0.75, bout + 0.15), sr))); pl = -cote * 0.06 * m;
      roul = -cote * (pose ? 0.85 : 0.25) * vif * m; tang = 0.3 * m;
      S[GENOU] = S[GENOU + 1] = cote * lerp(OUVERT, 1, sstep(0, 0.12, t) * (1 - sstep(0.8, 1, t)));
      // T147 : le bras se tend vers le bord dès le début (hors de portée, la main « lâchait » puis se posait en trois images : 17,5 cm
      // par image), et traîne en arrière une fois le bord passé
      if (pose) { const la = sstep(0.58, 0.85, t); S[PLAT + tr] = sstep(0.12, 0.34, t) * (1 - sstep(0, 0.4, la)); traine(tr, mi + bord(-cote * 0.36), -cote * 0.36, h, la, sstep(0, 0.3, t), sr, lr + pl, hv); S[TEND] = 1; }
      // le corps ne vient à sa main qu'une fois près du bord, et pas du tout en courant (le geste est trop bref : la main se pose
      // quand le bord arrive à portée et lâche quand il est dépassé)
      S[VIENT] = sstep(0.22, 0.34, t) * (1 - sstep(3.6, 4.6, g.l / g.dur));
      et[o + DUREE] = 0.3; et[o + AMORTI] = 0.07;
    } else {
      // par-dessus à deux mains (clôture) : venir contre, se hisser, passer les jambes sur le côté, se laisser tomber derrière
      const a = sstep(0, 0.15, t), c2 = sstep(0.44, 0.74, t), cc = borne((t - 0.68) / 0.32), sp = lerp(sr, Math.max(sr, mi - 0.38), a * (1 - c2));
      const dessus = sstep(0.44, 0.54, t) * (1 - sstep(0.7, 0.8, t)), w = sstep(0, 0.26, t) * (1 - sstep(0.6, 0.84, t));
      ps = sp - sr;
      hv = lerp(lerp(hp, h + 0.1, sstep(0.12, 0.5, t)) + 0.2 * sstep(0.45, 0.58, t), hp - 0.16, cc * cc);
      tang = 0.2 * a + 0.6 * sstep(0.3, 0.55, t) * (1 - sstep(0.68, 0.9, t)); roul = -cote * 0.45 * dessus;
      for (let a = 0; a < 2; a++) { main(a, mi + bord(sg[a] * 0.2), sg[a] * 0.2, h, w); S[PLAT + a] = w; }
      S[VERS + 1] = -0.5;
      for (let j = 0; j < 2; j++) {
        const alt = j === att ? 1 : -1, td = j === att ? t : t - 0.04, w2 = sstep(0.12, 0.26, t), kh = sstep(0.38, 0.5, td), ks = sstep(0.46, 0.56, td), k4 = sstep(0.68, 0.92, td);
        // contre la clôture, puis par-dessus sur le côté (la hauteur avant l'avancée), puis sous le bassin de l'autre côté
        let fs = lerp(A(j, 0), mi - 0.3, w2), fl = lerp(A(j, 1), lr + sg[j] * 0.1, w2), fe = lerp(A(j, 2), Math.max(ah[j], hv - 0.62 * hp + alt * 0.07 * Math.sin(t * 14)), w2);
        fe = lerp(fe, h + 0.14 + ah[j], kh); fl = lerp(fl, lr + cote * (0.36 + alt * 0.05), kh); fs = lerp(fs, sp + alt * 0.1, ks);
        fe = lerp(fe, Math.max(0, hv - hp + 0.02) + ah[j], k4); fl = lerp(fl, lr + sg[j] * 0.09, k4); fs = lerp(fs, sr + alt * 0.06, k4);
        pied(j, fs, fl, fe);
        S[GENOU + j] = sg[j] * lerp(OUVERT, 1.3, w2 * (1 - k4));
      }
      et[o + DUREE] = 0.45; et[o + AMORTI] = 0.16;
    }
    const X = ps * dx + pl * dy, Y = ps * dy - pl * dx;
    S[0] = (X * ch + Y * sh) / kx; S[1] = (hv - dz) / ky - P[B.pelvis].y; S[2] = (X * sh - Y * ch) / kx; S[TANG] = tang; S[ROUL] = roul;
  };

  // Main posée : la paume contre le dessus, les doigts vers l'intérieur du bord, un peu ouverts vers le côté ; le poignet plie au plus
  // de 75°, l'avant-bras prend la moitié de la torsion
  const aPlat = (pf: number, a: number, w: number) => {
    const A = repos(pf)[a], [, la, ha] = BRAS[a], cote = Math.sign(k.rest[pf][ha].z) || 1;
    vN.copy(P[ha]).sub(P[la]).normalize();
    vD.set(S[VERS] - cote * 0.3 * S[VERS + 2], S[VERS + 1], S[VERS + 2] + cote * 0.3 * S[VERS]).normalize();
    const cs = vD.dot(vN); if (cs < 0.26) vD.addScaledVector(vN, 0.26 - cs).normalize();
    vP.set(0, -1, 0); vP.addScaledVector(vD, -vP.dot(vD)); if (vP.lengthSq() < 1e-4) return; vP.normalize(); vX.crossVectors(vD, vP);
    qa.setFromRotationMatrix(hM.makeBasis(vD, vP, vX).multiply(A));
    // torsion de l'avant-bras autour de son axe : de la paume qu'il porterait à celle qui est voulue
    v1.set(A.elements[1], A.elements[5], A.elements[9]).applyQuaternion(Q[la]); v1.addScaledVector(vN, -v1.dot(vN)).normalize();
    v2.copy(vP).addScaledVector(vN, -vP.dot(vN));
    if (v2.lengthSq() > 1e-4) { v2.normalize(); Q[la].premultiply(qb.setFromAxisAngle(vN, 0.5 * w * Math.atan2(vT.crossVectors(v1, v2).dot(vN), v1.dot(v2)))); }
    Q[ha].slerp(qa, w);
  };
  // Applique S à la pose en cours ; rend dans S ce qui a été réellement posé (corps venu vers la prise, chevilles), pour la fin du geste
  const applique = (c: Ctx, g?: VueGrimpe) => {
    const R = c.R, wp = S[PP];
    // tant que la main n'est pas au-dessus du bord, elle ne passe pas son aplomb : le corps lancé l'y poussait (abord en biais, T246)
    const mur = g && g.mv === APPUI && g.pr === 0 && g.h >= 0.7 ? sstep(0, 0.07, g.t) * (1 - sstep(0.24, 0.34, g.t)) : 0;
    for (let j = 0; j < 2; j++) { base[j].copy(P[JAMBES[j][2]]); base[j].y -= monte; }
    P[B.pelvis].x += S[0]; P[B.pelvis].y += S[1]; P[B.pelvis].z += S[2];
    // buste penché : un tiers par tout le corps, le reste à partir de la taille ; la tête se redresse de moitié
    const tg = S[TANG], ro = S[ROUL];
    if (tg !== 0 || ro !== 0) {
      eul(qa, ro * 0.35, 0, -tg * 0.35); for (let b = 0; b < NB; b++) if (LIBRE[b]) Q[b].premultiply(qa);
      eul(qa, ro * 0.65, 0, -tg * 0.65); tourner(Q, B.spine_01, qa);
      eul(qa, -ro * 0.4, 0, tg * 0.5); tourner(Q, B.neck_01, qa);
    }
    fk(R);
    // main posée hors de portée : tout le corps vient vers la prise (c'est le saut vers le bord), la main ne glisse pas
    for (let it = 0; it < 2; it++) for (let a = 0; a < 2; a++) {
      const w = S[PM + a]; if (w <= 0) continue;
      const [ua, la, ha] = BRAS[a], d = vD.fromArray(S, MAIN + a * 3).sub(P[ua]).length(), e = Math.min(VENIR, d - (R[la].distanceTo(R[ua]) + R[ha].distanceTo(R[la])) * PRISE) * w * S[VIENT];
      if (e <= 0) continue;
      vD.multiplyScalar(e / d); for (let b = 0; b < NB; b++) P[b].add(vD);
      S[0] += vD.x; S[1] += vD.y; S[2] += vD.z;
    }
    for (let j = 0; j < 2; j++) {
      const [th, ca, ft, bl] = JAMBES[j];
      vT.fromArray(S, PIED + j * 3); base[j].lerp(vT, S[TENU] > 0 ? 1 : wp); base[j].toArray(S, PIED + j * 3);
      // genou ouvert : il plie vers le côté et le haut, plus vers l'avant
      const ouv = borne((Math.abs(S[GENOU + j]) - OUVERT) / 0.75);
      pole.set(1 - 0.8 * ouv, 0.1 + ouv, S[GENOU + j]);
      membre(R, th, ca, ft, base[j], false);
      eul(qa, 0, 0, -S[ASSIETTE + j]); Q[ft].slerp(qa, wp);
      // l'avant-pied suit : resté à l'angle de la course dessous, il pendait cassé vers le bas pendant tout le geste (T246)
      Q[bl].slerp(Q[ft], wp);
      P[bl].copy(vT.copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft])).add(P[ft]);
    }
    for (let a = 0; a < 2; a++) {
      if (S[PM + a] <= 0 && mur <= 0 && !(g && et[c.i * NE + RETENUE + a] > 0)) continue;
      // hors de portée, la main lâche d'elle-même au lieu de retenir le corps
      const [ua, la, ha] = BRAS[a], w = S[PM + a] * (1 - (1 - S[TEND]) * sstep(0, LACHE, vM.fromArray(S, MAIN + a * 3).distanceTo(P[ua]) - (R[la].distanceTo(R[ua]) + R[ha].distanceTo(R[la])) * PRISE));
      vE.copy(P[ha]).lerp(vM, w);
      if (g && (mur > 0 || et[c.i * NE + RETENUE + a] > 0)) {
        versGeste(vE, prise, 0);
        const ns = g.nx * dx + g.ny * dy, nl = g.nx * dy - g.ny * dx, r = c.i * NE + RETENUE + a;
        // au-dessus du bord, ce qui la retenait se relâche à vitesse bornée : elle rattrape sa prise au lieu d'y sauter
        const d = et[r] = Math.max(prise[2] < g.h ? (prise[0] * ns + prise[1] * nl + 0.03) * mur : 0, et[r] - 3 * c.dt, 0);
        if (d > 0) versModele(vE, prise[0] - d * ns, prise[1] - d * nl, prise[2]);
      }
      // un bras que le geste ne demande pas garde son coude où il est
      if (S[PM + a] > 0) pole.set(-0.5, -0.45, (Math.sign(R[ua].z) || 1) * 0.7); else pole.copy(P[la]).sub(P[ua]);
      membre(R, ua, la, ha, v2.copy(vE), true);
      if (S[PLAT + a] > 0) aPlat(c.pf, a, S[PLAT + a]);
    }
    c.lean *= 1 - wp; c.pitch *= 1 - wp;
  };

  // Fin d'un geste : avance le retour et écrit dans S la pose qui reste ; false quand il est fini
  const queue = (c: Ctx, o: number, i: number): boolean => {
    const x = (et[o + QUEUE] += c.dt) / et[o + DUREE];
    if (x >= 1) return false;
    const kq = 1 - sstep(0, 1, x), am = et[o + AMORTI] * 2.2 * Math.sin(Math.PI * x) * (1 - x);
    S.set(fin.subarray(i * NS, i * NS + NS));
    for (let a = 0; a < 5; a++) S[a] *= kq;
    for (let j = 0; j < 2; j++) S[GENOU + j] = lerp((Math.sign(c.R[JAMBES[j][2]].z) || 1) * OUVERT, S[GENOU + j], kq);
    S[1] -= am / c.ey; S[TANG] += 0.9 * am; S[PM] *= kq; S[PM + 1] *= kq; S[PLAT] *= kq; S[PLAT + 1] *= kq; S[VIENT] = S[TENU] = 0; S[PP] *= 1 - sstep(0, 0.8, x);
    return true;
  };

  // Debout sur une voiture (capot, toit ; T147, T246) : le bassin et chaque cheville suivent le plan de la tôle, le pied s'incline avec
  // lui. Le poids monte et descend en 0,17 s : la règle tient le corps à une hauteur plate, la tôle s'en écarte de 5 cm au plus.
  const pente = (c: Ctx, o: number) => {
    const p = c.q.pente, w = p ? (c.fresh ? 1 : Math.min(1, et[o + PW] + c.dt * 6)) : c.fresh ? 0 : Math.max(0, et[o + PW] - c.dt * 6);
    if (p) { et[o + PDZ] = p.dz; et[o + PGX] = p.gx; et[o + PGY] = p.gy; }
    et[o + PW] = w; if (w <= 0) return;
    const R = c.R, k = w * w * (3 - 2 * w), cs = Math.cos(c.rh), sn = Math.sin(c.rh), av = et[o + PGX] * cs + et[o + PGY] * sn, tr = et[o + PGX] * sn - et[o + PGY] * cs;
    // la jambe d'aval doit pouvoir s'allonger : le bassin descend de ce que la pente prend sur un demi-écart des pieds
    const dz = k * (et[o + PDZ] - 0.1 * hypot(av, tr)) / c.ey;
    for (let j = 0; j < 2; j++) base[j].copy(P[JAMBES[j][2]]);
    for (let b = 0; b < NB; b++) P[b].y += dz;
    for (let j = 0; j < 2; j++) {
      const [th, ca, ft, bl] = JAMBES[j];
      base[j].y += k * (et[o + PDZ] + (av * base[j].x + tr * base[j].z) * c.ex) / c.ey;
      pole.set(1, 0.1, (Math.sign(R[ft].z) || 1) * OUVERT);
      membre(R, th, ca, ft, base[j], false);
      eul(qa, -k * Math.atan(tr), 0, k * Math.atan(av)); Q[ft].premultiply(qa);
      P[bl].copy(vT.copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft])).add(P[ft]);
    }
  };

  // Avant le geste (T147) : pendant que la règle compte la poussée (0,2 s en courant droit sur un obstacle moyen, 0,5 s contre une
  // voiture), les deux mains viennent devant, à hauteur de taille. Le geste part de là : sans cela un bras allait de la foulée au
  // bord en un dixième de seconde (17,5 cm par image à 120 Hz). Le poids suit la demande à vitesse bornée, et retombe de même.
  // Un bras qui tient ou qui frappe garde sa pose (revue du 23 déc. : la batte sur l'épaule était tirée de 29,5 cm, la main à la
  // crêpe de 22) : un poids par bras (EL le gauche, EL + 1 le droit). La main droite qui tient (crêpe, téléphone, selfie, batte,
  // crêpe tendue par le vendeur) ne vient pas devant, l'autre si ; un coup, un coup de batte, une étreinte, une chute, un ballon
  // rendent les deux bras, à FRAPPE par seconde : plus rien au contact d'un coup de poing (0,2 s).
  const elan = (c: Ctx, o: number) => {
    const q = c.q, e = q.elan ?? 0;
    const pris = !!(c.duo || q.act !== undefined || (q.batteT ?? FIN_COUP) < FIN_COUP || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || q.hug || q.lull || q.huddle);
    const tient = !!(q.hold || q.tel || q.selfie || q.batte || q.sert), R = c.R;
    for (let a = 0; a < 2; a++) {
      const cible = pris || (a === 1 && tient) ? 0 : e, w0 = et[o + EL + a];
      const w = c.fresh ? cible : w0 + Math.max(-(pris ? FRAPPE : 5) * c.dt, Math.min(8 * c.dt, cible - w0));
      et[o + EL + a] = w; if (w <= 0) continue;
      const k = 0.85 * w * w * (3 - 2 * w);
      const [ua, la, ha] = BRAS[a], cote = Math.sign(R[ua].z) || 1;
      vM.set(P[ua].x + 0.3 / c.ex, P[ua].y - 0.3 / c.ey, P[ua].z - cote * 0.03 / c.ex);
      pole.set(-0.5, -0.45, cote * 0.7);
      membre(R, ua, la, ha, v2.copy(P[ha]).lerp(vM, k), true);
    }
  };
  const gestes = (c: Ctx): void => {
      const { i, q } = c, o = i * NE, g = q.grimpe;
      if (g && g.mv !== AUCUN) {
        ch = Math.cos(c.rh); sh = Math.sin(c.rh); rx = q.x; ry = q.y; ex = g.ex; ey = g.ey; dx = g.dx; dy = g.dy; dz = (q.lift ?? 0) - g.z0; kx = c.ex; ky = c.ey;
        if (et[o + MV] !== g.mv || g.t < et[o + VU] - 0.02 || et[o + QUEUE] >= 0 || c.fresh) {
          // geste nouveau : les pieds partent d'où ils sont (d'où la fin du geste précédent les tenait, s'il s'enchaîne) ; la jambe
          // d'attaque est celle restée en arrière, la prochaine à avancer
          const suite = !c.fresh && et[o + QUEUE] >= 0 && queue(c, o, i);
          for (let a = 0; a < 5; a++) reste[i * 5 + a] = suite ? S[a] : 0;
          for (let a = 0; a < 2; a++) { resteB[i * 8 + 6 + a] = suite ? S[PM + a] : 0; for (let b = 0; b < 3; b++) resteB[i * 8 + a * 3 + b] = S[MAIN + a * 3 + b]; }
          for (let j = 0; j < 2; j++) { vT.copy(P[JAMBES[j][2]]); if (suite) vT.lerp(vM.fromArray(S, PIED + j * 3), S[PP]); versGeste(vT, et, o + DEP + j * 3); }
          et[o + AGE] = c.fresh ? 1 : 0; et[o + RETENUE] = et[o + RETENUE + 1] = 0; et[o + QUEUE] = -1;
          et[o + ATT] = et[o + DEP + 3] < et[o + DEP] ? 1 : 0;
          et[o + MILIEU] = g.z1 > g.z0 || g.mv === DESCENDRE ? 0 : Math.max(0, (rx - ex) * dx + (ry - ey) * dy + (g.ub - coursGeste(g, g.t)) * g.l - 0.03) / 2;
        }
        et[o + AGE] += c.dt; et[o + VU] = g.t; et[o + MV] = g.mv;
        voulue(c, g, o);
        const w = sstep(0, ENTREE, et[o + AGE]), r = 1 - sstep(0, SUITE, et[o + AGE]);
        for (let a = 0; a < 5; a++) S[a] = S[a] * w + reste[i * 5 + a] * r;
        S[PM] *= w; S[PM + 1] *= w; S[PLAT] *= w; S[PLAT + 1] *= w; S[PP] = w; S[TENU] = 1;
        // la pose du dessous monte avec la racine : ce qui en reste est tenu à la hauteur du départ, sinon le bassin bondit de
        // 15 cm à la première image puis redescend (T246)
        monte = dz / ky; S[1] -= monte * (1 - w);
        // les bras du geste précédent s'effacent sous le nouveau au lieu de retomber en une image (deux bornes de suite)
        if (r > 0) for (let a = 0; a < 2; a++) {
          const wr = resteB[i * 8 + 6 + a] * r; if (wr <= 0) continue;
          const [ua, la, ha] = BRAS[a];
          pole.set(-0.5, -0.45, (Math.sign(c.R[ua].z) || 1) * 0.7);
          membre(c.R, ua, la, ha, v2.copy(P[ha]).lerp(vM.fromArray(resteB, i * 8 + a * 3), wr), true);
        }
        applique(c, g); monte = 0;
        fin.set(S, i * NS); et[o + RACINE] = (q.lift ?? 0) + (q.floor ?? 0);
      } else if (et[o + MV] !== AUCUN) {
        // geste fini (amorti des genoux) ou interrompu (retour bref) : la dernière pose posée se défait sans saut
        if (et[o + QUEUE] < 0) {
          et[o + QUEUE] = 0; if (et[o + VU] < 0.9) { et[o + DUREE] = COUPE; et[o + AMORTI] = 0; }
          // la racine a changé de hauteur d'un coup (fin de la descente, obstacle devenu sol) : la pose gardée reste où elle était
          const d = (et[o + RACINE] - (q.lift ?? 0) - (q.floor ?? 0)) / c.ey;
          for (const a of [1, PIED + 1, PIED + 4, MAIN + 1, MAIN + 4]) fin[i * NS + a] += d;
        }
        if (c.fresh || !queue(c, o, i)) { et[o + MV] = AUCUN; et[o + QUEUE] = -1; return; }
        applique(c);
      }
  };

  return {
    etat: [et, fin, reste, resteB],
    etapes: [{ ordre: ORDRE.ESCALADE, run(c) {
      if ((c.q.elan ?? 0) > 0 || et[c.i * NE + EL] > 0 || et[c.i * NE + EL + 1] > 0) elan(c, c.i * NE);
      gestes(c);
      if (c.q.pente || et[c.i * NE + PW] > 0) pente(c, c.i * NE);
    } }],
  };
};
