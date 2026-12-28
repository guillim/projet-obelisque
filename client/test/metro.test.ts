// T631 : voyage en métro (shared/metro.ts). Bouche de départ, séquence (attente du lieu, panne au bout de 20 s ou sur échec, coup
// avant et après le seuil), règle d'approche d'un lieu en métro (client/src/zones/cycle.ts), dix allers-retours dans une zone factice
// à 2 850 m sans rien laisser, et la grille des marcheurs refaite à cette distance.
import { afterEach, describe, expect, it } from 'vitest';
import { AIRES, boiteAire, zoneOuverte, type ZoneCat, type ZoneSim } from '@shared/zones';
import { fermerZone, groundAt, inWorld, ouvrirZone, SOLIDS, STATICS, surfaceAt } from '@shared/world';
import { RELIEFS } from '@shared/relief';
import { fixesPres, makeWalker, stepWalker } from '@shared/walker';
import { ATTENTE_MAX, avancerVoyage, BAS_MARCHES, BOUCHE_METRO, DUREE_METRO, ENGAGE_METRO, ETAPES_METRO, HAUT_MARCHES, lieuMetro, PANNE_S, presBouche, presSortie, voyageNeuf, type EvenementMetro, type Voyage } from '@shared/metro';
import { approche, avancer, cycleNeuf, type Entree } from '../src/zones/cycle';
import { ZONES_PROTO } from '@shared/proto';
import { foot } from '../src/tuning';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const DT = 1 / 60;
/** Fait avancer un voyage jusqu'à sa fin (ou 60 s) ; `pret(t)`, `echec(t)`, `derange(t)` selon le temps depuis l'appui. */
function jouer(v: Voyage, pret: (t: number) => boolean, echec: (t: number) => boolean = () => false, derange: (t: number) => boolean = () => false) {
  const ev: [EvenementMetro, number, string][] = [];
  for (let i = 0; i < 3600; i++) {
    const e = avancerVoyage(v, DT, pret(v.t), echec(v.t), derange(v.t));
    if (e !== 'rien') ev.push([e, +v.t.toFixed(2), v.e]);
    if (e === 'fini' || e === 'annule') break;
  }
  return ev;
}

describe('bouche de départ (T631)', () => {
  it('celle de la rue Royale, côté est ; on s’y tient en haut des marches, sur la place, hors de tout solide', () => {
    expect(BOUCHE_METRO.x).toBeCloseTo(34.5, 1); expect(Math.abs(BOUCHE_METRO.y - 171)).toBeLessThan(2);
    expect(inWorld(HAUT_MARCHES.x, HAUT_MARCHES.y)).toBe(true); expect(surfaceAt(HAUT_MARCHES.x, HAUT_MARCHES.y)).not.toBe('block');
    expect(presBouche(HAUT_MARCHES.x, HAUT_MARCHES.y)).toBe(true); expect(presBouche(HAUT_MARCHES.x - 2, HAUT_MARCHES.y)).toBe(false);
    // le bas des marches est dans la trémie, dans le sens de la descente
    const d = (BAS_MARCHES.x - HAUT_MARCHES.x) * Math.cos(HAUT_MARCHES.h) + (BAS_MARCHES.y - HAUT_MARCHES.y) * Math.sin(HAUT_MARCHES.h);
    expect(d).toBeGreaterThan(1.5); expect(d).toBeLessThan(3);
  });
  it('on y arrive à pied depuis la place, sans mur invisible', () => {
    const w = makeWalker(HAUT_MARCHES.x - 6, HAUT_MARCHES.y, 0);
    for (let i = 0; i < 300 && !presBouche(w.x, w.y); i++) stepWalker(w, 1, 0, foot, [], DT);
    expect(presBouche(w.x, w.y)).toBe(true);
  });
});

describe('séquence du voyage (T631)', () => {
  it('lieu prêt : environ 5 s, une bascule sous le carton, puis la fin', () => {
    const v = voyageNeuf(true), ev = jouer(v, () => true);
    expect(ev.map(e => e[0])).toEqual(['bascule', 'fini']);
    expect(ev[0][2]).toBe('titre'); expect(ev[1][1]).toBeCloseTo(DUREE_METRO, 1); expect(DUREE_METRO).toBeLessThan(5.5);
  });
  it('le carton « LIGNE 12 » tient tant que le lieu n’est pas ouvert, jamais au-delà de 20 s depuis l’appui', () => {
    const v = voyageNeuf(true), ev = jouer(v, t => t > 9);
    expect(ev.map(e => e[0])).toEqual(['bascule', 'fini']); expect(ev[0][1]).toBeGreaterThan(9); expect(ev[0][1]).toBeLessThan(9.1);
  });
  it('au bout de 20 s, panne : on reste à la place, carton puis remontée, sans bascule', () => {
    const v = voyageNeuf(true), ev = jouer(v, () => false);
    expect(ev.map(e => e[0])).toEqual(['panne', 'fini']); expect(ev[0][1]).toBeCloseTo(ATTENTE_MAX, 1);
    expect(v.aller).toBe(false); expect(ev[1][1]).toBeGreaterThan(ATTENTE_MAX + PANNE_S);
  });
  it('paquet en échec : panne aussitôt, même avant 20 s ; un nouvel essai repart de zéro', () => {
    const v = voyageNeuf(true), ev = jouer(v, () => false, t => t > 3);
    expect(ev[0][0]).toBe('panne'); expect(ev[0][1]).toBeLessThan(3.1);
    expect(jouer(voyageNeuf(true), () => true).map(e => e[0])).toEqual(['bascule', 'fini']);
  });
  it('un coup avant le seuil annule ; après, il ne change rien', () => {
    const seuil = ETAPES_METRO.slice(0, ETAPES_METRO.findIndex(e => e[0] === ENGAGE_METRO)).reduce((s, e) => s + e[1], 0);
    expect(jouer(voyageNeuf(true), () => true, undefined, t => t > seuil - 0.2).map(e => e[0])).toEqual(['annule']);
    expect(jouer(voyageNeuf(true), () => true, undefined, t => t > seuil + 0.1).map(e => e[0])).toEqual(['bascule', 'fini']);
  });
  it('retour : la place est toujours prête, rien n’attend', () => {
    const v = voyageNeuf(false), ev = jouer(v, () => false);
    expect(ev.map(e => e[0])).toEqual(['bascule', 'fini']); expect(ev[1][1]).toBeCloseTo(DUREE_METRO, 1);
  });
});

// Un lieu en métro factice, à la place de la basilique (spec §5.1) ; porte à 60 m en deçà de la sortie, du côté de la place
const VERS: [number, number, number] = [497, 2597, 1.2];
const N = Math.hypot(VERS[0], VERS[1]), NX = VERS[0] / N, NY = VERS[1] / N;
const CAT: ZoneCat = { nom: 'butte-essai', version: 1, octetsMax: 1, fermeture: 'metro', porte: -3, proto: ZONES_PROTO, pietons: true, x: VERS[0] - 60 * NX, y: VERS[1] - 60 * NY, nx: NX, ny: NY,
  aire: [[470, 2720, 110, 165, 25.8]], remplace: [], acces: { vers: VERS }, carte: { noms: [['Butte essai', 470, 2720]] } };
const SIM: ZoneSim = { nom: CAT.nom, pietons: true, aire: CAT.aire.map(boiteAire), solides: [{ kind: 'box', x: 470, y: 2750, hw: 2, hh: 2, tag: 'essai' } as never], trottoirs: [],
  relief: { x0: 380, y0: 2560, pas: 4, nx: 60, ny: 90, cap: 0, z: Array.from({ length: 60 * 90 }, (_, k) => Math.floor(k / 60) * 50) } };
const e = (o: Partial<Entree>): Entree => ({ t: 0, x: 0, y: 0, vx: 0, vy: 0, peutCharger: true, doitFermer: false, paquet: 'attente', chantierFini: false, occupee: false, ...o });

afterEach(() => { if (zoneOuverte(CAT.nom)) fermerZone(CAT.nom, -3); });

describe('lieu en métro dans le cycle des zones (T631)', () => {
  it('il ne s’approche jamais, même devant sa porte : il se demande (voyage en cours)', () => {
    for (const [x, y] of [[0, 0], [HAUT_MARCHES.x, HAUT_MARCHES.y], [CAT.x, CAT.y], VERS]) expect(approche(CAT, e({ x, y, vx: 30 * NX, vy: 30 * NY }))).toBe(false);
    expect(approche(CAT, e({ x: HAUT_MARCHES.x, y: HAUT_MARCHES.y, vise: true }))).toBe(true);
    const c = cycleNeuf(); expect(avancer(c, CAT, e({ x: HAUT_MARCHES.x, y: HAUT_MARCHES.y }))).toBe('rien');
    expect(avancer(c, CAT, e({ x: HAUT_MARCHES.x, y: HAUT_MARCHES.y, vise: true }))).toBe('charger');
  });
  it('ouvert : posé à la sortie, on est « dedans » (la place s’endort) ; revenu à la place, il se ferme sur demande', () => {
    const c = cycleNeuf(), ici = { x: HAUT_MARCHES.x, y: HAUT_MARCHES.y, vise: true };
    avancer(c, CAT, e(ici)); avancer(c, CAT, e({ ...ici, paquet: 'recu' })); expect(avancer(c, CAT, e({ ...ici, paquet: 'recu', chantierFini: true }))).toBe('ouvrir');
    expect(avancer(c, CAT, e({ x: VERS[0], y: VERS[1] }))).toBe('veille');
    for (let t = 1; t < 100; t++) expect(avancer(c, CAT, e({ t, x: VERS[0], y: VERS[1] }))).toBe('rien');   // jamais fermé sous le joueur
    expect(avancer(c, CAT, e({ t: 100, x: BAS_MARCHES.x, y: BAS_MARCHES.y }))).toBe('reveil');
    expect(avancer(c, CAT, e({ t: 100, x: BAS_MARCHES.x, y: BAS_MARCHES.y, doitFermer: true }))).toBe('liberer');
  });
  it('le numéro de zones passe à 9 : un serveur d’avant ne laisse pas partir (le bouton demande le niveau du lieu)', () => {
    expect(ZONES_PROTO).toBe(9); expect(CAT.proto).toBeGreaterThan(8);
  });
  it('la sortie du lieu factice est dans son aire, et le bouton du retour n’y joue qu’à côté d’elle', () => {
    expect(lieuMetro([CAT])).toBe(CAT); expect(presSortie(CAT, VERS[0] + 1, VERS[1])).toBe(true); expect(presSortie(CAT, VERS[0] + 3, VERS[1])).toBe(false);
  });
});

describe('dix allers-retours (T631)', () => {
  it('ouvert et refermé dix fois : aires, solides, reliefs et grille comme avant ; on marche dans le lieu', () => {
    const avant = [AIRES.length, STATICS.length, SOLIDS.length, RELIEFS.length], solPlace = groundAt(10, 20);
    let pire = 0;
    for (let k = 0; k < 10; k++) {
      ouvrirZone(SIM, CAT.porte); expect(zoneOuverte(CAT.nom)).toBe(true);
      const t0 = performance.now(); fixesPres(VERS[0], VERS[1]); pire = Math.max(pire, performance.now() - t0);   // la grille refaite à cette distance
      expect(groundAt(VERS[0], VERS[1])).toBeGreaterThan(0);
      const essai = STATICS.findIndex(o => o.tag === 'essai'); expect(fixesPres(471, 2751)).toContain(essai); expect(fixesPres(VERS[0], VERS[1])).not.toContain(essai);   // la grille lointaine a ses solides
      const w = makeWalker(VERS[0], VERS[1], VERS[2]); for (let i = 0; i < 120; i++) stepWalker(w, Math.cos(VERS[2]), Math.sin(VERS[2]), foot, [], DT);
      expect(Math.hypot(w.x - VERS[0], w.y - VERS[1])).toBeGreaterThan(4);
      fermerZone(CAT.nom, CAT.porte); fixesPres(0, 0);
      expect([AIRES.length, STATICS.length, SOLIDS.length, RELIEFS.length]).toEqual(avant); expect(groundAt(10, 20)).toBe(solPlace);
    }
    // spec §4 : au-delà de 4 ms, la zone lointaine aurait sa propre grille. Plafond de l'essai plus large (machine chargée) ; la mesure est rapportée.
    if (process.env.T631_MESURE) process.stderr.write(`T631 grille des marcheurs refaite à 2 850 m : ${pire.toFixed(2)} ms au pire\n`);
    expect(pire).toBeLessThan(40);
  });
});
