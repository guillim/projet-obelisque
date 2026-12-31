// T961 : rien de suspendu dans le ciel des Champs-Élysées. Trois avancées d'un seul niveau (vérandas) étaient montées à la corniche de l'immeuble derrière elles par
// `style.fronts`, sur la seule face de l'avenue : une tranche et sa cheminée en l'air ; un bout de
// comble flottait devant l'hôtel bas. Au Rond-Point, deux retours sans mur (2,5 et 1 m) laissaient voir deux pignons à travers l'immeuble. Pas d'écran.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

/** Les triangles pleins d'un paquet, en mètres du jeu (z en haut) : ni arbres, ni mobilier posé en copies, ni vues d'un voisin. */
async function pleins(lieu) {
  const T = [];
  for (const { nom, att, idx, modele } of (await charger(lieu)).paquet.mailles) {
    if (modele || /^(repli|loin|porte)|feuill|ajour|verre|sol/.test(nom)) continue;
    const p = att.position.a;
    for (let i = 0; i < idx.length; i += 3) T.push([0, 1, 2].map(j => { const v = idx[i + j] * 3; return [p[v], -p[v + 2], p[v + 1]]; }));
  }
  return T;
}

const moins = (a, b) => a.map((v, i) => v - b[i]), scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Le rayon `o` -> `d` touche-t-il la face avant d'un triangle à moins de `max` fois `d` ? */
function touche(T, o, d, max) {
  return T.some(([a, b, c]) => {
    const u = moins(b, a), v = moins(c, a), n = croix(u, v), k = scal(n, d);
    if (k >= -1e-9) return false;
    const t = scal(n, moins(a, o)) / k;
    if (t < 0 || t > max) return false;
    const m = moins(o.map((w, i) => w + t * d[i]), a), q = croix(m, d), e = -1 / k, r = scal(v, q) * e, s = -scal(u, q) * e;
    return r >= -1e-4 && s >= -1e-4 && r + s <= 1.0001;
  });
}

// [véranda : x0, x1, y de l'immeuble derrière, y de sa face sur l'avenue, corniche de l'immeuble]
const VERANDAS = [[-1180.6, -1178.2, -37.0, -32.6, 22.7], [-1351.7, -1347.0, -37.4, -31.9, 19.5], [-1457.5, -1445.6, -37.5, -33.5, 19.5]];

describe('T961 : les vérandas gardent leur niveau, l’immeuble derrière a sa façade', () => {
  it.each(VERANDAS)('véranda de x %f à %f', async (x0, x1, fond, face, h) => {
    const T = await pleins('elysees');
    // la souche de la véranda finit à 13,7 m ; balcons et corniche du fond débordent d’un mètre : on compte ce qui monte plus haut, au-delà
    const haut = T.filter(t => t.some(q => q[2] > 14) && t.every(q => q[0] > x0 - 0.3 && q[0] < x1 + 0.3 && q[1] > fond + 1.2 && q[1] < face + 1.5));
    expect(haut.length).toBe(0);
    let trous = 0;
    for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.5) for (let z = 12; z < h - 0.5; z += 0.7) if (!touche(T, [x, fond + 6, z], [0, -1, 0], 6.4)) trous++;
    expect(trous).toBe(0);
  });
  it('rien au-dessus de la terrasse de l’hôtel bas, devant son étage en retrait', async () => {
    const T = await pleins('elysees');
    expect(T.filter(t => t.some(q => q[2] > 13) && t.every(q => q[0] > -1081 && q[0] < -1068.2 && q[1] > -42 && q[1] < 0 && q[2] > 9)).length).toBe(0);
  });
});

describe('T961 : du Rond-Point, on ne voit plus à travers l’immeuble', () => {
  // [départ du rayon en x, y du retour (début, fin), portée du rayon]
  it.each([[-985, -59.1, -56.8, 3.6], [-989, -60.1, -59.3, 3.2]])('le retour vu de x %f, y %f à %f, a son mur du sol à la corniche', async (x, y0, y1, max) => {
    const T = await pleins('rondpoint'); let trous = 0;
    for (let y = y0; y < y1; y += 0.2) for (let z = 0.3; z < 13.5; z += 0.5) if (!touche(T, [x, y, z], [-1, 0, 0], max)) trous++;
    expect(trous).toBe(0);
  });
});
