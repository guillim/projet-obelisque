// T1253 : les étapes de la descente (jeu/descente.ts) : départ, chute, sauts, ralenti, rejouer, quitter, interruption.
import { beforeEach, describe, expect, it } from 'vitest';
import { ECART, EVT, PERILLEUX, PISTE, type Entree } from '@shared/bosses';
import { brancherSki, chausser, DUREES, elancer, ou, passer, pasSki, rejouer, ski, skiLance, skiTient, sortir } from '../src/jeu/descente';
import { piloter, type Style } from './bosses-robot';

const DT = 1 / 60, vus: string[] = [], entree = (): Entree => ({ x: 0, y: 0, absorber: false });
brancherSki({ depart: () => vus.push('depart'), course: () => vus.push('course'), arrivee: () => vus.push('arrivee'), rejoue: () => vus.push('rejoue'), sortie: () => vus.push('sortie') });
const attendre = (s: number, libre = true) => { for (let t = 0; t < s; t += DT) pasSki(entree(), DT, libre); };
/** Du portillon à la ligne, piloté par un robot ; rend les évènements vus et l'état au dernier envol. */
function courir(style: Style) {
  const e = entree(), pilote = piloter(style); let evts = 0, envol = { u: 0, v: 0, figure: 0 };
  for (let k = 0; ski.etape === 'course' && k < 9000; k++) { pilote(ski.d, e); pasSki(e, DT, true); evts |= ski.evts; if (ski.evts & EVT.saut) envol = { u: ski.d.u, v: ski.d.v, figure: ski.d.figure }; }
  return { evts, envol };
}
const partir = () => { expect(chausser()).toBe(true); attendre(DUREES.chausse + 0.05); expect(elancer()).toBe(true); attendre(DUREES.depart + 0.05); };

beforeEach(() => { sortir(); vus.length = 0; });

describe('du portillon à la ligne', () => {
  it('chausser, s’élancer, départ sans chrono, puis la course', () => {
    expect(elancer()).toBe(false); expect(chausser()).toBe(true); expect(chausser()).toBe(false);
    attendre(DUREES.chausse - 0.1); expect(ski.etape).toBe('chausse'); expect(elancer()).toBe(false);
    attendre(0.2); expect(ski.etape).toBe('pret'); expect(skiLance()).toBe(false);
    attendre(5); expect(ski.etape).toBe('pret');
    expect(elancer()).toBe(true); expect(skiLance()).toBe(true); attendre(DUREES.bas);
    expect(ski.d.v).toBe(PISTE.depart); expect(ski.d.t).toBe(0); expect(ski.etape).toBe('depart');
    attendre(DUREES.depart - DUREES.bas + 0.05); expect(ski.etape).toBe('course'); expect(vus).toEqual(['depart', 'course']);
  });
  it('plaqué en chaussant ou au portillon : plus de skis ; parti, plus rien ne l’arrête', () => {
    chausser(); attendre(0.5); pasSki(entree(), DT, false); expect(skiTient()).toBe(false); expect(vus).toEqual(['sortie']);
    chausser(); attendre(2); pasSki(entree(), DT, false); expect(skiTient()).toBe(false);
    partir(); attendre(1, false); expect(ski.etape).toBe('course');
  });
  it('les deux sauts, avec figure ; la note ; le ralenti rejoue le dernier saut à l’identique', () => {
    partir(); const { evts, envol } = courir({ carre: 0.4, figure: PERILLEUX });
    expect(evts & EVT.saut).toBeTruthy(); expect(evts & EVT.reception).toBeTruthy(); expect(evts & EVT.figure).toBeTruthy();
    expect(ski.etape).toBe('ralenti'); expect(ski.finie.phase).toBe('fini'); expect(ski.note.total).toBeGreaterThan(50); expect(ski.note.sauts).toBeGreaterThan(6);
    expect(vus).toContain('arrivee');
    let rejoue = { u: 0, v: 0 }, air = 0, images = 0; const p = { u: 0, v: 0, sol: 0, air: 0 };
    while (ski.etape === 'ralenti' && images < 900) {
      pasSki(entree(), DT, true); images++; if (ski.evts & EVT.saut) rejoue = { u: ski.d.u, v: ski.d.v };
      ou(1, p); air = Math.max(air, p.air);
    }
    expect(rejoue.u).toBe(envol.u); expect(rejoue.v).toBe(envol.v); expect(air).toBeGreaterThan(0.5);
    expect(Math.abs(images * DT - DUREES.ralenti)).toBeLessThan(0.1); expect(ski.etape).toBe('note'); expect(ski.d.v).toBe(ski.finie.v);
  });
  it('un appui passe le ralenti ; rejouer revient au portillon, chrono et pénalités à zéro', () => {
    partir(); courir({ carre: 0.4, figure: ECART }); expect(rejouer()).toBe(false); expect(passer()).toBe(true); expect(passer()).toBe(false); expect(ski.etape).toBe('note');
    expect(rejouer()).toBe(true); expect(ski.etape).toBe('pret'); expect([ski.d.v, ski.d.t, ski.d.chutes, ski.n]).toEqual([PISTE.depart, 0, 0, 0]);
    expect(vus).toContain('rejoue'); expect(elancer()).toBe(true); attendre(DUREES.depart + 0.05); courir({ carre: 0.4 }); expect(ski.finie.phase).toBe('fini');
  });
  it('une chute : le relevé rend la main et la descente finit', () => {
    partir(); const e = entree(); let chute = false, debout = false;
    // marteler le bouton raidit les jambes jusqu'à la chute
    for (let k = 0; k < 3600 && !debout; k++) { e.absorber = k % 6 < 3; e.x = Math.sin(k / 30); pasSki(e, DT, true); chute ||= !!(ski.evts & EVT.chute); debout ||= chute && !!(ski.evts & EVT.debout); }
    expect(chute).toBe(true); expect(debout).toBe(true); courir({ carre: 0.3 }); expect(ski.finie.phase).toBe('fini'); expect(ski.finie.chutes).toBeGreaterThan(0);
  });
  it('sortir à toute étape : plus de skis, état neuf', () => {
    for (const jusque of ['chausse', 'pret', 'depart', 'course', 'ralenti', 'note']) {
      sortir(); chausser();
      if (jusque !== 'chausse') attendre(1.3);
      if (!['chausse', 'pret'].includes(jusque)) { elancer(); if (jusque !== 'depart') { attendre(DUREES.depart + 0.05); if (jusque === 'course') attendre(3); else { courir({ carre: 0.4 }); if (jusque === 'note') passer(); } } }
      expect(ski.etape).toBe(jusque); vus.length = 0;
      expect(sortir()).toBe(true); expect(vus).toEqual(['sortie']); expect([skiTient(), ski.d.t, ski.d.v]).toEqual([false, 0, PISTE.depart]); expect(sortir()).toBe(false);
    }
  });
});
