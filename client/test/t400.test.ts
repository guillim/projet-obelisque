// T400 : un groupe de bagarreurs vient au complet et frappe à tour de rôle (vrai pas de jeu, banc t400-banc.ts ; la course : t400-course.test.ts).
import { describe, expect, it } from 'vitest';
import { H, me, peds, minds, crowd, remise, un, duree, sortis, moiA, poser, tourneVers, bloque, frapperBande, bande, dist, suivre, ICI, impacts, K_ME, receivePunch, onHugged, rendrePassants, apaiser, BG_ANNEAU, BG_COUPS, BG_ECART, BG_REPIT } from './t400-banc';
import { specX, specY } from '@shared/concert';
import { C_BAGARREUR } from '@shared/npc';

describe('un groupe de bagarreurs', () => {
  it('cinq viennent tous et frappent à tour de rôle : 0,7 s au moins entre deux, rien au sol ni dans les 1,5 s après, fin à la deuxième chute', () => {
    const g = bande(5), l = frapperBande(g);
    for (const p of l) { expect(minds[p].pours).toBeGreaterThan(0); expect(minds[p].bg).toBeTruthy(); expect(minds[p].coups).toBe(BG_COUPS); }
    const r = suivre(l, 30);
    console.log('cinq', JSON.stringify({ gestes: r.gestes.map(q => [+q.t.toFixed(2), l.indexOf(q.de), q.pied ? 'pied' : 'poing']), portes: r.portes.length, chutes: r.chutes.map(t => +t.toFixed(2)), releves: r.releves.map(t => +t.toFixed(2)), fin: +r.fin.toFixed(2) }));
    expect(r.portes.length).toBeGreaterThanOrEqual(5);
    expect(new Set(r.portes.map(q => q.de)).size).toBeGreaterThanOrEqual(4);
    for (const p of l) expect(r.portes.filter(q => q.de === p).length).toBeLessThanOrEqual(BG_COUPS);
    expect(r.gestes.some(q => q.pied) && r.gestes.some(q => !q.pied)).toBe(true);
    for (let k = 1; k < r.gestes.length; k++) expect(r.gestes[k].t - r.gestes[k - 1].t).toBeGreaterThanOrEqual(BG_ECART - 0.02);
    expect(r.gestes.filter(q => q.bas)).toEqual([]);
    expect(r.releves.length).toBeGreaterThanOrEqual(1);
    for (const t of r.releves) for (const q of r.gestes) if (q.t > t) expect(q.t - t).toBeGreaterThanOrEqual(BG_REPIT - 0.02);
    expect(r.chutes.length).toBe(2);
    expect(Math.abs(r.fin - r.chutes[1])).toBeLessThan(0.1);
    expect(r.gestes.filter(q => q.t > r.fin)).toEqual([]);
    for (const p of l) if (sortis().length && minds[p].pers.souvenirs) expect(minds[p].pers.souvenirs.filter(q => !q.bon)).toEqual([]);
    moiA(-60, -100); duree(45); for (const i of g) expect(sortis()).not.toContain(i);
  });
  it('en attendant leur tour : en cercle autour de moi, à 0,6 m au moins les uns des autres, hors du décor, tournés vers moi', () => {
    for (const n of [5, 4]) {
      const l = frapperBande(bande(n));
      // à l'abri des coups : la cible qui court n'est pas frappée, mais ici elle ne bouge pas, on regarde pendant le répit
      let vu = 0, mini = 9, fond = 0, loin = 0, dos = 0;
      suivre(l, 20, () => {
        const b = minds[l[0]].bg; if (!b || !(b.repit > 0 && b.repit < 0.3)) return;
        vu++;
        for (const p of l) {
          const s = peds[p].st; fond = Math.max(fond, bloque(s.x, s.y));
          loin = Math.max(loin, Math.abs(dist(p, me.st.x, me.st.y) - BG_ANNEAU)); dos = Math.max(dos, tourneVers(p, me.st.x, me.st.y));
          for (const q of l) if (q !== p) mini = Math.min(mini, dist(p, peds[q].st.x, peds[q].st.y));
        }
      });
      console.log('cercle', n, { vu, mini, fond, loin, dos });
      expect(vu).toBeGreaterThan(10); expect(mini).toBeGreaterThan(0.6); expect(fond).toBeLessThan(0.05); expect(loin).toBeLessThan(0.6); expect(dos).toBeLessThan(0.5);
      rendrePassants(); moiA(-60, -100); for (const p of l) { minds[p].bg = null; minds[p].pours = 0; } duree(30);
    }
  });
  it('frapper l\'un d\'eux pendant la bagarre ne la relance pas : ni coups rendus en plus, ni durée, ni chutes', () => {
    const l = frapperBande(bande(5)); suivre(l, 2.2);
    const b = minds[l[0]].bg!; expect(b).toBeTruthy();
    const avant = { t: b.t, chutes: b.chutes, coups: l.map(p => minds[p].coups) };
    expect(avant.coups.some(c => c < BG_COUPS)).toBe(true);
    const k = avant.coups.findIndex(c => c < BG_COUPS), p = l[k];
    receivePunch(K_ME, p, 1, 1, 0, 0);
    expect(minds[p].bg).toBe(b); expect(minds[p].coups).toBe(avant.coups[k]); expect(b.t).toBe(avant.t); expect(b.chutes).toBe(avant.chutes);
    expect(l.map(q => minds[q].coups)).toEqual(avant.coups);
  });
  it('un câlin à l\'un d\'eux fait la paix avec tous', () => {
    const l = frapperBande(bande(5)); suivre(l, 1);
    onHugged(minds[l[2]], K_ME, minds);
    for (const p of l) { expect(minds[p].bg).toBeNull(); expect(minds[p].pours).toBe(0); }
    const r = suivre(l, 8); expect(r.gestes.filter(q => q.t > 0.5)).toEqual([]);
  });
  it('je monte en voiture ou change de monde : elle s\'arrête pour tous', () => {
    for (const finir of [() => { H.mode = 'car'; }, apaiser]) {
      remise();
      const l = frapperBande(bande(5)); suivre(l, 1); for (const p of l) expect(minds[p].bg).toBeTruthy();
      finir(); un();
      for (const p of l) { expect(minds[p].bg).toBeNull(); expect(minds[p].pours).toBe(0); }
    }
  });
  it('un ami au milieu ne reçoit aucun coup', () => {
    const g = bande(5); const x = specX(crowd, g[0]) + 0.9, y = specY(crowd, g[0]);
    const ami = poser(0, x + 0.7, y + 0.3); ami.fr = 90; ami.fl = K_ME; ami.dcd = 1e9;
    const l = frapperBande(g); let touche = 0, vises = 0;
    for (const p of l) expect(minds[p].bg).toBeTruthy();
    suivre(l, 20, () => { touche = Math.max(touche, peds[0].stag, peds[0].down); for (const m of impacts) if (m.to === 0) vises++; });
    expect(vises).toBe(0); expect(touche).toBe(0);
  });
  it('un bagarreur seul : un coup rendu, puis quitte (conduite de T314)', () => {
    moiA(ICI.x, ICI.y); const m = poser(0, ICI.x + 1, ICI.y, C_BAGARREUR);
    receivePunch(K_ME, 0, 1, 1, 0, 0);
    let coups = 0; const vus = new Set<object>();
    duree(20, () => { for (const i of impacts) if (i.to === K_ME && !vus.has(i)) { vus.add(i); coups++; } });
    expect(m.bg).toBeNull(); expect(coups).toBe(1); expect(m.pours).toBe(0);
  });
});
