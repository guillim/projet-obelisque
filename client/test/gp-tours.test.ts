// La course entière du Grand Prix, trois tours de huit voitures : à part de gp.test.ts, dont elle prenait plus de la moitié du temps (T768).
import { describe, expect, it } from 'vitest';
import { F1_CAR } from '@shared/car';
import { BARRIERES, classement, COULOIR, PILOTES, TOURS } from '@shared/gp';
import { STATICS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';
import { courir, largesT762 } from './gp-banc';

describe('grand prix : la course', () => {
  it('les concurrents bouclent les trois tours sans sortir de la piste, dans le désordre de leur adresse', () => {
    STATICS.push(...BARRIERES); inscrire(COULOIR);
    try {
      // T762 : où chacun roule, là où la piste est large
      const l = largesT762(), etale = l.map(() => ({ g: -Infinity, d: Infinity }));
      let pointe = 0;
      const { c, horsPiste } = courir(500, (s, e, v) => { pointe = Math.max(pointe, v); l.forEach(([a, b], i) => { if (s > a && s < b) { etale[i].g = Math.max(etale[i].g, e); etale[i].d = Math.min(etale[i].d, e); } }); });
      expect(pointe).toBeGreaterThan(F1_CAR.maxSpeed - 1);
      for (const e of etale) expect(e.g - e.d).toBeGreaterThan(2 * 6.5);
      expect(horsPiste).toBeLessThan(0);
      // T763 : meilleurs tours de 100 à 112 s environ (110 à 122 auparavant), pied au plancher dans les lignes droites
      const meilleurs = c.pilotes.map(p => p.meilleur);
      for (const p of c.pilotes) { expect(p.tour).toBe(TOURS); expect(p.meilleur).toBeGreaterThan(96); expect(p.meilleur).toBeLessThan(113.5); }
      expect(Math.max(...meilleurs) - Math.min(...meilleurs)).toBeGreaterThan(8);
      expect(c.ph).toBe('fini');
      const ordre = classement(c); expect(ordre.length).toBe(PILOTES);
      for (let i = 1; i < ordre.length; i++) expect(c.pilotes[ordre[i]].fini).toBeGreaterThanOrEqual(c.pilotes[ordre[i - 1]].fini);
      console.log('bord', horsPiste.toFixed(2), 'classement', ordre.join(' '), 'temps', ordre.map(k => c.pilotes[k].fini.toFixed(1)).join(' '), 'meilleurs', c.pilotes.map(p => p.meilleur.toFixed(1)).join(' '));
    } finally { desinscrire(COULOIR.nom); for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1); }
  });
});
