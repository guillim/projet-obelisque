// T1315 : les roues avant des engins tournent avec le guidon (src/guidon.ts) : du bon côté, l'arrière immobile, droites à l'arrêt posé,
// les mains sur les poignées, rien qui traverse le cadre en butée, et sans saut à 120 images par seconde.
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { makeBody } from '../../shared/peds';
import { makeWalker } from '../../shared/walker';
import { DR_MOTO, DEUX_ROUES } from '../../shared/deux-roues';
import { makeProps, PK } from '../../shared/world';
import { GENRES } from '../../shared/montures';
import { M_RIEN, M_ROULE } from '../../shared/trottinette';
import { B } from '../src/personnages/squelette';
import { SELLES } from '../src/personnages/selle';
import { GUIDON, POIGNET } from '../src/personnages/trottinette';
import { angleGuidon, avecGuidon, braque, DIRECTIONS, guidon, menerGuidon, montrerGuidons } from '../src/guidon';
import { DESSINS } from '../src/jeu/montures-geo';
import { buildTrottinettes, GLSL_GUIDON, scooterGeo, trottGeo } from '../src/jeu/trottinettes';
import { batirDeuxRoues, gabarits } from '../src/decor/deux-roues';

const M = vi.hoisted(() => ({ allCarStates: [], ai: [], crowd: {}, DT: 1 / 60, PED_N: 0, peds: [] as unknown[], shown: () => true, specPos: [], walker: null as unknown, meBody: null as unknown, world: { props: [] } }));
const H = vi.hoisted(() => ({ remotes: [] as Record<string, number>[], ms: 1000 }));
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => M);
vi.mock('../src/jeu/etat', () => ({ setShake: rien, shake: 0, get nowMs() { return H.ms; } }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return H.remotes; } }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot' }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/foule', () => ({ specSkip: () => true, gensAutour: () => 0, promote: () => -1 }));
vi.mock('../src/jeu/plaquage', () => ({ knockKey: rien }));
vi.mock('../src/jeu/siege', () => ({ jeSuisAssis: () => false }));
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => false }));
vi.mock('../src/audio', () => ({ thud: rien }));
vi.mock('../src/net', () => ({ net: { online: false } }));
vi.mock('@shared/concert', async o => ({ ...await o<object>(), nearCrowd: () => false }));

const NOMS = ['trottinette', 'vélo', 'rosalie', 'moto-cross', 'quad', 'scooter', 'moto'];
/** Tous les genres du jeu : un genre ajouté à GENRES passe par chaque essai, et y échoue tant qu'il n'a ni axe, ni dessin, ni tolérance. */
const GENRE = GENRES.map((_, i) => i);
/** Écart toléré entre main et poignée en butée (m), par genre ; mesuré, pire des dix corps : 6,8 cm, 0, 0, 0,5, 0, 9,1 et 9,1. */
const MAINS = [0.072, 0.005, 0.005, 0.01, 0.005, 0.095, 0.095];
type S = { p: THREE.Vector3; x: number[] };
/** Ce que fait le programme de la carte graphique (GLSL_GUIDON) à un sommet, à l'angle `a`. */
const tourne = (v: S, a: number): THREE.Vector3 => {
  const p = v.p.clone(), [x, z, t, w] = v.x; if (!w) return p;
  const o = new THREE.Vector3(x, 0, z); return p.sub(o).applyAxisAngle(new THREE.Vector3(-Math.sin(t), Math.cos(t), 0), a * w).add(o);
};
/** Triangles d'un engin : sommets et axes. */
function triangles(genre: number): S[][] {
  const r: S[][] = [];
  if (genre === 6) {
    const g = gabarits()[DR_MOTO][0], D = DIRECTIONS[6];
    for (let i = 0; i < g.idx.length; i += 3) r.push([0, 1, 2].map(q => { const j = g.idx[i + q]; return { p: new THREE.Vector3().fromArray(g.pos, j * 3), x: j < g.nAv ? [D.x, 0, D.pente, 1] : [0, 0, 0, 0] }; }));
    return r;
  }
  let g = genre === 0 ? trottGeo() : genre === 5 ? scooterGeo() : DESSINS[genre]!.geo(); if (g.index) g = g.toNonIndexed();
  const P = g.getAttribute('position'), X = g.getAttribute('aAxe');
  for (let i = 0; i < P.count; i += 3) r.push([0, 1, 2].map(q => ({ p: new THREE.Vector3().fromBufferAttribute(P, i + q), x: [0, 1, 2, 3].map(c => X.getComponent(i + q, c)) })));
  return r;
}
/** Milieux des traversées entre ce qui tourne et ce qui ne tourne pas. */
function traversees(T: S[][], a: number): THREE.Vector3[] {
  const poser = (t: S[]) => { const p = t.map(v => tourne(v, a)); return { p, b: new THREE.Box3().setFromPoints(p) }; }, mob = T.filter(t => t[0].x[3]).map(poser), fixe = T.filter(t => !t[0].x[3]).map(poser);
  const r: THREE.Vector3[] = [], ray = new THREE.Ray(), h = new THREE.Vector3();
  for (const [A, C] of [[mob, fixe], [fixe, mob]]) for (const m of A) for (const f of C) if (m.b.intersectsBox(f.b)) for (let e = 0; e < 3; e++) {
    const p = m.p[e], q = m.p[(e + 1) % 3], L = p.distanceTo(q); if (L < 1e-6) continue;
    ray.origin.copy(p); ray.direction.subVectors(q, p).divideScalar(L);
    if (ray.intersectTriangle(f.p[0], f.p[1], f.p[2], false, h) && h.distanceTo(p) < L) r.push(h.clone());
  }
  return r;
}

it('chaque genre du jeu a son axe, son nom et sa tolérance', () => { for (const l of [DIRECTIONS, NOMS, MAINS, SELLES]) expect(l.length).toBe(GENRES.length); });
it.each(GENRE)('genre %i : l’avant tourne à gauche d’un angle positif, l’arrière ne bouge pas', genre => {
  const T = triangles(genre).flat(), D = DIRECTIONS[genre], bas = T.filter(v => v.p.x > 0.2 && v.p.y < 0.3 && v.x[3] > 0), tete = Math.max(...bas.map(v => v.p.x));
  // le nez de chaque roue avant : à gauche (z négatif), et de l'angle demandé
  const nez = bas.filter(v => v.p.x > tete - 0.05); expect(nez.length).toBeGreaterThan(1);
  for (const v of nez) { expect(tourne(v, D.max).z - v.p.z).toBeLessThan(-0.01); expect(tourne(v, -D.max).z - v.p.z).toBeGreaterThan(0.01); }
  // les roues arrière et tout ce qui est derrière la selle : jamais
  const derriere = T.filter(v => v.p.x < -0.25); expect(derriere.length).toBeGreaterThan(20); expect(derriere.every(v => v.x[3] === 0)).toBe(true);
  // ce qu'on tient tourne aussi
  const mz = genre ? SELLES[genre]!.mains : [GUIDON.x, GUIDON.y, GUIDON.z], cote = genre === 2 ? -0.33 : 0, main = new THREE.Vector3(mz[0], mz[1], cote + mz[2]);
  const prise = T.filter(v => v.x[3] > 0 && v.p.distanceTo(main) < 0.12); expect(prise.length, NOMS[genre]).toBeGreaterThan(2);
  // et la main la suit : même rotation que le maillage
  for (const v of prise) { const a = tourne(v, D.max), b = v.p.clone(); avecGuidon(b, genre, D.max, cote); expect(a.distanceTo(b), NOMS[genre]).toBeLessThan(1e-6); }
});
it.each(GENRE)('genre %i : en butée, rien ne traverse le cadre à plus de 7 cm de ce qui le traversait tout droit', genre => {
  const T = triangles(genre), D = DIRECTIONS[genre], droit = traversees(T, 0), neufs = (l: S[][], a: number) => traversees(l, a).filter(p => !droit.some(q => q.distanceTo(p) < 0.07)).map(p => p.toArray().map(v => +v.toFixed(2)));
  for (const a of [-D.max, D.max]) expect(neufs(T, a)).toEqual([]);
  // témoin : une plaque fixe plantée là où le nez de la roue arrive en butée est vue, pour chaque genre
  const nez = T.flat().filter(v => v.x[3] > 0 && v.p.y < 0.3).reduce((m, v) => (v.p.x > m.p.x ? v : m));
  for (const a of [-D.max, D.max]) {
    const n = tourne(nez, a), plaque = [[-0.04, -0.03, 0], [0.04, -0.03, 0], [0, 0.05, 0]].map(([x, y, z]) => ({ p: new THREE.Vector3(n.x + x, n.y + y, n.z + z), x: [0, 0, 0, 0] }));
    expect(neufs([...T, plaque], a).length, `plaque à ${a}`).toBeGreaterThan(0);
  }
});
it('le matériau lit l’axe et l’angle de l’instance', () => {
  const sc = new THREE.Scene(); buildTrottinettes(sc); const im = sc.getObjectByName('monture-1') as THREE.InstancedMesh, sh = { vertexShader: THREE.ShaderLib.standard.vertexShader } as THREE.WebGLProgramParametersWithUniforms;
  (im.material as THREE.Material).onBeforeCompile(sh, null as never);
  for (const s of Object.values(GLSL_GUIDON)) expect(sh.vertexShader).toContain(s);
  for (let k = 0; k < 6; k++) { const g = (sc.getObjectByName(`monture-${k}`) as THREE.Mesh).geometry; expect(g.getAttribute('aAxe').count).toBe(g.getAttribute('position').count); expect(g.getAttribute('aBraq')).toBeInstanceOf(THREE.InstancedBufferAttribute); }
});

// --- Dans le jeu ---
let J: typeof import('../src/jeu/trottinette'), b: Banc;
type Corps = ReturnType<typeof makeBody>;
let moi: Corps;
const O = { x: 30, y: -30 };
beforeAll(async () => { M.meBody = makeBody(makeWalker(0, 0, 0)); M.walker = (M.meBody as Corps).st; J = await import('../src/jeu/trottinette'); b = await banc(2); });
beforeEach(async () => {
  const { chezElle, rendre } = await import('../../shared/trottinette');
  if (J.maTrott.e) J.pasMaTrott(0, 0, true);
  H.remotes = []; J.distantes.clear(); for (const t of J.trotts) rendre(t, chezElle(t));
  for (let i = 0; i < 300; i++) { H.ms += 16; montrerGuidons(H.ms); }
  moi = makeBody(makeWalker(O.x, O.y, 0)); M.meBody = moi; M.walker = moi.st;
});
const image = (mx: number, my: number) => { H.ms += 1000 / 60; J.pasMaTrott(mx, my, false); J.pasTrotts(moi.st); montrerGuidons(H.ms); };
async function monter(genre: number): Promise<number> {
  const { rendre } = await import('../../shared/trottinette'), k = J.trotts.findIndex(t => t.genre === genre);
  for (const t of J.trotts) if (!t.prise && Math.hypot(t.x - O.x, t.y - O.y) < 8) rendre(t, { x: O.x + 60, y: O.y, h: 0 });
  rendre(J.trotts[k], { x: O.x + 1, y: O.y, h: 0 }); expect(J.boutonTrott()).toBe(true); for (let i = 0; i < 90; i++) image(0, 0);
  expect(J.maTrott.e).toBe(M_ROULE); return k;
}
/** Plus grand pas de l'angle en une image de 1/60 s, d'un guidon qu'on lâche en butée (rad). */
const SAUT = 0.022;
const ICI = (k: number) => angleGuidon(J.trotts[k].genre, k, NaN, NaN);
it.each(GENRE)('genre %i, le mien : il braque du côté où je tourne, se redresse en ligne droite, et posé il est droit', async genre => {
  const k = await monter(genre); expect(ICI(k)).toBe(0);
  for (const sg of [1, -1]) {
    // le manche tourne avec le cap : un virage qui dure
    for (let i = 0; i < 60; i++) image(Math.cos(moi.st.h + sg * 0.8), Math.sin(moi.st.h + sg * 0.8));
    expect(ICI(k) * sg, `virage ${sg}`).toBeGreaterThan(0.12); expect(Math.abs(ICI(k))).toBeLessThanOrEqual(DIRECTIONS[genre].max);
    const q = {} as Parameters<typeof J.poseMaTrott>[0]; J.poseMaTrott(q); expect(q.trottBraq).toBe(ICI(k));
    const h = moi.st.h; for (let i = 0; i < 60; i++) image(Math.cos(h), Math.sin(h)); expect(Math.abs(ICI(k))).toBeLessThan(0.02);
  }
  // descendu en plein virage : il revient droit sans saut
  for (let i = 0; i < 40; i++) image(Math.cos(moi.st.h + 0.8), Math.sin(moi.st.h + 0.8));
  let a = ICI(k), saut = 0; J.boutonTrott(); for (let i = 0; i < 240; i++) { image(0, 0); saut = Math.max(saut, Math.abs(ICI(k) - a)); a = ICI(k); }
  expect(J.maTrott.e).toBe(M_RIEN); expect(a).toBe(0); expect(saut).toBeLessThan(0.05);
});
it('le maillage reçoit l’angle de celui qu’on roule, 0 pour ceux qui sont posés', async () => {
  const k = await monter(1), sc = new THREE.Scene(), w = buildTrottinettes(sc), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  for (let i = 0; i < 60; i++) image(Math.cos(moi.st.h + 0.8), Math.sin(moi.st.h + 0.8));
  cam.position.set(moi.st.x - 8, 2, -moi.st.y); cam.lookAt(moi.st.x, 1, -moi.st.y); cam.updateMatrixWorld(); w.debut(cam);
  w.poser(1, k + 1, moi.st.x, moi.st.y + 1, 0, 0, 0); w.poser(1, k, moi.st.x, moi.st.y, 0, 0, 0); w.fin();
  const a = (sc.getObjectByName('monture-1') as THREE.Mesh).geometry.getAttribute('aBraq'); expect(a.getX(0)).toBe(0); expect(a.getX(1)).toBeGreaterThan(0.12);
});/** Un autre joueur qui roule à 4 m/s : sur l'engin d'ici qu'il prend (`connu`), ou sur un engin que rien ne représente ici (rang -1). */
async function autre(genre: number, connu: boolean) {
  const { rendre } = await import('../../shared/trottinette'), k0 = J.trotts.findIndex(t => t.genre === genre), x = O.x + 200, y = O.y + 300; expect(k0).toBeGreaterThanOrEqual(0);
  if (connu) rendre(J.trotts[k0], { x: x + 0.5, y, h: 0 });
  const r = { id: 7, m: 0, x, y, h: 0, fy: GENRES[genre].fy, tilt: 0, z: 0, v: 0 }; H.remotes = [r];
  const rouler = (w: number, n: number) => { for (let i = 0; i < n; i++) { r.h += w / 60; r.x += Math.cos(r.h) * 4 / 60; r.y += Math.sin(r.h) * 4 / 60; image(0, 0); } };
  rouler(0, 30); const e = J.distantes.get(7)!; expect(e.k).toBe(connu ? k0 : -1); return { r, e, k0, rouler };
}
const RANGS = GENRE.flatMap(g => [[g, 'inconnu'], [g, 'connu']] as const);
it.each(RANGS)('genre %i, un autre joueur, rang %s : son guidon se déduit de son cap, des deux côtés, et se redresse', async (genre, rang) => {
  // rang inconnu : il est dessiné au rang 0 et reconnu à sa place exacte
  const { e, k0, rouler } = await autre(genre, rang === 'connu'), lu = () => (rang === 'connu' ? ICI(k0) : angleGuidon(genre, 0, e.x, e.y));
  expect(Math.abs(lu())).toBeLessThan(1e-3); rouler(1, 60); expect(lu()).toBeGreaterThan(0.12); rouler(-1, 90); expect(lu()).toBeLessThan(-0.12); rouler(0, 90); expect(Math.abs(lu())).toBeLessThan(0.01);
});
it.each(RANGS)('genre %i, un autre joueur descend en plein virage, rang %s : engin et mains se redressent sans saut', async (genre, rang) => {
  const { r, e, rouler } = await autre(genre, rang === 'connu'); rouler(1, 60);
  const pose = () => { const q = {} as Parameters<typeof J.poseTrottDe>[1]; J.poseTrottDe(7, q); return q; }, avant = pose().trottBraq!; expect(avant).toBeGreaterThan(0.12);
  // à pied : l'engin est posé ici, au rang qu'il avait ou à celui qu'il emprunte
  r.fy = 0; let a = avant, sautEngin = 0, sautMains = 0, b = avant, vues = 0;
  for (let i = 0; i < 180; i++) {
    image(0, 0); expect(e.k).toBeGreaterThanOrEqual(0); const n = ICI(e.k); sautEngin = Math.max(sautEngin, Math.abs(n - a)); a = n;
    const q = pose(); if (q.trott) { vues++; sautMains = Math.max(sautMains, Math.abs(q.trottBraq! - b)); b = q.trottBraq!; }
  }
  expect(vues).toBeGreaterThan(15); expect(a).toBe(0); expect(Math.max(sautEngin, sautMains), `parti de ${avant}`).toBeLessThan(SAUT);
});
it('un rang qui change : le même engin s’il était ou devient inconnu, un autre engin part droit', () => {
  const mener = (g: ReturnType<typeof guidon>, k: number, genre = 1) => { H.ms += 1000 / 60; menerGuidon(g, genre, k, -1, 0, 0, g.h + 0.03, 3, true, H.ms, 1 / 60); montrerGuidons(H.ms); };
  for (const [de, a, genre, garde] of [[-1, 601, 1, true], [601, -1, 1, true], [601, 602, 1, false], [-1, 601, 3, false]] as const) {
    H.ms += 10000; const g = guidon(); for (let n = 0; n < 60; n++) mener(g, de); const x = g.a; expect(x).toBeGreaterThan(0.3); mener(g, a, genre);
    if (garde) { expect(Math.abs(g.a - x)).toBeLessThan(SAUT); expect(angleGuidon(1, a < 0 ? 0 : a, 0, 0)).toBe(g.a); } else expect(g.a).toBeLessThan(0.05);
  }
});
it('un scooter et une moto de la place, qu’on roule : l’avant tourné, l’arrière où il était ; posé, tout droit', () => {
  const props = makeProps(), base = props.findIndex(p => p.kind === PK.DEUX_ROUES), G = gabarits(), r = batirDeuxRoues(props, () => 0), p = r.pres.geometry.attributes.position.array;
  for (const i of [0, DEUX_ROUES.findIndex(d => d.modele === DR_MOTO)]) {
    const m = G[DEUX_ROUES[i].modele][0], o = DEUX_ROUES.slice(0, i).reduce((n, d) => n + G[d.modele][0].n, 0) * 3, lire = () => p.slice(o, o + m.n * 3), genre = DEUX_ROUES[i].modele === DR_MOTO ? 6 : 5;
    props[base + i].pris = true; r.placer(i, 3, 5, 0, 0); const droit = lire(), g = guidon();
    for (let n = 0; n < 60; n++) { H.ms += 16; menerGuidon(g, genre, 90 + i, i, 3, 5, n * 0.03, 3, true, H.ms, 1 / 60); montrerGuidons(H.ms); }
    r.placer(i, 3, 5, 0, 0); const vire = lire(); let nez = 0, devant = 0;
    for (let j = 0; j < m.n * 3; j += 3) { if (j >= m.nAv * 3) { expect(Math.hypot(vire[j] - droit[j], vire[j + 1] - droit[j + 1], vire[j + 2] - droit[j + 2])).toBe(0); } else if (m.pos[j + 1] < 0.35 && m.pos[j] > nez) { nez = m.pos[j]; devant = vire[j + 2] - droit[j + 2]; } }
    expect(devant).toBeLessThan(-0.03);
    for (let n = 0; n < 300; n++) { H.ms += 16; montrerGuidons(H.ms); } r.placer(i, 3, 5, 0, 0); expect(lire()).toEqual(droit);
  }
});
it('à 120 images par seconde, deux images par pas : aucun saut, ni au départ ni à l’arrivée d’un virage, ni d’un cap qui arrive par paquets', () => {
  const g = guidon(); let a = 0, pire = 0, h = 0; const fin: number[] = [];
  for (let n = 0; n < 1200; n++) {
    H.ms += 1000 / 120;
    // 2 rad/s, rendus par marches inégales (1 pas sur 2 ne bouge pas) : ce qu'un téléphone reçoit de pire
    if (n % 2 === 0) { const t = n / 120; if (t > 2 && t < 7 && n % 4 === 0) h += 2 * 4 / 120; menerGuidon(g, 1, 500, -1, 0, 0, h, 4, true, H.ms, 1 / 60); }
    montrerGuidons(H.ms); const d = g.a - a; pire = Math.max(pire, Math.abs(d)); a = g.a; if (n > 480 && n < 800) { fin.push(a); }
  }
  expect(pire).toBeLessThan(0.03); expect(Math.max(...fin) - Math.min(...fin)).toBeLessThan(0.012); expect(Math.min(...fin)).toBeGreaterThan(0.2);
});
it('arrêté, on tourne sur place guidon braqué ; une horloge qui recule ou saute ne casse rien', () => {
  for (const k of GENRE) { expect(braque(k, 0, 2)).toBeGreaterThan(0.8 * DIRECTIONS[k].max); expect(braque(k, 0, 0)).toBe(0); expect(braque(k, 8, -1)).toBeLessThan(0); }
  const g = guidon(); for (let n = 0; n < 60; n++) { H.ms += 16; menerGuidon(g, 1, 501, -1, 0, 0, n * 0.02, 3, true, H.ms, 1 / 60); montrerGuidons(H.ms); }
  const a = g.a; montrerGuidons(H.ms - 500); expect(g.a).toBe(a); montrerGuidons(H.ms + 60000); expect(Number.isFinite(g.a)).toBe(true); expect(Math.abs(g.a)).toBeLessThanOrEqual(a);
});
it('on monte ou on descend : le guidon braqué se redresse sans à-coup, même si le corps tourne encore', () => {
  const g = guidon(); let h = 0; H.ms += 10000; const pas = (roule: boolean) => { h += 0.04; H.ms += 1000 / 60; menerGuidon(g, 1, 502, -1, 0, 0, h, 3, roule, H.ms, 1 / 60); montrerGuidons(H.ms); };
  for (let n = 0; n < 60; n++) pas(true); expect(g.a).toBeGreaterThan(0.3);
  let saut = 0; for (let n = 0; n < 60; n++) { const a = g.a; pas(false); saut = Math.max(saut, Math.abs(g.a - a)); }
  expect(Math.abs(g.a)).toBeLessThan(0.01); expect(saut).toBeLessThan(0.05);
});
it.each(GENRE)('genre %i : en butée des deux côtés, les mains sont sur les poignées tournées, sur les dix corps', genre => {
  const s = SELLES[genre], cote = s?.cote ?? 0, m = s ? [s.mains[0] - 0.07, s.mains[1] + 0.02, s.mains[2]] : [GUIDON.x + POIGNET.x, GUIDON.y + POIGNET.y, GUIDON.z]; let pire = 0, sans = 0;
  for (let pf = 0; pf < 10; pf++) for (const a of [-DIRECTIONS[genre].max, DIRECTIONS[genre].max]) {
    b.P.hide(0); b.P.look(0, pf, 0x808080); b.P.probe(0);
    for (let i = 0; i < 40; i++) { b.P.probe(0); b.P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0, sobre: true, trott: 1, trottGenre: genre, trottPhase: 0, trottBraq: a }, 100 + i / 60); }
    for (const k of [B.hand_l, B.hand_r]) {
      const p = new THREE.Vector3(b.J[k * 3], b.J[k * 3 + 1], b.J[k * 3 + 2]), c = new THREE.Vector3(m[0], m[1], cote + (k === B.hand_r ? 1 : -1) * m[2]); sans = Math.max(sans, p.distanceTo(c)); avecGuidon(c, genre, a, cote); pire = Math.max(pire, p.distanceTo(c));
    }
  }
  expect(pire, NOMS[genre]).toBeLessThan(MAINS[genre]); // témoin : sans tourner avec lui, la main serait loin de sa poignée
  expect(sans).toBeGreaterThan(0.1);
});
