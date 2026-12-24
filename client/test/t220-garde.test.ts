// T220 : le garde-fou de fluidité éclaircit la foule. B391 : promeneurs et spectateurs partent quelques-uns à la fois, comme la foule
// d'ambiance, et qui est sorti de la foule ne disparaît pas en y rentrant ; B376 : qui est encore dessiné est encore touché et entendu.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { makeCrowd, SPEC_N, specX, specY } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { setNowMs } from '../src/jeu/etat';
import { banc, type Banc } from './banc-pose';
import type { Factice } from './monde-factice';
import { buildConcertView, type ConcertView } from '../src/concert';
import { CADENCE, eclaircir, PATIENCE, PROCHE, type Eclaircie } from '../src/personnages/eclaircie';

const jeu = vi.hoisted(() => ({ monde: null as unknown as Factice }));
vi.mock('../src/jeu/monde', async () => { jeu.monde = (await import('./monde-factice')).mondeFactice(); return jeu.monde; });
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0 }));
const gestes = vi.hoisted(() => ({ pedAct: [] as number[], impacts: [] as { to: number; from: number }[], posing: new Map<number, number>() }));
vi.mock('../src/jeu/coups', () => ({ pedAct: gestes.pedAct, impacts: gestes.impacts, K_ME: -2 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/explosions', () => ({ obstacle: () => {} }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false, knockKey: () => {} }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false, posing: gestes.posing, PEDK: (i: number) => -1000 - i }));
vi.mock('../src/audio', () => ({ thud: () => {} }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 } }));

describe('promeneurs (B391)', () => {
  const joue = (vu: (i: number) => number, s = 10) => { const e: Eclaircie = { n: 36, att: 0, depuis: 0 }, n: number[] = []; for (let k = 0; k < s * 60; k++) { eclaircir(e, 12, vu, () => false, 1 / 60); n.push(e.n); } return n; };
  const pire = (n: number[]) => Math.max(...n.map((v, k) => (k ? n[k - 1] : 36) - v));
  it('dans l\'image : un par image au plus, douze par seconde, tous partis en 2,1 s', () => {
    const n = joue(() => 40); expect(pire(n)).toBe(1); expect(36 - n[59]).toBeLessThanOrEqual(CADENCE); expect(n.indexOf(12) / 60).toBeLessThan(2.1); expect(n[n.length - 1]).toBe(12);
  });
  it('hors de l\'image : tout de suite', () => { expect(joue(() => -1)[0]).toBe(12); });
  it('un corps proche attend qu\'on regarde ailleurs, au plus PATIENCE', () => {
    const n = joue(() => PROCHE - 1); expect(n[Math.floor(PATIENCE * 60) - 3]).toBe(36); expect(pire(n)).toBe(1); expect(n[Math.ceil((PATIENCE + 2.2) * 60)]).toBe(12);
  });
  it('horloge figée ou sautée : le nombre voulu tout de suite', () => { for (const dt of [0, 3]) { const e = { n: 36, att: 0, depuis: 0 }; eclaircir(e, 12, () => 5, () => false, dt); expect(e.n).toBe(12); } });
});

describe('qui est dans un geste reste jusqu\'au bout (T220)', () => {
  const I = 30;
  // quelqu'un à 2 m devant la caméra, pris par `debut` pendant 5 s : images où il manque pendant le geste, combien restent à la fin
  const joue = async (debut: (p: Factice['peds'][number]) => void, fin: (p: Factice['peds'][number]) => void, o: { dt?: number; dos?: boolean } = {}) => {
    const { eclaircirPromeneurs } = await import('../src/jeu/foule'), M = jeu.monde as Omit<Factice, 'setPedVus'> & { pedVus: number; crowdShown: number; setPedVus: (n: number) => void }, p = M.peds[I];
    let t = 1e6; setNowMs(t); M.pedVus = 36; M.crowdShown = 12; M.setPedVus = n => { M.pedVus = n; };
    M.peds.forEach((q, i) => { q.st.x = i === I ? 0 : 60; q.st.y = 0; }); M.camera.position.set(0, 1.6, 2); M.camera.lookAt(0, 1, o.dos ? 9 : 0);
    let manque = 0; const vus = () => M.pedVus > I; debut(p);
    for (let k = 0; k < 300; k++) { setNowMs(t += 1000 / 60); eclaircirPromeneurs(o.dt ?? 1 / 60); if (!vus()) manque++; }
    fin(p); let apres = 0; for (let k = 0; k < 600; k++) { setNowMs(t += 1000 / 60); eclaircirPromeneurs(1 / 60); if (vus()) apres++; }
    return { manque, apres, n: M.pedVus };
  };
  const cas: [string, (p: Factice['peds'][number]) => void, (p: Factice['peds'][number]) => void][] = [
    ['câlin', () => gestes.posing.set(-1000 - I, 2e6), () => gestes.posing.clear()],
    ['prise à deux', p => { p.duo = 2; }, p => { p.duo = 0; }],
    ['plaqué', p => { p.tk = 1; }, p => { p.tk = 0; }],
    ['à terre', p => { p.down = 1; }, p => { p.down = 0; }],
    ['se relève', p => { p.tilt = 0.6; }, p => { p.tilt = 0; }],
    ['titube', p => { p.stag = 0.5; }, p => { p.stag = 0; }],
    ['coup parti vers lui', () => gestes.impacts.push({ to: I, from: -2 }), () => { gestes.impacts.length = 0; }],
    ['frappe', () => { gestes.pedAct[I] = 1; }, () => { gestes.pedAct[I] = -1; }],
    ['bloqué par son geste', p => { p.lock = 1; }, p => { p.lock = 0; }],
  ];
  for (const [nom, debut, fin] of cas) it(`${nom} : jamais retiré avant la fin, même hors de l'image ou après un saut d'horloge ; le compte est atteint ensuite`, async () => {
    for (const o of [{}, { dos: true }, { dt: 0.7 }]) { const q = await joue(debut, fin, o); expect(q.manque, JSON.stringify(o)).toBe(0); expect(q.n).toBe(12); if (!o.dos) expect(q.apres).toBeGreaterThan(170); }
  });
  it('sans geste : il part (témoin)', async () => { expect((await joue(() => {}, () => {})).manque).toBeGreaterThan(60); });
  it('le rendu éclaircit la foule à chaque image, avant de poser les promeneurs', async () => {
    // @ts-expect-error node:fs : module Node, absent des types du client
    const fs = await import('node:fs'), s: string = fs.readFileSync(new URL('../src/jeu/rendu.ts', import.meta.url), 'utf8');
    expect(s).toMatch(/\n {2}eclaircirPromeneurs\(dt\);\n {2}for \(let i = 0; i < PED_N; i\+\+\) \{/);
  });
});

describe('spectateurs (B391) et ce que lisent les gestes (B376)', () => {
  let b: Banc, vue: ConcertView, foules: THREE.InstancedMesh[], t = 100;
  const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
  beforeAll(async () => { b = await banc(25); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, 24); foules = b.S.children.filter((o): o is THREE.InstancedMesh => /^foule-/.test(o.name)); });
  const image = (spec: number, dt = 1 / 60, amb = 1e9) => { t += dt; vue.update(t, cam, spec, t, amb); };
  const vus = () => { let n = 0; for (let i = 0; i < SPEC_N; i++) if (vue.montre(i)) n++; return n; };
  const dessine = (i: number) => vue.near.includes(i) || foules.some(m => { for (let k = 0; k < m.count; k++) if (Math.abs(m.instanceMatrix.array[k * 16 + 12] - specX(c, i)) < 1e-3 && Math.abs(m.instanceMatrix.array[k * 16 + 14] + specY(c, i)) < 1e-3) return true; return false; });
  // derrière le public, tout entier dans le champ
  const place = () => { const B = c.box, x = (B[0] + B[1]) / 2, y = (B[2] + B[3]) / 2; cam.position.set(x - 22 * Math.cos(c.h[0]), 7, -(y - 22 * Math.sin(c.h[0]))); cam.lookAt(x, 1, -y); cam.updateMatrixWorld(); };
  it('de 150 à 60 : quelques-uns par image, et `montre` dit qui est dessiné à chaque image', () => {
    place(); image(SPEC_N, 5); expect(vus()).toBe(SPEC_N); let av = SPEC_N, pire = 0, images = 0;
    while (vus() > 60 && images < 300) { image(60); images++; const n = vus(); pire = Math.max(pire, av - n); av = n; if (images % 10 === 1) for (let i = 0; i < SPEC_N; i++) expect(dessine(i), `image ${images}, ${i}`).toBe(vue.montre(i)); }
    console.log(`B391 : 90 spectateurs en ${images} images, ${pire} au plus par image`);
    expect(pire).toBeLessThanOrEqual(5); expect(images).toBeGreaterThan(20); expect(images).toBeLessThan(120);
  });
  it('un spectateur sorti de la foule, rang retiré, y rentre sans disparaître sous nos yeux', () => {
    image(SPEC_N, 5); const i = SPEC_N - 1; c.out[i] = 1; for (let k = 0; k < 120; k++) image(60); c.out[i] = 0;
    for (let k = 0; k < 120; k++) image(60); expect(vue.montre(i)).toBe(true); expect(dessine(i)).toBe(true); expect(vus()).toBe(61);
    cam.rotateY(Math.PI); cam.updateMatrixWorld(); image(60); expect(vue.montre(i)).toBe(false); expect(vus()).toBe(60);
  });
  it('les gestes suivent ce qui est dessiné, pas le nombre voulu', async () => {
    const { specSkip } = await import('../src/jeu/foule'), M = jeu.monde as unknown as { concertView: { montre: (i: number) => boolean } };
    M.concertView.montre = i => i !== 7; expect(specSkip(7)).toBe(true); expect(specSkip(SPEC_N - 1)).toBe(false);
    jeu.monde.crowd.out[8] = 1; expect(specSkip(8)).toBe(true);
  });
  it('la caméra du selfie évite les spectateurs dessinés, eux seuls', async () => {
    const { autourDe, quelquunPres } = await import('../src/jeu/voisinage'), M = jeu.monde as unknown as { concertView: { montre: (i: number) => boolean }; specPos: { x: number; y: number }[]; allCarStates: unknown[] }, p = M.specPos[SPEC_N - 1];
    M.allCarStates ??= [];
    M.concertView.montre = () => true; autourDe(p.x, p.y, 0.1); expect(quelquunPres(p.x, p.y, 0.1)).toBe(true);
    M.concertView.montre = i => i !== SPEC_N - 1; autourDe(p.x, p.y, 0.1); expect(quelquunPres(p.x, p.y, 0.1)).toBe(false);
  });
  it('un spectateur retenu dans une action ne disparaît pas à un saut d\'horloge', () => {
    place(); image(SPEC_N, 5); const i = SPEC_N - 1; c.out[i] = 1; image(60); image(60, 3); image(60, 0); expect(vue.montre(i)).toBe(true); c.out[i] = 0;
    for (let k = 0; k < 30; k++) image(60); expect(dessine(i)).toBe(true);
  });
});
