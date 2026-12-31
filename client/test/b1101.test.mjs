// B1101 : le coin du carrefour de Magenta où s'ouvre la rue de Dunkerque, vu des deux rives. `maubeuge4` au repos ou ouvert, le regard
// bute sur la même façade : ni ciel sous les toits, ni volume nu, ni façade dressée en travers de la rue. Échoue sur `maubeuge3` v14 et `maubeuge4` v11.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const [ox, oy, cap] = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/maubeuge3/fiche.json', import.meta.url), 'utf8')).paquet.style.repere;
const a = (cap - 90) * Math.PI / 180, jeu = (x, y) => [ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a)];
/** Yeux de la caméra du jeu (2,6 m), dans le repère du lieu : la rive de la place, puis le carrefour et l'autre rive. */
const SUD = [[0, 347], [4, 357], [5, 365], [-8, 362]], NORD = [[2, 372], [-10, 376], [-2, 384], [-9, 392]], OEIL = 2.6;
/** La bouche de la rue de Dunkerque, d'un coin à l'autre. */
const BOUCHE = [[36, 388], [7, 394]];
/** `T3o` : `maubeuge3` quand `maubeuge4` est montré, donc sans sa vue lointaine ni sa barrière vers lui. */
let T3, T3o, T4;
/** Écart de profondeur admis (m) entre les deux états : au raccord des deux paquets, le volume de `maubeuge4` dépasse de 0,8 m le pan de `maubeuge3`, 1,7 m devant la façade du fond.
 *  La façade en travers, elle, avançait de plus de 10 m. */
const RACCORD = 2;

/** Les triangles bâtis d'un lieu, en mètres du jeu : [nom, x, y, z des trois sommets]. Les arbres et le mobilier, qui laissent voir derrière, n'y sont pas. */
async function bati(nom, sans) {
  const R = [];
  for (const m of (await charger(nom)).paquet.mailles) {
    if (m.modele || /platanes|mobilier|feuil/.test(m.nom) || sans.test(m.nom)) continue;
    const p = m.att.position.a;
    for (let i = 0; i < m.idx.length; i += 3) R.push([m.nom, ...[0, 1, 2].flatMap(k => { const j = 3 * m.idx[i + k]; return [p[j], -p[j + 2], p[j + 1]]; })]);
  }
  return R;
}
/** Le premier triangle sur le rayon (o, d) : [distance, nom], ou l'infini. */
function premier(T, o, d) {
  let t = Infinity, nom = 'ciel';
  for (const q of T) {
    const ux = q[4] - q[1], uy = q[5] - q[2], uz = q[6] - q[3], vx = q[7] - q[1], vy = q[8] - q[2], vz = q[9] - q[3];
    const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-9) continue;
    const sx = o[0] - q[1], sy = o[1] - q[2], sz = o[2] - q[3], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
    const cx = sy * uz - sz * uy, cy = sz * ux - sx * uz, cz = sx * uy - sy * ux, v = (d[0] * cx + d[1] * cy + d[2] * cz) / det; if (v < 0 || u + v > 1) continue;
    const l = (vx * cx + vy * cy + vz * cz) / det; if (l > 0.5 && l < t) { t = l; nom = q[0]; }
  }
  return [t, nom];
}
/** Les défauts vus de ces yeux, et le nombre de rayons lancés. */
function defauts(yeux) {
  const D = []; let rayons = 0;
  for (const [x, y] of yeux) {
    const o = [...jeu(x, y), OEIL], [h0, h1] = BOUCHE.map(([bx, by]) => Math.atan2(by - y, bx - x));
    for (let h = h0 + 0.005; h < h1; h += 0.01) for (const el of [6, 9]) {
      const e = el * Math.PI / 180, d = [Math.cos(h + a) * Math.cos(e), Math.sin(h + a) * Math.cos(e), Math.sin(e)], [t3, n3] = premier(T3, o, d), ouvert = Math.min(premier(T3o, o, d)[0], premier(T4, o, d)[0]); rayons++;
      if (/ciel|volumes/.test(n3) || Math.abs(ouvert - t3) > RACCORD) D.push(`de ${x} ; ${y}, cap ${(h * 180 / Math.PI).toFixed(1)}, ${el}° : au repos ${n3} à ${t3.toFixed(1)} m, ouvert ${ouvert.toFixed(1)} m`);
    }
  }
  return { D, rayons };
}

beforeAll(async () => {
  T3 = await bati('maubeuge3', /^repli/); T3o = await bati('maubeuge3', /^repli|^(loin|porte)-maubeuge4/); T4 = await bati('maubeuge4', /^repli/);
});

describe('B1101 : la bouche de la rue de Dunkerque', () => {
  for (const [rive, yeux] of [['la rive de la place', SUD], ['le carrefour et la rive nord', NORD]]) it(`de ${rive}, la même façade que \`maubeuge4\` soit au repos ou ouvert`, () => {
    const { D, rayons } = defauts(yeux);
    expect(rayons).toBeGreaterThan(200);
    expect(D).toEqual([]);
  });
});
