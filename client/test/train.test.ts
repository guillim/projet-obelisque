// Essais unitaires de la rame banlieue visitable voie 2 et du trajet cadencé Saint-Lazare ↔ Pont-Cardinet (PR 2 & PR 3).
import { describe, expect, it } from 'vitest';
import {
  CARDINET_O,
  COULOIR,
  CYCLE_TRAIN,
  LAZARE_O,
  MARCHE_RAME,
  PORTES_Y,
  PORTES_Y_CARDINET,
  RAME_CARDINET,
  RAME_V2,
  TRAJET_M,
  capMondeRame,
  cardinetMonde,
  cycleTrain,
  dansRame,
  dansRameCardinet,
  facteurTunnel,
  lazareMonde,
  mondeCardinet,
  mondeLazare,
  pasMarcheRame,
  pointChargementGare,
  presRame,
  presRameCardinet,
  solidesRame,
  solidesRameCardinet,
} from '@shared/train';
import type { BoxShape } from '@shared/world';
import { rangEn, ZONES } from '@shared/zones';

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

describe('rame voie 2 et aller-retour Saint-Lazare ↔ Pont-Cardinet (PR 2 à PR 5)', () => {
  it('convertit proprement entre repères locaux de lazare / cardinet et monde', () => {
    for (const [lx, ly] of [[0, 0], [-9.6, 57.5], [-14.0, 80.0], [14.0, 100.0]]) {
      const w = lazareMonde(lx, ly);
      const back = mondeLazare(w.x, w.y);
      expect(back.lx).toBeCloseTo(lx, 4);
      expect(back.ly).toBeCloseTo(ly, 4);
    }
    for (const [lx, ly] of [[0, 0], [4.25, 24.0], [15.0, 65.0]]) {
      const w = cardinetMonde(lx, ly);
      const back = mondeCardinet(w.x, w.y);
      expect(back.lx).toBeCloseTo(lx, 4);
      expect(back.ly).toBeCloseTo(ly, 4);
    }
  });

  it('détecte l\'intérieur de la rame à Saint-Lazare et à Pont-Cardinet, sans confondre quai ni niveau haut', () => {
    const centre = lazareMonde(RAME_V2.xVoie, PORTES_Y[1]);
    expect(dansRame(centre.x, centre.y, 3.74)).toBe(true);
    expect(dansRame(centre.x, centre.y, 0.1)).toBe(false);

    const quai = lazareMonde(-14.0, PORTES_Y[1]);
    expect(dansRame(quai.x, quai.y, 3.74)).toBe(false);
    expect(presRame(quai.x, quai.y)).toBe(true);

    const voie3 = lazareMonde(-4.4, PORTES_Y[1]);
    expect(dansRame(voie3.x, voie3.y, 3.74)).toBe(false);

    // Pont-Cardinet : intérieur rame voie 2 à z = 0,14 m, mais pas sur la passerelle à z = 3,70 m
    const centreC = cardinetMonde(RAME_CARDINET.xVoie, PORTES_Y_CARDINET[1]);
    expect(dansRameCardinet(centreC.x, centreC.y, RAME_CARDINET.zPlancher)).toBe(true);
    expect(dansRameCardinet(centreC.x, centreC.y, 3.7)).toBe(false);
    const quaiC = cardinetMonde(0.5, PORTES_Y_CARDINET[1]);
    expect(dansRameCardinet(quaiC.x, quaiC.y, 0.1)).toBe(false);
    expect(presRameCardinet(quaiC.x, quaiC.y, 0.1)).toBe(true);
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

  it('enchaîne un cycle cadencé complet 30s Saint-Lazare → 20s aller → 30s Pont-Cardinet → 20s retour (100 s)', () => {
    const tAlerte = CYCLE_TRAIN.embarquement;
    const tAller = tAlerte + CYCLE_TRAIN.alerte;
    const tTerm = tAller + CYCLE_TRAIN.aller;
    const tAlerteCard = tTerm + CYCLE_TRAIN.terminus;
    const tRetour = tAlerteCard + CYCLE_TRAIN.alerteCardinet;
    expect(tAller).toBe(30);
    expect(tTerm).toBe(50);
    expect(tRetour).toBe(80);
    expect(CYCLE_TRAIN.total).toBe(100);

    const e0 = cycleTrain(5);
    expect(e0.phase).toBe('embarquement');
    expect(e0.aQuai).toBe(true);
    expect(e0.aQuaiCardinet).toBe(false);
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
    expect(eAller.aQuaiCardinet).toBe(false);
    expect(eAller.s).toBeCloseTo(TRAJET_M * 0.5, 1);
    expect(eAller.v).toBeGreaterThan(20);
    expect(eAller.sCroisee).not.toBeNull();

    // Halte Pont-Cardinet : portes ouvertes côté quai A (26 s + 4 s d'alerte)
    const eTerm = cycleTrain(tTerm + 5);
    expect(eTerm.phase).toBe('terminus');
    expect(eTerm.aQuai).toBe(false);
    expect(eTerm.aQuaiCardinet).toBe(true);
    expect(eTerm.s).toBe(TRAJET_M);
    expect(eTerm.sCardinet).toBe(0);
    expect(eTerm.ouvertureCardinet).toBe(1);
    expect(eTerm.passableCardinet).toBe(true);
    expect(eTerm.v).toBe(0);

    const eAlerteCard = cycleTrain(tAlerteCard + 0.5);
    expect(eAlerteCard.phase).toBe('alerteCardinet');
    expect(eAlerteCard.aQuaiCardinet).toBe(true);

    // Mi-parcours retour : vitesse négative vers Saint-Lazare
    const eRetour = cycleTrain(tRetour + CYCLE_TRAIN.retour * 0.5);
    expect(eRetour.phase).toBe('retour');
    expect(eRetour.aQuai).toBe(false);
    expect(eRetour.aQuaiCardinet).toBe(false);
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
      poserRonds(quaiVide, false);
      poserRonds(portes, false);

      const cfg = { speed: 4.5, accel: 30, turn: 10, radius: 0.35 };
      const depart = lazareMonde(-13.2, PORTES_Y[0]);
      const w = makeWalker(depart.x, depart.y, 0);
      for (let i = 0; i < 60; i++) stepWalker(w, LAZARE_O.ca, LAZARE_O.sa, cfg, [], 1 / 60);
      expect(dansRame(w.x, w.y, RAME_V2.zPlancher)).toBe(true);

      for (let i = 0; i < 600; i++) stepWalker(w, -LAZARE_O.sa, LAZARE_O.ca, cfg, [], 1 / 60);
      expect(mondeLazare(w.x, w.y).ly).toBeGreaterThan(PORTES_Y[2] - 2);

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

  it('permet de descendre à pied sur le quai A de Pont-Cardinet puis de remonter dans la rame retour', async () => {
    const { ouvrirZone, fermerZone, poserRonds } = await import('@shared/world');
    const { makeWalker, stepWalker } = await import('@shared/walker');
    const { fixes, portes, quaiVide, aire } = solidesRameCardinet();
    // Boîte exacte du quai A de `cardinet` (x = 0, hw = 2,40)
    const cQuai = cardinetMonde(0.0, 29.5);
    const quaiA: BoxShape = { kind: 'box', x: cQuai.x, y: cQuai.y, hw: 2.4, hh: 31.5, ca: CARDINET_O.ca, sa: CARDINET_O.sa, tag: 'zone-aire' };

    const sim = {
      nom: 'test-train-cardinet',
      aire: [quaiA, aire],
      solides: [...fixes, ...portes, ...quaiVide],
      trottoirs: [],
    };
    ouvrirZone(sim, -1);
    try {
      poserRonds(quaiVide, false);
      poserRonds(portes, false);

      const cfg = { speed: 4.5, accel: 30, turn: 10, radius: 0.35 };
      // Départ à l'intérieur de la rame à Pont-Cardinet → sortie vers le quai A (-x local)
      const dedans = cardinetMonde(RAME_CARDINET.xVoie, PORTES_Y_CARDINET[1]);
      const w = makeWalker(dedans.x, dedans.y, 0);
      expect(dansRameCardinet(w.x, w.y, RAME_CARDINET.zPlancher)).toBe(true);
      for (let i = 0; i < 65; i++) stepWalker(w, -CARDINET_O.ca, -CARDINET_O.sa, cfg, [], 1 / 60);
      expect(dansRameCardinet(w.x, w.y, 0.1)).toBe(false);
      expect(mondeCardinet(w.x, w.y).lx).toBeLessThan(2.0);

      // Remontée à pied depuis le quai A (+x local) dans la rame retour
      for (let i = 0; i < 65; i++) stepWalker(w, CARDINET_O.ca, CARDINET_O.sa, cfg, [], 1 / 60);
      expect(dansRameCardinet(w.x, w.y, RAME_CARDINET.zPlancher)).toBe(true);
    } finally {
      poserRonds(quaiVide, true);
      poserRonds(portes, true);
      fermerZone('test-train-cardinet', -1);
    }
  });

  it('cible un point dans l\'aire statique du catalogue pour ouvrir lazare et cardinet via allerZones', () => {
    const pCar = pointChargementGare('cardinet');
    const kCar = rangEn(pCar.x, pCar.y, -1);
    expect(kCar).toBeGreaterThanOrEqual(0);
    expect(ZONES[kCar].nom).toBe('cardinet');

    const pLaz = pointChargementGare('lazare');
    const kLaz = rangEn(pLaz.x, pLaz.y, -1);
    expect(kLaz).toBeGreaterThanOrEqual(0);
    expect(ZONES[kLaz].nom).toBe('lazare');

    // Garde-fou de régression : l'axe de voie 2 est hors aire statique avant `completerZone`
    const voieCar = cardinetMonde(RAME_CARDINET.xVoie, PORTES_Y_CARDINET[1]);
    expect(rangEn(voieCar.x, voieCar.y, -1)).toBe(-1);
    const voieLaz = lazareMonde(RAME_V2.xVoie, PORTES_Y[1]);
    expect(rangEn(voieLaz.x, voieLaz.y, -1)).toBe(-1);
  });

  it('permet de se balader librement dans les 3 voitures pendant le trajet en restant borné au couloir', () => {
    const e = { dx: 0, dy: 10, vx: 0, vy: 0, capLocal: Math.PI / 2 };

    // Marche vers l'avant (voiture 1 → voiture 3) jusqu'à la cloison nord
    for (let i = 0; i < 1200; i++) pasMarcheRame(e, 0, 1, 1 / 60);
    expect(e.dy).toBeCloseTo(MARCHE_RAME.dyMax, 4);
    expect(e.vy).toBe(0);

    // Marche latérale contre les banquettes ouest puis est : bornée à ±dxMax
    for (let i = 0; i < 120; i++) pasMarcheRame(e, -1, 0, 1 / 60);
    expect(e.dx).toBeCloseTo(-MARCHE_RAME.dxMax, 4);
    expect(e.vx).toBe(0);
    for (let i = 0; i < 120; i++) pasMarcheRame(e, 1, 0, 1 / 60);
    expect(e.dx).toBeCloseTo(MARCHE_RAME.dxMax, 4);

    // Marche arrière jusqu'à la cloison cabine sud
    for (let i = 0; i < 1400; i++) pasMarcheRame(e, 0, -1, 1 / 60);
    expect(e.dy).toBeCloseTo(MARCHE_RAME.dyMin, 4);

    // Relâchement du joystick : arrêt net
    for (let i = 0; i < 60; i++) pasMarcheRame(e, 0, 0, 1 / 60);
    expect(e.vx).toBe(0);
    expect(e.vy).toBe(0);

    // Cap monde cohérent avec l'axe +y de la gare
    const capLaz = capMondeRame(LAZARE_O, Math.PI / 2);
    expect(Math.cos(capLaz)).toBeCloseTo(-LAZARE_O.sa, 5);
    expect(Math.sin(capLaz)).toBeCloseTo(LAZARE_O.ca, 5);
    const capCar = capMondeRame(CARDINET_O, Math.PI / 2);
    expect(Math.cos(capCar)).toBeCloseTo(-CARDINET_O.sa, 5);
    expect(Math.sin(capCar)).toBeCloseTo(CARDINET_O.ca, 5);
  });
});
