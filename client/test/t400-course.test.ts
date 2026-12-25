// T400 : en courant je leur échappe (vrai pas de jeu, banc t400-banc.ts ; à part de t400.test.ts, ces cas sont les plus longs).
import { describe, expect, it } from 'vitest';
import { H, me, minds, remise, un, frapperBande, bande, dist, impacts, K_ME } from './t400-banc';

describe('un groupe de bagarreurs', () => {
  // la course part dès que je suis debout et libre : avant le premier coup, entre deux chutes, au répit
  for (const quand of ['au coup', 'en cercle', 'relevé'] as const) it(`en courant je leur échappe (${quand}), quelle que soit la direction`, () => {
    const bilan: number[] = [];
    let libres = 0;
    for (let d = 0; d < 8; d++) {
      // le monde remis à neuf entre deux caps, comme avant chaque essai
      remise();
      const l = frapperBande(bande(5));
      let pret = false, coups = 0, parti = 0, loin = 0, fini = -1, x0 = 0, y0 = 0, fait = 0;
      const vus = new Set<object>();
      for (let k = 0; k < 40 * 60; k++) {
        un();
        const libre = me.down <= 0 && me.tilt === 0 && me.stag <= 0 && !impacts.some(m => m.to === K_ME), b = minds[l[0]].bg;
        if (!pret && libre) pret = quand === 'au coup' ? true : quand === 'en cercle' ? k > 90 && !!b : !!b && b.chutes === 1 && b.repit > 0;
        if (pret && !parti) { x0 = me.st.x; y0 = me.st.y; }
        if (pret) { fait = Math.max(fait, Math.hypot(me.st.x - x0, me.st.y - y0)); H.x = Math.cos(d * Math.PI / 4); H.y = Math.sin(d * Math.PI / 4); parti += 1 / 60; for (const m of impacts) if (m.to === K_ME && !vus.has(m)) { vus.add(m); if (parti > 0.3) coups++; } }
        loin = Math.max(loin, Math.min(...l.map(p => dist(p, me.st.x, me.st.y))));
        if (pret && fini < 0 && l.every(p => !minds[p].bg)) { fini = parti; break; }
        if (parti > 8) break;
      }
      H.x = H.y = 0;
      expect(pret).toBe(true);
      bilan.push(coups, +fait.toFixed(1), +loin.toFixed(1));
      // gêné par le décor, il ralentit et se fait reprendre : c'est le jeu ; en course libre, aucun coup
      if (fait > 5.5 * Math.min(parti, fini < 0 ? parti : fini)) { libres++; expect(coups).toBe(0); }
    }
    console.log('course', quand, bilan);
    expect(libres).toBeGreaterThanOrEqual(6);
  });
});
