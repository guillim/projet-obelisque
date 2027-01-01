// T1370 : les deux tableaux communs du pigeon et du saut de l'Arc. La preuve notée pas à pas se rejoue à l'identique ; un score inventé, une
// preuve retouchée ou démesurée sont refusés ; le sens du tri est juste partout (tableau, base en mémoire, serveur, page) ; les temps ne bougent pas.
import { describe, expect, it, vi } from 'vitest';
import { EPREUVE_PIGEON, EPREUVE_SAUT, plafond, PLAFOND_PIGEON, PLANCHERS, ranger, RECENTES, IDS, tableau } from '../../shared/records';
import { filmPigeon, noterAttente, preuvePigeon, rejouerPigeon, rejouerSaut, reprendreFilmPigeon } from '../../shared/trace/jeux';
import { verifier } from '../../shared/trace/verif';
import { jouer, sauter } from './jeux-robots';

// les pas de règle rejoués, comptés : le coût d'un envoi se mesure en travail, pas à l'horloge
const compte = await vi.hoisted(async () => ({ pas: 0 }));
vi.mock('../../shared/pigeon', async vrai => {
  const P = await vrai<typeof import('../../shared/pigeon')>();
  return { ...P, flaner: (...a: Parameters<typeof P.flaner>) => { compte.pas++; P.flaner(...a); }, avancer: (...a: Parameters<typeof P.avancer>) => { compte.pas++; P.avancer(...a); } };
});
/** Le même film écrit autrement : paires sans « = » à la fin, ou une répétition coupée en deux. */
const sansBourrage = (b: string): string => { expect(b.endsWith('=')).toBe(true); return b.replace(/=+$/, ''); };
const coupe = (b: string, pas: number): string => {
  const o = atob(b); let i = 0; while (o.charCodeAt(i + pas - 1) < 2) i += pas;
  const paire = o.slice(i, i + pas - 1), n = o.charCodeAt(i + pas - 1);
  return btoa(o.slice(0, i) + paire + String.fromCharCode(1) + paire + String.fromCharCode(n - 1) + o.slice(i + pas));
};

describe('la preuve du pigeon', () => {
  it('rejoue exactement la manche jouée, attente devant l’aide comprise', () => {
    for (const [graine, attente] of [[1, 0], [1315, 137], [4_000_000_000, 5000]] as const) {
      const m = jouer(graine, attente);
      expect(m.p.score).toBeGreaterThan(500);
      expect(rejouerPigeon(m.preuve)).toBe(m.p.score);
      expect(verifier(EPREUVE_PIGEON, m.p.score, m.preuve)).toBeNull();
      expect(m.preuve.length).toBeLessThan(16_000);
    }
  });
  it('refuse un score inventé, une preuve retouchée, inachevée, allongée, illisible ou démesurée', () => {
    const { p, preuve } = jouer(1315), [graine, attente, gestes] = preuve.split('.'), octets = atob(gestes);
    expect(verifier(EPREUVE_PIGEON, p.score + 100, preuve)).toBe('score');
    expect(rejouerPigeon(`${Number(graine) + 1}.${attente}.${gestes}`)).not.toBe(p.score);
    expect(rejouerPigeon(`${graine}.${attente}.${btoa(octets.slice(0, -40))}`)).toBeNull();
    expect(rejouerPigeon(`${graine}.${attente}.${btoa(octets + String.fromCharCode(60, 1))}`)).toBeNull();
    // un LÂCHER à chaque pas : le ventre est vide, le geste est impossible
    expect(rejouerPigeon(`${graine}.0.${btoa(String.fromCharCode(188, 255).repeat(16))}`)).toBeNull();
    expect(rejouerPigeon(`${graine}.0.${btoa(String.fromCharCode(127, 10))}`)).toBeNull();
    expect(rejouerPigeon(`${graine}.0.${btoa(String.fromCharCode(60, 255).repeat(2000))}`)).toBeNull();
    expect(rejouerPigeon(`${graine}.99999.${gestes}`)).toBeNull();
    for (const t of ['', 'abc', '1.0', '1.0.???', '-1.0.PAE=', '99999999999.0.PAE=', null, 12]) expect(rejouerPigeon(t)).toBeNull();
  });
  it('une attente de plus de dix minutes ne s’envoie pas, une manche suivante repart de zéro', () => {
    const f = filmPigeon();
    for (let i = 0; i <= 36_000; i++) noterAttente(f);
    expect(preuvePigeon(f, { graine: 1 })).toBeNull();
    reprendreFilmPigeon(f); expect(preuvePigeon(f, { graine: 1 })).toBe('1.0.');
  });
  // si ce nombre change, la règle a changé : monter le numéro d'EPREUVE_PIGEON (shared/records.ts), puis noter la nouvelle valeur
  it('la même manche rend toujours le même score (sinon : nouveau numéro d’épreuve)', () => {
    expect([EPREUVE_PIGEON, jouer(1315, 60).p.score]).toEqual(['pigeon-1', 2000]);
  });
  it('un envoi coûte au plus 40 000 pas de règle et tient dans le corps admis : au-delà, refusé sans un pas', () => {
    expect(PLAFOND_PIGEON).toBe(47_500);
    const film = (pas: number) => btoa(String.fromCharCode(90, 1, 30, 1).repeat(pas / 2));
    compte.pas = 0; rejouerPigeon(`7.36000.${film(4000)}`);
    expect(compte.pas).toBeGreaterThan(39_000); expect(compte.pas).toBeLessThanOrEqual(40_000); expect(film(4000).length).toBeLessThan(11_000);
    compte.pas = 0;
    for (const trop of [`7.36001.${film(2)}`, `7.0.${film(4002)}`]) expect(rejouerPigeon(trop)).toBeNull();
    expect(compte.pas).toBe(0);
  });
  it('une seule écriture par manche : la même écrite autrement est refusée', () => {
    let m = jouer(1315, 60);
    for (let g = 1316; !m.preuve.endsWith('='); g++) m = jouer(g, 60);
    const [graine, attente, b] = m.preuve.split('.');
    expect(rejouerPigeon(m.preuve)).toBe(m.p.score);
    for (const autre of [`0${graine}.${attente}.${b}`, `${graine}.0${attente}.${b}`, `${graine}.${attente}.${sansBourrage(b)}`, `${graine}.${attente}.${coupe(b, 2)}`]) expect(rejouerPigeon(autre), autre.slice(0, 20)).toBeNull();
  });
});

describe('la preuve du saut de l’Arc', () => {
  it('rejoue la hauteur d’ouverture', () => {
    for (const a of [45, 20, 7.5, 4.4]) {
      const s = sauter(a), v = Math.round(s.hauteur * 100) / 100;
      expect(s.hauteur).toBeGreaterThanOrEqual(4); expect(s.hauteur).toBeLessThanOrEqual(a);
      expect(rejouerSaut(s.preuve)).toBe(s.hauteur);
      expect(verifier(EPREUVE_SAUT, v, s.preuve)).toBeNull();
      expect(s.preuve.length).toBeLessThan(5000);
    }
  });
  it('refuse une hauteur inventée, trop basse, sans ouverture, un départ hors de la terrasse ou une preuve allongée', () => {
    const s = sauter(12), v = Math.round(s.hauteur * 100) / 100, [face, x, y, gestes] = s.preuve.split(':'), octets = atob(gestes);
    expect(verifier(EPREUVE_SAUT, v - 1, s.preuve)).toBe('score');
    expect(rejouerSaut(sauter(3).preuve)).toBeNull();
    expect(rejouerSaut(`${face}:${x}:${y}:${btoa(octets.slice(0, -4))}`)).toBeNull();
    expect(rejouerSaut(`${face}:${x}:${y}:${btoa(octets + String.fromCharCode(60, 60, 0, 1))}`)).toBeNull();
    expect(rejouerSaut(`${face}:0:0:${gestes}`)).toBeNull();
    expect(rejouerSaut(`1:${x}:${y}:${gestes}`)).toBeNull();
    for (const t of ['', '0:1:2', `7:${x}:${y}:${gestes}`, 5]) expect(rejouerSaut(t)).toBeNull();
  });
  it('une seule écriture par saut : le même écrit autrement est refusé', () => {
    let s = sauter(30);
    for (let a = 29; !s.preuve.endsWith('='); a--) s = sauter(a);
    const [face, x, y, b] = s.preuve.split(':');
    expect(rejouerSaut(s.preuve)).toBe(s.hauteur);
    for (const autre of [`${face}:${x}0:${y}:${b}`, `${face}:${x}:${y}0:${b}`, `${face}:${x.replace('-', '-0')}:${y}:${b}`, `${face}:${x}:${y}:${sansBourrage(b)}`, `${face}:${x}:${y}:${coupe(b, 4)}`]) expect(rejouerSaut(autre), autre.slice(0, 40)).toBeNull();
  });
  it('un départ à moins d’un millionième de zéro, écrit en exposant, passe', () => {
    const s = sauter(20, 5e-7);
    expect(s.preuve.split(':')[2]).toBe('5e-7'); expect(rejouerSaut(s.preuve)).toBe(s.hauteur);
  });
  it('un départ très près de zéro passe, quelle que soit l’écriture de ses nombres (jusqu’à 22 décimales ou en exposant)', () => {
    for (const y of [1.2345678901234567e-6, -9.876543210987654e-6, 0.00012345678901234567, 1.2345678901234567e-7, -1.0000000000000002e-7, 5e-324, -0]) {
      const s = sauter(20, y);
      expect(rejouerSaut(s.preuve), String(y)).toBe(s.hauteur);
    }
  });
  it('la même suite de gestes donne la même hauteur (sinon : nouveau numéro d’épreuve)', () => {
    expect([EPREUVE_SAUT, Math.round(sauter(10).hauteur * 100) / 100]).toEqual(['arc-1', 9.88]);
  });
});

describe('le sens du tableau', () => {
  it('pigeon : le plus grand devant ; saut et temps : le plus petit devant ; bornes propres à chacun', () => {
    const t = tableau();
    for (const [n, s] of [['aa', 100], ['bb', 900], ['cc', 400], ['dd', 50]] as const) ranger(t, EPREUVE_PIGEON, n, s);
    expect(t[EPREUVE_PIGEON]).toEqual([['bb', 900], ['cc', 400], ['aa', 100]]);
    expect(ranger(t, EPREUVE_PIGEON, 'bb', 800)).toBe(false); expect(ranger(t, EPREUVE_PIGEON, 'aa', 1000)).toBe(true);
    expect(t[EPREUVE_PIGEON][0]).toEqual(['aa', 1000]);
    for (const [n, s] of [['aa', 12], ['bb', 4.2], ['cc', 30]] as const) ranger(t, EPREUVE_SAUT, n, s);
    expect(t[EPREUVE_SAUT].map(q => q[1])).toEqual([4.2, 12, 30]);
    ranger(t, 'etoiles', 'aa', 40); ranger(t, 'etoiles', 'bb', 30.01); expect(t.etoiles.map(q => q[1])).toEqual([30.01, 40]);
    for (const [id, s] of [[EPREUVE_PIGEON, PLANCHERS[EPREUVE_PIGEON] - 1], [EPREUVE_PIGEON, PLAFOND_PIGEON + 1], [EPREUVE_SAUT, 3.99], [EPREUVE_SAUT, 52.1], ['etoiles', 3601]] as const)
      expect(ranger(tableau(), id, 'zz', s)).toBe(false);
    expect(ranger(tableau(), EPREUVE_PIGEON, 'zz', 20_000)).toBe(true); expect(plafond('etoiles')).toBe(3600);
    expect(IDS.slice(-2)).toEqual([EPREUVE_PIGEON, EPREUVE_SAUT]); expect(RECENTES.slice(-2)).toEqual([EPREUVE_PIGEON, EPREUVE_SAUT]);
  });
});
