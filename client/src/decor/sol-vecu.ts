// Le sol vécu (T291, monté par T293) : ce qui varie sur un dallage de granit est grand. D'une dalle à l'autre le ton bouge à peine ;
// ce qui se lit de loin, ce sont l'encrassement qui gagne vers les bordures et les murs, les chemins foulés plus sombres là où l'on
// marche, l'auréole humide autour des bassins, les coulures qui suivent la pente vers le fil d'eau et des nappes longues de
// plusieurs dalles. Tout est peint dans la cuisson du sol, après la vie du sol de T46 et avant les ombres, sur une toile quatre
// fois moins définie : aucune texture, aucune lecture, aucune ligne de shader. Rien n'y est rond ni lisse : les nappes sont
// allongées, et un bruit ronge le tout à la fin (`rongeur`), sans quoi un dégradé net se lit comme une ombre sans objet.
// Notre dessin, pas un relevé : les chemins suivent les promenades que les passants du jeu empruntent.
import { BLOCKS, ISLETS, PLAZA, WORLD, EDGE } from '@shared/world';
import { OSM_FOUNTAINS, OSM_ISLAND } from '@shared/map-data';
import type { Toile } from '../sol-vie';
import { CALEPIN } from './calepinage';

type Pt = readonly [number, number];
type Boite = readonly [number, number, number, number];

export const VECU = {
  /** encrassement vers les bordures et les murs : [portée depuis le bord en m, opacité au niveau 1] empilés ; rvb de la crasse */
  crasse: [[4.6, 0.07], [2.6, 0.05], [1.2, 0.03]], rgb: '64,58,50',
  /** le même sur la demi-place, au-delà de son caniveau pavé : plus large, plus léger */
  crassePlace: [[10, 0.05], [5.5, 0.05], [2.6, 0.04]],
  /** le long du fil d'eau central de la demi-place, où la poussière se dépose : mêmes piles, de part et d'autre du fil */
  fil: [[6, 0.05], [2.6, 0.06]],
  /** l'encrassement va et vient le long d'un bord : pas d'échantillonnage (m), maille du bruit (m), niveaux 0 (rien) à 3 */
  pas: 2.4, maille: 11, niveaux: 4,
  /** chemins foulés, plus sombres (gomme des semelles, poussière tassée) : [largeur en m, opacité au niveau 1] empilés ; leur rvb */
  foulee: [[6, 0.04], [3.6, 0.045], [1.8, 0.04]], gris: '80,76,70',
  /** rvb du granit lavé (nappes et coulures claires) */
  clair: '250,249,240',
  /** auréole humide des bassins : portée au-delà du bassin (m), opacité au pied, décalage sous le vent (m), rvb */
  bassin: { portee: 8.5, alpha: 0.3, vent: 5, rgb: '56,60,52' },
  /** coulures : traînées longues qui suivent la pente (`pente`), plus marquées à leur tête ; nombre, tailles en m, opacité à la tête,
   *  part de coulures claires, et les trois traits empilés [part de la longueur, part de la largeur, part de l'opacité] */
  coulures: { n: 420, long: [6, 22], large: [0.6, 1.7], alpha: 0.28, claires: 0.15, pile: [[1, 1, 0.3], [0.72, 0.6, 0.35], [0.4, 0.3, 0.35]] },
  /** nappes : ellipses allongées le long d'un axe du calepinage ; nombre, grand axe en m, petit axe en part du grand, opacité au
   *  cœur, part de nappes sombres, gain des claires (le granit, déjà pâle, s'éclaircit peu) */
  nappes: { n: 220, long: [8, 26], aplat: [0.25, 0.5], alpha: 0.3, sombres: 0.55, gainClair: 1.6 },
  /** le rongeur : un bruit qui retire une part de tout ce qui précède, à deux échelles ; [maille en m, part retirée au plus] ;
   *  `net` : part des mailles laissées pleines et part vidées (le reste entre les deux) : des plages, pas un voile */
  rongeur: [[2.4, 0.92], [9, 0.7]], net: 0.35,
  /** voile de granit lavé glissé sous tout le reste, sur ce qui est dallé : il rend en clarté ce que la crasse prend, le ton moyen
   *  du sol ne doit pas bouger de plus de 5 niveaux à l'écran (mesuré, decor.md) */
  voile: 0.12,
} as const;

/** Chemins foulés, en polylignes (x, y de la simulation) : de part et d'autre de l'obélisque, au pied des palais, le long du mur
 *  des Tuileries, en diagonale des aires d'angle, dans la longueur des aires nord et sud et, sur la demi-place, deux promenades
 *  nord-sud, l'axe de l'obélisque à la grille des Tuileries et deux raccourcis en biais vers cette grille. */
export const CHEMINS: readonly (readonly Pt[])[] = (() => {
  const out: Pt[][] = [];
  for (const sx of [-1, 1]) out.push([[sx * 2, -49], [sx * 9.5, -24], [sx * 11.6, 0], [sx * 9.5, 24], [sx * 2, 49]]);
  const yN = (EDGE.north + WORLD.halfH) / 2, xE = (EDGE.east + WORLD.halfW) / 2;
  for (const sx of [-1, 1]) out.push([[sx * (EDGE.royaleHalf + 1), yN + 0.6], [sx * 60, yN - 0.5], [sx * WORLD.halfW, yN + 0.4]]);
  for (const sy of [-1, 1]) out.push([[xE, sy * (EDGE.gateHalf + 1)], [xE + 0.5, sy * 80], [xE - 0.3, sy * (WORLD.halfH - 1)]]);
  // aires d'angle (39 × 89 m) : deux diagonales ; aires nord et sud (60 × 33 m) : une traversée en long, à peine courbe
  for (const b of BLOCKS) { const xs = b.map(p => p[0]), ys = b.map(p => p[1]);
    const x0 = Math.min(...xs) + 3, x1 = Math.max(...xs) - 3, y0 = Math.min(...ys) + 3, y1 = Math.max(...ys) - 3, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    if (y1 - y0 > x1 - x0) out.push([[x0, y0], [xm - 2, ym - 4], [xm + 1, ym + 6], [x1, y1]], [[x1, y0], [xm + 3, ym - 9], [xm - 2, ym + 3], [x0, y1]]);
    else out.push([[x0, ym - 5], [xm - 8, ym + 2], [xm + 9, ym - 1], [x1, ym + 5]]); }
  // demi-place (T293) : rien n'y était tracé, et elle se lisait comme une feuille unie
  // (l'esplanade nord-sud, entre le terre-plein et les aires d'angle, et le couloir de la grille entre ces aires)
  out.push([[24, -118], [26.5, -70], [23, -28], [25.5, 18], [23.5, 62], [26, 112]], [[44, -92], [42, -55], [45, -20], [43, 14], [45.5, 52], [43, 92]]);
  out.push([[17, 1], [38, -1.5], [62, 1.5], [96, 0]], [[30, -60], [41, -28], [58, -6], [80, -4]], [[30, 62], [40, 30], [57, 7], [80, 4.5]]);
  return out;
})();

/** Sens de la pente en (x, y), en radians : sur le terre-plein l'eau s'écarte de l'obélisque et des bassins ; sur la demi-place elle
 *  va au fil d'eau central ; ailleurs, le long d'un axe du calepinage (`h`, tirage de 0 à 1). Pur. */
export function pente(x: number, y: number, h: number): number {
  if (x > ILE[0] && x < ILE[1] && y > ILE[2] && y < ILE[3]) { let cx = 0, cy = 0, d = Math.hypot(x, y);
    for (const [fx, fy] of OSM_FOUNTAINS) { const e = Math.hypot(x - fx, y - fy); if (e < d) { d = e; cx = fx; cy = fy; } }
    return Math.atan2(y - cy, x - cx); }
  if (x >= ILE[1] && x < PLACE_X1) return x < CALEPIN.fil.x ? 0 : Math.PI;
  return h < 0.5 ? 0 : Math.PI / 2;
}
const etendue = (p: readonly Pt[]): Boite => [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1]))];
const ILE = etendue(OSM_ISLAND), PLACE_X1 = etendue(PLAZA)[1];

/** Bruit de valeur lisse, 0 à 1, de maille `m` mètres ; pur, le même à chaque chargement. */
export function bruit(x: number, y: number, m: number, graine = 0): number {
  const h = (i: number, j: number) => { let v = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(graine, 2147483647)) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
  const fx = x / m, fy = y / m, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
}

/** Découpe des polylignes en tronçons d'un même niveau de bruit (0 = rien … `niveaux` − 1) : par niveau, la liste des morceaux à
 *  tracer. Deux tronçons voisins de même niveau restent un seul morceau (un trait d'un lot ne s'assombrit pas deux fois). Pur, testé. */
export function tronconner(lignes: readonly (readonly Pt[])[], ferme: boolean, graine: number): Pt[][][] {
  const out: Pt[][][] = Array.from({ length: VECU.niveaux }, () => []);
  for (const l of lignes) { let cour: Pt[] | null = null, niv = -1;
    for (let i = 0, n = ferme ? l.length : l.length - 1; i < n; i++) { const [ax, ay] = l[i], [bx, by] = l[(i + 1) % l.length], d = Math.hypot(bx - ax, by - ay), k = Math.max(1, Math.round(d / VECU.pas));
      for (let j = 0; j < k; j++) { const t0 = j / k, t1 = (j + 1) / k, mx = ax + (bx - ax) * (t0 + t1) / 2, my = ay + (by - ay) * (t0 + t1) / 2;
        const q = Math.min(VECU.niveaux - 1, Math.floor(bruit(mx, my, VECU.maille, graine) * VECU.niveaux * 1.15));
        if (q !== niv || !cour) { cour = [[ax + (bx - ax) * t0, ay + (by - ay) * t0]]; out[q].push(cour); niv = q; }
        cour.push([ax + (bx - ax) * t1, ay + (by - ay) * t1]); } } }
  return out;
}

/** Tirage de 0 à 1 à graine fixe : le même sol à chaque chargement. */
const tirage = (graine: number) => { let sd = graine; return () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296); };

/** Les nappes : ellipses allongées (dégradé rond écrasé par `k`), couchées le long d'un axe du calepinage à 0,4 rad près, sombres
 *  ou claires ; x, y et le demi grand axe `rad` en mètres. Pur, testé. */
export function tirerNappes(): { x: number; y: number; rad: number; an: number; k: number; col: string; a: number }[] {
  const N = VECU.nappes, r = tirage(2910);
  return Array.from({ length: N.n }, () => { const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH, rad = (N.long[0] + r() * (N.long[1] - N.long[0])) / 2;
    const an = (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.8, k = N.aplat[0] + r() * (N.aplat[1] - N.aplat[0]), sombre = r() < N.sombres;
    return { x, y, rad, an, k, col: sombre ? VECU.rgb : VECU.clair, a: N.alpha * (0.45 + r() * 0.55) * (sombre ? 1 : N.gainClair) }; });
}

/** Les coulures : de la tête (x, y) vers l'aval (`an`, la pente à 0,25 rad près), longues de `l` et larges de `w` mètres, à peine
 *  courbes (`c`). Pur, testé. */
export function tirerCoulures(): { x: number; y: number; an: number; l: number; w: number; col: string; a: number; c: number }[] {
  const K = VECU.coulures, r = tirage(1789);
  return Array.from({ length: K.n }, () => { const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH, an = pente(x, y, r()) + (r() - 0.5) * 0.5;
    const l = K.long[0] + r() * (K.long[1] - K.long[0]), w = K.large[0] + r() * (K.large[1] - K.large[0]);
    return { x, y, an, l, w, col: r() < K.claires ? VECU.clair : VECU.rgb, a: K.alpha * (0.45 + r() * 0.55), c: (r() - 0.5) * l * 0.2 }; });
}

const DALLAGES: readonly (readonly Pt[])[] = [...ISLETS, ...BLOCKS, OSM_ISLAND];
const boite = ([x0, x1, y0, y1]: Boite): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Peint le sol vécu. `tr` : les trottoirs du pourtour. Après `peindreSolVie`, avant les ombres cuites. */
export function peindreVecu(T: Toile, tr: readonly Boite[]): void {
  const { c: g, s, X, Y } = T, dalles = [...DALLAGES, ...tr.map(boite)];
  const zone = (polys: readonly (readonly Pt[])[]) => { g.beginPath(); for (const b of polys) { b.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); } };
  // traits empilés le long de tronçons : l'opacité suit le niveau du tronçon (le niveau 0 n'est pas tracé : la crasse va et vient)
  const traits = (tron: Pt[][][], piles: readonly (readonly [number, number])[], rgb: string, k: number) => {
    for (let q = 1; q < tron.length; q++) for (const [w, a] of piles) { g.strokeStyle = `rgba(${rgb},${(a * q).toFixed(3)})`; g.lineWidth = w * k * s; g.beginPath();
      for (const m of tron[q]) m.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
      g.stroke(); } };
  g.save(); g.lineCap = g.lineJoin = 'round';
  // --- dallages surélevés et trottoirs : crasse vers les bordures et les murs (le trait, à cheval sur le bord, est coupé au dallage)
  g.save(); zone(dalles); g.clip();
  traits(tronconner(dalles, true, 3), VECU.crasse, VECU.rgb, 2);
  g.restore();
  // --- demi-place : la crasse s'étend au-delà du caniveau pavé qui longe ses bordures
  g.save(); T.poly(PLAZA); g.clip(); traits(tronconner(dalles, true, 7), VECU.crassePlace, VECU.rgb, 2);
  { const f = CALEPIN.fil; traits(tronconner([[[f.x, f.y0], [f.x, f.y1]]], false, 11), VECU.fil, VECU.rgb, 1); }
  g.restore();
  // --- chemins foulés, sur tout ce qui est dallé (dallages, trottoirs, demi-place)
  g.save(); zone([...dalles, PLAZA]); g.clip();
  traits(tronconner(CHEMINS, false, 5), VECU.foulee, VECU.gris, 1);
  g.restore();
  // --- bassins : auréole humide sur le terre-plein, plus étendue sous le vent (les rafales vont d'ouest en est)
  { const B = VECU.bassin; g.save(); T.poly(OSM_ISLAND); g.clip();
    for (const [fx, fy, fr] of OSM_FOUNTAINS) for (const [dx, k] of [[0, 1], [B.vent, 0.6]] as const) {
      const r1 = (fr + B.portee) * s, gr = g.createRadialGradient(X(fx + dx), Y(fy), fr * s, X(fx + dx), Y(fy), r1);
      gr.addColorStop(0, `rgba(${B.rgb},${(B.alpha * k).toFixed(3)})`); gr.addColorStop(0.5, `rgba(${B.rgb},${(B.alpha * k * 0.4).toFixed(3)})`); gr.addColorStop(1, `rgba(${B.rgb},0)`);
      g.fillStyle = gr; g.fillRect(X(fx + dx) - r1, Y(fy) - r1, 2 * r1, 2 * r1); }
    g.restore(); }
  // --- nappes puis coulures (trois traits de plus en plus courts et étroits depuis la tête), sur tout ce qui est dallé
  g.save(); zone([...dalles, PLAZA]); g.clip();
  for (const { x, y, rad, an, k, col, a } of tirerNappes()) { const R = rad * s;
    g.save(); g.translate(X(x), Y(y)); g.rotate(an); g.scale(1, k); const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0, `rgba(${col},${a.toFixed(3)})`); gr.addColorStop(0.55, `rgba(${col},${(a * 0.6).toFixed(3)})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(-R, -R, R * 2, R * 2); g.restore(); }
  for (const { x, y, an, l, w, col, a, c } of tirerCoulures()) for (const [kl, kw, ka] of VECU.coulures.pile) { const m = l * kl;
    g.strokeStyle = `rgba(${col},${(a * ka).toFixed(3)})`; g.lineWidth = w * kw * s; g.beginPath(); g.moveTo(X(x), Y(y));
    g.quadraticCurveTo(X(x + Math.cos(an) * m / 2 - Math.sin(an) * c * kl), Y(y + Math.sin(an) * m / 2 + Math.cos(an) * c * kl), X(x + Math.cos(an) * m), Y(y + Math.sin(an) * m)); g.stroke(); }
  g.restore();
  // --- le rongeur : une petite toile de bruit blanc contrasté, agrandie deux fois (lissée par l'agrandissement), retire une part de
  // l'opacité de tout ce qui précède. La seconde fois, un morceau de la même toile, à plus grande maille.
  { const gw = Math.round(WORLD.halfW * 2 / VECU.rongeur[0][0]), gh = Math.round(WORLD.halfH * 2 / VECU.rongeur[0][0]), grain = document.createElement('canvas'); grain.width = gw; grain.height = gh;
    const gg = grain.getContext('2d')!, im = gg.createImageData(gw, gh);
    const r = tirage(293);
    for (let i = 0; i < gw * gh; i++) im.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (r() - VECU.net) / (1 - 2 * VECU.net)));
    gg.putImageData(im, 0, 0);
    const k = VECU.rongeur[0][0] / VECU.rongeur[1][0], W = g.canvas.width, H = g.canvas.height;
    g.globalCompositeOperation = 'destination-out'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.globalAlpha = VECU.rongeur[0][1]; g.drawImage(grain, 0, 0, W, H);
    g.globalAlpha = VECU.rongeur[1][1]; g.drawImage(grain, 2, 3, gw * k, gh * k, 0, 0, W, H); }
  // --- le voile clair, dessous (« destination-over ») : ni rongé ni posé sur la crasse
  g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 1; g.fillStyle = `rgba(${VECU.clair},${VECU.voile})`; zone([...dalles, PLAZA]); g.fill();
  g.restore();
}
