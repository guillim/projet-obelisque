// T990 : ce que T961 avait cassé sur les Champs-Élysées. Le mur de côté de l'hôtel bas retrouve sa façade sans que revienne le pignon qui flottait devant l'étage ;
// l'immeuble derrière le toit bas de l'angle n'y passe plus ni balcon ni fenêtre. Pas d'écran.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

/** Les triangles bâtis du paquet : [maillage, trois sommets en mètres du jeu, z en haut]. */
let T = [];
beforeAll(async () => {
  const { paquet } = await charger('elysees');
  for (const { nom, att, idx, modele } of paquet.mailles) {
    if (modele || /^(repli|loin|porte)|feuill|sol/.test(nom)) continue;
    const p = att.position.a;
    for (let i = 0; i < idx.length; i += 3) T.push([nom, [0, 1, 2].map(j => { const v = idx[i + j] * 3; return [p[v], -p[v + 2], p[v + 1]]; })]);
  }
});

/** Un rayon horizontal vers les x négatifs, de (x, y, z), touche-t-il un mur habillé (`murs-dos`, celui des façades ; le noyau gris est ailleurs) avant `max` mètres ? */
const mur = (x, y, z, max) => T.some(([nom, [a, b, c]]) => {
  if (!/murs-dos/.test(nom)) return false;
  const k = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
  if (Math.abs(k) < 1e-9) return false;
  const u = ((y - a[1]) * (c[2] - a[2]) - (z - a[2]) * (c[1] - a[1])) / k, v = ((b[1] - a[1]) * (z - a[2]) - (b[2] - a[2]) * (y - a[1])) / k;
  const t = x - (a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]));
  return u >= -1e-3 && v >= -1e-3 && u + v <= 1.001 && t >= 0 && t <= max;
});

describe('T990 : le mur de côté de l’hôtel bas (x -1068, y -48,9 à -36,9)', () => {
  it('est plein du trottoir à sa corniche', () => {
    let trous = 0;
    for (let y = -48.6; y < -37.1; y += 0.4) for (let z = 0.3; z < 10.4; z += 0.4) if (!mur(-1066.5, y, z, 1.8)) trous++;
    expect(trous).toBe(0);
  });
  it('ne porte plus de pignon devant l’étage en retrait', () => {
    expect(T.filter(([, t]) => t.every(q => q[1] > -37.6 && q[1] < -36.4 && q[2] > 10.5) && Math.min(...t.map(q => q[0])) < -1072 && Math.max(...t.map(q => q[0])) > -1081).length).toBe(0);
  });
});

it('T990 : l’immeuble derrière le toit bas (x -1173, y -43) n’y passe ni balcon ni appui', () => {
  // `s` le long du mur du fond, `d` devant lui ; le rez-de-toit va de 7,5 à 10,8 m
  const L = Math.hypot(-2.4, 7.2), u = [-2.4 / L, 7.2 / L], n = [u[1], -u[0]];
  const pris = T.filter(([, t]) => {
    const R = t.map(q => { const a = q[0] + 1171.8, b = q[1] + 47.1; return [a * u[0] + b * u[1], a * n[0] + b * n[1], q[2]]; });
    return R.every(([s, d, z]) => s > -0.4 && s < L + 0.4 && d > -0.7 && d < 1.2 && z > 7 && z < 13) && R.some(([, d]) => d > 0.02);
  });
  expect(pris.length).toBe(0);
});

it('T990 : le mur nu ne vaut que pour ce front, l’avenue d’en face garde ses fenêtres au premier étage', () => {
  // même front (x -1032 à -1002, y 35), mêmes maillages : plus de reliefs au premier étage, à balcons, qu'au troisième (226 contre 62 ; 40 quand le mur nu débordait sur ce front)
  const reliefs = (z0, z1) => T.filter(([nom, t]) => /pierre/.test(nom) && t.every(q => q[0] > -1032 && q[0] < -1002 && q[1] > 33 && q[1] < 37 && q[2] > z0 && q[2] < z1)).length;
  const troisieme = reliefs(12.4, 16.2);
  expect(troisieme).toBeGreaterThan(0);
  expect(reliefs(6, 9.8)).toBeGreaterThan(troisieme);
});
