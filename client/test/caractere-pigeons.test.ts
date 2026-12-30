// La dame aux pigeons (T872a) : ses miettes, le coupable qui n'est pas toujours vous, le compte, et la volée qui vous suit.
import { describe, expect, it } from 'vitest';
import { PIGEONS, POSTES } from '@shared/comportements/caracteres/postes';
import { APAISE, COMPTE, COUPABLE, MANQUE, SEME } from '@shared/comportements/caracteres/pigeons';
import { G } from '@shared/comportements/caracteres/textes';
import { PAR_JOUEUR, PAR_VOITURE } from '@shared/pigeons';
import { banc } from './banc-caracteres';

const POSTE = POSTES[PIGEONS], LOIN = { x: 16, y: 33 };
const neuf = () => banc(PIGEONS, LOIN.x, LOIN.y, { vols: true });
type B = ReturnType<typeof neuf>;
/** Son vol : celui posé près d'elle. */
const vol = (b: B) => b.vols.find(f => Math.hypot(f.a[0] - POSTE.x, f.a[1] - POSTE.y) < 8 || Math.hypot(f.b[0] - POSTE.x, f.b[1] - POSTE.y) < 8)!;
const ecartCap = (b: B, x: number, y: number): number => { const a = Math.atan2(y - b.p.st.y, x - b.p.st.x) - b.p.st.h; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
/** Vous marchez dans son vol, puis revenez à l'écart. */
function effraie(b: B): void {
  b.attend(() => b.c.e === SEME || b.c.e === APAISE, 40); b.run(1);
  const f = vol(b), [x, y] = f.at ? f.b : f.a, n = f.envols;
  b.va(x, y, 3); b.run(0.3); b.va(LOIN.x, LOIN.y, 3);
  expect(f.envols).toBeGreaterThan(n);
  b.run(25);
}

describe('elle sème', () => {
  it('seule : des miettes et un prénom de temps en temps, à sa place', () => {
    const b = neuf(); b.run(40);
    expect(b.gestes).toEqual([G.SEME]); expect(Math.hypot(b.p.st.x - POSTE.x, b.p.st.y - POSTE.y)).toBeLessThan(0.6);
    expect(b.textes().length).toBeGreaterThan(0); for (const t of b.textes()) expect(t).toBe('Gérard, laisse Monique.');
  });
});
describe('on fait s\'envoler son vol', () => {
  it('vous : elle se tourne lentement, « Gérard avait pas fini. », compte, « Il manque Monique. », et son doigt finit sur vous', () => {
    const b = neuf(); b.run(2); const f = vol(b), [x, y] = f.a;
    b.va(x, y, 3);
    b.attend(() => b.c.e === COUPABLE, 3); b.run(0.1); expect(f.par).toBe(PAR_JOUEUR); expect(b.c.pivot).toBeLessThan(2);
    b.va(LOIN.x, LOIN.y, 3);
    b.run(25);
    expect(b.textes().filter(t => t !== 'Gérard, laisse Monique.')).toEqual(['Gérard avait pas fini.', 'Il manque Monique.']);
    for (const g of [G.COUPABLE, G.COMPTE_VOL, G.INDEX_PIGEONS]) expect(b.gestes).toContain(g);
    expect(b.c.temps).toBe(1); expect(b.c.e).toBe(SEME);
  });
  it('elle vient compter sous votre nez, face à vous, et « Il manque Monique. » n\'arrive qu\'au doigt qui manque', () => {
    const b = neuf(); b.run(2); const f = vol(b), [x, y] = f.a, d = (): number => Math.hypot(b.p.st.x - b.e.x, b.p.st.y - b.e.y);
    b.va(x, y, 3); b.attend(() => b.c.e === COUPABLE, 3); b.va(x + 3, y + 3, 3); b.attend(() => b.c.e === COMPTE, 12);
    expect(d()).toBeLessThan(3.6); expect(d()).toBeGreaterThan(1); expect(Math.hypot(b.p.st.x - POSTE.x, b.p.st.y - POSTE.y)).toBeLessThan(8.2);
    b.run(1.5); expect(ecartCap(b, b.e.x, b.e.y)).toBeLessThan(0.2); expect(b.textes()).not.toContain('Il manque Monique.');
    b.attend(() => b.textes().includes('Il manque Monique.'), 7); expect(b.c.te).toBeGreaterThan(MANQUE); expect(b.c.e).toBe(COMPTE);
    b.attend(() => b.c.e === SEME, 12); b.run(8); expect(Math.hypot(b.p.st.x - POSTE.x, b.p.st.y - POSTE.y)).toBeLessThan(0.6);
  });
  it('une voiture : c\'est vers elle qu\'elle se tourne, pas vers vous', () => {
    const b = neuf(); b.run(2); const f = vol(b), [x, y] = f.a;
    // une auto passe dans le vol
    b.autres.push({ st: { x, y, h: 0 } });
    b.attend(() => b.c.e === COUPABLE, 3); b.autres.length = 0;
    expect(f.par).toBe(PAR_VOITURE); b.run(2.5);
    expect(ecartCap(b, f.px, f.py)).toBeLessThan(0.3); expect(ecartCap(b, b.e.x, b.e.y)).toBeGreaterThan(0.6);
  });
  it('la troisième fois : ses miettes à vos pieds, tout le vol vous suit 30 s, « Bon courage. »', () => {
    const b = neuf(); effraie(b); effraie(b);
    const f = vol(b), [x, y] = f.at ? f.b : f.a;
    b.va(x, y, 3); b.va(LOIN.x, LOIN.y - 3, 3);
    b.attend(() => f.suit > 0, 30);
    expect(Math.hypot(b.p.st.x - b.e.x, b.p.st.y - b.e.y)).toBeLessThan(6); expect(b.gestes).toContain(G.MIETTES);
    const t0 = b.s.t; b.attend(() => b.textes().includes('Bon courage.'), 10);
    b.va(-10, 15, 2); b.run(4);
    const q = f.at ? f.b : f.a; expect(Math.hypot(q[0] - b.e.x, q[1] - b.e.y)).toBeLessThan(6);
    b.attend(() => f.suit <= 0, 40); expect(b.s.t - t0).toBeGreaterThan(28); expect(b.s.t - t0).toBeLessThan(33);
    b.run(8); expect(b.c.e).toBe(APAISE); expect(Math.hypot(b.p.st.x - POSTE.x, b.p.st.y - POSTE.y)).toBeLessThan(0.6);
    expect(b.gestes.filter(g => g === G.MIETTES).length).toBe(1);
  });
});
describe('mêmes règles que tout le monde', () => {
  it('un coup : elle se relève et recompte ; un câlin : elle oublie', () => {
    const b = neuf(); effraie(b); expect(b.c.temps).toBe(1);
    b.cogne(); b.run(14); expect(b.gestes).toContain(G.COMPTE_VOL); expect(b.c.e).toBe(SEME);
    b.enlace(); b.run(7); expect(b.c.temps).toBe(0);
  });
});
