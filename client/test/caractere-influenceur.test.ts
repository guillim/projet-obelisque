// L'influenceur (T870a) : sa prise qu'il recommence, le trépied qui n'est jamais dans un solide, vous dans le champ, et vous qu'il suit.
import { describe, expect, it } from 'vitest';
import { V_PIED, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { INFLUENCEUR, POSTES } from '@shared/comportements/caracteres/postes';
import { COURT, MARCHE, PIED, A_TERRE, PORTE, PORTEE, RENTRE, RESTE, SUIT, SUIT_ECART, SUIT_MAX, VERIFIE, DEPART, FIN } from '@shared/comportements/caracteres/influenceur';
import { G } from '@shared/comportements/caracteres/textes';
import { staticGap, STATICS } from '@shared/world';
import { banc } from './banc-caracteres';

const POSTE = POSTES[INFLUENCEUR];
const neuf = () => banc(INFLUENCEUR, 8, 44);
type B = ReturnType<typeof neuf>;
/** Le trépied, posé ou porté, n'est dans rien. */
function libre(b: B): void {
  for (const o of STATICS) expect(staticGap(o, b.c.ax, b.c.ay)).toBeGreaterThan(0.2);
  for (const p of b.props) expect(Math.hypot(p.x - b.c.ax, p.y - b.c.ay) - p.r).toBeGreaterThan(0.2);
}
/** Passe entre le trépied et lui pendant sa prise, puis repart. */
function passe(b: B): void {
  b.attend(() => b.c.e === MARCHE && b.c.te > 0.5, 40);
  const x = (b.c.ax + b.p.st.x) / 2, y = (b.c.ay + b.p.st.y) / 2;
  b.e.x = x; b.e.y = y; b.run(0.3); b.e.x = 8; b.e.y = 44;
}

describe('la même photo, encore', () => {
  it('seul : trois pas, il court voir l\'écran, recommence, sans un mot, à sa place', () => {
    const b = neuf(); let prises = 0, avant = -1;
    b.run(90, () => {
      libre(b); if (b.c.e === VERIFIE && avant !== VERIFIE) prises++; avant = b.c.e;
      expect(Math.hypot(b.p.st.x - POSTE.x, b.p.st.y - POSTE.y)).toBeLessThan(5);
    });
    expect(prises).toBeGreaterThan(5); expect(b.gestes).toContain(G.TROIS_PAS); expect(b.gestes).toContain(G.ECRAN); expect(b.dit).toEqual([]);
    for (const q of [DEPART, FIN]) for (const o of STATICS) expect(staticGap(o, q.x, q.y)).toBeGreaterThan(0.3);
  });
  it('le trépied se lit dans l\'état : sa place, et son cap vers lui', () => {
    const b = neuf(); b.run(2);
    expect(b.c.ax).toBeCloseTo(PIED.x); expect(b.c.ay).toBeCloseTo(PIED.y); expect(b.c.ah).toBeCloseTo(Math.PI / 2); libre(b);
  });
  it('vous dans le champ : « On la refait. », puis « Encore une. » et le trépied déplacé d\'un doigt', () => {
    const b = neuf(); passe(b); b.run(8);
    expect(b.textes()).toEqual(['On la refait.']); expect(b.gestes).toContain(G.REFAIT);
    const x = b.c.ax; passe(b); b.run(14);
    expect(b.textes()).toEqual(['On la refait.', 'Encore une.']); expect(b.gestes).toContain(G.TREPIED); expect(Math.abs(b.c.ax - x)).toBeGreaterThan(0.2); libre(b);
    expect(b.gestes).toContain(G.NATUREL);
  });
  it('il ne touche au trépied qu\'à portée de bras : le pousser, le prendre, le reposer', () => {
    const b = neuf(); let pousse = 0, pris = 0, rendu = 0, cas = 0; const d = (x: number, y: number): number => Math.hypot(b.p.st.x - x, b.p.st.y - y);
    let ax = PIED.x, ay = PIED.y; const suis = (): void => {
      if (b.c.geste === G.TREPIED) { pousse++; expect(d(b.c.ax, b.c.ay)).toBeLessThan(PORTEE + 0.05); }
      if (b.c.cas === PORTE && cas !== PORTE) { pris++; expect(d(ax, ay)).toBeLessThan(PORTEE + 0.05); }
      if (b.c.cas !== PORTE && cas === PORTE) { rendu++; expect(d(b.c.ax, b.c.ay)).toBeLessThan(PORTEE + 0.05); }
      cas = b.c.cas; ax = b.c.ax; ay = b.c.ay;
    };
    passe(b); b.run(8); passe(b); b.run(14, suis); b.attend(() => b.c.e === MARCHE && b.c.te > 0.5, 40);
    b.e.x = (b.c.ax + b.p.st.x) / 2; b.e.y = (b.c.ay + b.p.st.y) / 2; b.attend(() => b.c.geste === G.RESTEZ, 8); b.run(0.5);
    ax = b.c.ax; ay = b.c.ay; b.run(60, () => { b.e.x = Math.max(-8, b.e.x - 1.4 / 60); suis(); });
    expect(pousse).toBeGreaterThan(30); expect(pris).toBe(1); expect(rendu).toBe(1);
  });
});
/** La troisième fois, vous restez dans le champ. */
function troisieme(): B {
  const b = neuf(); passe(b); b.run(8); passe(b); b.run(14);
  b.attend(() => b.c.e === MARCHE && b.c.te > 0.5, 40);
  b.e.x = (b.c.ax + b.p.st.x) / 2; b.e.y = (b.c.ay + b.p.st.y) / 2;
  b.attend(() => b.c.geste === G.RESTEZ, 8); b.run(0.5);
  expect(b.c.e).toBe(RESTE); expect(b.textes()).toContain('En fait… restez.');
  return b;
}
describe('en fait… restez', () => {
  it('vous partez : il vous suit avec le trépied, à distance, puis rentre le reposer', () => {
    const b = troisieme(); const d = (): number => Math.hypot(b.e.x - b.p.st.x, b.e.y - b.p.st.y);
    b.va(-8, 47, 1.4); b.run(3);
    expect(b.c.e).toBe(SUIT); expect(b.c.geste).toBe(G.TREPIED_PORTE); expect(b.c.cas).toBe(1);
    expect(d()).toBeGreaterThan(SUIT_ECART - 0.4); expect(d()).toBeLessThan(SUIT_ECART + 1.2);
    expect(Math.hypot(b.c.ax - b.p.st.x, b.c.ay - b.p.st.y)).toBeLessThan(0.1);
    b.attend(() => b.c.e === RENTRE, 30, () => libre(b));
    b.attend(() => b.c.e === COURT, 60, () => libre(b));
    expect(b.c.cas).toBe(0); expect(Math.hypot(b.c.ax - PIED.x, b.c.ay - PIED.y)).toBeLessThan(0.1);
  });
  it('vous filez au loin : il renonce avant SUIT_MAX', () => {
    const b = troisieme(); let loin = 0;
    b.va(30, 40, 4); b.run(20, () => { loin = Math.max(loin, Math.hypot(b.p.st.x - PIED.x, b.p.st.y - PIED.y)); });
    expect(loin).toBeLessThan(SUIT_MAX + 1); expect(b.c.e).not.toBe(SUIT); expect(Math.hypot(b.p.st.x - POSTE.x, b.p.st.y - POSTE.y)).toBeLessThan(6);
  });
  it('vous restez là : il n\'attend pas sans fin', () => {
    const b = troisieme(); b.run(20); expect(b.c.e).not.toBe(RESTE); expect(b.c.e).not.toBe(SUIT);
  });
});
describe('mêmes règles que tout le monde', () => {
  it('cogné pendant qu\'il porte le trépied : relevé, il le rapporte', () => {
    const b = troisieme(); b.va(-8, 47, 1.4); b.run(2); expect(b.c.e).toBe(SUIT);
    b.cogne(); b.e.x = 8; b.e.y = 44; b.run(40);
    expect(b.c.cas).toBe(0); expect(Math.hypot(b.c.ax - PIED.x, b.c.ay - PIED.y)).toBeLessThan(0.1); libre(b);
  });
  it('câlin pendant qu\'il porte le trépied : il le rapporte avant de reprendre', () => {
    const b = troisieme(); b.va(-8, 47, 1.4); b.run(2); expect(b.c.e).toBe(SUIT);
    b.enlace(); b.e.x = 8; b.e.y = 44; b.attend(() => b.c.e === RENTRE, 9); b.run(0.1); expect(b.c.geste).toBe(G.TREPIED_PORTE);
    b.run(30); expect(b.c.cas).toBe(0); expect(Math.hypot(b.c.ax - PIED.x, b.c.ay - PIED.y)).toBeLessThan(0.1);
  });
  it('un câlin : il oublie, et reprend sa prise', () => {
    const b = neuf(); passe(b); b.run(8); expect(b.c.temps).toBe(1);
    b.enlace(); b.run(7); expect(b.c.temps).toBe(0); expect(b.gestes).toContain(G.RESTEZ);
    b.attend(() => b.c.e === VERIFIE, 30); expect(V_PIED).toBe(b.e.vehicule);
  });
});
describe('le trépied ne se traverse pas', () => {
  /** Attend qu'il soit loin de son trépied, au début d'une prise. */
  const debout = (): B => { const b = neuf(); b.attend(() => b.c.e === MARCHE && b.c.te > 0.5, 30); return b; };
  const releve = (b: B): void => { b.attend(() => b.c.cas === 0, 30); expect(b.c.geste).not.toBe(G.TREPIED); libre(b); };
  it('vous à pied dedans : il tombe, attend que vous sortiez, puis le relève à portée de main', () => {
    const b = debout(); Object.assign(b.e, { x: b.c.ax + 0.3, y: b.c.ay }); b.pas();
    expect(b.c.cas).toBe(A_TERRE); expect(Math.cos(b.c.note)).toBeLessThan(-0.9);
    b.run(12); expect(b.c.cas).toBe(A_TERRE);
    b.e.x = 8; b.e.y = 44;
    let main = 9; b.attend(() => b.c.cas === 0, 30, () => { if (b.c.geste === G.TREPIED) main = Math.min(main, Math.hypot(b.c.ax - b.p.st.x, b.c.ay - b.p.st.y)); });
    expect(main).toBeLessThan(PORTEE);
  });
  it('un promeneur, et votre voiture : la même chose ; à un mètre, rien', () => {
    const loin = debout(); loin.fixes.push([loin.passant(), loin.c.ax + 1, loin.c.ay]); loin.run(1); expect(loin.c.cas).toBe(0);
    const b = debout(); const i = b.passant(); b.fixes.push([i, b.c.ax - 0.3, b.c.ay]); b.run(0.2); expect(b.c.cas).toBe(A_TERRE);
    b.fixes.length = 0; b.peds[i].st.y = 30; releve(b);
    const v = debout(); Object.assign(v.e, { x: v.c.ax + 2, y: v.c.ay, h: 0, vehicule: V_VOITURE }); v.run(0.1); expect(v.c.cas).toBe(A_TERRE);
  });
  it('dans sa main, il ne tombe sur personne', () => {
    const b = troisieme(); b.va(-8, 47, 1.4); b.run(2); expect(b.c.cas).toBe(PORTE);
    b.e.x = b.p.st.x + 0.3; b.e.y = b.p.st.y; b.run(0.5); expect(b.c.cas).toBe(PORTE);
  });
});
