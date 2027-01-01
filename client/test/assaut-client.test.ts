// L'Assaut côté client (T1435) : le manche, l'accélération du regard, l'aide à la visée, l'achat conseillé, les réglages gardés.
import { describe, expect, it } from 'vitest';
import { prixArticle } from '@shared/assaut/armes';
import { creerMonde } from '@shared/assaut/collision';
import type { Soldat } from '@shared/assaut/types';
import { acceleration, COURSE, LENT, MANCHE, manche, MORTE, RAPIDE_K, VITE } from '../src/jeu/assaut/gestes';
import { aider, aideVide, FREIN } from '../src/jeu/assaut/visee';
import { conseil } from '../src/jeu/assaut/conseil';
import { lireReglages } from '../src/jeu/assaut/reglages';

const marche = () => ({ avant: 0, cote: 0, marche: false });
describe('manche', () => {
  it('zone morte, marche lente à peine poussé, course au bout', () => {
    expect(manche(marche(), 0, -MANCHE * (MORTE - 0.02))).toEqual({ avant: 0, cote: 0, marche: false });
    const lent = manche(marche(), 0, -MANCHE * (COURSE - 0.05)), vite = manche(marche(), 0, -MANCHE * 2);
    expect(lent.marche).toBe(true); expect(lent.avant).toBeGreaterThan(0); expect(lent.avant).toBeLessThanOrEqual(1.001);
    expect(vite.marche).toBe(false); expect(vite.avant).toBeCloseTo(1, 6); expect(vite.cote).toBeCloseTo(0, 6);
  });
});
describe('accélération du regard', () => {
  it('neutre en geste lent, plafonnée en geste vif, croissante entre les deux', () => {
    expect(acceleration(LENT)).toBe(1); expect(acceleration(VITE * 3)).toBeCloseTo(RAPIDE_K, 6);
    expect(acceleration((LENT + VITE) / 2)).toBeGreaterThan(1); expect(acceleration((LENT + VITE) / 2)).toBeLessThan(RAPIDE_K);
  });
});

const soldat = (p: Partial<Soldat>): Soldat => ({ x: 0, y: 0, z: 0, hauteur: 1.8, vivant: true, equipe: 0, camp: 'attaque', argent: 800, armure: 0, casque: false, kit: false, principale: null, secondaire: null, grenades: { explosive: 0, fumigene: 0, aveuglante: 0 }, ...p }) as Soldat;
const libre = creerMonde([]);
describe('aide à la visée', () => {
  const moi = soldat({}), en = soldat({ x: 10, equipe: 1 });
  // monde sans mur : la vue n'est jamais coupée
  const aide = (yaw: number, autres: Soldat[], fumees = []) => aider(aideVide(), moi, yaw, -0.04, autres, fumees, libre);
  it('freine et tire sur la silhouette d\'un adversaire, pas d\'un équipier ni d\'un mort', () => {
    const a = aide(0.01, [en]);
    expect(a.cible).toBe(true); expect(a.frein).toBeLessThan(1); expect(a.frein).toBeGreaterThanOrEqual(FREIN); expect(a.dyaw).toBeCloseTo(-0.01, 2);
    expect(aide(0.01, [soldat({ x: 10 })]).cible).toBe(false);
    expect(aide(0.01, [soldat({ x: 10, equipe: 1, vivant: false })]).cible).toBe(false);
    expect(aide(0.6, [en]).cible).toBe(false);
  });
});
describe('achat conseillé', () => {
  const cout = (l: ReturnType<typeof conseil>) => l.reduce((n, a) => n + prixArticle(a), 0);
  it('ne dépasse jamais l\'argent et ne reprend pas ce qu\'on a', () => {
    for (const argent of [0, 800, 1900, 3400, 5000, 16000]) expect(cout(conseil(soldat({ argent })))).toBeLessThanOrEqual(argent);
    expect(conseil(soldat({ argent: 16000 }))).toContain('assaut');
    expect(conseil(soldat({ argent: 16000, armure: 100, casque: true }))).not.toContain('armure');
  });
});
describe('réglages', () => {
  it('borne ce qui est relu et revient aux défauts sur une valeur abîmée', () => {
    expect(lireReglages('{').niveau).toBe('normal');
    const r = lireReglages(JSON.stringify({ niveau: 'x', sens: 99, sensViser: -1, tirAuto: 'oui', tues: 3.7 }));
    expect([r.niveau, r.sens, r.sensViser, r.tirAuto, r.tues]).toEqual(['normal', 3, 0.3, false, 3]);
  });
});
