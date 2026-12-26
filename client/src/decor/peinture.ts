// (T163) Peinture routière dessinée par-dessus le sol : bandes des passages piétons, traversées cyclables et leurs pictogrammes,
// tirets des voies, doubles lignes jaunes des couloirs de bus, hachures de carrefour. Jusque-là peinte dans la texture du sol
// (11 cm par texel : bandes floues et crénelées aux pieds et au volant, B291). Un seul maillage de rubans posés 6 mm au-dessus
// de la chaussée, fondu sur le sol : chaque bord est filtré à la taille du pixel (couverture exacte d'un filtre boîte, rayures
// des passages comprises), donc net de près et sans crénelage au loin ; usure qui suit les pavés (T183), relief des pavés
// repris de la texture de détail du sol, ombre unique du sol (cuite et dynamique). Un draw call et un programme de plus.
import * as THREE from 'three';
import { OSM_ROADS } from '@shared/map-data';
import { groundAt, LANES, lanePoint, surfaceAt, WORLD } from '@shared/world';
import { centre, LOOP, voie } from '@shared/looping';
import { CROSSINGS, frame, inPoly, surPassage } from '../marks';
import { OMBRE_SOL, OUVERT, ombreUniquePars, SOL_SOLEIL } from '../soleil';
import { FLOU_GLSL, FLOU_U } from './flou';
import { poseNuit, SOL_NUIT_PARS, SOL_NUIT_U } from './sol-nuit';
import { BIKE_LANES, DETAIL_TILE } from './sol-texture';

type P2 = [number, number];
/** Un ruban : ligne brisée `pts` (repère de la simulation), u = mètres le long, v = mètres à gauche de l'axe. La peinture couvre
 *  v de `lo` à `hi` (valeurs au début et à la fin : un passage en trapèze) ; `raye` : bandes de 50 cm tous les mètres le long de u. */
export interface Ruban { pts: P2[]; lo: P2; hi: P2; jaune: boolean; raye: boolean;
  /** (T200) Trace de pneu : opacité de la gomme en chaque point de `pts` (la peinture vaut 1 partout). */
  gomme?: number[] }

/** Hauteur de la peinture au-dessus de la chaussée, et marge de géométrie autour de la peinture (le filtre du bord y tient). */
export const PEINTURE_H = 0.006, MARGE = 0.2;
// Pictogrammes vélo des traversées cyclables (nœuds OSM crossing:markings=pictograms)
const BIKE_PICTOS: P2[] = [[-45.3, 25.3], [-31.1, 25.2], [-17.6, 25.2], [-45.2, -22.3], [-30.6, -22.6], [-18.2, -22.5]];
// Couloirs de bus (OSM busway:right) : double ligne jaune continue côté droit, à une voie de bus du bord
const BUSWAYS = ['14882355', '517156336'];
const HW = WORLD.halfW, HH = WORLD.halfH;
const trait = (pts: P2[], demi: number, jaune = false): Ruban => ({ pts, lo: [-demi, -demi], hi: [demi, demi], jaune, raye: false });
// jamais sur la demi-place piétonne (les dallages surélevés cachent d'eux-mêmes ce qui passe dessous)
const peint = (x: number, y: number) => surfaceAt(x, y) !== 'plaza';

/** Tous les marquages de la place, en rubans. Pur : aucune toile, aucun tirage. */
export function rubansPeinture(): Ruban[] {
  const out: Ruban[] = [];
  // --- Passages piétons : bandes de 50 cm tous les mètres, parallèles à la circulation, coupées au contour du passage ---
  for (const p of CROSSINGS) {
    const f = frame(p), len = f.u1 - f.u0, nb = Math.floor((len + 0.5) / 1.0), start = f.u0 + (len - (nb - 0.5)) / 2; if (nb < 1) continue;
    // étendue en v de la colonne u : la plus longue suite de points peints d'un seul tenant (pas de 10 cm), ses deux bouts
    // affinés par dichotomie jusqu'au contour (au pas seul, une bande s'arrêtait jusqu'à 10 cm avant lui)
    const bon = (u: number, v: number) => { const [x, y] = f.at(u, v); return v >= f.v0 - 1e-6 && v <= f.v1 + 1e-6 && inPoly(p, x, y) && peint(x, y); };
    const bord = (u: number, dedans: number, dehors: number) => { for (let k = 0; k < 6; k++) { const m = (dedans + dehors) / 2; if (bon(u, m)) dedans = m; else dehors = m; } return dedans; };
    const colonne = (u: number): P2 => { let lo = 0, hi = -1, run = NaN;
      for (let v = f.v0; v <= f.v1 + 0.2; v += 0.1) { const b = bon(u, v);
        if (b && Number.isNaN(run)) run = v; if (!b && !Number.isNaN(run)) { if (v - 0.1 - run > hi - lo) { lo = run; hi = v - 0.1; } run = NaN; } }
      return hi < lo ? [0, -1] : [bord(u, lo, lo - 0.1), bord(u, hi, hi + 0.1)]; };
    // (T183) une bande est un rectangle : ce que le contour et la chaussée laissent sur toute sa largeur (ses deux bords et son
    // milieu), pas en son seul milieu (un contour en biais laissait dépasser un coin)
    const etendue = (u: number): P2 => { const c = [colonne(u + 0.005), colonne(u + 0.25), colonne(u + 0.495)]; return [Math.max(c[0][0], c[1][0], c[2][0]), Math.min(c[0][1], c[1][1], c[2][1])]; };
    const ext = Array.from({ length: nb }, (_, k) => etendue(start + k)), tient = (e: P2) => e[1] - e[0] >= 0.5;
    // (T183) un ruban par suite de bandes dont l'étendue va en ligne droite de la première à la dernière (le shader l'interpole) :
    // un seul trapèze par passage sortait du contour dès que celui-ci n'en est pas un (jusqu'à 20 points sur 4 785 dehors)
    const droit = (a: number, b: number) => { for (let j = a + 1; j < b; j++) for (const c of [0, 1] as const) { const e = ext[a][c] + (ext[b][c] - ext[a][c]) * (j - a) / (b - a) - ext[j][c];
      if ((c ? e : -e) > 0.005 || Math.abs(e) > 0.05) return false; } return true; };
    for (let a = 0; a < nb; a++) { if (!tient(ext[a])) continue;
      let b = a; while (b + 1 < nb && tient(ext[b + 1]) && droit(a, b + 1)) b++;
      out.push({ pts: [f.at(start + a, 0), f.at(start + b + 0.5, 0)], lo: [ext[a][0], ext[b][0]], hi: [ext[a][1], ext[b][1]], jaune: false, raye: true }); a = b; }
  }
  // --- Traversées cyclables : deux lignes de carrés de 50 cm, pictogrammes vélo ---
  for (const [x0, x1, y0, y1] of BIKE_LANES) {
    for (const y of [y0 - 0.05, y1 + 0.05]) { let run = -1, n = 0;
      // (T183) le carré entier sur la chaussée, ses quatre coins et son centre (son seul milieu le laissait mordre d'un quart sur la demi-place)
      for (let x = x0 + 0.25; ; x += 1.0) { const bon = x < x1 - 0.5 && [[0, -0.25], [0, 0.25], [0.5, -0.25], [0.5, 0.25], [0.25, 0]].every(([dx, dy]) => peint(x + dx, y + dy));
        if (bon) { if (run < 0) { run = x; n = 0; } n++; } else if (run >= 0) { out.push({ pts: [[run, y], [run + n - 0.5, y]], lo: [-0.25, -0.25], hi: [0.25, 0.25], jaune: false, raye: true }); run = -1; }
        if (x >= x1 - 0.5) break; } }
    for (const [px, py] of BIKE_PICTOS) if (px > x0 - 1 && px < x1 + 1 && py > y0 - 1.5 && py < y1 + 1.5 && peint(px, py)) {
      for (const ox of [-0.55, 0.55]) out.push(trait(Array.from({ length: 15 }, (_, k): P2 => [px + ox + 0.38 * Math.cos(k * Math.PI / 7), py - 0.1 + 0.38 * Math.sin(k * Math.PI / 7)]), 0.06));
      out.push(trait([[px - 0.55, py - 0.1], [px - 0.1, py + 0.45], [px + 0.35, py + 0.45], [px + 0.55, py - 0.1]], 0.06), trait([[px - 0.1, py + 0.45], [px, py - 0.1], [px + 0.35, py + 0.45]], 0.06)); }
  }
  // --- Lignes de voies : tirets de 3 m (intervalle 7 m), 15 cm, entre les voies des chaussées ouvertes ---
  const inCrossing = (x: number, y: number) => CROSSINGS.some(p => inPoly(p, x, y)) || BIKE_LANES.some(([a, b, c, d]) => x > a - 1 && x < b + 1 && y > c - 1 && y < d + 1);
  const offsetAt = (pts: P2[], cum: number[], t: number, o: number): P2 => {
    let i = 1; while (i < pts.length - 1 && cum[i] < t) i++;
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], seg = cum[i] - cum[i - 1] || 1, u = Math.min(1, Math.max(0, (t - cum[i - 1]) / seg)), m = Math.hypot(bx - ax, by - ay) || 1;
    // o > 0 : à droite
    return [ax + (bx - ax) * u + (by - ay) / m * o, ay + (by - ay) * u - (bx - ax) / m * o];
  };
  const ok = (q: P2) => Math.abs(q[0]) < HW && Math.abs(q[1]) < HH && surfaceAt(q[0], q[1]) === 'road' && !inCrossing(q[0], q[1]);
  const along = (pts: P2[], cum: number[], o: number, t0: number, t1: number): P2[] => { const r: P2[] = []; for (let t = t0; ; t = Math.min(t1, t + 1)) { r.push(offsetAt(pts, cum, t, o)); if (t >= t1) break; } return r; };
  for (const [id, rd] of Object.entries(OSM_ROADS)) {
    if (rd.restricted || rd.lanes < 2 || rd.lanes > 6) continue;
    const pts = rd.pts.filter(([x, y]) => Math.abs(x) < HW + 30 && Math.abs(y) < HH + 30) as P2[]; if (pts.length < 2) continue;
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1], bus = BUSWAYS.includes(id); if (len < 20) continue;
    // lignes entre voies (la voie de bus, à droite, est séparée par la double ligne jaune)
    for (let k = 1; k < rd.lanes; k++) { const o = (k - rd.lanes / 2) * 3.2; if (bus && k === rd.lanes - 1) continue;
      for (let t = 9; t + 3 < len - 9; t += 10) if (ok(offsetAt(pts, cum, t, o)) && ok(offsetAt(pts, cum, t + 3, o)) && ok(offsetAt(pts, cum, t + 1.5, o))) out.push(trait(along(pts, cum, o, t, t + 3), 0.075)); }
    if (bus) { const o = rd.lanes * 1.6 - 3.3;
      for (const oo of [o - 0.13, o + 0.13]) { let run = -1;
        for (let t = 6; t < len - 6; t += 1) { const good = ok(offsetAt(pts, cum, t, oo));
          if (good && run < 0) run = t; if ((!good || t + 1 >= len - 6) && run >= 0) { if (t - run >= 1) out.push(trait(along(pts, cum, oo, run, t), 0.055, true)); run = -1; } } } }
  }
  // --- Hachures jaunes de carrefour devant l'Hôtel de la Marine (relevé photo, oct. 2026) : cadre et croisillons coupés au cadre ---
  { const cx = 73, cy = 154.5, a = Math.atan2(15.76, 21.51), hl = 10, hw = 5, ca = Math.cos(a), sa = Math.sin(a);
    const at = (u: number, v: number): P2 => [cx + u * ca - v * sa, cy + u * sa + v * ca];
    out.push(trait([at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw), at(-hl, -hw)], 0.1, true));
    for (let k = -hl - hw * 2; k <= hl + hw * 2; k += 2.2) for (const sg of [-1, 1]) {
      // segment (k + sg·v, v) pour v de −hw à hw, gardé là où |u| ≤ hl
      const va = Math.max(-hw, sg > 0 ? -hl - k : k - hl), vb = Math.min(hw, sg > 0 ? hl - k : k + hl); if (vb - va < 0.6) continue;
      out.push(trait([at(k + sg * va, va), at(k + sg * vb, vb)], 0.075, true)); } }
  return out;
}

/** (T200, B394) Traces de pneus : des rubans de gomme dans le maillage de la peinture (même draw call, même programme, même
 *  calcul par pixel : bords filtrés, tenue pavé par pavé, ombre unique). `demi` : demi-largeur d'une trace (m) ; `voie` : demi-écart
 *  des deux roues ; `marge` : géométrie au-delà de la trace (plus serrée que celle de la peinture : chaque pixel du maillage paie
 *  le calcul de la peinture) ; `alpha` : opacité au plus fort, de la plus pâle à la plus marquée sur la chaussée, et sur les
 *  dalles claires de la demi-place, où le même noir se voit deux fois plus (sur la chaussée la trace suit les passages de roues,
 *  là où la tenue de la peinture tombe au tiers : il en reste 0,24 à 0,39 à l'écran, calculé ; T244 : un tiers de plus qu'en T200, où elles se voyaient à peine sur les pavés) ; `rgb` : la gomme (sRGB). */
export const GOMME = { demi: 0.1, voie: 0.74, marge: 0.05, alpha: [0.72, 0.98], dalles: 0.22, rgb: [34, 32, 31] };
const lcg = (g: number) => () => (g = (Math.imul(g, 1664525) + 1013904223) >>> 0) / 4294967296;
/** Les traces, pures (aucune toile, tirage à graine fixe) : freinages qui finissent avant chaque passage piéton que croise une
 *  voie de la circulation (les feux y sont), sur la file et parfois sur sa voisine ; démarrages vers les loopings et freinages à
 *  leur sortie. Jamais sur un passage, un dallage surélevé ni hors de la chaussée (demi-place : seulement l'accès des loopings). */
export function tracesPneus(): Ruban[] {
  const out: Ruban[] = [], r = lcg(394), p = { x: 0, y: 0, h: 0 };
  const libre = (x: number, y: number, dalles: boolean) => Math.abs(x) < HW - 1 && Math.abs(y) < HH - 1 && surfaceAt(x, y) === (dalles ? 'plaza' : 'road') && groundAt(x, y) < 0.02 && !surPassage(x, y);
  // deux roues le long d'une courbe `pt(t)` (t en mètres), profil d'opacité `prof` aux quatre points [t0, tm, t1 − 0,4, t1]
  const paire = (pt: (t: number, o: number) => P2, t0: number, t1: number, tm: number, prof: number[], dalles: boolean) => {
    const ts = [t0, tm, t1 - 0.4, t1], rubans: Ruban[] = [];
    for (const o of [-GOMME.voie, GOMME.voie]) {
      for (let t = t0; t <= t1; t += 0.5) { const q = pt(t, o); if (!libre(q[0], q[1], dalles)) return; }
      const k = 0.8 + 0.2 * r();
      rubans.push({ pts: ts.map(t => pt(t, o)), lo: [-GOMME.demi, -GOMME.demi], hi: [GOMME.demi, GOMME.demi], jaune: false, raye: false, gomme: prof.map(a => a * k) }); }
    out.push(...rubans); };
  // --- freinages avant les passages : la trace fonce jusqu'à l'arrêt, 0,6 à 2 m avant les bandes ---
  for (const l of LANES) { let dans = -1;
    const sur = (s: number, o: number): P2 => { lanePoint(l, Math.max(0, Math.min(l.L, s)), p); return [p.x - Math.sin(p.h) * o, p.y + Math.cos(p.h) * o]; };
    for (let s = 0; s < l.L; s += 0.5) { const q = sur(s, 0), c = CROSSINGS.findIndex(poly => inPoly(poly, q[0], q[1]));
      if (c >= 0 && c !== dans) for (const cote of [0, r() < 0.5 ? -3.2 : 3.2]) {
        const len = 3.5 + 5 * r(), a = GOMME.alpha[0] + (GOMME.alpha[1] - GOMME.alpha[0]) * r(), lat = cote + (r() - 0.5) * 0.5, recul = 0.5 + 1.4 * r();
        // où la première des deux roues de cette file touche les bandes (un passage en biais ne le dit pas sur l'axe)
        let bord = s - 4; while (bord < s + 4 && ![-GOMME.voie, GOMME.voie].some(o => { const w = sur(bord, lat + o); return surPassage(w[0], w[1]); })) bord += 0.1;
        if (bord >= s + 4) continue;
        const fin = bord - recul;
        paire((t, o) => sur(t, lat + o), fin - len, fin, fin - len * 0.45, [0, 0.6 * a, a, 0], false); }
      dans = c; } }
  // --- loopings : on y entre des deux bouts par la piste 0, lancé (la gomme part au démarrage et s'efface), on en sort par la
  //     piste 1 en freinant ---
  for (const d of [1, -1]) { const a = GOMME.dalles;
    const y0 = centre(d, 0) - d * (LOOP.r + 30), y1 = centre(d, 0) - d * (LOOP.r + 9), z0 = centre(d, 1) + d * (LOOP.r + 8), z1 = centre(d, 1) + d * (LOOP.r + 19);
    for (const lat of [-0.12, 0.2]) paire((t, o) => [voie(0) + lat + o, y0 + (y1 - y0) * t / 21], 0, 21 - 6 * (lat > 0 ? 1 : 0), 2.5, [0, a, 0.45 * a, 0], true);
    paire((t, o) => [voie(1) + 0.1 + o, z0 + (z1 - z0) * t / 11], 0, 11, 5, [0, 0.6 * a, a, 0], true); }
  return out;
}

/** Les rubans en un seul maillage : deux sommets par point, écartés de `MARGE` au-delà de la peinture (onglets aux coudes), et
 *  les bouts prolongés d'autant. `aP` = (u, v, longueur, rayé), `aQ` = (lo début, lo fin, hi début, hi fin), couleur par sommet,
 *  dont l'opacité (T200 : 1 pour la peinture, celle de la gomme pour une trace de pneu, qui garde une marge plus serrée). */
export function peintureGeometry(rubans: readonly Ruban[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], aP: number[] = [], aQ: number[] = [], idx: number[] = [];
  const gomme = new THREE.Color().setRGB(GOMME.rgb[0] / 255, GOMME.rgb[1] / 255, GOMME.rgb[2] / 255, THREE.SRGBColorSpace), blanc = new THREE.Color().setRGB(236 / 255, 234 / 255, 226 / 255, THREE.SRGBColorSpace), jaune = new THREE.Color().setRGB(226 / 255, 180 / 255, 44 / 255, THREE.SRGBColorSpace);
  for (const r of rubans) {
    const n = r.pts.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    const marge = r.gomme ? GOMME.marge : MARGE;
    const len = cum[n - 1], c = r.gomme ? gomme : r.jaune ? jaune : blanc, v0 = Math.min(r.lo[0], r.lo[1]) - marge, v1 = Math.max(r.hi[0], r.hi[1]) + marge, base = pos.length / 3;
    const dir = (i: number): P2 => { const a = r.pts[Math.max(0, Math.min(n - 2, i))], b = r.pts[Math.max(0, Math.min(n - 2, i)) + 1], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / m, (b[1] - a[1]) / m]; };
    for (let i = 0; i < n; i++) {
      const d0 = dir(i - 1), d1 = dir(i), mx = d0[0] + d1[0], my = d0[1] + d1[1], mm = Math.hypot(mx, my) || 1, tx = mx / mm, ty = my / mm;
      // normale à gauche, allongée en onglet (bornée : un rebroussement ne part pas à l'infini)
      const k = 1 / Math.max(0.4, tx * d1[0] + ty * d1[1]), nx = -ty * k, ny = tx * k, bout = i === 0 ? -marge : i === n - 1 ? marge : 0;
      const x = r.pts[i][0] + tx * bout, y = r.pts[i][1] + ty * bout;
      for (const v of [v0, v1]) { pos.push(x + nx * v, PEINTURE_H, -(y + ny * v)); nor.push(0, 1, 0); col.push(c.r, c.g, c.b, r.gomme ? r.gomme[i] : 1); aP.push(cum[i] + bout, v, len, r.raye ? 1 : 0); aQ.push(r.lo[0], r.lo[1], r.hi[0], r.hi[1]); }
      if (i) { const q = base + 2 * i; idx.push(q - 2, q, q - 1, q, q + 1, q - 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 4)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(aQ, 4)); g.setIndex(idx);
  return g;
}

/** (T183) Usure de la peinture. De près elle suit les pavés : la texture de détail du sol, déjà lue pour le relief, dit pavé par
 *  pavé (sa teinte) et joint par joint ce qui tient encore ; les nappes de 3,6 cm tirées d'une grille (des carrés durs alignés sur
 *  les axes, lus comme une texture basse résolution à 3 m) et les nappes de 45 cm (des trous de 0,5 à 1 m dans une bande) sont
 *  parties. `maille` : mètres d'une nappe d'usure (bruit de valeur) ; `nappe` : [seuil, pente, plafond] de sa part ; `roues` : part
 *  du poli des passages de roues (canal A du masque du sol, déjà lu) ; `seuil` : teinte au-dessus de laquelle la peinture tient,
 *  d'une peinture neuve à la plus usée ; `bord` : demi-largeur du bord d'un éclat, sur l'enrobé (large : la peinture s'y amincit et
 *  laisse voir le grain, elle ne s'écaille pas) et sur les pavés ; `joint` : plancher de la teinte (les joints
 *  cèdent les premiers, puis les pavés sombres) ; `grain` : part du canal de l'enrobé, qui ébrèche le bord des éclats sur les
 *  pavés ; `enrobe` : [gain, décalage] qui donnent à l'enrobé la même tenue moyenne qu'aux pavés ; `pres`, `loin` : taille du
 *  pixel au sol (m) où les éclats sont entiers, puis effacés au profit de leur moyenne `tenueLoin` (un pavé fait 10 cm : rien ne
 *  reste qui soit plus petit qu'un pixel) ; `fond`, `plein` : opacité d'un pavé nu (la trace qui reste) et d'un pavé peint ;
 *  `uni` : [début, fin] de la taille du pixel où les nappes elles-mêmes s'effacent vers la tenue moyenne `moyenne`. */
export const USURE = { maille: 0.9, nappe: [0.3, 1.5, 0.75], roues: 0.55, seuil: [-0.16, 0.1], bord: [0.15, 0.04], joint: -0.06, grain: 0.5, enrobe: [2, 0.04],
  pres: 0.02, loin: 0.06, fond: 0.16, plein: 0.92, uni: [0.2, 0.55], moyenne: 0.8,
  // moyenne des éclats sur la tuile de détail selon l'usure (le test la mesure sur la vraie texture) : rien ne cède jusqu'à
  // l'usure `u0`, puis les joints et les pavés sombres (`a1` perdu de `u0` à `u1`), puis les pavés un à un (`a2` de `u1` à 1)
  u0: 0.25, u1: 0.5, a1: 0.4, a2: 0.27 } as const;
const fx = (x: number, n = 3) => x.toFixed(n);
const sat = (x: number) => Math.max(0, Math.min(1, x)), lisse = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Jumelles TypeScript du GLSL, pour le test. Tirage d'un nœud de la grille des nappes : sans sinus (un sinus de plusieurs milliers
 *  ne rend pas la même chose d'une puce graphique à l'autre) ; `r` arrondit comme la puce (Math.fround) ou pas du tout. */
export function hachePeinture(x: number, y: number, r: (v: number) => number = Math.fround): number {
  const fr = (v: number) => r(v - Math.floor(v)), q = [fr(r(x * r(0.1031))), fr(r(y * r(0.103))), fr(r(x * r(0.0973)))];
  const d = r(r(r(q[0] * r(q[1] + r(19.19))) + r(q[1] * r(q[2] + r(19.19)))) + r(q[2] * r(q[0] + r(19.19))));
  return fr(r(r(r(q[0] + d) + r(q[1] + d)) * r(q[2] + d)));
}
/** Usure d'un point : nappe `n` (bruit de valeur, 0 à 1) et poli des roues `poli` (0 à 1). */
export const usurePeinture = (n: number, poli: number): number => Math.min(1, Math.max(0, Math.min(USURE.nappe[2], (n - USURE.nappe[0]) * USURE.nappe[1])) + USURE.roues * poli);
/** Teinte qui décide de la tenue : canaux pavés `r` et enrobé `b` de la texture de détail, part de pavés `wr` du masque. */
export const teintePeinture = (r: number, b: number, wr: number): number =>
  Math.max(USURE.joint, wr * (r - 0.5) + (b - 0.5) * (USURE.enrobe[0] + (USURE.grain - USURE.enrobe[0]) * wr) + (1 - wr) * USURE.enrobe[1]);
/** Ce qui tient de la peinture, de près (éclat par éclat) et de loin (leur moyenne), pour une usure `us` de 0 à 1. */
export function tenuePres(teinte: number, us: number, wr = 1): number { const s = USURE.seuil[0] + (USURE.seuil[1] - USURE.seuil[0]) * us, e = USURE.bord[0] + (USURE.bord[1] - USURE.bord[0]) * wr; return lisse(s - e, s + e, teinte); }
export const tenueLoin = (us: number): number => 1 - USURE.a1 * sat((us - USURE.u0) / (USURE.u1 - USURE.u0)) - USURE.a2 * sat((us - USURE.u1) / (1 - USURE.u1));

/** (T560) Bavure la plus longue de la peinture, en mètres : le ruban dépasse la peinture de 20 cm de chaque côté. */
const FLOU_PEINT = 0.4;
/** Le bloc du fragment qui pose couverture, usure et relief (remplace `color_fragment`). Trois lectures de texture par pixel de
 *  peinture (ombre cuite, masque et détail du sol), aucune ailleurs : le maillage ne couvre que les marquages. */
export const PEINTURE_GLSL = `#include <color_fragment>
	solReste = solCuit = 1.0 - texture2D( solCarte, vW.xy ).g;
	float wu = max( fwidth( vP.x ), 1e-4 ), wv = max( fwidth( vP.y ), 1e-4 );
	vec2 pd = vW.xy * vec2( ${(WORLD.halfW * 2 / DETAIL_TILE).toFixed(3)}, ${(WORLD.halfH * 2 / DETAIL_TILE).toFixed(3)} ); vec4 pt;
	// (T560) flou de route : le mouvement, ramené aux axes du ruban, élargit les deux filtres (au plus ${FLOU_PEINT} m : au-delà, le maillage couperait
	// la bavure), et le détail se lit comme celui du sol
	if ( uFlou.x == 0.0 && uFlou.y == 0.0 ) pt = texture2D( detailMap, pd );
	else {
	  vec2 fa = dFdx( pd ), fb = dFdy( pd ); float det = fa.x * fb.y - fa.y * fb.x; vec2 e = vec2( uFlou.x * fb.y - uFlou.y * fb.x, fa.x * uFlou.y - fa.y * uFlou.x ) / ( abs( det ) < 1e-9 ? 1e-9 : det );
	  vec2 mp = abs( e.x * dFdx( vP.xy ) + e.y * dFdy( vP.xy ) ); wu += min( mp.x, ${FLOU_PEINT} ); wv += min( mp.y, ${FLOU_PEINT} );
	  flouPente( fa, fb ); pt = textureGrad( detailMap, pd, fa, fb );
	}
	float px = max( wu, wv );
	// étendue en v de la bande où tombe le pixel (trapèze : interpolée d'une bande à l'autre, constante sur une bande)
	float tb = clamp( floor( vP.x ) / max( vP.z - 0.5, 1.0 ), 0.0, 1.0 ), lo = mix( vQ.x, vQ.y, tb ), hi = mix( vQ.z, vQ.w, tb );
	// couverture exacte d'un pixel large de wv puis de wu : part de l'intervalle du pixel qui tombe dans la peinture
	float cv = clamp( ( min( vP.y + 0.5 * wv, hi ) - max( vP.y - 0.5 * wv, lo ) ) / wv, 0.0, 1.0 );
	float ua = clamp( vP.x - 0.5 * wu, 0.0, vP.z ), ub = clamp( vP.x + 0.5 * wu, 0.0, vP.z );
	float cu = clamp( ( vP.w > 0.5 ? peintS( ub ) - peintS( ua ) : ub - ua ) / wu, 0.0, 1.0 );
	// relief du sol dessous (pavés ou enrobé, lus comme le fait le sol) : la peinture épouse les joints
	vec4 pm = texture2D( matMask, vW.xy );
	float wr = pm.r / max( pm.r + pm.b, 1e-3 );
	float dt = 0.5 + ( mix( pt.b, pt.r, wr ) - 0.5 ) * clamp( 1.45 - length( fwidth( pd ) ) * 4.5, 0.3, 1.0 );
	// (T183) usure à l'échelle du mètre : nappes (bruit de valeur) et passages de roues (poli du masque, sur les pavés seulement)
	vec2 pg = vW.zw * ${fx(1 / USURE.maille)}, pi = floor( pg ), pf = pg - pi; pf = pf * pf * ( 3.0 - 2.0 * pf );
	float n1 = mix( mix( peintH( pi ), peintH( pi + vec2( 1.0, 0.0 ) ), pf.x ), mix( peintH( pi + vec2( 0.0, 1.0 ) ), peintH( pi + vec2( 1.0, 1.0 ) ), pf.x ), pf.y );
	float us = min( 1.0, clamp( ( n1 - ${fx(USURE.nappe[0])} ) * ${fx(USURE.nappe[1])}, 0.0, ${fx(USURE.nappe[2])} ) + ${fx(USURE.roues)} * pm.a * wr * wr );
	// de près, la peinture tient ou saute pavé par pavé (teinte du pavé dans la texture de détail, lissée par ses mipmaps : pas de
	// scintillement), les joints d'abord ; de loin, la moyenne de ces éclats ; plus loin encore, la moyenne des nappes
	float ph = max( wr * ( pt.r - 0.5 ) + ( pt.b - 0.5 ) * mix( ${fx(USURE.enrobe[0])}, ${fx(USURE.grain)}, wr ) + ( 1.0 - wr ) * ${fx(USURE.enrobe[1])}, ${fx(USURE.joint)} );
	float seuil = mix( ${fx(USURE.seuil[0])}, ${fx(USURE.seuil[1])}, us ), eb = mix( ${fx(USURE.bord[0])}, ${fx(USURE.bord[1])}, wr );
	float tenue = 1.0 - ${fx(USURE.a1)} * clamp( ( us - ${fx(USURE.u0)} ) * ${fx(1 / (USURE.u1 - USURE.u0))}, 0.0, 1.0 ) - ${fx(USURE.a2)} * clamp( ( us - ${fx(USURE.u1)} ) * ${fx(1 / (1 - USURE.u1))}, 0.0, 1.0 );
	tenue = mix( tenue, smoothstep( seuil - eb, seuil + eb, ph ), clamp( ( ${fx(USURE.loin)} - px ) * ${fx(1 / (USURE.loin - USURE.pres))}, 0.0, 1.0 ) );
	tenue = mix( ${fx(USURE.moyenne)}, tenue, clamp( ( ${fx(USURE.uni[1])} - px ) * ${fx(1 / (USURE.uni[1] - USURE.uni[0]))}, 0.0, 1.0 ) );
	diffuseColor.rgb *= 0.1 + 1.8 * dt;
	diffuseColor.a *= cu * cv * ( ${fx(USURE.fond, 2)} + ${fx(USURE.plein - USURE.fond, 2)} * tenue ) * clamp( 0.5 + dt, 0.0, 1.0 );`;

export function peintureMaterial(sol: THREE.Texture, masque: THREE.Texture, detail: THREE.Texture): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  // T302 : `aP.w` = rayé + 2 n ; la feuille de sol est alors lue n demi-mètres plus loin en x. La place n'en use pas (n = 0) ; une
  // zone dont la feuille est repliée (rue Royale, derrière l'église) lit ainsi l'ombre et le masque du sol qui porte le ruban.
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, SOL_NUIT_U, FLOU_U); sh.uniforms.solCarte = { value: sol }; sh.uniforms.matMask = { value: masque }; sh.uniforms.detailMap = { value: detail }; sh.uniforms.solOmbre = OMBRE_SOL; sh.uniforms.uDevantO = OUVERT.boite; sh.uniforms.uOuvert = OUVERT.ombre; sh.uniforms.solSoleil = SOL_SOLEIL;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP;\nattribute vec4 aQ;\nvarying vec4 vP;\nvarying vec4 vQ;\nvarying vec4 vW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n float pli = floor( aP.w * 0.5 ); vP = vec4( aP.xyz, aP.w - 2.0 * pli ); vQ = aQ; vW = vec4( ( position.x + 0.5 * pli + ${HW.toFixed(2)} ) / ${(2 * HW).toFixed(2)}, ( ${HH.toFixed(2)} - position.z ) / ${(2 * HH).toFixed(2)}, position.xz );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vP;
varying vec4 vQ;
varying vec4 vW;
uniform sampler2D solCarte;
uniform sampler2D matMask;
uniform sampler2D detailMap;${FLOU_GLSL}${SOL_NUIT_PARS}
// tirage sans sinus, sur de petits nombres (nœuds de la grille des nappes) : le même sur toutes les puces graphiques
float peintH( vec2 p ) { vec3 q = fract( p.xyx * vec3( 0.1031, 0.103, 0.0973 ) ); q += dot( q, q.yzx + 19.19 ); return fract( ( q.x + q.y ) * q.z ); }
// primitive des rayures (0,5 m de peinture puis 0,5 m de vide) : leur moyenne exacte sur un pixel, quelle que soit sa taille
float peintS( float x ) { return floor( x ) * 0.5 + min( fract( x ), 0.5 ); }`)
      .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>' + ombreUniquePars('Lambert'))
      .replace('#include <color_fragment>', PEINTURE_GLSL)
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
        'vec3 outgoingLight = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) * mix( solOmbre, solSoleil, solReste ) + totalEmissiveRadiance;' + poseNuit('vW.xy')); };
  m.customProgramCacheKey = () => 'peinture'; m.userData.nue = true;   // pas de variante enneigée : le monde de Noël la cache sous la glace (noel.ts)
  return m;
}

/** Nom du maillage de la peinture dans la scène : le monde de Noël le cache sous la glace (`decor/noel.ts`). */
export const NOM_PEINTURE = 't163-peinture';
/** Pose la peinture dans la scène, dès le chargement : un maillage fondu, dessiné avant tout autre transparent (les taches
 *  d'ombre la foncent comme le sol). */
export function poserPeinture(scene: THREE.Scene, sol: THREE.Texture, masque: THREE.Texture, detail: THREE.Texture): THREE.Mesh {
  const peinture = new THREE.Mesh(peintureGeometry([...rubansPeinture(), ...tracesPneus()]), peintureMaterial(sol, masque, detail));
  peinture.name = NOM_PEINTURE; peinture.renderOrder = -5; peinture.receiveShadow = true; scene.add(peinture);
  return peinture;
}

/** Jumelle TypeScript de la couverture du GLSL le long de u (pour le test) : part peinte d'un pixel large de `w` centré en `u`. */
export function couvertureRayee(u: number, w: number, len: number): number {
  const S = (x: number) => Math.floor(x) * 0.5 + Math.min(x - Math.floor(x), 0.5), a = Math.max(0, Math.min(len, u - w / 2)), b = Math.max(0, Math.min(len, u + w / 2));
  return Math.max(0, Math.min(1, (S(b) - S(a)) / w));
}
