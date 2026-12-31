// B780, B771 : un promeneur contourne la file du camion à crêpes et deux personnes qui se bagarrent, au lieu de passer entre elles.
import { expect, it } from 'vitest';
import { makePeds, stepPeds, type PedGo } from '@shared/peds';
import { PED_ZONES as ZONES } from '@shared/world';
import { COUNTER, inTruck } from '@shared/camion';

const DT = 1 / 60;
/** Une file le long de x (n personnes espacées de 1,35 m) et un promeneur qui veut la traverser en (x0, -4) → (x0, +4).
 *  Rend le nombre de fois où il passe entre deux d'entre elles, et s'il est arrivé. */
function traverse(n: number, x0: number, lies: boolean, dx = 0): { coupe: number; arrive: boolean } {
  const peds = makePeds(n + 1, 3), p = peds[n], go: (PedGo | null)[] = peds.map(() => null);
  // au milieu de la plus grande zone de promenade, qui borne le marcheur
  const z = ZONES.indexOf([...ZONES].sort((a, b) => Math.min(b[1] - b[0], b[3] - b[2]) - Math.min(a[1] - a[0], a[3] - a[2]))[0]), Z = ZONES[z];
  const X = (Z[0] + Z[1]) / 2 - 3, Y = (Z[2] + Z[3]) / 2;
  const poser = () => { for (let j = 0; j < n; j++) { peds[j].st.x = X + j * 1.35; peds[j].st.y = Y; } };
  poser();
  for (let j = 0; j < n; j++) { go[j] = { dx: 0, dy: 0, speed: 0, lien: lies && j ? j - 1 : undefined }; }
  p.zone = z; p.st.x = X + x0; p.st.y = Y - 4; p.lead = -1; p.speed = 1.3;
  let coupe = 0, arrive = false;
  for (let i = 0; i < 1500 && !arrive; i++) {
    p.tx = X + x0 + dx; p.ty = Y + 4; p.wait = 0;
    const y0 = p.st.y; stepPeds(peds, [], DT, go);
    poser();
    if ((y0 < Y) !== (p.st.y < Y) && p.st.x > X + 0.05 && p.st.x < X + (n - 1) * 1.35 - 0.05) coupe++;
    arrive = Math.hypot(p.st.x - p.tx, p.st.y - p.ty) < 1;
  }
  return { coupe, arrive };
}
for (const [nom, n] of [['une bagarre', 2], ['la file', 5]] as const) {
  it(`${nom} se contourne par un bout`, () => {
    let avant = 0;
    for (let x0 = 0.45; x0 < (n - 1) * 1.35; x0 += 0.45) for (const dx of [-0.4, 0, 0.4]) {
      avant += traverse(n, x0, false, dx).coupe;
      expect(traverse(n, x0, true, dx), `x0 ${x0} dx ${dx}`).toEqual({ coupe: 0, arrive: true });
    }
    expect(avant).toBeGreaterThan(0);
  });
}

it('près du comptoir, la file se contourne par la queue, sans entrer dans le camion', () => {
  for (const x0 of [-0.6, -1.2, -1.9]) {
    const peds = makePeds(4, 3), p = peds[3], go: (PedGo | null)[] = [0, 1, 2].map(j => ({ dx: 0, dy: 0, speed: 0, lien: j ? j - 1 : undefined }));
    go.push(null);
    const poser = () => { for (let j = 0; j < 3; j++) { peds[j].st.x = COUNTER.x - j * 1.3; peds[j].st.y = COUNTER.y; } };
    poser();
    p.st.x = COUNTER.x + x0; p.st.y = COUNTER.y + 3; p.lead = -1; p.speed = 1.3;
    let camion = 0, arrive = false;
    for (let i = 0; i < 1500 && !arrive; i++) {
      p.tx = COUNTER.x + x0; p.ty = COUNTER.y - 3.2; p.wait = 0;
      stepPeds(peds, [], DT, go); poser();
      if (inTruck(p.st.x, p.st.y)) camion++;
      arrive = Math.hypot(p.st.x - p.tx, p.st.y - p.ty) < 1;
    }
    expect({ camion, arrive }, `x0 ${x0}`).toEqual({ camion: 0, arrive: true });
  }
});
