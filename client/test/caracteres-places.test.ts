// Un rang par personnage, gardé toute la partie (T856a, T932, places.ts) : quatorze postes d'essai, dont un qui se déplace et un au bord du
// quai. Rien ne change de main, et les promeneurs ordinaires contournent les personnages au lieu de les emporter.
import { describe, expect, it } from 'vitest';
import { absenter, makePeds, stepPeds, type PedGo } from '@shared/peds';
import { type Conduite, type Entree, entreeVide, makeCaracteres, va } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { cache } from '@shared/comportements/caracteres/places';
import { poser, type Poste, POSTES, RANGS } from '@shared/comportements/caracteres/postes';
import { makeProps } from '@shared/world';
import { boiteAire, desinscrire, inscrire } from '@shared/zones';

/** Les six premiers de la table. */
const PLACE = POSTES.slice(0, 6);
const DT = 1 / 60, N = 42, VELO = 9;
const ESSAI: Poste[] = [...PLACE,
  { nom: 'a', x: -30, y: 20, h: 0, zone: 13 }, { nom: 'b', x: 20, y: -20, h: 0, zone: 13 }, { nom: 'c', x: -20, y: -60, h: 0, zone: 0 },
  { nom: 'velo', x: 60, y: -120, h: 0, zone: 12, itinerant: true }, { nom: 'd', x: -60, y: -120, h: 0, zone: 12 },
  { nom: 'e', x: 10, y: 60, h: 0, zone: 0 }, { nom: 'f', x: -10, y: 62, h: 0, zone: 0 }, { nom: 'quai', x: 0, y: -128, h: -Math.PI / 2, zone: 12 }];
const rien: Conduite = () => {};
const roule: Conduite = (_s, c, p) => { c.allure = 4; if (!c.marche) va(c, p.st.x > 40 ? 20 : 60, -120); };

function banc(postes = ESSAI) {
  const peds = makePeds(N); RANGS.forEach((r, k) => { poser(peds[r], postes[k]); });
  const s = makeCaracteres(postes), e: Entree = { ...entreeVide(), x: 0, y: 0, cx: 0, cy: 0, cdx: 1, cdy: 0 }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const conduites = postes.map((_, q) => q === VELO ? roule : rien), sauts: { de: [number, number]; a: [number, number] }[] = [];
  const b = { peds, s, e, sauts, pas(): void {
    const avant = RANGS.map((r): [number, number] => [peds[r].st.x, peds[r].st.y]);
    go.fill(null); stepCaracteres(s, peds, N, go, e, DT, conduites);
    RANGS.forEach((r, k) => { const q = peds[r].st; if (Math.hypot(q.x - avant[k][0], q.y - avant[k][1]) > 1) sauts.push({ de: avant[k], a: [q.x, q.y] }); });
    stepPeds(peds, [], DT, go, props, N);
  }, run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { chaque?.(); b.pas(); } },
  place(x: number, y: number, vers: number): void { e.x = e.cx = x; e.y = e.cy = y; e.cdx = Math.cos(vers); e.cdy = Math.sin(vers); },
  tenus: () => s.c.filter(c => c.rang >= 0).map(c => c.qui) };
  return b;
}
describe('places', () => {
  it('tour de la place, caméra tournante : chacun garde son rang du début à la fin, sans un saut', () => {
    const b = banc(), tour: [number, number][] = [[0, 40], [-40, -60], [10, -100], [60, 20], [-20, 100]];
    for (let n = 0; n < 40; n++) { const [x, y] = tour[n % tour.length]; b.place(x, y, n * 2.1); b.run(8); expect(b.tenus()).toEqual(ESSAI.map((_, q) => q)); }
    expect(b.sauts).toEqual([]);
  });
  it('celui qui se déplace avance quand le joueur est au loin, et n\'est pas rappelé à son poste', () => {
    const b = banc(); b.place(0, -60, Math.PI / 2); b.run(60); const c = b.s.c[VELO]; expect(c.rang).toBeGreaterThanOrEqual(0);
    const xs: number[] = []; b.run(30, () => { xs.push(b.peds[c.rang].st.x); }); expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(20);
  });
  it('caméra à la verticale : tout est réputé vu en deçà de 180 m', () => {
    const e = { ...entreeVide(), x: 0, y: 0, cx: 0, cy: 0, cdx: 0.05, cdy: 0 }; expect(cache(e, -100, 0)).toBe(false); expect(cache(e, -190, 0)).toBe(true);
    e.cdx = 1; expect(cache(e, -100, 0)).toBe(true); expect(cache(e, 100, 0)).toBe(false); expect(cache(e, -50, 0)).toBe(false);
  });
  it('un poste dans une zone : tenu zone ouverte, hors de tout rectangle de promeneurs, jamais zone fermée', () => {
    const Z = { nom: 'essai-t856', aire: [boiteAire([0, -200, 30, 40])], solides: [], trottoirs: [] } as unknown as Parameters<typeof inscrire>[0], K = 13;
    const table = ESSAI.map((q, k) => k === K ? { ...q, x: 0, y: -200, lieu: Z.nom } : q), b = banc(table), c = b.s.c[K];
    b.place(0, -115, Math.PI / 2); b.run(20); expect(c.rang).toBe(-1);
    inscrire(Z);
    try {
      b.run(20); expect(c.rang).toBeGreaterThanOrEqual(0); const st = b.peds[c.rang].st; b.run(5); expect(Math.hypot(st.x, st.y + 200)).toBeLessThan(0.6);
      // il y marche aussi, sans être ramené sur la place
      va(c, 6, -204); b.place(0, -180, Math.PI / 2); for (let n = 0; n < 480; n++) { va(c, 6, -204); b.pas(); } expect(Math.hypot(st.x - 6, st.y + 204)).toBeLessThan(0.6);
    } finally { desinscrire(Z.nom); }
    b.place(0, 60, Math.PI / 2); b.run(20); expect(c.rang).toBe(-1);
  });
  it('deux promeneurs ordinaires qui marchent ensemble sur le pointeur le contournent, sans l’emporter ni le traverser', () => {
    const peds = makePeds(N), r = RANGS[4], q = POSTES[4], props = makeProps(), go: (PedGo | null)[] = new Array(N).fill(null);
    peds.forEach((p, i) => { if (i !== r && i !== 31 && i !== 32) absenter(p); });
    const p = peds[r].st, passants = [31, 32].map((i, k) => {
      const o = peds[i]; Object.assign(o.st, { x: q.x + 0.5 * k, y: q.y - 6 - 0.3 * k, vx: 0, vy: 0, h: Math.PI / 2 }); Object.assign(o, { tx: q.x + 0.5 * k, ty: q.y + 12, wait: 0, lead: -1, grp: -1, zone: q.zone }); return o;
    });
    let ecart = 0, pres = 9;
    for (let n = 0; n < 12 * 60; n++) {
      // la consigne d'un personnage à son poste : sur place, et personne ne le traverse
      go[r] = { dx: 0, dy: 0, speed: 0, sep: true }; stepPeds(peds, [], DT, go, props, N);
      ecart = Math.max(ecart, Math.hypot(p.x - q.x, p.y - q.y)); for (const o of passants) pres = Math.min(pres, Math.hypot(o.st.x - p.x, o.st.y - p.y));
    }
    expect(passants[0].st.y).toBeGreaterThan(q.y + 3); expect(ecart).toBeLessThan(0.6); expect(pres).toBeGreaterThan(0.45);
  });
});
