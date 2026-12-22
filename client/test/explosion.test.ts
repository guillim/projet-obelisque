import { describe, expect, it } from 'vitest';
import { abime, blastAt, BOOM_CD, BOOM_DOUBLON, BOOM_HS_V, BOOM_R, boomDoublon, boomPair, CHOC, CHOC_FORT_V, CHOC_V, type Contact, contact, type Cote, cote, type Degats, EPAVE, estHS, gravite, HS_S, lacet, LACET_HS, LACET_MAX, SECOUSSE_S, type Secousse, secousse, stepVrille, suitDegats, TONNEAU } from '@shared/explosion';

const pose = (): Secousse => ({ z: 0, rx: 0, rz: 0, cx: 0, cz: 0, tonneau: false });
describe('chocs entre voitures', () => {
  it('gravité : simple contact, léger, moyen', () => {
    expect([gravite(CHOC_V - 0.01), gravite(CHOC_V), gravite(CHOC_FORT_V - 0.01), gravite(CHOC_FORT_V), gravite(60)]).toEqual([0, 1, 1, 2, 2]);
  });
  it('une paire en contact ne compte qu\'une fois par délai, mais une troisième voiture relance', () => {
    const u = new Map<number, number>();
    expect(boomPair(u, 0, 1, 10)).toBe(true);
    // la même paire annoncée par un autre téléphone : le même choc pendant BOOM_DOUBLON, un nouveau ensuite (relais du serveur)
    expect(boomDoublon(u, 0, 1, 10 + BOOM_DOUBLON - 0.1)).toBe(true); expect(boomDoublon(u, 0, 1, 10 + BOOM_DOUBLON + 0.1)).toBe(false); expect(boomDoublon(u, 1, 7, 10.1)).toBe(false);
    expect(boomPair(u, 0, 1, 10 + BOOM_CD - 0.1)).toBe(false);
    expect(boomPair(u, 0, 7, 11)).toBe(true);
    expect(boomPair(u, 0, 1, 11 + BOOM_CD + 0.1)).toBe(true);
  });
  it('le souffle écarte de l\'explosion, plus fort au plus près, et s\'arrête à BOOM_R', () => {
    const p = blastAt(0, 0, 1, 0)!, q = blastAt(0, 0, 0, 5)!;
    expect(p[0]).toBeGreaterThan(q[1]); expect(q[1]).toBeGreaterThan(0); expect(blastAt(0, 0, BOOM_R, 0)).toBeNull();
    expect(blastAt(3, 3, 3, 3)!.every(Number.isFinite)).toBe(true);
  });
  it('épave au troisième choc, ou d\'un seul coup à très haute vitesse', () => {
    const d: Degats = new Map();
    for (const [i, v, t] of [[0, 5, 0], [0, BOOM_HS_V - 1, 10], [0, 5, 20], [0, 50, 30], [1, BOOM_HS_V, 0], [2, 4, 0]] as const) abime(d, i, v, t);
    expect([estHS(d, 0), estHS(d, 1), estHS(d, 2), d.get(0)!.n]).toEqual([true, true, false, 3]);
    expect(d.get(0)!.fin).toBe(20 + HS_S);   // le choc de t = 30 sur l'épave ne l'a pas prolongée
  });
  it('les dégâts suivent une voiture prise à la circulation', () => {
    const d: Degats = new Map(); abime(d, 12, 5, 0); abime(d, 12, 5, 5); abime(d, 8, 50, 0);
    suitDegats(d, 12, 8); expect(d.has(12)).toBe(false); expect(d.get(8)!.n).toBe(2);
    suitDegats(d, 13, 8); expect(d.has(8)).toBe(false);
  });
  it('point de contact et côté touché : dans l\'axe, pas de lacet ; sur l\'arrière d\'une voiture en travers, elle pivote', () => {
    const o = [1.25, -1.25], c: Contact = { x: 0, y: 0, nx: 0, ny: 0 }, k: Cote = { lx: 0, ly: 0, bras: 0 };
    // a derrière b, même axe (vers l'est) : contact entre l'avant de a et l'arrière de b, poussée de a vers l'ouest
    contact({ x: 0, y: 0, h: 0 }, o, { x: 4.4, y: 0, h: 0 }, o, c);
    expect([c.x, c.y, c.nx, c.ny].map(v => +v.toFixed(3))).toEqual([2.2, 0, -1, 0]);
    expect(cote({ x: 0, y: 0, h: 0 }, c.x, c.y, c.nx, c.ny, k).bras).toBeCloseTo(0, 6); expect(k.lx).toBeCloseTo(1, 6);
    expect(cote({ x: 4.4, y: 0, h: 0 }, c.x, c.y, -c.nx, -c.ny, k).lx).toBeCloseTo(-1, 6);
    // b en travers (vers le nord), touchée sur son cercle arrière par a qui roule vers l'est : b tourne dans le sens horaire
    const b = { x: 3.2, y: 1.25, h: Math.PI / 2 }; contact({ x: 0, y: 0, h: 0 }, o, b, o, c); cote(b, c.x, c.y, -c.nx, -c.ny, k);
    expect(k.bras).toBeGreaterThan(0.9); expect(k.ly).toBeGreaterThan(0.5);
    expect(lacet(12, k.bras, false)).toBeGreaterThan(0); expect(lacet(12, -k.bras, false)).toBe(-lacet(12, k.bras, false));
  });
  it('lacet borné, amorti en moins d\'une seconde ; une épave pivote franchement', () => {
    for (const v of [CHOC_V, 10, BOOM_HS_V, 80]) for (const bras of [1, -0.4]) for (const hs of [false, true]) {
      const e = { w: lacet(v, bras, hs) }, s = { h: 0 }; let n = 0, h1 = NaN;
      while (stepVrille(e, s, 1 / 60) && n < 600) { n++; if (n === 60) h1 = s.h; }
      const fin = Math.abs(s.h);
      expect(fin).toBeLessThanOrEqual((hs ? LACET_HS : LACET_MAX) * 1.02); if (hs) expect(fin).toBeGreaterThan(0.45);
      expect(n).toBeLessThan(150); if (n >= 60) expect(Math.abs(h1) / fin).toBeGreaterThan(0.95);   // à 1 s, plus de 95 % du lacet est acquis
      expect(Math.sign(s.h)).toBe(Math.sign(bras));
    }
    expect(Math.abs(lacet(CHOC_FORT_V - 0.1, 1, false)) * 0.3).toBeLessThan(0.2);   // choc léger : moins de 12°, bras de levier entier
  });
  it('mouvement : léger, la caisse seule oscille ; moyen, le côté touché se lève et retombe ; épave plus lourde ; tout s\'amortit', () => {
    const p = pose(), max = (v: number, lx: number, ly: number, g: number) => { const m = pose(); for (let t = 0; t < SECOUSSE_S; t += 1 / 240) { secousse(t, v, lx, ly, g, 0.5, p); for (const k of ['z', 'rx', 'rz', 'cx', 'cz'] as const) if (Math.abs(p[k]) > Math.abs(m[k])) m[k] = p[k]; } return m; };
    const leger = max(5, 1, 0, CHOC), moyen = max(15, 0, 1, CHOC), face = max(15, 1, 0, CHOC), droite = max(15, 0, -1, CHOC), epave = max(15, 0, 1, EPAVE);
    expect([leger.z, leger.rx, leger.rz]).toEqual([0, 0, 0]); expect(leger.cz).toBeLessThan(-0.02);                       // le nez plonge
    expect(moyen.rx).toBeGreaterThan(0.05); expect(droite.rx).toBeCloseTo(-moyen.rx, 9); expect(moyen.rz).toBeCloseTo(0, 9);   // touché à gauche : la gauche se lève
    expect(face.rz).toBeLessThan(-0.04); expect(face.rx).toBeCloseTo(0, 9);                                                // choc dans l'axe : l'arrière se lève
    expect(epave.rx).toBeGreaterThan(moyen.rx * 2);
    expect(max(27, 0, 1, CHOC).rx).toBeGreaterThan(moyen.rx * 2);                                                        // en proportion de la vitesse
    for (const g of [CHOC, EPAVE, TONNEAU]) { secousse(0, 20, 0.6, 0.8, g, 0.3, p); expect(p).toEqual(pose()); secousse(SECOUSSE_S, 20, 0.6, 0.8, g, 0.3, p); expect(p).toEqual(pose()); }
    const a = secousse(0.3, 15, 0, 1, CHOC, 0.1, pose()).rx, b = secousse(0.3, 15, 0, 1, CHOC, 0.9, pose()).rx; expect(Math.abs(a - b)).toBeGreaterThan(0.002);   // jamais deux fois le même
  });
  it('image par image à 120 Hz : aucun saut de pose, jamais sous le sol, repos à la fin ; le tonneau fait un tour et retombe sur ses roues', () => {
    const p = pose(), tour = 2 * Math.PI;
    for (const g of [CHOC, EPAVE, TONNEAU]) for (const v of [4, 9, 20, 28, 45]) for (const [lx, ly] of [[1, 0], [-1, 0], [0, 1], [0.6, -0.8]]) for (const alea of [0, 1]) {
      let q = pose(), saut = 0, haut = 0, rxMax = 0;
      for (let t = 0; t <= SECOUSSE_S + 0.01; t += 1 / 120) {
        secousse(t, v, lx, ly, g, alea, p);
        const drx = Math.abs(p.rx - q.rx), d = Math.max(Math.abs(p.z - q.z) / 2, Math.min(drx, Math.abs(drx - tour)), Math.abs(p.rz - q.rz), Math.abs(p.cx - q.cx), Math.abs(p.cz - q.cz));
        saut = Math.max(saut, d); haut = Math.max(haut, p.z); rxMax = Math.max(rxMax, Math.abs(p.rx)); expect(p.z).toBeGreaterThanOrEqual(0);
        if (!p.tonneau && ly !== 0) expect(p.rx * ly).toBeGreaterThanOrEqual(0);   // le côté touché ne s'enfonce jamais
        expect(p.rz).toBeLessThanOrEqual(0);
        if (t > SECOUSSE_S - 0.3) expect(Math.max(Math.abs(p.cx), Math.abs(p.cz), Math.abs(p.rx), Math.abs(p.rz), p.z)).toBeLessThan(0.004);
        q = { ...p };
      }
      expect(saut).toBeLessThan(g === TONNEAU ? 0.07 : 0.03);
      if (g === TONNEAU) { expect(rxMax).toBeGreaterThan(tour * 0.98); expect(haut).toBeGreaterThan(1.1); } else expect(rxMax).toBeLessThan(0.65);
    }
  });
});
