// T823, étape 7 : deux défauts vus sur les planches du passage entre la cour Carrée et la Colonnade.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { SOLIDS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';
import { etatDevant } from '../src/decor/devant';
import { dansBoite } from '../src/zones/camera-mur';
import { charger } from './lieu/index.mjs';
import { camera, poser } from './lieu/cadre.mjs';

let cour, porte, o, tous;
// (profondeur derrière la porte, travers) vers le repère du jeu
const jeu = (d, l) => [porte.x + porte.nx * d - porte.ny * l, porte.y + porte.ny * d + porte.nx * l];
beforeAll(async () => {
  const lire = async nom => { const { cat, paquet } = await charger(nom); return { cat, sim: paquet.sim }; };
  cour = await lire('carree'); const place = await lire('colonnade'); porte = place.cat;
  inscrire(cour.sim); inscrire(place.sim); tous = [...cour.sim.solides, ...place.sim.solides];
  o = { l: cour, solides: [...SOLIDS, ...cour.sim.solides], z: { cat: cour.cat, aire: [...cour.sim.aire, ...place.sim.aire] } };
}, 60_000);
afterAll(() => { desinscrire('carree'); desinscrire('colonnade'); });

/** Poses du passage où la caméra est dans une pile, et où le décor s'ouvre (coupé net à la profondeur du joueur). */
function essayer() {
  const h = Math.atan2(porte.ny, porte.nx), [cx, cy] = jeu(-3, 0), piles = cour.sim.solides.filter(s => s.z > 10 && Math.hypot(s.x - cx, s.y - cy) < 12); let n = 0, dans = 0, ouvert = 0;
  for (let d = -8; d <= 2; d += 1) for (const l of [-1.4, 0, 1.4]) for (let k = 0; k < 12; k++) {
    const [x, y] = jeu(d, l); if (tous.some(s => dansBoite({ ...s, hw: s.hw + 0.3, hh: s.hh + 0.3 }, x, y))) continue;
    poser(o, x, y, h + k * Math.PI / 6); n++; ouvert += +etatDevant().envahi; dans += +piles.some(s => dansBoite(s, camera.position.x, -camera.position.z));
  }
  return { n, dans, ouvert };
}
it('sous la voûte, la caméra n\'entre dans aucune pile et rien ne s\'ouvre : les colonnes restent entières', () => {
  const r = essayer(); expect(r.n).toBeGreaterThan(300); expect(r).toEqual({ n: r.n, dans: 0, ouvert: 0 });
  // témoin : sans la marque qui tient la caméra, les deux arrivent
  const piles = cour.sim.solides.filter(s => s.tag === 'zone-pile'); expect(piles.length).toBeGreaterThan(40);
  for (const s of piles) s.tag = 'zone-pavillon';
  try { const t = essayer(); expect(t.dans).toBeGreaterThan(0); expect(t.ouvert).toBeGreaterThan(t.n / 10); } finally { for (const s of piles) s.tag = 'zone-pile'; }
}, 60_000);
