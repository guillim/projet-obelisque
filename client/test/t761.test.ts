// T761 : en quittant un monde secret, la carte du passage annonce le retour à Paris, jamais celle du monde quitté. Le vrai
// jeu/passage.ts, ses vraies sorties (« Quitter » de la course, bouton de la cabine) ; page, décor et son remplacés.
import { describe, expect, it, vi } from 'vitest';
import { ARRET, ASSAUT, COURSE, devantPorte, GIVREE, presPorte, SECRETE, TOUTES_CABINES } from '@shared/passage';
import indexHtml from '../index.html?raw';

const H = vi.hoisted(() => {
  const classes = new Set<string>(), titre = { textContent: '' }, sous = { textContent: '' };
  const ecran = { firstElementChild: titre, children: [titre, sous], classList: { add: (c: string) => void classes.add(c), remove: (c: string) => void classes.delete(c), toggle: (c: string, v: boolean) => void (v ? classes.add(c) : classes.delete(c)) } };
  return { classes, titre, sous, ecran, quitterCourse: null as null | (() => void), quitterAssaut: null as null | (() => void), GEL: { ailleurs: false }, gardes: [] as string[][], monter: null as null | { prend: () => boolean }, walker: { x: 0, y: 0, h: 0, vx: 0, vy: 0 } };
});
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => ({ body: { classList: { add: rien, remove: rien, toggle: rien } }, camera: { position: { x: 0, y: 0, z: 0 } }, DT: 1 / 60, el: () => H.ecran, fx: { vider: rien }, meBody: { down: 0, stag: 0, duo: 0, fly: undefined }, renderer: { toneMappingExposure: 1 }, scene: {}, walker: H.walker, wPrev: { x: 0, y: 0, h: 0 } }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', ajouterUsageMonter: (u: { prend: () => boolean }) => { H.monter = u; }, enEntree: () => false }));
vi.mock('../src/jeu/gp', () => ({ brancherGp: (f: () => void) => { H.quitterCourse = f; }, entrerGp: rien, sortirGp: rien }));
vi.mock('../src/zones/cycle', () => ({ GEL: H.GEL }));
vi.mock('../src/jeu/assaut/mode', () => ({ brancherAssaut: (f: () => void) => { H.quitterAssaut = f; }, entrerAssaut: rien, sortirAssaut: rien, etatChargement: () => 'pret' }));
vi.mock('../src/zones/zones', () => ({ garderZones: (l: string[]) => void H.gardes.push(l), lieuPret: () => true }));
vi.mock('@shared/balloon', () => ({ flying: () => false }));
vi.mock('../src/jeu/etat', () => ({ setAbri: rien, setVerrou: rien }));
vi.mock('../src/jeu/foule', () => ({ ecarterFoule: rien }));
vi.mock('../src/jeu/temoins', () => ({ apaiser: rien }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/decor/cabines', () => ({ vuePassage: null }));
vi.mock('../src/decor/nuit', () => ({ basculerNuit: rien, expoBase: () => 1, preparerNuit: rien }));
vi.mock('../src/decor/devant', () => ({ inscrire: rien }));
vi.mock('../src/personnages/lampes', () => ({ lampesNoel: rien, lampesNuit: rien }));
vi.mock('../src/decor/noel', () => ({ basculerNoel: rien, preparerNoel: rien }));
vi.mock('../src/jeu/noel', () => ({ entrerNoel: rien, sortirNoel: rien }));
vi.mock('../src/jeu/feuilles', () => ({ pasFeuilles: rien }));
vi.mock('../src/audio', () => ({ grondement: rien, thud: rien }));

const { changerMonde, enPassage, stepPassage } = await import('../src/jeu/passage');
const P = await import('../src/jeu/passage');

/** La carte posée à l'ouverture du passage, puis le passage joué jusqu'au bout. */
function jouer(ouvrir: () => void) {
  ouvrir();
  expect(enPassage()).toBe(true);
  const carte = { titre: H.titre.textContent, sous: H.sous.textContent, classes: [...H.classes].filter(c => c !== 'on').sort() };
  for (let i = 0; i < 3000 && enPassage(); i++) stepPassage();
  expect(enPassage()).toBe(false);
  return carte;
}
/** Devant la porte de la cabine n, puis son bouton. */
const cabine = (n: number) => () => { const c = TOUTES_CABINES[n], p = devantPorte(c, ARRET); Object.assign(H.walker, { x: p.x, y: p.y, h: c.h + Math.PI }); stepPassage(); expect(H.monter!.prend()).toBe(true); };
const RETOUR = { titre: 'RETOUR À PARIS', sous: 'PLACE DE LA CONCORDE', classes: ['retour'] };

describe('T761 : la carte du retour à Paris', () => {
  it('Grand Prix : la carte à damier à l\'aller, le retour à Paris par « Quitter »', () => {
    expect(jouer(cabine(COURSE))).toMatchObject({ titre: 'GRAND PRIX', classes: ['gp'] });
    expect(P.monde).toBe('gp');
    expect(jouer(() => H.quitterCourse!())).toEqual(RETOUR);
    expect(P.monde).toBe('jour');
  });
  for (const [nom, n, m, aller] of [['festival', SECRETE, 'nuit', 'CONCORDE PLAYA'], ['Noël', GIVREE, 'noel', 'CONCORDE ON ICE']] as const) {
    it(`${nom} : sa carte à l'aller, le retour à Paris au bouton de la cabine`, () => {
      changerMonde('jour');
      expect(jouer(cabine(n)).titre).toBe(aller);
      expect(P.monde).toBe(m);
      expect(jouer(cabine(n))).toEqual(RETOUR);
      expect(P.monde).toBe('jour');
    });
  }
  it('Assaut (T1464) : pris aux toilettes des Invalides, quitté aux mêmes, le lieu gardé de bout en bout', () => {
    const c = TOUTES_CABINES[ASSAUT], geles: boolean[] = [];
    const suivre = () => { for (let i = 0; i < 3000 && enPassage(); i++) { stepPassage(); if (enPassage()) geles.push(H.GEL.ailleurs); } stepPassage(); };
    changerMonde('jour'); cabine(ASSAUT)(); expect([H.titre.textContent, enPassage()]).toEqual(['ASSAUT', true]); suivre();
    expect([P.monde, H.GEL.ailleurs]).toEqual(['assaut', true]);
    Object.assign(H.walker, { x: 0, y: 0 }); H.gardes.length = 0; H.quitterAssaut!();
    expect([H.titre.textContent, H.sous.textContent]).toEqual(['RETOUR À PARIS', 'HÔTEL DES INVALIDES']); suivre();
    expect([P.monde, H.GEL.ailleurs, geles.includes(true), geles.length > 200]).toEqual(['jour', false, false, true]);
    expect(H.gardes).toEqual([['invalides'], []]);
    // dehors, devant leur porte, à portée d'y rentrer
    expect(Math.hypot(H.walker.x - c.x, H.walker.y - c.y)).toBeLessThan(2.5); expect(presPorte(H.walker.x, H.walker.y, ASSAUT)).toBe(true);
    expect((H.walker.x - c.x) * Math.cos(c.h) + (H.walker.y - c.y) * Math.sin(c.h)).toBeGreaterThan(0.9);
  });
  it('la page dessine la carte du retour, sans damier ni feux', () => {
    const regles = indexHtml.split('\n').filter(l => l.startsWith('#passage.retour'));
    expect(regles.length).toBeGreaterThan(1);
    expect(regles.join('')).not.toMatch(/conic-gradient|gpfeux/);
    expect(indexHtml).toMatch(/#passage\.retour svg\{display:block\}/);
    expect(indexHtml).toMatch(/<div id="passage"[^>]*><b><\/b><span><\/span><svg /);
  });
});
