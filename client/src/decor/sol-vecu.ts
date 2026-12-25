// Le sol vécu (T291) : ce qui varie sur un dallage de granit est grand. D'une dalle à l'autre le ton bouge à peine ; ce qui se
// lit de loin, ce sont l'encrassement qui gagne vers les bordures et les murs, les chemins polis plus clairs là où l'on marche,
// l'auréole humide autour des bassins, des coulures et des nappes larges de plusieurs dalles. Tout est peint dans la cuisson du
// sol (11 cm par texel), après la vie du sol de T46 et avant les ombres : aucune texture, aucune lecture, aucune ligne de shader.
// Notre dessin, pas un relevé : les chemins suivent les promenades que les passants du jeu empruntent.
import { BLOCKS, ISLETS, PLAZA, WORLD, EDGE } from '@shared/world';
import { OSM_FOUNTAINS, OSM_ISLAND } from '@shared/map-data';
import type { Toile } from '../sol-vie';

type Pt = readonly [number, number];
type Boite = readonly [number, number, number, number];

export const VECU = {
  /** encrassement vers les bordures et les murs : [portée depuis le bord en m, opacité au niveau 1] empilés ; rvb de la crasse */
  crasse: [[3.8, 0.018], [2.1, 0.024], [0.9, 0.03]], rgb: '64,58,50',
  /** le même sur la demi-place, au-delà de son caniveau pavé : plus large, plus léger */
  crassePlace: [[8, 0.014], [4.5, 0.02], [2.2, 0.024]],
  /** l'encrassement va et vient le long d'un bord : pas d'échantillonnage (m), maille du bruit (m), niveaux 0 (rien) à 3 */
  pas: 2.4, maille: 11, niveaux: 4,
  /** chemins usés plus clairs : [largeur en m, opacité au niveau 1] empilés ; rvb du granit poli */
  usure: [[7.5, 0.016], [4.4, 0.022], [2.1, 0.028]], clair: '248,247,238',
  /** auréole humide des bassins : portée au-delà du bassin (m), opacité au pied, décalage sous le vent (m), rvb */
  bassin: { portee: 7.2, alpha: 0.11, vent: 4.5, rgb: '56,60,52' },
  /** coulures (longues traînées douces) et nappes (plusieurs dalles de large) : nombre, tailles en m, opacité maximale */
  coulures: { n: 150, long: [3, 9], large: [0.5, 1.3], alpha: 0.05 },
  nappes: { n: 130, rayon: [5, 13], alpha: 0.11 },
} as const;

/** Chemins usés, en polylignes (x, y de la simulation) : de part et d'autre de l'obélisque, au pied des palais, le long du mur
 *  des Tuileries, en diagonale des aires d'angle et dans la longueur des aires nord et sud. */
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
  return out;
})();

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
  // chemins usés : le granit poli par les pas, plus clair
  traits(tronconner(CHEMINS, false, 5), VECU.usure, VECU.clair, 1);
  g.restore();
  // --- demi-place : la crasse s'étend au-delà du caniveau pavé qui longe ses bordures
  g.save(); T.poly(PLAZA); g.clip(); traits(tronconner(dalles, true, 7), VECU.crassePlace, VECU.rgb, 2); g.restore();
  // --- bassins : auréole humide sur le terre-plein, plus étendue sous le vent (les rafales vont d'ouest en est)
  { const B = VECU.bassin; g.save(); T.poly(OSM_ISLAND); g.clip();
    for (const [fx, fy, fr] of OSM_FOUNTAINS) for (const [dx, k] of [[0, 1], [B.vent, 0.6]] as const) {
      const r1 = (fr + B.portee) * s, gr = g.createRadialGradient(X(fx + dx), Y(fy), fr * s, X(fx + dx), Y(fy), r1);
      gr.addColorStop(0, `rgba(${B.rgb},${(B.alpha * k).toFixed(3)})`); gr.addColorStop(0.5, `rgba(${B.rgb},${(B.alpha * k * 0.4).toFixed(3)})`); gr.addColorStop(1, `rgba(${B.rgb},0)`);
      g.fillStyle = gr; g.fillRect(X(fx + dx) - r1, Y(fy) - r1, 2 * r1, 2 * r1); }
    g.restore(); }
  // --- coulures et nappes, sur tout ce qui est dallé (dallages, trottoirs, demi-place)
  g.save(); zone([...dalles, PLAZA]); g.clip();
  let sd = 2910; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
  { const N = VECU.nappes; for (let i = 0; i < N.n; i++) { const x = X((r() * 2 - 1) * WORLD.halfW), y = Y((r() * 2 - 1) * WORLD.halfH), rad = (N.rayon[0] + r() * (N.rayon[1] - N.rayon[0])) * s;
      const col = r() < 0.6 ? VECU.rgb : VECU.clair, a = N.alpha * (0.45 + r() * 0.55), gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${col},${a.toFixed(3)})`); gr.addColorStop(0.55, `rgba(${col},${(a * 0.55).toFixed(3)})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }
  { const K = VECU.coulures; for (let i = 0; i < K.n; i++) { const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH, an = (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.6;
      const l = K.long[0] + r() * (K.long[1] - K.long[0]), w = K.large[0] + r() * (K.large[1] - K.large[0]), col = r() < 0.75 ? VECU.rgb : VECU.clair, a = K.alpha * (0.5 + r() * 0.5), c = (r() - 0.5) * l * 0.25;
      for (const [kw, ka] of [[1, 0.5], [0.45, 0.5]] as const) { g.strokeStyle = `rgba(${col},${(a * ka).toFixed(3)})`; g.lineWidth = w * kw * s; g.beginPath();
        g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x + Math.cos(an) * l / 2 - Math.sin(an) * c), Y(y + Math.sin(an) * l / 2 + Math.cos(an) * c), X(x + Math.cos(an) * l), Y(y + Math.sin(an) * l)); g.stroke(); } } }
  g.restore();
  g.restore();
}
