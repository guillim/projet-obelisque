// Le touriste perdu (T857b) : bob, short, chemise de vacances, un plan déplié bien trop grand et une valise à roulettes. Au dos du plan, la
// tour qu'il cherche : quand il le tourne d'un quart, ou le reprend à l'envers après une chute, cela se lit de loin.
import * as THREE from 'three';
import { G } from '@shared/comportements/caracteres/textes';
import { hypot } from '@shared/maths';
import { groundAt } from '@shared/world';
import { roulette } from '../../audio';
import { box, colored, cyl } from '../../decor/outils';
import { B } from '../squelette';
import { buste, droite, gauche, tete, type Allure, type GesteVise, type Posture } from './allure';
import { bob } from './coiffes';

const sm = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Cas donné au geste : il avance, une main au plan, l'autre à la valise. */
const MARCHE = 1, V_MARCHE = 0.25;
/** Le plan (m) : largeur, hauteur, plis. */
const PLAN_L = 0.94, PLAN_H = 0.8, PLI = 0.157;
/** Un quart de tour du plan (s) : une main monte, l'autre descend. */
const QUART_S = 0.9;

/** Le plan à deux mains, bras écartés ; ses yeux dépassent juste. */
const lit = (p: Posture): void => { droite(p, 0.41, 1.06, 0.37, 0.6); gauche(p, 0.41, 1.06, 0.37, 0.6); };
const plan: GesteVise = (p, _tg, t, v) => {
  if (v.cas === MARCHE) { droite(p, -0.3, 0.84, 0.2, 0.3); gauche(p, 0.36, 1.14, 0.1, 0.4); buste(p, 0.06); tete(p, 0.25, 0.15); return; }
  lit(p); buste(p, 0.06); tete(p, 0.3 + 0.06 * Math.sin(t * 1.1), 0.22 * Math.sin(t * 0.7));
};
const gestes: Record<number, GesteVise> = {
  [G.REPOS]: plan,
  [G.PLAN]: plan,
  // le plan tourne d'un quart, la tête aussi
  [G.PLAN_QUART]: (p, tg) => { const k = Math.sin(Math.PI * Math.min(1, tg / QUART_S)), h = 0.3 * k, l = 0.37 - 0.14 * k; droite(p, 0.41, 1.06 + h, l, 0.6); gauche(p, 0.41, 1.06 - h, l, 0.6); buste(p, 0.05, 0, -0.08 * k); tete(p, 0.26, 0, -0.45 * sm(0, 0.5, tg) * (1 - 0.6 * sm(0.9, 1.2, tg))); },
  // il vous montre le plan, le tape du doigt, puis ouvre la main : c'est où ?
  [G.DEMANDE]: (p, tg, t) => { const k = sm(1.6, 2, tg % 4) * (1 - sm(3.4, 3.9, tg % 4)); gauche(p, 0.42, 1.1, 0.24, 0.5); droite(p, 0.24 + 0.14 * k, 1.2 + 0.1 * k + 0.03 * Math.sin(t * 10) * (1 - k), -0.08 + 0.52 * k, 0.3, 1.2 * k, -0.4 * k); buste(p, 0.12); tete(p, 0.05 - 0.12 * k, 0, 0.16 * Math.sin(t * 1.3)); },
  // les bras au ciel, le plan avec
  [G.OH]: (p, tg, t) => { const s = 0.04 * Math.sin(t * 13); droite(p, 0.12, 1.98 + s, 0.42, 0.2); gauche(p, 0.12, 1.98 - s, 0.42, 0.2); buste(p, -0.12 * sm(0, 0.3, tg)); tete(p, -0.25); },
  // le téléphone à bout de bras ; un doigt devant l'objectif
  [G.PHOTO]: (p, tg) => { droite(p, 0.42, 1.47, 0.2, 0.4); gauche(p, 0.03, 0.95, 0.3, 0.4); const k = sm(1.4, 1.7, tg) * (1 - sm(2.2, 2.5, tg)); buste(p, -0.1 - 0.1 * k); tete(p, -0.05, 0, 0.18); },
  // relevé, il reprend sa lecture là où il en était ; presque
  [G.PLAN_ENVERS]: (p, tg) => { lit(p); buste(p, 0.1); tete(p, 0.35, 0, 0.5 * sm(0.9, 1.6, tg)); },
};

// --- Le plan : une feuille pliée en accordéon, dessinée des deux côtés ---
const pli = (x: number): number => Math.abs(((x / PLI) % 2 + 2) % 2 - 1) * 0.022;
type Ligne = readonly [y: number, gauche: number, droite: number];
/** Une bande de la feuille, d'une ligne à l'autre, qui suit les plis ; `h` : au-dessus du papier ; `face` : 1 côté lecteur, -1 au dos (dessin retourné). */
function bande(l: [THREE.BufferGeometry, number][], teinte: number, h: number, face: number, ...rangs: Ligne[]): void {
  const N = 12, g = new THREE.PlaneGeometry(1, 1, N, rangs.length - 1), P = g.getAttribute('position') as THREE.BufferAttribute;
  rangs.forEach(([y, a, b], j) => { for (let i = 0; i <= N; i++) { const x = face * (a + (b - a) * i / N); P.setXYZ(j * (N + 1) + i, x, y, pli(x) + face * h); } });
  g.computeVertexNormals(); l.push([g, teinte]);
}
function feuille(): THREE.BufferGeometry {
  const L = PLAN_L / 2, H = PLAN_H / 2, l: [THREE.BufferGeometry, number][] = [], EAU = 0x8fc0dc, PARC = 0x9cc98a, TOUR = 0xfff3d2;
  // côté lecteur : papier, fleuve, parcs, avenues
  bande(l, 0xf1ead6, 0, 1, [H, -L, L], [-H, -L, L]);
  bande(l, EAU, 0.004, 1, [0.02, -L, -0.2], [-0.1, -L, -0.16]); bande(l, EAU, 0.004, 1, [-0.02, -0.22, 0.2], [-0.12, -0.18, 0.24]); bande(l, EAU, 0.004, 1, [-0.06, 0.2, L], [-0.2, 0.2, L]);
  bande(l, PARC, 0.004, 1, [0.24, 0.08, 0.38], [0.1, 0.08, 0.38]); bande(l, PARC, 0.004, 1, [-0.2, -0.36, -0.1], [-0.33, -0.36, -0.1]);
  for (const x of [-0.3, -0.04, 0.3]) bande(l, 0xe39a3b, 0.006, 1, [0.38, x - 0.011, x + 0.011], [-0.38, x + 0.05, x + 0.072]);
  // au dos : un aplat bleu, un bandeau rouge en haut (haut et bas se distinguent de loin), la tour
  bande(l, 0x2468a8, 0.003, -1, [H, -L, L], [-H, -L, L]); bande(l, 0xd63a2f, 0.008, -1, [H, -L, L], [H - 0.05, -L, L]);
  bande(l, TOUR, 0.008, -1, [0.33, -0.004, 0.004], [0.26, -0.012, 0.012], [0.09, -0.036, 0.036]); bande(l, TOUR, 0.008, -1, [0.09, -0.056, 0.056], [0.07, -0.058, 0.058]);
  bande(l, TOUR, 0.008, -1, [0.07, -0.045, 0.045], [-0.08, -0.085, 0.085]); bande(l, TOUR, 0.008, -1, [-0.08, -0.115, 0.115], [-0.11, -0.12, 0.12]);
  for (const s of [-1, 1]) bande(l, TOUR, 0.008, -1, [-0.11, s * 0.045, s * 0.1], [-0.2, s * 0.085, s * 0.14], [-0.31, s * 0.13, s * 0.21]);
  return colored(l);
}
/** Valise debout, à l'origine le milieu des roulettes sur lesquelles elle bascule (vers -x), la poignée tirée au-dessus. */
const valise = (): THREE.BufferGeometry => {
  const l: [THREE.BufferGeometry, number][] = [[box(0.26, 0.58, 0.42, 0.13, 0.36), 0xe0a21a], [box(0.27, 0.6, 0.03, 0.13, 0.36, 0.12), 0xb97f0c], [box(0.27, 0.6, 0.03, 0.13, 0.36, -0.12), 0xb97f0c], [box(0.025, 0.025, 0.24, 0.02, 0.98), 0x222428]];
  for (const z of [-0.1, 0.1]) l.push([box(0.016, 0.34, 0.016, 0.02, 0.81, z), 0x8d9296]);
  for (const z of [-0.16, 0.16]) for (const x of [0.04, 0.22]) l.push([box(0.075, 0.07, 0.03, x, 0.036, z), 0x1b1b1d]);
  // un autocollant et une étiquette
  l.push([box(0.004, 0.13, 0.13, 0.262, 0.44), 0xd63a2f], [box(0.004, 0.05, 0.05, 0.264, 0.44), 0xffffff], [box(0.03, 0.1, 0.05, 0, 0.62, 0.15), 0xffffff]);
  return colored(l);
};
/** Téléphone, l'écran vers lui (-x) ; le doigt couvre l'objectif. */
const telephone = (): THREE.BufferGeometry => {
  const doigt = cyl(0.015, 0.017, 0.11, 8).rotateX(1.15).translate(0.02, 0.05, 0.04);
  return colored([[box(0.011, 0.155, 0.08), 0x17181b], [box(0.002, 0.14, 0.07, -0.0065), 0x9cc7e6], [box(0.006, 0.03, 0.03, 0.007, 0.055, 0.02), 0x35383d], [doigt, 0xd9a07c]]);
};

export const touriste: Allure = {
  habit: { corps: 6, profil: 0, coiffure: 1, haut: [0.62, 0.16, 0.1], bas: [0.42, 0.34, 0.22], motif: 0 },
  gestes,
  vise(_c, p, _s, out) { out.x = p.st.x; out.y = p.st.y; out.z = 0; return hypot(p.st.vx, p.st.vy) > V_MARCHE ? MARCHE : 0; },
  objets(a) {
    bob(a, 0x3f8f8a, 0xf3ead2);
    const pl = a.objet(feuille()), va = a.objet(valise()), te = a.objet(telephone());
    const V3 = () => new THREE.Vector3(), d = V3(), g = V3(), dir = V3(), C = V3(), u = V3(), n = V3(), v = V3(), av = V3(), cote = V3(), t = V3(), UN = V3(), M = new THREE.Matrix4(), MZ = new THREE.Matrix4(), rot = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ');
    // deux : part du plan tenue à deux mains ; angle, but : son quart de tour ; tire : valise basculée derrière lui ; vx, vz, vh : où elle est
    let deux = 1, angle = 0, but = 0, avant = -1, sort = 0, pend = 0, tire = 0, vx = 1e9, vz = 0, vh = 0, route = 0;
    const vers = (x: number, cible: number, pas: number): number => x + Math.max(-pas, Math.min(pas, cible - x)), TOUR = 2 * Math.PI;
    return (c, k, p, dt, e) => {
      const m = k.os(B.pelvis).elements; av.set(m[0], 0, m[2]).normalize(); cote.set(-av.z, 0, av.x);
      k.main(true, d, dir); k.main(false, g, dir);
      const vite = hypot(p.st.vx, p.st.vy), marche = vite > V_MARCHE;
      // --- le plan
      if (c.geste !== avant) {
        avant = c.geste;
        if (c.geste === G.PLAN_QUART) but += TOUR / 4;
        else if (c.geste === G.PLAN_ENVERS) but = TOUR / 2 + TOUR * Math.round((angle - TOUR / 2) / TOUR);
        else if (c.geste === G.DEMANDE || c.geste === G.OH) but = TOUR * Math.round(angle / TOUR);
      }
      angle = vers(angle, but, TOUR / 4 / QUART_S * dt * (c.geste === G.PLAN_QUART ? 1 : 2.5));
      deux = vers(deux, marche || c.geste === G.DEMANDE || c.geste === G.PHOTO ? 0 : 1, 3 * dt); const w = sm(0, 1, deux);
      // jamais à plat, même quand la tête est droit au-dessus. D'une main : la feuille pend de la main gauche, devant lui, ou le long du corps pendant la photo
      pend = vers(pend, c.geste === G.PHOTO ? 1 : 0, 3 * dt); const q = sm(0, 1, pend);
      v.copy(g).addScaledVector(Y, -0.12 - 0.22 * q).addScaledVector(cote, 0.2 - 0.28 * q).addScaledVector(av, 0.05);
      C.copy(g).add(d).multiplyScalar(0.5); C.lerpVectors(v, C, w); u.copy(d).sub(g).setY(0).normalize().multiplyScalar(w).addScaledVector(cote, (1 - w) * (1 - q)).addScaledVector(av, (1 - w) * q).normalize();
      n.copy(k.place(B.head, t)).sub(C); n.y = Math.max(0.1, 0.3 * n.y); n.addScaledVector(av, -0.35).normalize().lerp(cote, q); n.addScaledVector(u, -n.dot(u)).normalize(); v.crossVectors(n, u);
      pl.poser(M.makeBasis(u, v, n).multiply(MZ.makeRotationZ(-angle)).setPosition(C));
      // --- le téléphone
      const cap = Math.atan2(-av.z, av.x); sort = vers(sort, c.geste === G.PHOTO && c.tg > 0.25 ? 1 : 0, 5 * dt);
      if (sort > 0.02) te.poser(M.compose(t.copy(d).addScaledVector(Y, 0.05), rot.setFromAxisAngle(Y, cap), UN.setScalar(sort)));
      // --- la valise : debout près de lui ; dès qu'il part elle bascule et traîne derrière sa main, à longueur de poignée
      if (hypot(vx - p.st.x, vz + p.st.y) > 3) { vx = p.st.x + cote.x * 0.62 - av.x * 0.12; vz = -p.st.y + cote.z * 0.62 - av.z * 0.12; vh = cap; tire = 0; }
      tire = vers(tire, marche ? 1 : 0, 3 * dt);
      if (marche) {
        const hx = d.x - vx, hz = d.z - vz, r = hypot(hx, hz) || 1, pas = Math.max(0, r - 0.68), h = Math.atan2(-hz, hx) - vh;
        vx += hx / r * pas; vz += hz / r * pas; vh += Math.atan2(Math.sin(h), Math.cos(h)) * Math.min(1, 8 * dt);
        route += pas; if (route > 0.11) { route = 0; roulette(e.volume * Math.min(1, vite)); }
      }
      // le sens de la bascule : la poignée va vers la main, donc vers +x ; les roulettes de derrière restent au sol
      const penche = 0.72 * sm(0, 1, tire); rot.setFromEuler(E.set(0, vh, -penche));
      va.poser(M.compose(t.set(vx, groundAt(vx, -vz) + 0.02 * penche, vz), rot, UN.setScalar(1)));
    };
  },
};
