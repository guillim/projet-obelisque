// T624 : place de Clichy. Le mobilier et le relief des devantures sont coupés en blocs le long de la rue, chacun à sa portée (de la
// place, ceux du bas de la rue ne sont plus dessinés ; de la porte, celui de la place non plus) ; l'entourage du métro de l'est est à la
// place de la bouche du relevé (v3 le posait à 19 m, faute d'îlot). Sans les blocs ou sans l'îlot, chacun de ces essais échoue.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const style = JSON.parse(readFileSync(new URL('../../tools/lieux/clichy/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [ox, oy, cap] = style.repere, c = Math.cos(cap * Math.PI / 180), s = Math.sin(cap * Math.PI / 180);
// repère du lieu (y le long de la rue, x à droite) vers celui du jeu
const jeu = (x, y) => [ox + y * c + x * s, oy + y * s - x * c];
/** Distance d'un point du jeu à la boîte d'un maillage, comme `aPortee` (client/src/zones/zones.ts). */
function ecart(m, [x, y]) {
  const p = m.att.position.a; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, -p[i + 2]); y1 = Math.max(y1, -p[i + 2]); }
  return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
}

describe('place de Clichy (T624)', () => {
  it('mobilier et devantures : des blocs à leur portée, hors de vue de l\'autre bout du lieu', async () => {
    const { paquet: P } = await charger('clichy'), blocs = P.mailles.filter(m => /^clichy-mobilier\d+$/.test(m.nom)), bas = P.mailles.filter(m => /^clichy-boutiques-.*-bas$/.test(m.nom));
    expect(blocs.map(m => m.portee)).toEqual([90, 90, 90, 90, 90, 200]);
    expect(bas).toEqual([]);   // T880 : plus coupées en deux, trois appels rendus à la vue du boulevard des Batignolles
    expect(P.mailles.filter(m => /boutiques-relief|volumes\d/.test(m.nom))).toEqual([]);
    const mon = style.pieces.find(q => q.genre === 'moncey'), monument = jeu(mon.x, mon.y), porte = jeu(0, 0);
    // du monument : les quatre premiers blocs de la rue sont au-delà de leur portée, le bloc de la place en deçà
    for (const m of blocs.slice(0, 4)) expect(ecart(m, monument), m.nom).toBeGreaterThan(m.portee);
    expect(ecart(blocs[5], monument)).toBe(0);
    // de la porte : le bloc de la place est au-delà de la sienne, le premier de la rue en deçà
    expect(ecart(blocs[5], porte)).toBeGreaterThan(blocs[5].portee);
    expect(ecart(blocs[0], porte)).toBeLessThan(blocs[0].portee);
  });
  it('l\'entourage du métro de l\'est est sur la bouche du relevé', async () => {
    const { paquet: P } = await charger('clichy'), q = style.pieces.filter(v => v.genre === 'guimard')[0], [gx, gy] = jeu(q.x, q.y);
    // ses deux lampes montent à 4,3 m : des sommets des volumes entre 3,9 et 4,4 m à moins de 3,5 m du point du relevé
    const p = P.mailles.find(m => m.nom === 'clichy-volumes').att.position.a; let n = 0;
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 3.9 && p[i + 1] < 4.4 && Math.hypot(p[i] - gx, -p[i + 2] - gy) < 3.5) n++;
    expect(n).toBeGreaterThan(8);
  });
});
