// Essais unitaires de la rame banlieue visitable voie 2 et du trajet cadencé Saint-Lazare ↔ Pont-Cardinet (PR 2 & PR 3).
import { describe, expect, it } from 'vitest';
import {
  COULOIR,
  CYCLE_TRAIN,
  PORTES_Y,
  RAME_V2,
  TRAJET_M,
  cycleTrain,
  dansRame,
  facteurTunnel,
  lazareMonde,
  mondeLazare,
  presRame,
  solidesRame,
} from '@shared/train';
import type { BoxShape } from '@shared/world';

/** Vrai si le point monde `(wx, wy)` heurte une boîte tournée (marge `r`). */
function toucheBoite(b: BoxShape, wx: number, wy: number, r = 0.35): boolean {
  const c = b.ca ?? 1;
  const s = b.sa ?? 0;
  const dx = wx - b.x;
  const dy = wy - b.y;
  const lx = dx * c + dy * s;
  const ly = dy * c - dx * s;
  return Math.abs(lx) < b.hw + r && Math.abs(ly) < b.hh + r;
}

describe('rame voie 2 et trajet Saint-Lazare ↔ Pont-Cardinet (PR 2 & PR 3)', () => {
  it('convertit proprement entre repère local de lazare et monde', () => {
    for (const [lx, ly] of [[0, 0], [-9.6, 57.5], [-14.0, 80.0], [14.0, 100.0]]) {
      const w = lazareMonde(lx, ly);
      const back = mondeLazare(w.x, w.y);
      expect(back.lx).toBeCloseTo(lx, 4);
      expect(back.ly).toBeCloseTo(ly, 4);
    }
  });

  it('détecte l\'intérieur de la rame, mais pas le quai ni la voie voisine ni le niveau bas', () => {
    const centre = lazareMonde(RAME_V2.xVoie, PORTES_Y[1]);
    expect(dansRame(centre.x, centre.y, 3.74)).toBe(true);
    expect(dansRame(centre.x, centre.y, 0.1)).toBe(false);

    const quai = lazareMonde(-14.0, PORTES_Y[1]);
    expect(dansRame(quai.x, quai.y, 3.74)).toBe(false);
    expect(presRame(quai.x, quai.y)).toBe(true);

    const voie3 = lazareMonde(-4.4, PORTES_Y[1]);
    expect(dansRame(voie3.x, voie3.y, 3.74)).toBe(false);
  });

  it('les 3 doubles portes laissent passer à pied ouvertes, bloquent fermées, et quaiVide sécurise la voie vide', () => {
    const { fixes, portes, quaiVide, aire } = solidesRame();
    expect(portes).toHaveLength(3);
    expect(quaiVide).toHaveLength(1);
    expect(fixes.length).toBeGreaterThanOrEqual(7);

    const seuil = lazareMonde(RAME_V2.xVoie - RAME_V2.hw, PORTES_Y[0]);
    expect(toucheBoite(aire, seuil.x, seuil.y, 0)).toBe(true);
    expect(toucheBoite(quaiVide[0] as BoxShape, seuil.x, seuil.y, 0.35)).toBe(true);

    for (const py of PORTES_Y) {
      const p = lazareMonde(RAME_V2.xVoie - RAME_V2.hw, py);
      expect(fixes.some(b => toucheBoite(b as BoxShape, p.x, p.y, 0.35))).toBe(false);
      expect(portes.some(b => toucheBoite(b as BoxShape, p.x, p.y, 0.35))).toBe(true);
    }

    const entrePortes = lazareMonde(RAME_V2.xVoie - RAME_V2.hw, (PORTES_Y[0] + PORTES_Y[1]) / 2);
    expect(fixes.some(b => toucheBoite(b as BoxShape, entrePortes.x, entrePortes.y, 0.2))).toBe(true);
    const paroiEst = lazareMonde(RAME_V2.xVoie + RAME_V2.hw, PORTES_Y[1]);
    expect(fixes.some(b => toucheBoite(b as BoxShape, paroiEst.x, paroiEst.y, 0.2))).toBe(true);
  });

  it('enchaîne un cycle cadencé complet embarquement → alerte → aller → terminus → retour', () => {
    const tAlerte = CYCLE_TRAIN.embarquement;
    const tAller = tAlerte + CYCLE_TRAIN.alerte;
    const tTerm = tAller + CYCLE_TRAIN.aller;
    const tRetour = tTerm + CYCLE_TRAIN.terminus;

    const e0 = cycleTrain(5);
    expect(e0.phase).toBe('embarquement');
    expect(e0.aQuai).toBe(true);
    expect(e0.s).toBe(0);
    expect(e0.ouverture).toBe(1);
    expect(e0.passable).toBe(true);

    const eAlerte = cycleTrain(tAlerte + 0.5);
    expect(eAlerte.phase).toBe('alerte');
    expect(eAlerte.aQuai).toBe(true);

    // Mi-parcours aller : vitesse maximale positive, rame croisée présente
    const eAller = cycleTrain(tAller + CYCLE_TRAIN.aller * 0.5);
    expect(eAller.phase).toBe('aller');
    expect(eAller.aQuai).toBe(false);
    expect(eAller.s).toBeCloseTo(TRAJET_M * 0.5, 1);
    expect(eAller.v).toBeGreaterThan(20);
    expect(eAller.sCroisee).not.toBeNull();

    // Halte Pont-Cardinet
    const eTerm = cycleTrain(tTerm + 2);
    expect(eTerm.phase).toBe('terminus');
    expect(eTerm.aQuai).toBe(false);
    expect(eTerm.s).toBe(TRAJET_M);
    expect(eTerm.v).toBe(0);

    // Mi-parcours retour : vitesse négative vers Saint-Lazare
    const eRetour = cycleTrain(tRetour + CYCLE_TRAIN.retour * 0.5);
    expect(eRetour.phase).toBe('retour');
    expect(eRetour.aQuai).toBe(false);
    expect(eRetour.s).toBeCloseTo(TRAJET_M * 0.5, 1);
    expect(eRetour.v).toBeLessThan(-20);
    expect(eRetour.sCroisee).not.toBeNull();

    // Périodicité exacte
    expect(cycleTrain(17 + CYCLE_TRAIN.total)).toEqual(cycleTrain(17));
  });

  it('calcule l\'ombre et la résonance sous le Pont de l\'Europe et dans le tunnel des Batignolles', () => {
    expect(facteurTunnel(0)).toBe(0);
    const sPont = (COULOIR.pontY0 + COULOIR.pontY1) / 2 - (RAME_V2.y0 + RAME_V2.longueur / 2);
    expect(facteurTunnel(sPont)).toBeGreaterThan(0.3);
    const sTunnel = (COULOIR.tunnelY0 + COULOIR.tunnelY1) / 2 - (RAME_V2.y0 + RAME_V2.longueur / 2);
    expect(facteurTunnel(sTunnel)).toBeGreaterThan(0.8);
  });

  it('permet de marcher du quai 1-2 jusque dans la rame voie 2 (portes ouvertes) puis de traverser les 3 voitures', async () => {
    const { ouvrirZone, fermerZone, poserRonds } = await import('@shared/world');
    const { makeWalker, stepWalker } = await import('@shared/walker');
    const { LAZARE_O } = await import('@shared/train');
    const { fixes, portes, quaiVide, aire } = solidesRame();
    // Boîte exacte du quai 1-2 (lazare.py : x = -14,0, hw = 2,28 → bord est à -11,72)
    const cQuai = lazareMonde(-14.0, 74.65);
    const quai12: BoxShape = { kind: 'box', x: cQuai.x, y: cQuai.y, hw: 2.28, hh: 33.35, ca: LAZARE_O.ca, sa: LAZARE_O.sa, tag: 'zone-aire' };

    const sim = {
      nom: 'test-train-marche',
      aire: [quai12, aire],
      solides: [...fixes, ...portes, ...quaiVide],
      trottoirs: [],
    };
    ouvrirZone(sim, -2);
    try {
      // Portes ouvertes et rame à quai
      poserRonds(quaiVide, false);
      poserRonds(portes, false);

      const cfg = { speed: 4.5, accel: 30, turn: 10, radius: 0.35 };
      const depart = lazareMonde(-13.2, PORTES_Y[0]);
      const w = makeWalker(depart.x, depart.y, 0);
      // Marcher tout droit vers +x local (du quai 1-2 vers le centre de la rame voie 2)
      for (let i = 0; i < 60; i++) stepWalker(w, LAZARE_O.ca, LAZARE_O.sa, cfg, [], 1 / 60);
      expect(dansRame(w.x, w.y, RAME_V2.zPlancher)).toBe(true);

      // Continuer tout droit vers +y local à travers les 3 voitures jusqu'à la voiture 3
      for (let i = 0; i < 600; i++) stepWalker(w, -LAZARE_O.sa, LAZARE_O.ca, cfg, [], 1 / 60);
      expect(mondeLazare(w.x, w.y).ly).toBeGreaterThan(PORTES_Y[2] - 2);

      // Portes fermées : impossible d'entrer depuis le quai
      poserRonds(portes, true);
      const w2 = makeWalker(depart.x, depart.y, 0);
      for (let i = 0; i < 80; i++) stepWalker(w2, LAZARE_O.ca, LAZARE_O.sa, cfg, [], 1 / 60);
      expect(dansRame(w2.x, w2.y, RAME_V2.zPlancher)).toBe(false);
    } finally {
      poserRonds(quaiVide, true);
      poserRonds(portes, true);
      fermerZone('test-train-marche', -2);
    }
  });
});
