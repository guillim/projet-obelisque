// T1357 : le visage vivant. On lit ce qui part au nuanceur (la fiche de chaque tête sculptée) et on le change en millimètres sur la peau avec les
// expressions commitées : à l'arrêt, le joueur et la joueuse ne sont jamais figés, jamais agités, et rien ne saute quand une humeur ou un geste passe.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { teteDe } from './tete-commitee';
import { GENRE_JOUEUR, type Pose } from '../src/people';
import { ACT_HIT_HEAD } from '../src/personnages/gestes';
import { N_HUMEURS, R_COLERE, R_DOULEUR, R_PEUR, R_SOURIRE, R_SURPRISE, R_TRISTESSE } from '../src/personnages/tete-heros';
import { clinDe, dureeClin, pauseClin, reposer, tirage, type Repos } from '../src/personnages/vivant';
import { E_ANGRY, E_HEART, E_SAD } from '@shared/emote';
import { REAC_RECUL } from '@shared/comportements/reaction-genres';

const TEXELS = 27, GENRES = [['le joueur', 0, 'tete-0', 'heros'], ['la joueuse', 2, 'tete-1', 'gens']] as const, DEBOUT = { x: 0, y: 0, h: 0, phase: 0, speed: 0 };
let bc: Banc, T = 100; const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500);
const maille = (n: string) => bc.S.children.find(o => o.name === n) as THREE.InstancedMesh;
function fiches(groupe: string): Float32Array { const s = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  (maille(groupe + '-1').material as THREE.Material).onBeforeCompile(s as never, null as never); return s.uniforms.uFiches.value.image.data as Float32Array; }
/** Humeurs du haut, humeurs du bas, écarts, paupières, regard (lacet, hauteur), et la rotation de la tête vue du buste (neuf termes). */
const tourne = (f: Float32Array, o: number): number[] => { const m = (k: number, l: number, c: number) => f[o + k + l * 4 + c], r: number[] = []; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) r.push(m(24, 0, a) * m(0, 0, b) + m(24, 1, a) * m(0, 1, b) + m(24, 2, a) * m(0, 2, b)); return r; };
const H = [36, 37, 38, 39, 100, 101], lire = (f: Float32Array, o = 0) => ({ haut: H.map(k => f[o + k]), bas: H.map(k => f[o + (k < 40 ? k + 60 : k + 2)]), ecart: [f[o + 104], f[o + 105]], clin: f[o + 40], lacet: f[o + 41], monte: f[o + 42], os: tourne(f, o) });
type Vue = ReturnType<typeof lire>;
const image = (pas: number, q: Partial<Pose> = {}, d = 1.6): void => { T += pas; bc.P.pose(0, { ...DEBOUT, ...q }, T); cam.position.set(d, 1.6, 0); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld(); bc.P.commit(d, 0, cam); };
/** Le sommet que chaque humeur déplace le plus, en haut (sourcils) ou en bas (bouche) du visage, et son déplacement par humeur (mm). */
function reperes(quoi: 'heros' | 'gens'): { h: number[][][]; b: number[][][] } {
  const t = teteDe(quoi), p = new Uint16Array(t.forme.buffer), y = (i: number) => t.p0[1] + p[i * 8 + 1] * t.ps[1], h: number[][][] = [], b: number[][][] = [];
  const mm = (i: number, k: number) => [0, 1, 2].map(c => t.morphe[(i * 7 + k) * 3 + c] * t.ech * 1000), oeil = t.visages[0].yeux[1];
  for (const [o, filtre] of [[h, (i: number) => y(i) > oeil + 0.012], [b, (i: number) => y(i) < oeil - 0.046]] as const) for (const k of [1, 2, 4, 6]) {
    let qui = -1, m = 0; for (let i = 0; i < t.bouge; i++) if (t.part[i] === 0 && filtre(i)) { const d = Math.hypot(...mm(i, k)); if (d > m) { m = d; qui = i; } }
    o.push([1, 2, 3, 4, 5, 6].map(j => mm(qui, j))); }
  return { h, b };
}
const place = (rep: number[][], poids: number[]): number[] => [0, 1, 2].map(c => poids.reduce((s, w, j) => s + w * rep[j][c], 0));
const ecart = (a: number[], b: number[]): number => Math.hypot(...a.map((v, i) => v - b[i])), angle = (a: number[], b: number[]): number => Math.hypot(...a.map((v, i) => v - b[i])) / Math.SQRT2;
const entrer = (pf: number): void => { bc.P.hide(0); bc.P.look(0, pf, 0x336699, GENRE_JOUEUR); T += 5; for (let i = 0; i < 240; i++) image(1 / 60); };

beforeAll(async () => { bc = await banc(12); await chargerPaquet(bc, false, true, true); }, 60000);

describe.each(GENRES)('%s, à l’arrêt', (_, pf, groupe, quoi) => {
  it('quatre minutes : aucune fenêtre de 2 s figée, ni les sourcils, ni la bouche, ni la tête, ni les yeux', () => {
    entrer(pf); const f = fiches(groupe), R = reperes(quoi), N = 240 * 30, pts: number[][][] = [[], [], []], os: number[][] = [], reg: number[][] = [];
    for (let i = 0; i < N; i++) { image(1 / 30); const v = lire(f); pts[0].push(R.h.flatMap(r => place(r, v.haut))); pts[1].push(R.b.flatMap(r => place(r, v.bas))); os.push(v.os); reg.push([v.lacet, v.monte]); }
    // étendue d'une fenêtre : le plus grand écart à sa première image, d'un des quatre points suivis ; on rend la pire et la médiane
    const pire = (s: number[][], d: (a: number[], b: number[]) => number): number[] => { const l: number[] = []; for (let a = 0; a + 60 < N; a += 6) { let e = 0; for (let k = a + 1; k <= a + 60; k++) e = Math.max(e, d(s[a], s[k])); l.push(e); } l.sort((x, y) => x - y); return [l[0], l[l.length >> 1]]; };
    const parPoint = (a: number[], b: number[]): number => { let m = 0; for (let k = 0; k < a.length; k += 3) m = Math.max(m, Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1], a[k + 2] - b[k + 2])); return m; };
    const [s, sm] = pire(pts[0], parPoint), [b, bm] = pire(pts[1], parPoint), t = pire(os, angle)[0] * 180 / Math.PI, y = pire(reg, ecart)[0] * 180 / Math.PI;
    console.log(`${quoi} : au pire des fenêtres de 2 s, sourcils ${s.toFixed(2)} mm (médiane ${sm.toFixed(2)}), bouche ${b.toFixed(2)} mm (médiane ${bm.toFixed(2)}), tête ${t.toFixed(2)}°, regard ${y.toFixed(2)}°`);
    // seuils sous le pire mesuré (0,25 et 0,32 mm, médianes 1,4 et 2,9 chez le héros) ; une face sans repos donne 0 mm
    expect(s).toBeGreaterThan(0.12); expect(b).toBeGreaterThan(0.12); expect(sm).toBeGreaterThan(0.8); expect(bm).toBeGreaterThan(1.2); expect(t).toBeGreaterThan(1.2); expect(y).toBeGreaterThan(0.55);
  }, 30000);
  it.each([60, 120])('à %i images par seconde, calme : rien ne saute, et le repos reste un repos', hz => {
    entrer(pf); const f = fiches(groupe), R = reperes(quoi); let a: Vue | null = null, peau = 0, tete = 0, somme = 0;
    for (let i = 0; i < 90 * hz; i++) { image(1 / hz + (i % 3 - 1) * 0.002); const v = lire(f);
      if (a) { for (const r of R.h) peau = Math.max(peau, ecart(place(r, v.haut), place(r, a.haut))); for (const r of R.b) peau = Math.max(peau, ecart(place(r, v.bas), place(r, a.bas))); tete = Math.max(tete, angle(v.os, a.os) * 180 / Math.PI); }
      somme = Math.max(somme, v.haut.reduce((p, q) => p + q), v.bas.reduce((p, q) => p + q)); expect(Math.min(...v.haut, ...v.bas)).toBeGreaterThanOrEqual(0); expect(Math.abs(v.lacet)).toBeLessThanOrEqual(0.3201); expect(Math.abs(v.monte)).toBeLessThan(0.14); a = v; }
    console.log(`${quoi}, ${hz} Hz : peau ${peau.toFixed(3)} mm, tête ${tete.toFixed(3)}° par image, poids ${somme.toFixed(2)}`);
    expect(peau).toBeLessThan(60 / hz * 0.75); // la marge couvre le coup d'œil du corps, qui existait avant : 0,92° par image à 60 sans le repos de la tête, 1,01° avec
    expect(tete).toBeLessThan(60 / hz * 1.2); expect(somme).toBeLessThan(0.75);
  }, 30000);
  it.each([60, 120])('à %i images par seconde, une humeur coupée, un coup, un départ et un arrêt : pas de saut, jamais plus d’un visage et un rien', hz => {
    entrer(pf); const f = fiches(groupe); let a: Vue | null = null, saut = 0, somme = 0, decroche = 0; const max = Array(N_HUMEURS).fill(0);
    const film = (s: number, q: (t: number) => Partial<Pose>): void => { for (let i = 0; i < s * hz; i++) { image(1 / hz + (i % 3 - 1) * 0.002, q(i / hz)); const v = lire(f); v.haut.forEach((x, k) => { max[k] = Math.max(max[k], x); });
      if (a) { for (const c of ['haut', 'bas'] as const) v[c].forEach((x, k) => { saut = Math.max(saut, Math.abs(x - a![c][k])); }); decroche = Math.max(decroche, Math.abs(v.lacet - a.lacet)); } somme = Math.max(somme, v.haut.reduce((p, q) => p + q), v.bas.reduce((p, q) => p + q)); a = v; } };
    film(0.35, t => ({ emo: E_HEART, emoT: t })); film(0.4, t => ({ emo: E_ANGRY, emoT: t })); film(0.2, t => ({ act: ACT_HIT_HEAD, actT: t })); film(0.5, () => ({})); film(1, t => ({ emo: E_SAD, emoT: t })); film(1.2, () => ({ speed: 1.4 })); film(0.3, () => ({})); film(0.5, t => ({ reac: REAC_RECUL, reacT: t, reacD: 1.2, reacVers: 0, reacW: 1 })); film(1, () => ({ selfie: 1 })); film(1, () => ({ hug: true })); film(2, () => ({}));
    expect(saut).toBeLessThan(60 / hz * 0.42); expect(somme).toBeLessThan(1.12); expect(decroche).toBeLessThan(60 / hz * 0.25);
    for (const k of [R_SOURIRE, R_SURPRISE, R_PEUR, R_COLERE, R_DOULEUR, R_TRISTESSE]) expect(max[k], `humeur ${k}`).toBeGreaterThan(0.45);
  });
});

// Une couture mal choisie dans cuit.py a déjà écrasé paupières et bouche (T1357) : clignement à 0,4 mm, sourire à 11, et aucun autre essai ne le voyait.
it.each(['heros', 'gens'] as const)('%s : chaque expression livrée déplace vraiment la peau', quoi => {
  const t = teteDe(quoi), max = Array(7).fill(0); for (let i = 0; i < t.bouge; i++) if (!t.part[i]) for (let k = 0; k < 7; k++) max[k] = Math.max(max[k], Math.hypot(...[0, 1, 2].map(c => t.morphe[(i * 7 + k) * 3 + c] * t.ech * 1000)));
  console.log(quoi, max.map(m => m.toFixed(1)).join(' ')); [8, 16, 12, 11, 9, 15, 8].forEach((m, k) => expect(max[k], `expression ${k}`).toBeGreaterThan(m));
});

describe('à plusieurs', () => {
  it('la tête bouge d’elle-même, pour chaque clé : aucune fenêtre de 2 s figée, moins de 9° en lacet, moins d’un demi-degré par image', () => {
    for (const cle of [1, 2, 3, 77, 1e6, 2e9]) { const v: number[][] = []; for (let i = 0; i < 300 * 60; i++) { const r = reposer(cle, 20 + i / 60); v.push([r.teteLacet, r.teteTangage, r.teteRoulis]); }
      let fige = 1, saut = 0; for (let i = 1; i < v.length; i++) saut = Math.max(saut, ecart(v[i], v[i - 1])); for (let a = 0; a + 120 < v.length; a += 20) { let e = 0; for (let k = a; k <= a + 120; k += 4) e = Math.max(e, ecart(v[a], v[k])); fige = Math.min(fige, e); }
      expect(fige * 180 / Math.PI, `clé ${cle}`).toBeGreaterThan(0.15); expect(saut * 180 / Math.PI).toBeLessThan(0.55); expect(Math.max(...v.map(x => Math.abs(x[0]))) * 180 / Math.PI).toBeLessThan(9); }
  });
  it('deux personnes ne sont jamais au même pas, même arrivées ensemble', () => {
    const noms = ['leve', 'coin', 'teteLacet', 'teteRoulis'] as const satisfies readonly (keyof Repos)[], cles = [1, 2, 3, 77, 1e6, 2e9];
    for (const c of noms) for (let i = 0; i < cles.length; i++) for (let j = 0; j < i; j++) { let sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; const N = 3000;
      for (let n = 0; n < N; n++) { const t = 50 + n * 0.1, x = reposer(cles[i], t)[c], y = reposer(cles[j], t)[c]; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; }
      expect(Math.abs((xy - sx * sy / N) / Math.sqrt((xx - sx * sx / N) * (yy - sy * sy / N))), `${c}, clés ${cles[i]} et ${cles[j]}`).toBeLessThan(0.4); }
    // dans le jeu aussi : chaque place tire la sienne
    bc.P.look(1, 0, 0x336699, GENRE_JOUEUR); entrer(0); const f = fiches('tete-0'); let d = 0; for (let i = 0; i < 120; i++) { bc.P.pose(1, { ...DEBOUT, y: 1 }, T + 1 / 60); image(1 / 60); d = Math.max(d, Math.abs(f[41] - f[TEXELS * 4 + 41])); } bc.P.hide(1); expect(d).toBeGreaterThan(0.02);
  });
  it('les clignements varient : 9 à 25 par minute, des doubles et des incomplets, jamais deux intervalles pareils à la suite', () => {
    let t = 0, n = 0, doubles = 0, incomplets = 0, avant = -1; while (t < 600) { const r = tirage(5, 60, n), p = pauseClin(tirage(5, 61, n)); expect(p).not.toBe(avant); avant = p; if (p < 0.5) doubles++; if (clinDe(0.36 * dureeClin(r), r) < 0.9) incomplets++; t += dureeClin(r) + p; n++; }
    expect(n / 10).toBeGreaterThan(9); expect(n / 10).toBeLessThan(25); expect(doubles).toBeGreaterThan(5); expect(incomplets).toBeGreaterThan(5);
  });
  it('dans une presse, la tête du joueur que suit la caméra garde ses brins et ses expressions', () => {
    bc.P.hide(0); T += 5; const autour = (): void => { for (let i = 1; i < 12; i++) bc.P.pose(i, { ...DEBOUT, x: 0.9 + 0.08 * i, y: (i - 6) * 0.35, near: true }, T + 1 / 60); };
    bc.P.look(0, 0, 0x336699, GENRE_JOUEUR); for (let i = 1; i < 12; i++) bc.P.look(i, 2, 0x336699);
    for (let i = 0; i < 90; i++) { autour(); image(1 / 60, { emo: E_HEART, emoT: i / 60 }, 2.6); }
    expect(maille('tete-0-brins-1').count, 'les brins du héros').toBe(1); expect(lire(fiches('tete-0')).haut[R_SOURIRE]).toBeGreaterThan(0.5);
    for (let i = 1; i < 12; i++) bc.P.hide(i);
  });
});
