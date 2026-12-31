// T293 : le sol vécu se lit à la caméra du jeu. La cuisson réelle du sol sur une toile qui relève tracés, remplissages, copies et
// transformations (aucune image) : chemins foulés sur la demi-place, coulures qui suivent la pente, nappes allongées et jamais
// rondes, rongeur posé en dernier sur la toile du sol vécu, bandes de roulement des files montées.
import { describe, expect, it } from 'vitest';

type Toile = { width: number; height: number; getContext(): unknown };
type Trace = { toile: Toile; genre: 'trait' | 'plein' | 'rect' | 'copie'; style: unknown; pts: number[][]; rang: number; source?: Toile; op: string; alpha: number; ech: [number, number]; src?: number[] };
const traces: Trace[] = [];
let rang = 0;
function contexte(toile: Toile): unknown {
  const e: Record<string, unknown> = { globalAlpha: 1, globalCompositeOperation: 'source-over', canvas: toile, fillStyle: '', strokeStyle: '', lineWidth: 1 }; let pts: number[][] = [], ech: [number, number] = [1, 1];
  const pile: [number, number][] = [];
  const donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  const note = (genre: Trace['genre'], style: unknown, plus: Partial<Trace> = {}) => traces.push({ toile, genre, style, pts: pts.slice(), rang: rang++, op: String(e.globalCompositeOperation), alpha: e.globalAlpha as number, ech: [ech[0], ech[1]], ...plus });
  const m: Record<string, unknown> = {
    beginPath: () => { pts = []; }, moveTo: (x: number, y: number) => pts.push([x, y]), lineTo: (x: number, y: number) => pts.push([x, y]),
    quadraticCurveTo: (_a: number, _b: number, x: number, y: number) => pts.push([x, y]),
    rect: (x: number, y: number, w: number, h: number) => pts.push([x, y], [x + w, y], [x + w, y + h], [x, y + h]),
    save: () => pile.push([ech[0], ech[1]]), restore: () => { ech = pile.pop() ?? [1, 1]; }, scale: (x: number, y: number) => { ech = [ech[0] * x, ech[1] * y]; },
    fill: () => note('plein', e.fillStyle), stroke: () => note('trait', e.strokeStyle), fillRect: () => note('rect', e.fillStyle),
    drawImage: (source: Toile, ...a: number[]) => note('copie', 'copie', { source, src: a }),
    putImageData: (im: { data: Uint8ClampedArray }) => { (toile as unknown as { pixels: Uint8ClampedArray }).pixels = im.data; },
    getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h),
    createRadialGradient: (...a: number[]) => ({ rond: a, addColorStop() { /* rien */ } }), createLinearGradient: () => ({ addColorStop() { /* rien */ } }),
    measureText: () => ({ width: 10 }),
  };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } });
}
(globalThis as Record<string, unknown>).document = { createElement: () => { let c: unknown; const toile: Toile = { width: 0, height: 0, getContext: () => c ??= contexte(toile) }; return toile; } };
(globalThis as Record<string, unknown>).Path2D = class { constructor() { return new Proxy(this, { get: () => () => undefined }); } };

const { groundTextures, ROULEMENT, FILES_PALAIS } = await import('../src/decor/sol-texture');
const { VECU, CHEMINS, pente, tirerNappes, tirerCoulures } = await import('../src/decor/sol-vecu');
const { CALEPIN } = await import('../src/decor/calepinage');
const { LANES, WORLD, surfaceAt } = await import('@shared/world');
const { OSM_FOUNTAINS } = await import('@shared/map-data');

groundTextures(2048);
// la toile du sol vécu est celle que ronge une copie en « destination-out » ; la couleur, celle qui la reçoit
const toileVecu = traces.find(t => t.genre === 'copie' && t.op === 'destination-out')!.toile;
const couleur = traces.find(t => t.genre === 'copie' && t.source === toileVecu)!.toile;
const vecu = traces.filter(t => t.toile === toileVecu);
const alpha = (st: unknown) => +String(st).match(/,([\d.]+)\)$/)![1];

describe('T293 : le sol vécu dans la cuisson réelle', () => {
  it('des chemins foulés sombres sur la demi-place, qui n\'en avait aucun', () => {
    const foulee = vecu.filter(t => t.genre === 'trait' && String(t.style).startsWith(`rgba(${VECU.gris},`));
    expect(foulee).toHaveLength((VECU.niveaux - 1) * VECU.foulee.length);
    const [r, v, b] = VECU.gris.split(',').map(Number); expect(Math.max(r, v, b)).toBeLessThan(110);
    // chemins de la demi-place : ceux dont plus de neuf dixièmes de la longueur sont sur son dallage
    const part = (ch: readonly (readonly [number, number])[]) => { let n = 0, sur = 0; for (let i = 0; i + 1 < ch.length; i++) for (let t = 0; t < 1; t += 0.05) { n++; if (surfaceAt(ch[i][0] + (ch[i + 1][0] - ch[i][0]) * t, ch[i][1] + (ch[i + 1][1] - ch[i][1]) * t) === 'plaza') sur++; } return sur / n; };
    const place = CHEMINS.filter(ch => part(ch) > 0.9);
    expect(place.length).toBeGreaterThanOrEqual(5);
    // au moins un chemin de la demi-place court du nord au sud sur plus de 150 m, et un autre d'ouest en est sur plus de 60 m
    expect(place.some(ch => Math.abs(ch[ch.length - 1][1] - ch[0][1]) > 150)).toBe(true); expect(place.some(ch => Math.abs(ch[ch.length - 1][0] - ch[0][0]) > 60 && Math.abs(ch[ch.length - 1][1] - ch[0][1]) < 10)).toBe(true);
  });
  it('les nappes sont des ellipses allongées, jamais des ronds', () => {
    const N = tirerNappes(); expect(N).toHaveLength(VECU.nappes.n); expect(tirerNappes()).toEqual(N);
    for (const n of N) { expect(n.k).toBeLessThanOrEqual(0.5); expect(n.k).toBeGreaterThanOrEqual(0.2); expect(n.rad * 2).toBeGreaterThanOrEqual(8);
      // couchée le long d'un axe du calepinage, à 0,4 rad près
      expect(Math.min(Math.abs(n.an), Math.abs(n.an - Math.PI / 2))).toBeLessThanOrEqual(0.4 + 1e-9); }
    expect(N.filter(n => n.col === VECU.rgb).length).toBeGreaterThan(N.length * 0.4); expect(N.filter(n => n.col === VECU.clair).length).toBeGreaterThan(N.length * 0.3);
    // dans la cuisson : chaque dégradé rond de la toile du sol vécu, hors les auréoles des deux bassins, est posé écrasé
    const ronds = vecu.filter(t => t.genre === 'rect' && (t.style as { rond?: number[] })?.rond), ecrases = ronds.filter(t => Math.abs(t.ech[1] / t.ech[0]) <= 0.5);
    expect(ecrases).toHaveLength(VECU.nappes.n); expect(ronds.length - ecrases.length).toBe(OSM_FOUNTAINS.length * 2);
  });
  it('les coulures sont longues, fines, et suivent la pente : du terre-plein vers son bord, de la demi-place vers le fil d\'eau', () => {
    const K = tirerCoulures(); expect(K).toHaveLength(VECU.coulures.n); expect(tirerCoulures()).toEqual(K);
    let ile = 0, place = 0;
    for (const k of K) { expect(k.l / k.w).toBeGreaterThan(3.5); expect(k.l).toBeGreaterThanOrEqual(6);
      const s = surfaceAt(k.x, k.y), dx = Math.cos(k.an), dy = Math.sin(k.an);
      if (s === 'island') { ile++; const c = [[0, 0], ...OSM_FOUNTAINS].map(([x, y]) => [x, y, Math.hypot(k.x - x, k.y - y)]).sort((a, b) => a[2] - b[2])[0];
        expect((dx * (k.x - c[0]) + dy * (k.y - c[1])) / c[2], `coulure (${k.x.toFixed(1)}, ${k.y.toFixed(1)})`).toBeGreaterThan(Math.cos(0.26)); }
      else if (s === 'plaza' && k.x > 16 && Math.abs(k.x - CALEPIN.fil.x) > 0.5) { place++; expect(dx * Math.sign(CALEPIN.fil.x - k.x)).toBeGreaterThan(Math.cos(0.26)); } }
    expect(ile).toBeGreaterThan(8); expect(place).toBeGreaterThan(60);
    // la pente elle-même : continue hors du tirage, et sans tirage sur le terre-plein et la demi-place
    expect(pente(10, -40, 0.1)).toBe(pente(10, -40, 0.9)); expect(pente(25, 10, 0.1)).toBe(0); expect(pente(60, 10, 0.9)).toBe(Math.PI);
    expect(pente(-60, 100, 0.1)).toBe(0); expect(pente(-60, 100, 0.9)).toBe(Math.PI / 2);
    // dans la cuisson : trois traits par coulure, de la même tête, de plus en plus courts
    const traits = vecu.filter(t => t.genre === 'trait' && t.pts.length === 2); expect(traits).toHaveLength(VECU.coulures.n * VECU.coulures.pile.length);
    for (let i = 0; i + 2 < traits.length; i += 3) { const L = traits.slice(i, i + 3).map(t => Math.hypot(t.pts[1][0] - t.pts[0][0], t.pts[1][1] - t.pts[0][1]));
      expect(traits[i + 1].pts[0]).toEqual(traits[i].pts[0]); expect(L[1]).toBeLessThan(L[0]); expect(L[2]).toBeLessThan(L[1]); }
  });
  it('le rongeur passe en dernier sur la toile du sol vécu, et retire sans jamais tout retirer', () => {
    const copies = vecu.filter(t => t.genre === 'copie'), dernier = Math.max(...vecu.filter(t => t.op === 'source-over').map(t => t.rang));
    expect(copies).toHaveLength(VECU.rongeur.length);
    const grain = copies[0].source!, pose = traces.find(t => t.toile === couleur && t.source === toileVecu)!;
    for (const [i, c] of copies.entries()) { expect(c.op).toBe('destination-out'); expect(c.alpha).toBe(VECU.rongeur[i][1]); expect(c.source).toBe(grain); expect(c.rang).toBeGreaterThan(dernier); expect(c.rang).toBeLessThan(pose.rang); }
    // la toile du sol vécu est posée sur la couleur en composition ordinaire : le rongeur ne perce pas le sol
    expect(pose.op).toBe('source-over'); expect(pose.alpha).toBe(1);
    // maille du bruit : la toile de grain couvre la place à la première maille ; la seconde copie n'en lit qu'un morceau, agrandi d'autant
    expect(grain.width).toBe(Math.round(WORLD.halfW * 2 / VECU.rongeur[0][0])); expect(copies[1].src![2] / grain.width).toBeCloseTo(VECU.rongeur[0][0] / VECU.rongeur[1][0], 6);
    expect(copies[1].src![0] + copies[1].src![2]).toBeLessThanOrEqual(grain.width); expect(copies[1].src![1] + copies[1].src![3]).toBeLessThanOrEqual(grain.height);
    // le bruit lui-même : des plages pleines et des plages vides (contrasté), ni tout l'un ni tout l'autre
    const px = (grain as unknown as { pixels: Uint8ClampedArray }).pixels, a = Array.from({ length: px.length / 4 }, (_, i) => px[i * 4 + 3]);
    const vides = a.filter(v => v === 0).length / a.length, pleins = a.filter(v => v === 255).length / a.length;
    expect(Math.abs(vides - VECU.net)).toBeLessThan(0.03); expect(Math.abs(pleins - VECU.net)).toBeLessThan(0.03); expect(VECU.net).toBeGreaterThanOrEqual(0.25);
    // la petite maille fait des plages (elle retire presque tout où elle est pleine), la grande module sans vider
    expect(VECU.rongeur[0][1]).toBeGreaterThan(0.8); expect(VECU.rongeur[1][1]).toBeLessThan(0.8); expect(VECU.rongeur[0][0]).toBeGreaterThanOrEqual(2); expect(VECU.rongeur[1][0]).toBeGreaterThan(3 * VECU.rongeur[0][0]);
  });
  it('le voile clair est glissé dessous, après le rongeur, sur la toile du sol vécu seulement', () => {
    const voiles = traces.filter(t => t.genre === 'plein' && t.style === `rgba(${VECU.clair},${VECU.voile})`), ronge = Math.max(...vecu.filter(t => t.genre === 'copie').map(t => t.rang));
    expect(voiles).toHaveLength(1); expect(voiles[0].toile).toBe(toileVecu); expect(voiles[0].op).toBe('destination-over'); expect(voiles[0].alpha).toBe(1); expect(voiles[0].rang).toBeGreaterThan(ronge);
    expect(vecu[vecu.length - 1]).toBe(voiles[0]); expect(VECU.voile).toBeLessThanOrEqual(0.2);
    // rien d'autre sur cette toile n'est peint dessous ni en gomme, hors les deux copies du rongeur
    expect(vecu.filter(t => t.op !== 'source-over')).toHaveLength(VECU.rongeur.length + 1);
  });
  it('le fil d\'eau central de la demi-place est encrassé de part et d\'autre, par tronçons', () => {
    const X0 = Math.min(...vecu.filter(t => t.genre === 'trait').flatMap(t => t.pts.map(p => p[0]))), fil = vecu.filter(t => t.genre === 'trait' && String(t.style).startsWith(`rgba(${VECU.rgb},`) && t.pts.length > 4 && new Set(t.pts.map(p => p[0].toFixed(3))).size === 1);
    expect(X0).toBeGreaterThanOrEqual(0); expect(fil).toHaveLength((VECU.niveaux - 1) * VECU.fil.length);
    // une seule abscisse, celle du fil (toile du sol vécu : largeur ÷ largeur de la place)
    for (const t of fil) expect(t.pts[0][0] / toileVecu.width * WORLD.halfW * 2 - WORLD.halfW).toBeCloseTo(CALEPIN.fil.x, 1);
  });
  it('files de circulation : bandes de roulement pâles et film gras par tronçons, plus marqués au plus fort que ceux de T81', () => {
    const de = (rgb: string) => traces.filter(t => t.toile === couleur && t.genre === 'trait' && String(t.style).startsWith(`rgba(${rgb},`) && t.pts.length > 100);
    const poli = de('240,236,226'), gras = de('32,26,20'), N = VECU.niveaux - 1;
    // deux bandes et un film, chacun en `niveaux − 1` traits d'opacités croissantes, le plus fort à la valeur de `ROULEMENT`
    expect(poli).toHaveLength(2 * N); expect(gras).toHaveLength(N);
    expect(Math.max(...poli.map(t => alpha(t.style)))).toBeCloseTo(ROULEMENT.poli[1], 3); expect(Math.max(...gras.map(t => alpha(t.style)))).toBeCloseTo(ROULEMENT.gras[1], 3);
    expect(new Set(poli.map(t => alpha(t.style))).size).toBe(N); expect(Math.min(...poli.map(t => alpha(t.style)))).toBeCloseTo(ROULEMENT.poli[1] / N, 3);
    // T81 posait 0,10 et 0,07 d'un bout à l'autre : le niveau moyen (2 sur 3) les dépasse, le plus fort reste sous 35 %
    expect(ROULEMENT.poli[1] * 2 / N).toBeGreaterThan(0.10 * 1.5); expect(ROULEMENT.gras[1] * 2 / N).toBeGreaterThan(0.07 * 1.5); expect(ROULEMENT.poli[1]).toBeLessThan(0.35); expect(ROULEMENT.gras[1]).toBeLessThan(0.35);
    // le film gras tient entre les deux bandes (0,8 m de part et d'autre de l'axe)
    expect(ROULEMENT.gras[0] / 2 + ROULEMENT.poli[0] / 2).toBeLessThanOrEqual(0.8 + 1e-9);
    // devant le palais est, où aucune file ne passe : trois anciennes files sur la chaussée pavée, bandes comprises, et leurs traits
    // dans la cuisson (un point d'une bande polie à plus de 20 m à l'est de l'axe et au nord de y = 140 ; les files du jeu n'y vont pas)
    expect(FILES_PALAIS).toHaveLength(3);
    for (const f of FILES_PALAIS) for (let i = 0; i + 1 < f.length; i++) for (let t = 0; t <= 1; t += 0.1) for (const dy of [-1.2, 0, 1.2]) expect(surfaceAt(f[i][0] + (f[i + 1][0] - f[i][0]) * t, f[i][1] + (f[i + 1][1] - f[i][1]) * t + dy)).toBe('road');
    // dans la cuisson : les files du jeu ne vont pas à l'est de x = 5,8 (bande comprise) et courent de y = −302 à 302 ; avec les anciennes
    // files, l'étendue en x des traits passe de 0,40 à 0,56 fois leur étendue en y (rapport d'étendues : aucune hypothèse sur la toile)
    const etendue = (ts: Trace[]) => { const P = ts.flatMap(t => t.pts), xs = P.map(p => p[0]), ys = P.map(p => p[1]); return (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys)); };
    expect(etendue(poli)).toBeGreaterThan(0.5); expect(etendue(gras)).toBeGreaterThan(0.5); expect(etendue(poli)).toBeLessThan(0.6);
    // T1022 (B611) : les anciennes files ne sont jamais au niveau le plus fort, qui ne garde que l'étendue des files du jeu
    for (const ts of [poli, gras]) { const fort = Math.max(...ts.map(t => alpha(t.style))); expect(etendue(ts.filter(t => alpha(t.style) === fort))).toBeLessThan(0.45); }
    expect(LANES.every(l => Array.from(l.x).every((x, k) => !(x > 20 && l.y[k] > 140 && l.y[k] < 340)))).toBe(true);
    // par tronçons : chaque trait est fait de plusieurs morceaux (des sauts de plus de 3 m entre deux points qui se suivent)
    for (const t of [...poli, ...gras]) expect(t.pts.slice(1).filter((p, i) => Math.hypot(p[0] - t.pts[i][0], p[1] - t.pts[i][1]) > 3 * couleur.width / (WORLD.halfW * 2)).length).toBeGreaterThan(5);
  });
});
