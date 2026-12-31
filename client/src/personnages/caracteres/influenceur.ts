// L'influenceur (T870b) : chapeau à très large bord, lunettes de soleil, veste crème, et son téléphone sur trépied, écran allumé tourné vers
// lui. Il marche « naturellement », pour la dixième fois. Le trépied reste en place sans lui (`fixes`) et finit dans sa main quand il vous suit.
import * as THREE from 'three';
import { declencheur } from '../../audio';
import { box, colored, cyl } from '../../decor/outils';
import { A_TERRE, PIED, PORTE, POUSSE, RESTE } from '@shared/comportements/caracteres/influenceur';
import { G } from '@shared/comportements/caracteres/textes';
import { hypot } from '@shared/maths';
import { groundAt } from '@shared/world';
import { B } from '../squelette';
import { buste, droite, gauche, recul, tete, type Allure, type GesteVise, type Mesures, type Posture } from './allure';
import { capeline } from './coiffes';
import { manche, sm } from './coutures';

/** `Vise.cas` : à l'arrêt, ou devant l'écran où vous êtes. */
const ARRET = 1, VOUS = 2;
/** Cap de ce qu'il vise, de sa face vers sa gauche (rad), ce que le cou permet. */
const vers = (x: number, z: number): number => Math.max(-1.15, Math.min(1.15, Math.atan2(-z, x)));
const poche = (p: Posture): void => gauche(p, 0.05, 0.92, 0.21, 0.9);
/** Un coup d'œil à l'objectif, vite repris : entre 1,5 et 2 s, puis toutes les 2,6 s. */
export const coupDoeil = (tg: number): number => { const u = tg % 2.6; return sm(1.45, 1.6, u) * (1 - sm(1.85, 2.0, u)); };
/** Trépied poussé : le doigt s'arme, touche, pousse (la conduite l'y met à la fin de la seconde). */
const TOUCHE = 0.4, LACHE = 0.95;
/** Ce que `vise` dit quand il est renversé ; l'angle du trépied couché (rad). */
const COUCHE = 3, COUCHE_RAD = 1.42;

const gestes: Record<number, GesteVise> = {
  // il court : une main tient le chapeau
  [G.REPOS]: (p, _tg, t) => { droite(p, 0.12, 1.75, 0.31, 0.9, 0, 0.3); gauche(p, 0.2, 1.08 + 0.05 * Math.sin(t * 9), 0.22, 0.4); },
  // l'air de rien : une main au bord du chapeau, l'autre dans la poche, le regard ailleurs... et un coup d'œil à l'objectif
  [G.TROIS_PAS]: (p, tg, t, v) => {
    const o = coupDoeil(tg), loin = v.cas === ARRET ? -0.75 : -0.55; droite(p, 0.15, 1.75, 0.31, 0.85, 0, 0.35); poche(p);
    buste(p, -0.09, -0.12 * (1 - o), 0.09 * Math.sin(t * 5.2)); tete(p, -0.16 + 0.2 * o, loin + (vers(v.x, v.z) - loin) * o, -0.1);
  },
  // il s'applique : la main sur le cœur, le bras qui flotte, un rire pour personne ; à l'arrêt, la main en visière vers le lointain
  [G.NATUREL]: (p, tg, t, v) => {
    const o = coupDoeil(tg + 0.7);
    if (v.cas === ARRET) { droite(p, 0.27, 1.74, 0.22, 0.95, 0, 0.25); gauche(p, 0.0, 0.98, 0.25, 1); buste(p, -0.12, -0.25); tete(p, -0.12, -0.6); return; }
    const rire = 0.06 * Math.sin(tg * 13) * (1 - o); droite(p, 0.21, 1.27, 0.0, 0.85, 0, 0.35); gauche(p, 0.18 + 0.16 * Math.sin(t * 5.2), 1.18, 0.5, 0.3, 0, -0.6);
    buste(p, -0.17, -0.1, 0.15 * Math.sin(t * 5.2)); tete(p, -0.4 + 0.42 * o + rire, -0.35 + (vers(v.x, v.z) + 0.35) * o, 0.18);
  },
  // le nez sur l'écran, les lunettes baissées d'un doigt : non, non. Celle où vous êtes : il s'approche encore et ne bouge plus
  [G.ECRAN]: (p, tg, _t, v) => {
    const k = sm(0, 0.45, tg), vous = v.cas === VOUS, non = vous ? 0 : sm(1.1, 1.3, tg) * (1 - sm(2.2, 2.4, tg)); recul(p, 0.13 * k);
    droite(p, 0.24 + 0.32 * k, 1.47 - 0.06 * k, 0.1, 0.6, 0, 0.35); gauche(p, 0.2 + 0.12 * k, 0.98 - 0.16 * k, 0.17, 0.6, 0, 0.5);
    buste(p, (vous ? 0.62 : 0.5) * k); tete(p, -0.3 * k, 0.42 * non * Math.sin(tg * 11), vous ? -0.14 * k : 0);
  },
  // l'index en l'air dessine des ronds : on rembobine
  [G.REFAIT]: (p, tg) => { const a = tg * 8.5, k = sm(0.1, 0.4, tg); droite(p, 0.33 + 0.02 * k, 1.5 + 0.075 * Math.cos(a) * k, 0.24 + 0.075 * Math.sin(a) * k, 0.5, 0, -0.2); gauche(p, 0.02, 1.0, 0.24, 1); buste(p, -0.04, 0, 0.06); tete(p, 0.06, 0, 0.16); },
  // du bout du doigt, sur le montant : il vise, il touche, il pousse
  [G.TREPIED]: (p, tg, _t, v) => {
    // renversé : il se baisse, les deux mains en bas, et le relève
    if (v.cas === COUCHE) { const b = sm(0, 0.45, tg) * (1 - sm(0.8, 1.1, tg)); droite(p, 0.3 + 0.25 * b, 1.1 - 0.45 * b, 0.14); gauche(p, 0.25 + 0.25 * b, 1.05 - 0.45 * b, 0.14); recul(p, 0.16 * b); buste(p, 0.95 * b); tete(p, 0.2 * b); return; }
    const k = sm(0, TOUCHE, tg), l = hypot(v.x, v.z) || 1, loin = Math.min(0.2, Math.max(0, l - 0.62)), r = Math.min(0.62 + loin, l - 0.2) - 0.1 * (1 - k); droite(p, v.x / l * r, 1.26, v.z / l * r, 0.35); gauche(p, 0.02, 1.0, 0.24, 1);
    recul(p, 0.05 * k); buste(p, (0.2 + 2 * loin) * k); tete(p, 0.05, vers(v.x, v.z) * 0.6, 0.2 * k);
  },
  // l'écran, vous, l'écran, vous ; et la main ouverte : ne bougez plus
  [G.RESTEZ]: (p, tg, _t, v) => {
    const e = 1 - sm(0.4, 0.6, tg) + sm(1.2, 1.4, tg) * (1 - sm(1.9, 2.1, tg)), m = sm(1.9, 2.3, tg);
    droite(p, 0.24 + 0.2 * m, 1.42 - 0.06 * m, 0.09 + 0.16 * m, 0.6, 0, 0.35 + 0.9 * m); gauche(p, 0.22, 1.24, 0.0, 0.8, 0, 0.35);
    buste(p, 0.08 * m, 0.25 * vers(v.x, v.z) * e); tete(p, 0.02, 0.8 * vers(v.x, v.z) * e, -0.1 * m);
  },
  // le trépied à bout de bras, l'écran vers lui, l'autre main vous rappelle
  [G.TREPIED_PORTE]: (p, _tg, t) => { const s = Math.sin(t * 7); droite(p, 0.47, 1.23, 0.24, 0.4); gauche(p, 0.36 - 0.05 * s, 1.36 + 0.09 * s, 0.24, 0.4, 0, 0.35 * s); buste(p, 0.03); tete(p, -0.04, 0, 0.08); },
};

const CREME = 0xeadfc6, OMBRE = 0xcbbd9d, NOIR = 0x17171a, METAL = 0x2b2d31;
/** Hauteurs du trépied (m) : moyeu, longueur d'une jambe et son écart, téléphone au-dessus du moyeu. */
const MOYEU = 0.93, JAMBE = 1.0, ECART = Math.acos((MOYEU - 0.012) / JAMBE), TEL = 0.55;
/** Prise en main : sur la colonne, au-dessus du moyeu (m). */
const PRISE = -0.12;
/** Jambe, du moyeu (origine) vers le bas : deux tronçons, leur bague, un patin. */
const jambe = (): THREE.BufferGeometry => colored([[cyl(0.015, 0.014, JAMBE / 2, 5, 0, -JAMBE / 4), METAL], [cyl(0.011, 0.009, JAMBE / 2, 5, 0, -JAMBE * 0.75), 0x9a9ea4], [box(0.036, 0.05, 0.036, 0, -JAMBE / 2), NOIR], [box(0.034, 0.03, 0.034, 0, 0.015 - JAMBE), NOIR]]);
/** Colonne et moyeu. */
const colonne = (): THREE.BufferGeometry => colored([[cyl(0.012, 0.012, TEL - 0.14, 6, 0, (TEL - 0.14) / 2), 0x9a9ea4], [cyl(0.034, 0.028, 0.06, 7), NOIR], [box(0.03, 0.05, 0.03, 0, TEL * 0.45), NOIR]]);
/** Ce qui brille de soi-même : une teinte au-dessus de 1, le surplus est de la lumière (objets.ts). */
function lueur(g: THREE.BufferGeometry, r: number, v: number, b: number): THREE.BufferGeometry {
  const c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) + r, c.getY(i) + v, c.getZ(i) + b); return g;
}
/** Téléphone au milieu de son anneau de lumière ; l'écran vers +x, où il se voit poser devant la fontaine. */
function telephone(): THREE.BufferGeometry[] {
  const dalle = (l: number, h: number, y: number, z: number, x: number): THREE.BufferGeometry => new THREE.PlaneGeometry(l, h).rotateY(Math.PI / 2).translate(x, y, z).toNonIndexed();
  const anneau = new THREE.RingGeometry(0.135, 0.175, 20).rotateY(Math.PI / 2).translate(0.012, 0, 0).toNonIndexed();
  return [
    colored([[new THREE.TorusGeometry(0.155, 0.02, 3, 18).scale(1, 1, 0.55).rotateY(Math.PI / 2), 0x24262a], [box(0.013, 0.19, 0.096), NOIR], [box(0.02, 0.05, 0.05, -0.01, -0.12), NOIR], [box(0.006, 0.035, 0.035, -0.009, 0.065, 0.022), 0x4a4e55]]),
    // au-delà de 1 : 0,75 à 1 de plus
    lueur(colored([[anneau, 0xfff2df]]), 0.75, 0.7, 0.6),
    lueur(colored([[dalle(0.086, 0.09, 0.043, 0, 0.0075), 0x9cc7e6], [dalle(0.086, 0.09, -0.045, 0, 0.0075), 0xb9a988]]), 0.55, 0.62, 0.72),
    lueur(colored([[dalle(0.03, 0.08, -0.02, 0, 0.009), 0xeadfc6], [dalle(0.052, 0.013, 0.027, 0, 0.0095), 0x111114], [dalle(0.012, 0.012, 0.074, 0.03, 0.0095), 0xff2a20]]), 0.3, 0.28, 0.25),
  ];
}
/** Lunettes de soleil, sur le visage du modèle h1 (repère du corps au repos) : deux grands verres, le pont, les branches. */
function lunettes(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [[box(0.008, 0.01, 0.03, 0.137, 0.01), NOIR]];
  for (const s of [-1, 1]) l.push([new THREE.CylinderGeometry(0.031, 0.031, 0.007, 10).scale(0.86, 1, 1.06).rotateZ(Math.PI / 2).rotateY(-s * 0.2).translate(0.131, 0, s * 0.036), 0x0b0b0d], [box(0.13, 0.009, 0.005, 0.062, 0.012, s * 0.083), NOIR]);
  return colored(l).translate(0, 1.684, 0);
}

/** Le trépied dessiné : où il est vraiment à l'image, partagé par ce qui le pose et par le doigt qui le pousse. */
export const pied = { x: 0, y: 0, la: false };
/** Ce que `fixes` et `objets` se passent : la pose du trépied, le cap vers lui s'il est affiché, sa main et son cap quand il porte. */
interface Prise { p: THREE.Vector3; h: number }
const trepied = { poser(_dt: number, _main: Prise | null, _lui: number): boolean { return false; }, lui: null as number | null, p: new THREE.Vector3(), h: 0 };
/** Poids des trois os du buste (spine_03, spine_01, bassin) à la hauteur y. */
function poids(m: Mesures, y: number, w: number[]): void {
  const h = m.R[B.spine_03].y, t = m.R[B.spine_01].y, b = m.R[B.pelvis].y; w[0] = sm(t, h, y); w[2] = 1 - sm(b - 0.04, t, y); w[1] = Math.max(0, 1 - w[0] - w[2]);
}
export const influenceur: Allure = {
  habit: { corps: 0, profil: 1, coiffure: 2, haut: [0.7, 0.62, 0.46], bas: [0.36, 0.1, 0.05], motif: 0 },
  gestes,
  vise(c, p, _s, out) {
    out.x = pied.la ? pied.x : c.ax; out.y = pied.la ? pied.y : c.ay; out.z = MOYEU + TEL;
    return c.cas === A_TERRE ? COUCHE : c.e === RESTE ? VOUS : hypot(p.st.vx, p.st.vy) < 0.2 ? ARRET : 0;
  },
  fixes(a) {
    const J = [0, 1, 2].map(() => a.objet(jambe())), col = a.objet(colonne()), tel = telephone().map(g => a.objet(g));
    const F = new THREE.Matrix4(), M = new THREE.Matrix4(), R = new THREE.Matrix4(), L = new THREE.Matrix4(), T = new THREE.Quaternion(), Q = new THREE.Quaternion(), U = new THREE.Vector3(1, 1, 1), D = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3();
    let en = 0, cap = Math.PI / 2, penche = 0, vite = 0, sens = 0;
    const axe = new THREE.Vector3(), H = new THREE.Matrix4();
    trepied.poser = (dt, main, lui) => {
      // debout et ouvert (en = 0), ou plié dans la main (en = 1)
      en += Math.max(-dt / 0.45, Math.min(dt / 0.45, (main ? 1 : 0) - en)); const k = en * en * (3 - 2 * en);
      const d = Math.atan2(Math.sin(lui - cap), Math.cos(lui - cap)); cap += Math.max(-4 * dt, Math.min(4 * dt, d));
      P.set(pied.x, groundAt(pied.x, pied.y) + MOYEU, -pied.y); Q.identity();
      if (main) { trepied.h = main.h; trepied.p.copy(main.p); }
      if (k > 0) {
        E.set(0, trepied.h, 0.42); T.setFromEuler(E); Q.slerp(T, k); P.lerp(D.set(0, PRISE, 0).applyQuaternion(T).add(trepied.p), k);
      }
      if (main) penche = 0;
      F.compose(P, Q, U);
      // il bascule autour du point du sol sous lui, vers le cap `sens`
      if (penche > 0) { axe.set(-Math.sin(sens), 0, -Math.cos(sens)); H.makeRotationAxis(axe, penche); F.premultiply(L.makeTranslation(-P.x, MOYEU - P.y, -P.z)).premultiply(H).premultiply(L.makeTranslation(P.x, P.y - MOYEU, P.z)); }
      col.poser(F);
      for (let i = 0; i < 3; i++) { R.makeRotationY(i * 2.0944 + 0.5); L.makeRotationZ(ECART * (1 - k) + 0.03 * k); J[i].poser(M.copy(F).multiply(R).multiply(L)); }
      // la tête du trépied le suit : l'écran est toujours de son côté
      R.makeRotationY(cap - trepied.h * k); M.copy(F).multiply(L.makeTranslation(0, TEL, 0)).multiply(R); for (const o of tel) o.poser(M);
      // tenu pour de bon : plus rien ne le rattache au sol qu'il a quitté
      return en === 1;
    };
    return (c, dt) => {
      if (!c.ah || c.rang < 0) { pied.la = false; return; }
      if (c.cas === PORTE) return;
      const pousse = !c.cas && c.geste === G.TREPIED ? sm(TOUCHE, LACHE, c.tg) * (c.ax === PIED.x ? POUSSE : -POUSSE) : 0, x = c.ax + pousse, dx = x - pied.x, dy = c.ay - pied.y, saut = !pied.la || (en === 0 && hypot(dx, dy) > 1.5);
      if (saut || en > 0) { pied.x = x; pied.y = c.ay; } else { const l = hypot(dx, dy), m = Math.min(1, 1.3 * dt / (l || 1)); pied.x += dx * m; pied.y += dy * m; }
      pied.la = true;
      // vers lui ; au moment de « restez », il se tourne vers vous
      const vous = c.e === RESTE && c.geste === G.RESTEZ && c.tg > 0.5;
      // renversé, il tombe de plus en plus vite ; relevé, il remonte sous la main
      if (c.cas === A_TERRE) { vite += 14 * dt; penche = Math.min(COUCHE_RAD, penche + vite * dt); sens = c.note; }
      else { vite = 0; penche = Math.max(0, penche - 3 * dt); }
      trepied.poser(dt, null, vous ? Math.atan2(c.note - pied.y, c.k - pied.x) : trepied.lui ?? c.ah); trepied.lui = null;
    };
  },
  objets(a) {
    const lun = a.objet(lunettes());
    capeline(a, 0x1d1a1c, 0x8b4a2b, { bord: 2.45, haut: 0.075, plonge: 0.03 });
    // la veste ouverte : le dos et les côtés, des épaules aux hanches, et le tee-shirt noir entre ses deux bords
    const OS = [B.spine_03, B.spine_01, B.pelvis] as const, H = 0.8, COLS = 15, RANGS = 7;
    a.vetement({ large: COLS, haut: RANGS, os: OS, couleur: (i, j) => i === 0 || i === COLS - 1 || j === RANGS - 1 ? OMBRE : CREME, coudre(m, i, j, o, w) {
      const y = 1.4 - (1.4 - H) * j / (RANGS - 1), s = m.tranche(Math.max(y, 0.86)), b = j / (RANGS - 1), ouvre = 0.5 + 0.22 * b, an = ouvre + (2 * Math.PI - 2 * ouvre) * i / (COLS - 1), g = 0.018 + 0.05 * b;
      o.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + g) * Math.cos(an), y, (s.cote + g) * Math.sin(an)); poids(m, y, w);
    } });
    a.vetement({ large: 5, haut: 7, os: OS, couleur: () => NOIR, coudre(m, i, j, o, w) {
      const y = 1.46 - 0.6 * j / 6, av = Math.max(m.tranche(y - 0.03).avant, m.tranche(y).avant, m.tranche(y + 0.03).avant), z = (i / 4 - 0.5) * (0.05 + 0.18 * Math.min(1, j / 3)); o.set(av + 0.018 - 1.1 * z * z, y, z); poids(m, y, w);
    } });
    for (const cote of [true, false]) a.vetement({ large: 7, haut: 8, os: cote ? [B.upperarm_r, B.lowerarm_r] : [B.upperarm_l, B.lowerarm_l], coudre: manche(7, 8, cote), couleur: (_i, j) => j >= 6 ? OMBRE : CREME });
    const av = new THREE.Vector3(), main = { p: new THREE.Vector3(), h: 0 }, N = new THREE.Matrix4(), L = new THREE.Matrix4();
    let baisse = 0;
    return (c, k, p, dt) => {
      // les lunettes glissent au bout du nez devant l'écran
      const v = c.geste === G.ECRAN ? sm(0.3, 0.6, c.tg) : 0; baisse += Math.max(-4 * dt, Math.min(4 * dt, v - baisse));
      lun.poser(N.multiplyMatrices(k.os(B.head), L.makeTranslation(0.016 * baisse, -0.024 * baisse, 0)));
      if (c.cas === PORTE && c.ah) { k.main(true, main.p, av); main.h = p.st.h; pied.la = true; if (trepied.poser(dt, main, p.st.h + Math.PI)) { pied.x = p.st.x; pied.y = p.st.y; } }
      else trepied.lui = Math.atan2(p.st.y - pied.y, p.st.x - pied.x);
    };
  },
  son(geste, volume) { if (geste === G.NATUREL || geste === G.TROIS_PAS) declencheur(volume); },
};
