// T1281 : le vrai serveur et l'Arc de triomphe : hauteur admise autour de lui seulement, étape relayée, personne ne touche un grimpeur.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ARC, ETAPE_ARC, H_ARC } from '@shared/arc';
import { ecrit, entiers, lecteur } from '@shared/instantane';

interface Tel { l: Record<string, unknown>[]; send(o: object): void; vu(): Promise<void>; a(t: string): Record<string, unknown> | undefined }
interface Serveur { fige(): Promise<void>; avance(ms: number): Promise<void> }
const { banc, jusqua } = await import('./lien-outils.mjs' as string), B = banc('arc-serveur-test');
let s: Serveur, a: Tel, b: Tel, temoin: Tel;
beforeAll(async () => { await B.construire(); s = await B.serveur(); await s.fige(); a = await B.phone(s); b = await B.phone(s); temoin = await B.phone(s); }, 60_000);
afterAll(() => { B.ranger(); });

const id = (q: Tel) => q.a('welcome')!.id as number, PX = ARC.x + ARC.demiX + 0.6;
const st = async (q: Tel, x: number, y: number, h: number, plus: object = {}) => { q.send({ t: 'st', x, y, h, steer: 0, tl: 0, z: 0, fy: 0, bh: 0, m: 0, ...plus }); await q.vu(); };
/** La ligne de `q` dans le premier instantané écrit après cet appel. */
const ligne = async (q: Tel): Promise<number[]> => {
  await s.avance(200); await temoin.vu(); const n = temoin.l.length;
  const lu = () => temoin.l.slice(n).find(m => m.t === 's') as { p: number[][] } | undefined;
  expect(await jusqua(() => lu())).toBe(true); return lu()!.p.find(l => l[0] === id(q))!;
};
/** `q` agit sur `cible` ; vrai si le serveur dit que le geste a porté. */
const porte = async (q: Tel, cible: Tel, t: 'punch' | 'kick' | 'hug' | 'take', plus: object): Promise<boolean> => {
  await s.avance(20_000); const n = q.l.length; q.send({ t, to: id(cible), c: 0, ...plus }); await q.vu();
  return q.l.slice(n).some(m => m.t === t && m.to === id(cible));
};

describe('la hauteur', () => {
  it('49,54 m passe sur l’Arc et dans le cercle du saut, bornée à 52 ; plus loin, 2,3 m comme avant', async () => {
    await st(a, ARC.x, ARC.y, 0, { fy: ARC.haut, ar: ETAPE_ARC.terrasse }); expect((await ligne(a))[9]).toBe(ARC.haut);
    await s.avance(1000); await st(a, ARC.x + 32, ARC.y, 0, { fy: 400, ar: ETAPE_ARC.voile }); expect((await ligne(a))[9]).toBe(H_ARC);
    await s.avance(1000); await st(a, ARC.x + 34, ARC.y, 0, { fy: 49, ar: ETAPE_ARC.voile });
    let l = await ligne(a); expect(l[9]).toBe(2.3); expect(l.length).toBe(11);
    const c = await B.phone(s) as Tel; await st(c, 60, 20, 0, { fy: 49, ar: ETAPE_ARC.grimpe }); l = await ligne(c); expect(l[9]).toBe(2.3); expect(l.length).toBe(11);
  });
  it('l’étape voyage à la place de `cp`, bornée ; une page d’avant (sans `ar`) garde sa ligne courte', async () => {
    for (const k of [1, 2, 3, 4]) { await s.avance(1000); await st(a, PX, ARC.y, 0, { fy: k === ETAPE_ARC.terrasse ? ARC.haut : 20, ar: k }); const l = await ligne(a); expect(l.length).toBe(15); expect(l.slice(11)).toEqual([0, 0, 0, k]); }
    await st(a, PX, ARC.y, 0, { fy: 20, ar: 99 }); expect((await ligne(a))[14]).toBe(ETAPE_ARC.boule);
    for (const ar of [undefined, 'x', null, -3]) { await st(a, PX, ARC.y, 0, { fy: 0, ar }); expect((await ligne(a)).length).toBe(11); }
  });
  it.each([[0, 30], [1, 30], [2, ARC.haut], [2, 20], [5, 30]])('T1285 : loin des faces, l’étape %i à %f m est refusée, et sa hauteur ramenée aux 2,3 m de partout', async (ar, fy) => {
    await s.avance(1000); await st(a, ARC.x + ARC.demiX + (fy === 20 ? 2 : 25), ARC.y, 0, { ar, fy }); const l = await ligne(a); expect(l[9]).toBe(2.3); expect(l.length).toBe(11);
  });
  it('la trame binaire rend la ligne telle quelle, à l’allongement comme au retour', () => {
    const court = [7, 0, -2113, 3, 0, -1, 0, 0, 0, 0, 0], long = [7, 0, -2113, 3, 0, -1, 0, 0, 0, 49.54, 0, 0, 0, 0, 3], inst = (l: number[]) => entiers({ p: [l], c: [], a: [], g: [] });
    const lire = lecteur(); let avant: ReturnType<typeof entiers> | null = null;
    for (const l of [court, long, court]) { const e = inst(l); expect(lire(ecrit(avant, e))!.p[0]).toEqual(l); avant = e; }
  });
});

describe('personne au sol ne touche un grimpeur, ni l’inverse', () => {
  const X2 = PX + 1.1;
  const poser = async (ar: number, fy: number) => { await s.avance(20_000); if (ar >= ETAPE_ARC.chute) await st(a, PX, ARC.y, 0, { ar, fy: 20 }); await st(a, PX, ARC.y, 0, { ar, fy }); await st(b, X2, ARC.y, Math.PI); };
  const prise = { ox: PX, oy: ARC.y, sx: X2, sy: ARC.y, h: 0, dh: 0 }, retour = { ox: X2, oy: ARC.y, sx: PX, sy: ARC.y, h: 0, dh: 0 };
  it.each(['punch', 'kick', 'hug', 'take'] as const)('%s : porte au sol, jamais dès la première prise (0,4 m) ni en haut', async t => {
    for (const [ar, fy] of [[ETAPE_ARC.grimpe, 0.4], [ETAPE_ARC.terrasse, ARC.haut], [ETAPE_ARC.chute, 1], [ETAPE_ARC.voile, 0.5], [ETAPE_ARC.boule, 0]]) {
      await poser(ar, fy); expect(await porte(b, a, t, prise), `sur lui, ${ar} ${fy}`).toBe(false);
      if (ar) { await poser(ar, fy); expect(await porte(a, b, t, retour), `de lui, ${ar} ${fy}`).toBe(false); }
    }
    await poser(ETAPE_ARC.rien, 0); expect(await porte(b, a, t, prise)).toBe(true);
    await poser(ETAPE_ARC.rien, 0); expect(await porte(a, b, t, retour)).toBe(true);
  });
  it.each([[1, 0], [2, 0], [3, 0], [4, 0], [5, 0]])('T1285 : sur la place, loin des faces, annoncer l’étape %i à %f m ne protège de rien', async (ar, fy) => {
    const x = ARC.x + ARC.demiX + 25, sa = { ox: x, oy: ARC.y, sx: x + 1.1, sy: ARC.y, h: 0, dh: 0 };
    await s.avance(20_000); await st(a, x, ARC.y, 0, { ar, fy }); await st(b, x + 1.1, ARC.y, Math.PI); expect(await porte(b, a, 'punch', sa)).toBe(true);
  });
  it('T1285 : une chute annoncée au sol ne protège que le temps de se relever', async () => {
    await s.avance(20_000); await st(a, PX, ARC.y, 0, { ar: ETAPE_ARC.chute, fy: 20 }); await s.avance(3000); await st(a, PX, ARC.y, 0, { ar: ETAPE_ARC.boule, fy: 0 }); await st(b, X2, ARC.y, Math.PI);
    const n = b.l.length; b.send({ t: 'punch', to: id(a), c: 0, ...prise }); await b.vu(); expect(b.l.slice(n).some(m => m.t === 'punch' && m.to === id(a))).toBe(false);
    await s.avance(8000); await st(a, PX, ARC.y, 0, { ar: ETAPE_ARC.boule, fy: 0 }); await st(b, X2, ARC.y, Math.PI); expect(await porte(b, a, 'punch', prise)).toBe(true);
  });
  it('le chat ne passe pas de la paroi au sol ; au sol, côte à côte, il passe', async () => {
    const S = await B.serveur() as Serveur; await S.fige(); const g = await B.phone(S) as Tel, h = await B.phone(S) as Tel;
    const chats = () => g.l.filter(m => m.t === 'tag' && m.it !== -1).map(m => m.it as number);
    const tours = async (ar: number) => { for (let i = 0; i < 4; i++) { await st(g, PX, ARC.y, 0, { ar, fy: ar ? 0.4 : 0 }); await st(h, X2, ARC.y, Math.PI); await S.avance(4000); await g.vu(); } return chats(); };
    const paroi = await tours(ETAPE_ARC.grimpe); expect(paroi.length).toBeGreaterThan(0); expect(new Set(paroi).size).toBe(1);
    expect(new Set(await tours(ETAPE_ARC.rien)).size).toBe(2);
  });
});
