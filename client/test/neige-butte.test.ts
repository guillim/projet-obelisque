// T1254 : l'état de la neige de la Butte (jeu/neige-butte.ts) : ordre des abonnés, fondu, attente bornée du chantier, sorties en cours de route.
import { beforeEach, describe, expect, it } from 'vitest';
import { arreterNeige, brancherNeige, demarrerNeige, enNeige, FONDU, neigeButte, pasNeige } from '../src/jeu/neige-butte';

const DT = 1 / 60, vus: string[] = []; let morceaux = 0, infini = false;
brancherNeige({ *preparer() { vus.push('a+'); for (let i = 0; infini || i < 5; i++) { morceaux++; yield; if (infini && morceaux > 5000) return; } }, debut: () => vus.push('a'), fin: () => vus.push('a-') });
brancherNeige({ debut: () => vus.push('b'), fin: () => vus.push('b-') });
const passer = (s: number, budget = 3) => { for (let i = 0; i < Math.round(s / DT); i++) pasNeige(DT, budget); };

describe('neige de la Butte : état', () => {
  beforeEach(() => { arreterNeige(true); vus.length = morceaux = 0; infini = false; });
  it('entre en 3 s, l\'hiver posé sous le voile plein, puis ressort dans l\'ordre inverse', () => {
    expect(arreterNeige()).toBe(false); expect(demarrerNeige()).toBe(true); expect(demarrerNeige()).toBe(false);
    let bascule = -1; for (let i = 0; i < 180 && bascule < 0; i++) { pasNeige(DT); if (enNeige()) bascule = neigeButte.voile; }
    expect(bascule).toBe(1); expect(vus).toEqual(['a+', 'a', 'b']);
    passer(FONDU.duree); expect(neigeButte).toEqual({ phase: 'hiver', voile: 0 });
    expect(arreterNeige()).toBe(true); passer(FONDU.duree * FONDU.plein - 0.05); expect(enNeige()).toBe(true);
    passer(0.1); expect(enNeige()).toBe(false); expect(neigeButte.voile).toBe(1);
    passer(FONDU.duree); expect(neigeButte).toEqual({ phase: 'ete', voile: 0 }); expect(vus).toEqual(['a+', 'a', 'b', 'b-', 'a-']);
  });
  it('quitter le lieu rend l\'été dans l\'instant, à tout moment du fondu, une seule fois', () => {
    for (const s of [0.1, 1, 1.5, 2.9, 4]) { vus.length = 0; demarrerNeige(); passer(s); expect(arreterNeige(true)).toBe(true); expect(arreterNeige(true)).toBe(false); expect(neigeButte).toEqual({ phase: 'ete', voile: 0 }); expect(enNeige()).toBe(false); expect(vus.filter(v => v === 'a-')).toHaveLength(1); passer(4); expect(enNeige()).toBe(false); }
  });
  it('un chantier trop long est fini d\'un bloc après l\'attente : le voile ne reste jamais plein', () => {
    infini = true; demarrerNeige(); passer(FONDU.duree * FONDU.plein + FONDU.attente - 0.2, 0); expect(enNeige()).toBe(false); expect(neigeButte.voile).toBe(1);
    passer(0.4, 0); expect(enNeige()).toBe(true);
    passer(FONDU.duree, 0); expect(neigeButte.phase).toBe('hiver');
  });
});
