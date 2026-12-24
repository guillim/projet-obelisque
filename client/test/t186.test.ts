// T186 (B415) : la tête d'une personne couchée contre une voiture arrêtée n'entre pas dedans.
import { describe, expect, it } from 'vitest';
import { voituresSurCorps } from '../../shared/contacts';
import { ecartV, makeCar, rayonV } from '../../shared/car';
import { degage, depart } from '../../shared/gisant';
import { STATICS, type BoxShape } from '../../shared/world';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { makePeds, stepPeds } from '../../shared/peds';

const DT = 1 / 60;
const TETE = 0.86, CRANE = 0.1;   // m : l'os de la tête au plus loin (personnages.md), le crâne autour
const OX = 40, OY = 20;           // demi-place est : rien autour

/** Couché sur le dos à `loin` m de l'axe (ou du bout) d'une voiture arrêtée en (OX, OY), la tête ou les pieds vers elle ; 3 s. */
function couche(x: number, y: number, h: number) {
  const auto = makeCar(OX, OY, 0), p = makePeds(1)[0];
  Object.assign(p.st, { x: OX + x, y: OY + y, h, vx: 0, vy: 0 });
  p.tilt = Math.PI / 2; p.down = 30; p.spin = h; p.duo = 0; p.z = p.vz = 0;
  const pas = () => { depart(p); voituresSurCorps(p, [auto], undefined, DT, () => {}); };
  for (let n = 0; n < 3 / DT; n++) pas();
  /** Jeu (m) entre un point du corps, à `a` m de la racine vers la tête, et le flanc de la voiture. */
  const jeu = (a: number) => {
    const px = p.st.x - OX - Math.cos(h) * a, py = p.st.y - OY - Math.sin(h) * a, o = ecartV(auto);
    return Math.hypot(px - Math.max(-o, Math.min(o, px)), py) - rayonV(auto);
  };
  return { p, auto, jeu, pas };
}

describe('corps couché contre une voiture arrêtée (B415)', () => {
  const R = rayonV(makeCar(0, 0, 0)), O = ecartV(makeCar(0, 0, 0));
  it('par le flanc et par le bout, la tête reste dehors', () => {
    for (const [x, y, h] of [[0.3, R + 0.9, Math.PI / 2], [-0.6, -R - 0.9, -Math.PI / 2], [O + R + 0.9, 0.1, 0]]) {
      const c = couche(x, y, h);
      expect(c.jeu(TETE)).toBeGreaterThan(CRANE);
      // et il ne saute pas loin : la tête reste près de la tôle
      expect(c.jeu(TETE)).toBeLessThan(0.3);
    }
  });
  it('posé, il ne bouge plus du tout ; loin de la voiture, il ne bouge jamais', () => {
    const c = couche(0.3, R + 0.9, Math.PI / 2), { x, y } = c.p.st;
    for (let n = 0; n < 2 / DT; n++) c.pas();
    expect([c.p.st.x, c.p.st.y]).toEqual([x, y]);
    const loin = couche(0.3, R + 1.6, Math.PI / 2);
    expect([loin.p.st.x, loin.p.st.y]).toEqual([OX + 0.3, OY + R + 1.6]);
  });
  it('au relevé, pas de bond : 3 cm par pas au plus', () => {
    const c = couche(0.3, R + 0.9, Math.PI / 2);
    c.p.down = 0.05;
    let max = 0;
    for (let n = 0; n < 3 / DT; n++) {
      const { x, y } = c.p.st;
      stepPeds([c.p], [], DT, [null]);
      voituresSurCorps(c.p, [c.auto], undefined, DT, () => {});
      max = Math.max(max, Math.hypot(c.p.st.x - x, c.p.st.y - y));
    }
    expect(c.p.tilt).toBe(0); expect(max).toBeLessThan(0.03);
  });
});

describe('corps couché contre un pavillon (B414)', () => {
  // la demi-largeur du socle dessiné, relue dans le décor
  const SOCLE = +/mouluresCarrees\(\[\[([\d.]+), 0\]/.exec(readFileSync(new URL('../src/decor/monuments.ts', import.meta.url), 'utf8'))![1];
  it('la tête reste hors du socle dessiné, plus large que l\'emprise, sur les huit', () => {
    const pavillons = STATICS.filter(s => s.tag === 'pavilion') as BoxShape[];
    expect(pavillons.length).toBe(8); expect(SOCLE).toBeGreaterThan(pavillons[0].hw);
    for (const b of pavillons) {
      // sur le dos devant la face côté obélisque, la tête vers la pierre
      const h = Math.atan2(b.sa!, b.ca!), p = makePeds(1)[0];
      Object.assign(p.st, { x: b.x + b.ca! * (b.hw + 0.9), y: b.y + b.sa! * (b.hw + 0.9), h, vx: 0, vy: 0 });
      p.tilt = Math.PI / 2; p.down = 30; p.spin = h; p.duo = 0; p.z = p.vz = 0;
      for (let n = 0; n < 3 / DT; n++) { depart(p); degage(p, undefined, DT); }
      const jeu = (p.st.x - b.x) * b.ca! + (p.st.y - b.y) * b.sa! - (TETE + CRANE) - SOCLE;
      expect(jeu).toBeGreaterThan(-0.02); expect(jeu).toBeLessThan(0.15);
    }
  });
});
