// Gens assis des zones (T280, shared/comportements/assis.ts) : sur de vrais sièges des paquets, jambes solides, mêmes places partout.
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { asseoir, ASSIS_JARDIN, ASSIS_RUE } from '@shared/comportements/assis';
import { installer, peupler, reserver, retirer, ZGENS_N } from '@shared/comportements/vie-zones';
import { lever, touches } from '@shared/comportements/assis';
import { A_IDLE, addAmbient } from '@shared/ambiance';
import { humeur, stepHumeur } from '@shared/foule-humeur';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { BODY_R } from '@shared/peds';
import { pickPunchTarget } from '@shared/punch';
import { pickKickTarget } from '@shared/kick';
import { pickTakeTarget } from '@shared/takedown';
import { takeAnchor } from '@shared/duo';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { fermerZone, ouvrirZone, type SolidShape } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';

const DEFAULT_R = WALKER_R;
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const lire = async (nom: string) => { const cat = ZONES.find(z => z.nom === nom)!; return { cat, p: lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat) }; };
const dedans = (s: SolidShape, x: number, y: number) => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r
  : Math.abs((x - s.x) * (s.ca ?? 1) + (y - s.y) * (s.sa ?? 0)) < s.hw && Math.abs((y - s.y) * (s.ca ?? 1) - (x - s.x) * (s.sa ?? 0)) < s.hh;

describe('gens assis', () => {
  it.each([['tuileries', ASSIS_JARDIN], ['madeleine', ASSIS_RUE]] as const)('%s : chacun sur un siège du paquet, à 1,2 m des autres, les pieds libres', async (nom, n) => {
    const { p } = await lire(nom), avant = p.sim.solides.slice(), a = asseoir(p.sim, p.vie, p.inst);
    expect(a.length).toBe(n);
    for (const [k, q] of a.entries()) {
      const siege = avant.filter(s => /zone-(chaise|banc)/.test(s.tag) && dedans(s, q.x, q.y));
      expect(siege.length, `siège sous ${q.x},${q.y}`).toBeGreaterThan(0);
      expect(avant.some(s => !siege.includes(s) && dedans(s, q.x + Math.cos(q.h) * 0.45, q.y + Math.sin(q.h) * 0.45))).toBe(false);
      for (const o of a.slice(0, k)) expect(Math.hypot(o.x - q.x, o.y - q.y)).toBeGreaterThanOrEqual(1.2);
    }
    expect(p.sim.solides.filter(s => s.tag === 'zone-assis').length).toBe(n);
    const b = await lire(nom); expect(asseoir(b.p.sim, b.p.vie, b.p.inst)).toEqual(a);
    // les promeneurs, placés ensuite, ne traversent personne
    for (const q of peupler(p.sim, p.vie, b.cat).liste) for (let s = 0; s <= (q.kind ? q.len : 0); s += 0.25)
      expect(a.some(o => Math.hypot(o.x - q.x - q.ux * s, o.y - q.y - q.uy * s) < 0.55), `${q.x},${q.y}`).toBe(false);
  });
  it('le joueur qui marche droit sur quelqu\'un s\'arrête avant ses pieds (témoin : sans le rond des jambes, il leur marche dessus)', async () => {
    const { cat, p } = await lire('madeleine'), a = asseoir(p.sim, p.vie, p.inst), q = a.find(o => Math.cos(o.h) > 0.9)!;
    const approcher = () => {
      ouvrirZone(p.sim, cat.porte);
      try { const w = makeWalker(q.x + 4, q.y, Math.PI); for (let i = 0; i < 300; i++) stepWalker(w, -1, 0, DEFAULT_WALKER, [], 1 / 60); return w.x - q.x; } finally { fermerZone(cat.nom, cat.porte); }
    };
    // pieds à 0,45 m devant le bassin ; le corps du marcheur fait WALKER_R
    expect(approcher()).toBeGreaterThan(0.45 + WALKER_R - 0.01);
    p.sim.solides = p.sim.solides.filter(s => s.tag !== 'zone-assis');
    expect(approcher()).toBeLessThan(0.45 + WALKER_R - 0.05);
  });
});

/** La foule du jeu avec les passants et les gens assis d'une zone posés dessus. */
async function monter(nom: 'tuileries' | 'madeleine') {
  // comme en jeu : l'humeur est lue sur la place avant qu'aucune zone n'arrive
  const { cat, p } = await lire(nom), siennes = p.sim.solides.slice(), a = asseoir(p.sim, p.vie, p.inst), peuple = peupler(p.sim, p.vie, cat);
  peuple.assis = a;
  const c = reserver(addAmbient(makeCrowd(), [])); humeur(c); installer(c, peuple);
  return { c, a, cat, p, siennes, base: c.amb.fin + ZGENS_N };
}
const jeu = (s: SolidShape, x: number, y: number) => {
  if (s.kind === 'circle') return Math.hypot(x - s.x, y - s.y) - s.r;
  const dx = x - s.x, dy = y - s.y, du = Math.abs(dx * (s.ca ?? 1) + dy * (s.sa ?? 0)) - s.hw, dv = Math.abs(dy * (s.ca ?? 1) - dx * (s.sa ?? 0)) - s.hh;
  return du > 0 && dv > 0 ? Math.hypot(du, dv) : Math.max(du, dv);
};

describe.each(['tuileries', 'madeleine'] as const)('gens assis dans la foule, %s', nom => {
  it('membres de la foule, visés par le coup de poing, le coup de pied et la prise comme quelqu\'un debout', async () => {
    const { c, a, base } = await monter(nom);
    const k = 0, i = base + k, s = a[k];
    expect([c.out[i], specX(c, i), specY(c, i)]).toEqual([0, Math.fround(s.x), Math.fround(s.y)]);
    const pos = Array.from({ length: c.n }, (_, j) => ({ x: specX(c, j), y: specY(c, j) })), saut = (j: number) => j !== i;
    const x = s.x + Math.cos(s.h) * 1.1, y = s.y + Math.sin(s.h) * 1.1, h = s.h + Math.PI;
    for (const pick of [pickPunchTarget, pickKickTarget, pickTakeTarget]) expect(pick(x, y, h, pos, saut)).toBe(i);
  });
  it('touché, on se lève : devant le siège, à un corps des solides, le siège toujours solide ; passer à côté ne lève personne', async () => {
    const { c, a, base, siennes } = await monter(nom);
    for (const [k, s] of a.entries()) {
      const i = base + k, devant = (d: number) => [{ x: s.x + Math.cos(s.h) * d, y: s.y + Math.sin(s.h) * d, r: DEFAULT_R }];
      // le joueur arrêté par les jambes (à 0,62 m du rond) les touche ; à 1,3 m devant, il passe
      expect(touches(c, devant(0.3 + 0.2 + DEFAULT_R))).toContain(i);
      expect(touches(c, devant(1.3))).not.toContain(i);
      lever(c, i);
      expect([c.assis![i], specX(c, i), specY(c, i)]).toEqual([undefined, Math.fround(s.lx), Math.fround(s.ly)]);
      expect(s.rond.r).toBeLessThan(0);
      expect(Math.min(...siennes.map(o => jeu(o, s.sx, s.sy))), `${s.sx},${s.sy}`).toBeGreaterThanOrEqual(BODY_R);
      expect(touches(c, devant(0.62))).not.toContain(i);
    }
    // zone fermée : les ronds reprennent leur taille
    retirer(c);
    expect([c.assis, c.sieges, ...a.map(s => s.rond.r)]).toEqual([undefined, undefined, ...a.map(() => 0.2)]);
  });
  it('levé puis rendu à la foule, il attend debout tourné comme sur son siège, sans marcher sur place', async () => {
    const { c, a, base } = await monter(nom), i = base, s = a[0];
    // première lecture de l'humeur avant la zone, comme en jeu : la place est alors vide
    lever(c, i); c.out[i] = 1; stepHumeur(c, [], [], 1 / 60); c.out[i] = 0;
    for (let k = 0; k < 60; k++) stepHumeur(c, [], [], 1 / 60);
    expect([c.h[i], c.loop[i]]).toEqual([Math.fround(s.h), A_IDLE]);
  });
  it('une fois écarté de son siège, on peut le mettre au sol depuis au moins un côté ; l\'écart part du siège', async () => {
    const { c, a, cat, p, base } = await monter(nom); let prises = 0;
    ouvrirZone(p.sim, cat.porte);
    try {
      for (const [k, s] of a.entries()) {
        lever(c, base + k);
        expect(Math.hypot(s.lx - s.x, s.ly - s.y)).toBeGreaterThanOrEqual(Math.hypot(s.sx - s.x, s.sy - s.y) - 1e-9);
        for (let q = 0; q < 8; q++) {
          const ang = s.h + q * Math.PI / 4;
          if (takeAnchor(s.lx + Math.cos(ang), s.ly + Math.sin(ang), s.lx, s.ly, s.h, [], [])) prises++;
        }
      }
    } finally { fermerZone(cat.nom, cat.porte); }
    expect(prises).toBeGreaterThan(0);
  });
  it('pas poussé tant qu\'il est assis (témoin : levé, le même corps le pousse comme un passant)', async () => {
    const { c, a, base } = await monter(nom), i = base, s = a[0];
    const pousser = () => { const x = specX(c, i), y = specY(c, i); stepCrowd(c, [{ x: x - 0.2, y, r: 0.4 }], 1 / 60); return Math.hypot(specX(c, i) - x, specY(c, i) - y); };
    expect(s).toBeDefined();
    expect(pousser()).toBe(0);
    lever(c, i);
    expect(pousser()).toBeGreaterThan(0.3);
  });
});
