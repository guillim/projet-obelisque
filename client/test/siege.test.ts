// S'asseoir et monter sur les bancs (T301, shared/siege.ts) : places tirées des paquets, approche, relever, dossier infranchissable.
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { asseoirSur, ASSISE_Z, FY_ASSIS, makeSit, pasSit, lignesDe, placesDe, poidsAssis, PORTEE_SIEGE, reculAssis, S_ASSIS, S_RIEN, S_VERS, siegeDe, siegePris, siegesDe, voieLibre, type Assise, type Ordre, type Siege } from '@shared/siege';
import { libreAuSol, makeGrimpe, stepEscalade, stepPied, type Entour, type Pied } from '@shared/escalade';
import { makeBody, type Ped } from '@shared/peds';
import { staggerPed } from '@shared/punch';
import { free, tickActor } from '@shared/actor';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { fermerZone, ouvrirZone, type SolidShape } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';
import * as det from '@shared/maths';

const DT = 1 / 60;
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const lire = async (nom: string) => { const cat = ZONES.find(z => z.nom === nom)!; return { cat, p: lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat) }; };
const vide: Entour = { voitures: [], cars: [], props: [], gens: [] };
const jeu: Pied = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
const dans = async (nom: string, f: (sieges: Siege[], solides: SolidShape[]) => void) => {
  const { cat, p } = await lire(nom), s = siegesDe(p.sim, p.vie, p.inst);
  ouvrirZone(p.sim, cat.porte);
  try { f(s, p.sim.solides); } finally { fermerZone(cat.nom, cat.porte); }
};
const banc = (s: SolidShape) => s.tag === 'zone-banc';
const sur = (s: Siege, o: SolidShape) => o.kind === 'box' && Math.abs(s.x - o.x) <= o.hw + 0.02 && Math.abs(s.y - o.y) <= o.hh + 0.02;
const front = (s: Siege, d: number) => [s.x + det.cos(s.h) * d, s.y + det.sin(s.h) * d] as const;

describe('places assises des paquets', () => {
  it.each([['tuileries', 60], ['madeleine', 40]] as const)('%s : sur un banc ou une chaise, debout devant sur un sol libre', async (nom, mini) => {
    await dans(nom, (s, solides) => {
      expect(s.length).toBeGreaterThan(mini);
      expect(s.filter(q => solides.some(o => banc(o) && sur(q, o))).length).toBeGreaterThan(20);
      if (nom === 'tuileries') expect(s.filter(q => solides.some(o => o.tag === 'zone-chaise' && sur(q, o))).length).toBeGreaterThan(20);
      for (const q of s) {
        expect(solides.some(o => (banc(o) || o.tag === 'zone-chaise') && sur(q, o)), `${q.x},${q.y}`).toBe(true);
        const w = makeWalker(q.dx, q.dy, q.h); stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT);
        expect(det.hypot(w.x - q.dx, w.y - q.dy), `debout ${q.dx},${q.dy}`).toBeLessThan(0.02);
      }
    });
  });
  it('T320 : les fauteuils bas du jardin sont listés par le paquet mais ne sont pas offerts (pose à faire) ; les bancs de pierre sont notés sans dossier', async () => {
    const { p } = await lire('tuileries'), l = lignesDe(p.sim, p.vie, p.inst), f = p.vie.mobilier.filter(m => m[0] === 'fauteuil');
    expect(f.length).toBeGreaterThan(50);
    for (const m of f) { expect(p.sim.solides.some(o => o.tag === 'zone-chaise' && det.hypot(o.x - +m[1], o.y - +m[2]) < 0.02), `${m[1]},${m[2]}`).toBe(true); expect(l.some(q => det.hypot(q.x - +m[1], q.y - +m[2]) < 0.2), `${m[1]},${m[2]}`).toBe(false); }
    // témoin : une chaise droite du même paquet donne bien une place à 5 cm de sa pose
    const ch = p.inst.find(i => i.modele === 'chaise')!.poses; expect(l.some(q => det.hypot(q.x - ch[0], q.y + ch[2]) < 0.2)).toBe(true);
    const pierre = p.vie.mobilier.filter(m => m[0] === 'banc' && m[4] === 'pierre').length;
    expect(pierre).toBeGreaterThan(20); expect(l.filter(q => !q.dossier).length).toBe(pierre);
  });
  it('un banc long a des places des deux côtés', async () => {
    await dans('madeleine', s => {
      expect(s.filter(q => Math.cos(q.h) > 0.9).length).toBeGreaterThan(10); expect(s.filter(q => Math.cos(q.h) < -0.9).length).toBeGreaterThan(10);
    });
  });
  it('une ligne de plus donne ses places (la table est ouverte : une margelle)', () => {
    const l = placesDe([{ x: 0, y: -60, h: Math.PI / 2, z: 0.45, dossier: false, places: 4, ecart: 0.6 }], []);
    expect(l.map(q => +q.x.toFixed(2))).toEqual([0.9, 0.3, -0.3, -0.9]);
  });
  it('une place est prise par qui est assis dessus ou debout devant, pas par un autre plus loin', async () => {
    await dans('tuileries', s => {
      const q = s[0];
      expect(siegePris(q, [q.x, q.y])).toBe(true); expect(siegePris(q, [q.dx, q.dy])).toBe(true);
      expect(siegePris(q, [q.x + 3, q.y])).toBe(false);
    });
  });
});

// la boucle de pas.ts, réduite : la règle du siège, puis l'escalade et le pas à pied
function jouer(p: Ped, a: ReturnType<typeof makeSit>, stick: () => [number, number], s: number, voir?: () => void) {
  const o: Ordre = { actif: false, mx: 0, my: 0, tient: false }, g = makeGrimpe(), pied = { ...jeu };
  for (let i = 0; i < Math.round(s / DT); i++) {
    tickActor(p, DT);
    const [sx, sy] = stick(), r = pasSit(a, p.st, det.hypot(sx, sy), !free(p), DT, o);
    const mx = r.actif ? r.mx : sx, my = r.actif ? r.my : sy;
    const grimpe = stepEscalade(g, p, mx, my, DEFAULT_WALKER, vide, r.actif, DT);
    pied.conduit = r.tient; stepPied(p, grimpe, mx, my, DEFAULT_WALKER, [], [], pied, DT);
    voir?.();
  }
}
const libre = (s: Siege[]) => s.find(q => voieLibre(q, ...front(q, 2.5)) && libreAuSol(...front(q, 2.5), vide))!;

describe('s’asseoir', () => {
  it('les jambes ne passent jamais dans le siège : debout on reste devant, on recule en pliant', () => {
    // bassin à 0,75 m devant le siège debout ; assis, les tibias 0,42 m devant le bassin ; bord du siège à 0,3 m au plus
    for (let u = 0; u <= 1.0001; u += 0.01) expect(0.75 * (1 - reculAssis(u)) + 0.42 * poidsAssis(u), `u=${u}`).toBeGreaterThanOrEqual(0.4);
    expect(reculAssis(1)).toBe(1); expect(poidsAssis(1)).toBe(1);
  });
  it.each(['tuileries', 'madeleine'] as const)('%s : on marche devant le siège, on se tourne, on s’assoit ; le stick fait se lever', async nom => {
    await dans(nom, s => {
      const q = libre(s), [x, y] = front(q, 2.2), p = makeBody(makeWalker(x + 0.4, y + 0.3, q.h + Math.PI)), a = makeSit();
      asseoirSur(a, q);
      let saut = 0, px = p.st.x, py = p.st.y, ux = 0;
      jouer(p, a, () => [0, 0], 4, () => {
        saut = Math.max(saut, det.hypot(p.st.x - px, p.st.y - py)); px = p.st.x; py = p.st.y;
        // le recul dessiné, lui non plus, ne saute pas
        const k = reculAssis(a.u); expect(Math.abs(k - ux)).toBeLessThan(0.06); ux = k;
      });
      expect(a.etat).toBe(S_ASSIS); expect(a.u).toBe(1); expect(saut).toBeLessThan(0.05);
      expect(det.hypot(p.st.x - q.dx, p.st.y - q.dy)).toBeLessThan(0.02);
      expect(Math.abs(det.atan2(det.sin(p.st.h - q.h), det.cos(p.st.h - q.h)))).toBeLessThan(0.05);
      // assis, il ne bouge pas
      const x0 = p.st.x, y0 = p.st.y; jouer(p, a, () => [0, 0], 3); expect([p.st.x, p.st.y]).toEqual([x0, y0]);
      // le stick : debout en moins d'une seconde, puis il marche
      jouer(p, a, () => [det.cos(q.h), det.sin(q.h)], 1.6);
      expect(a.etat).toBe(S_RIEN); expect(a.u).toBe(0);
      expect((p.st.x - x0) * det.cos(q.h) + (p.st.y - y0) * det.sin(q.h)).toBeGreaterThan(0.5);
    });
  });
  // T505 : les blocs de pierre de la cour Carrée (« banc-pierre ») ne donnaient aucune place
  it.each([['carree', 12], ['carrousel', 40]] as const)('%s : chacun des %i bancs s’offre à qui l’aborde de devant, et on s’y assoit', async (nom, n) => {
    await dans(nom, (s, solides) => {
      const bancs = solides.filter(banc); expect(bancs.length).toBe(n);
      for (const o of bancs) {
        const ici = `${o.x}, ${o.y}`, places = s.filter(q => sur(q, o)); expect(places.length, ici).toBeGreaterThan(0);
        const m = places[places.length >> 1], [x, y] = front(m, 1.5);
        // la règle du bouton (`siegeOffert`, jeu/siege.ts) : la place à portée la plus proche, devant libre, chemin libre
        const d = (r: Siege) => det.hypot(r.dx - x, r.dy - y), q = s.filter(r => d(r) < PORTEE_SIEGE && libreAuSol(r.dx, r.dy, vide) && voieLibre(r, x, y)).sort((r, v) => d(r) - d(v))[0];
        expect(q && sur(q, o), ici).toBe(true);
        const p = makeBody(makeWalker(x, y, m.h + Math.PI)), a = makeSit(); asseoirSur(a, q); jouer(p, a, () => [0, 0], 4);
        expect(a.etat, ici).toBe(S_ASSIS); expect(det.hypot(p.st.x - q.dx, p.st.y - q.dy), ici).toBeLessThan(0.02);
      }
    });
  });
  it('frappé assis, il quitte le siège en 0,25 s au plus et titube comme un autre', async () => {
    await dans('tuileries', s => {
      const q = libre(s), p = makeBody(makeWalker(...front(q, 1.5), q.h)), a = makeSit();
      asseoirSur(a, q); jouer(p, a, () => [0, 0], 3); expect(a.etat).toBe(S_ASSIS);
      staggerPed(p, det.cos(q.h), det.sin(q.h));
      const x0 = p.st.x, y0 = p.st.y;
      jouer(p, a, () => [0, 0], 0.25);
      expect(a.etat).toBe(S_RIEN); expect(a.u).toBe(0);
      expect(det.hypot(p.st.x - x0, p.st.y - y0)).toBeGreaterThan(0.1);
    });
  });
  it('par-derrière le banc n’est pas offert : le dossier est en travers', async () => {
    await dans('tuileries', (s, solides) => {
      const q = s.find(o => solides.some(b => banc(b) && sur(o, b)) && voieLibre(o, ...front(o, 2)))!;
      expect(voieLibre(q, ...front(q, -1.2))).toBe(false);
    });
  });
  it('un but qu’on ne peut atteindre est abandonné', () => {
    const p = makeBody(makeWalker(0, -60, 0)), a = makeSit();
    asseoirSur(a, { x: 40, y: -60, h: 0, z: 0.45, dx: 40.75, dy: -60 });
    jouer(p, a, () => [0, 0], 1); expect(a.etat).toBe(S_VERS);
    jouer(p, a, () => [0, 0], 3); expect(a.etat).toBe(S_RIEN);
  });
  it('un autre joueur est reconnu assis à sa hauteur convenue, pas un passant debout au même endroit', async () => {
    await dans('tuileries', s => {
      const q = s[3];
      expect(siegeDe(s, q.dx, q.dy, FY_ASSIS)).toBe(q);
      expect(siegeDe(s, q.dx, q.dy, 0)).toBeNull();
      expect(siegeDe(s, q.dx, q.dy, ASSISE_Z)).toBeNull();
      expect(siegeDe(s, q.dx + 10, q.dy + 10, FY_ASSIS)).toBeNull();
    });
  });
});

describe('monter sur un banc', () => {
  // pousse vers (dx, dy) jusqu'à la fin du premier geste, puis lâche
  const essaie = (p: Ped, dx: number, dy: number, g = makeGrimpe(), s = 1.5) => {
    const pied = { ...jeu };
    let zMax = 0, saut = 0, fini = false;
    for (let i = 0; i < Math.round(s / DT); i++) {
      tickActor(p, DT);
      const avant = g.mv, x0 = p.st.x, y0 = p.st.y, mx = fini ? 0 : dx, my = fini ? 0 : dy;
      const gr = stepEscalade(g, p, mx, my, DEFAULT_WALKER, vide, false, DT);
      stepPied(p, gr, mx, my, DEFAULT_WALKER, [], [], pied, DT);
      if (avant !== 0 && g.mv === 0) fini = true;
      zMax = Math.max(zMax, p.fly.alt); saut = Math.max(saut, det.hypot(p.st.x - x0, p.st.y - y0));
    }
    return { p, g, zMax, saut };
  };
  const corps = (x: number, y: number, h: number) => makeBody(makeWalker(x, y, h));
  it.each(['tuileries', 'madeleine'] as const)('%s : de face on monte sur l’assise, puis on en redescend', async nom => {
    await dans(nom, (s, solides) => {
      const q = s.find(o => solides.some(b => banc(b) && sur(o, b)) && libreAuSol(...front(o, 1.6), vide) && voieLibre(o, ...front(o, 1.6)))!;
      const r = essaie(corps(...front(q, 1.6), q.h + Math.PI), -det.cos(q.h), -det.sin(q.h));
      expect(r.p.fly.alt).toBeCloseTo(ASSISE_Z, 5); expect(r.saut).toBeLessThanOrEqual(0.2);
      // il reste sur l'assise, devant le dossier
      expect((r.p.st.x - q.x) * det.cos(q.h) + (r.p.st.y - q.y) * det.sin(q.h)).toBeGreaterThan(-0.2);
      // puis il redescend vers l'avant
      expect(essaie(r.p, det.cos(q.h), det.sin(q.h), r.g).saut).toBeLessThanOrEqual(0.2);
      expect(r.p.fly.alt).toBe(0);
    });
  });
  it('par le dossier d’un banc simple on ne monte pas (témoin : devant retourné, on monte)', async () => {
    const { cat, p } = await lire('tuileries'), s = siegesDe(p.sim, p.vie, p.inst);
    ouvrirZone(p.sim, cat.porte);
    const q = s.find(o => p.sim.solides.some(b => banc(b) && !(b as { assise?: Assise }).assise?.sansDos && sur(o, b)) && libreAuSol(...front(o, -1.6), vide))!;
    fermerZone(cat.nom, cat.porte);
    const essai = () => { ouvrirZone(p.sim, cat.porte); try { return essaie(corps(...front(q, -1.6), q.h), det.cos(q.h), det.sin(q.h)).zMax; } finally { fermerZone(cat.nom, cat.porte); } };
    expect(essai()).toBe(0);
    const b = p.sim.solides.find(o => banc(o) && sur(q, o))! as SolidShape & { assise?: Assise };
    b.assise = { double: false, avant: [-b.assise!.avant[0], -b.assise!.avant[1]] };
    // l'escalade garde ses formes tant que le nombre de solides ne change pas : un solide de plus, au loin, les refait
    p.sim.solides.push({ kind: 'circle', x: 900, y: 900, r: 0.1, tag: 'zone-banc', z: 1 });
    expect(essai()).toBeCloseTo(ASSISE_Z, 5);
  });
  it('T1023 : sur un banc de pierre on monte par-derrière aussi, et l\'on tient au milieu', async () => {
    const { cat, p } = await lire('tuileries'), pierres = lignesDe(p.sim, p.vie, p.inst).filter(l => !l.dossier);
    ouvrirZone(p.sim, cat.porte);
    try {
      const l = pierres.filter(o => libreAuSol(o.x - 1.6 * det.cos(o.h), o.y - 1.6 * det.sin(o.h), vide) && libreAuSol(o.x + 1.6 * det.cos(o.h), o.y + 1.6 * det.sin(o.h), vide)); expect(l.length).toBeGreaterThan(10);
      for (const o of l) for (const sens of [1, -1]) {
        const c = det.cos(o.h) * sens, s = det.sin(o.h) * sens;
        expect(essaie(corps(o.x - 1.6 * c, o.y - 1.6 * s, det.atan2(s, c)), c, s).zMax, `${o.x},${o.y} sens ${sens}`).toBeCloseTo(ASSISE_Z, 5);
      }
      // et l'on en redescend des deux côtés
      for (const sens of [1, -1]) {
        const c = det.cos(l[0].h), s = det.sin(l[0].h), r = essaie(corps(l[0].x + 1.6 * c, l[0].y + 1.6 * s, l[0].h + Math.PI), -c, -s);
        const d = essaie(r.p, c * sens, s * sens, r.g); expect([d.p.fly.alt, d.saut <= 0.2]).toEqual([0, true]);
        expect(((d.p.st.x - l[0].x) * c + (d.p.st.y - l[0].y) * s) * sens).toBeGreaterThan(0.3);
      }
    } finally { fermerZone(cat.nom, cat.porte); }
  });
});
