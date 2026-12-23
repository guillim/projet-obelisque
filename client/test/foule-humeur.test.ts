// T114 : la foule debout réagit (B42 poussée, B43 bagarre voisine), pas de causette sur la chaussée (B125), pièces du festival
// libres (B232), marcheur rattrapé par derrière (B109).
import { describe, expect, it } from 'vitest';
import { A_IDLE, A_WALK, addAmbient, AMB_V, stepAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeCrowd, SPEC_R, specX, specY, stepCrowd, type Crowd, type Pusher } from '@shared/concert';
import { humeur, REGARD, stepHumeur, VU_BAGARRE } from '@shared/foule-humeur';
import { cerclesFestival } from '@shared/festival';
import { makePeds, stepPeds, zoneAt } from '@shared/peds';
import { TAKE_RISE } from '@shared/takedown';
import { makeProps, surfaceAt, WORLD } from '@shared/world';

const DT = 1 / 60;
const ecart = (a: number, b: number) => Math.abs(a - b - 2 * Math.PI * Math.round((a - b) / (2 * Math.PI)));
function step(c: Crowd, push: Pusher[], bag: { x: number; y: number }[]): void { stepCrowd(c, push, DT); stepHumeur(c, push, bag, DT); }

describe('spectateur poussé : des pas, tourné vers qui pousse (B42)', () => {
  const c = makeCrowd(), loop0 = c.loop.slice(), h0 = c.h.slice();
  // le spectateur du bord droit, poussé depuis le dehors vers la foule
  let i = 0; for (let k = 1; k < c.n; k++) if (c.hx[k] > c.hx[i]) i = k;
  const p: Pusher = { x: c.hx[i] + 1.2, y: c.hy[i], r: 0.42 };
  humeur(c);
  let marche = 0, glisse = 0, tour = 0, h = c.h[i], cycle = 0, chemin = 0, ph = 0;
  for (let n = 0; n < 72; n++) {
    p.x -= 1.2 * DT; const x = specX(c, i), y = specY(c, i); step(c, [p], []);
    const v = Math.hypot(specX(c, i) - x, specY(c, i) - y) / DT;
    if (v > 0.4) { if (c.loop[i] === A_WALK) marche++; else glisse++; }
    tour = Math.max(tour, ecart(c.h[i], h) / DT); h = c.h[i];
    // cycle : avance signée du pas (à l'envers en reculant)
    const d = humeur(c).ph[i] - ph; ph = humeur(c).ph[i]; cycle += d - Math.round(d);
    if (c.loop[i] === A_WALK) chemin += v * DT;
  }
  const vers = ecart(c.h[i], Math.atan2(p.y - specY(c, i), p.x - specX(c, i)));
  it('il marche dès qu\'il se déplace, sans glisser plus de 8 pas de simulation', () => { expect(marche).toBeGreaterThan(20); expect(glisse).toBeLessThanOrEqual(8); });
  it('il se tourne vers qui le pousse, à 5 rad/s au plus', () => { expect(vers).toBeLessThan(0.3); expect(tour).toBeLessThan(5.01); });
  it('repoussé en arrière, son cycle de pas se joue à l\'envers et suit le chemin fait', () => { expect(cycle).toBeLessThan(-0.2); expect(Math.abs(cycle) * 2 * Math.PI / 4.4).toBeLessThan(chemin + 0.05); });
  it('une fois seul, il reprend sa place, sa danse et son cap en moins de 8 s', () => {
    for (let n = 0; n < 480; n++) step(c, [], []);
    expect(c.loop[i]).toBe(loop0[i]); expect(ecart(c.h[i], h0[i])).toBeLessThan(0.01); expect(Math.hypot(c.ox[i], c.oy[i])).toBeLessThan(0.05);
  });
});

describe('bagarre près de la foule : on regarde au lieu de danser (B43)', () => {
  const c = addAmbient(makeCrowd(), makeProps()), l0 = c.loop.slice(), h0 = c.h.slice();
  const run = (bag: { x: number; y: number }[], s: number) => { for (let n = 0; n < s / DT; n++) { stepAmbient(c, DT); step(c, [], bag); } };
  const b = { x: c.box[1] + 1, y: (c.box[2] + c.box[3]) / 2 };
  const debout = Array.from({ length: c.n }, (_, i) => i).filter(i => !c.amb.kind[i]);
  const pres = debout.filter(i => Math.hypot(specX(c, i) - b.x, specY(c, i) - b.y) < VU_BAGARRE - 0.1);
  const loin = debout.filter(i => Math.hypot(specX(c, i) - b.x, specY(c, i) - b.y) > VU_BAGARRE + 0.1);
  it('les proches arrêtent et se tournent vers elle en moins de 1,5 s, les autres continuent', () => {
    humeur(c); run([b], 1.5);
    expect(pres.length).toBeGreaterThan(5);
    for (const i of pres) { expect(c.loop[i], `n° ${i}`).toBe(A_IDLE); expect(ecart(c.h[i], Math.atan2(b.y - specY(c, i), b.x - specX(c, i))), `n° ${i}`).toBeLessThan(0.15); }
    for (const i of loin) { expect(c.loop[i]).toBe(l0[i]); expect(c.h[i]).toBe(h0[i]); }
  });
  it('pas tous à la même image, et tout reprend après la bagarre', () => {
    run([], REGARD + 1.1 + 1);
    for (const i of pres) { expect(c.loop[i], `n° ${i}`).toBe(l0[i]); expect(ecart(c.h[i], h0[i])).toBeLessThan(0.01); }
    const debut: number[] = [];
    for (let n = 0; n < 60; n++) { run([b], DT); debut.push(pres.filter(i => c.loop[i] === A_IDLE && l0[i] !== A_IDLE).length); }
    expect(new Set(debut).size).toBeGreaterThan(4);
  });
});

describe('meneur de groupe en causette sur la chaussée (B125)', () => {
  const essai = (x: number, y: number) => {
    const peds = makePeds(9), L = peds[0]; L.st.x = x; L.st.y = y; L.st.vx = L.st.vy = 0; L.wait = 15;
    let t = 0; while (t < 20 && Math.hypot(L.st.x - x, L.st.y - y) < 0.3) { stepPeds(peds, [], DT); t += DT; }
    return t;
  };
  it('il repart en moins de TAKE_RISE + 1 s', () => {
    expect(zoneAt(101.5, -3.4)).toBe(-1); expect(surfaceAt(101.5, -3.4)).toBe('road');
    expect(essai(101.5, -3.4)).toBeLessThan(TAKE_RISE + 1);
  });
  it('témoin : sur le trottoir, la causette dure', () => {
    const z = makePeds(9)[0].st;
    expect(essai(z.x, z.y)).toBeGreaterThan(14);
  });
});

describe('foule d\'ambiance et pièces du festival (B232)', () => {
  it('personne dans une pièce ni à moins d\'un corps, marcheurs compris sur tout leur trajet', () => {
    const c: AmbCrowd = addAmbient(makeCrowd(), makeProps()), a = c.amb, f = cerclesFestival();
    const libre = (x: number, y: number) => f.every(q => Math.hypot(x - q.x, y - q.y) >= q.r + SPEC_R);
    const pris: number[] = [];
    for (let i = c.n0; i < c.n; i++) {
      if (!a.kind[i]) { if (!libre(c.hx[i], c.hy[i])) pris.push(i); continue; }
      for (let s = 0; s <= a.len[i]; s += 0.25) if (!libre(a.ax[i] + a.ux[i] * s - a.uy[i] * a.lat[i], a.ay[i] + a.uy[i] * s + a.ux[i] * a.lat[i])) { pris.push(i); break; }
    }
    expect(pris).toEqual([]); expect(c.n - c.n0).toBe(200);
  });
});

describe('marcheur rattrapé par derrière (B109)', () => {
  const c = addAmbient(makeCrowd(), makeProps()), a = c.amb;
  const walkers = Array.from({ length: c.n - c.n0 }, (_, k) => c.n0 + k).filter(i => a.kind[i] && a.len[i] >= 16).slice(0, 20);
  // un corps à 1,9 m/s (promeneur pressé) arrive dans son dos, 2,5 m derrière, sur sa ligne
  const run = (i: number, voit: boolean) => {
    a.s[i] = 4; a.dir[i] = 1; a.st[i] = 0; a.dv[i] = 0; a.stall[i] = 0; c.ox[i] = c.oy[i] = 0; stepAmbient(c, 0);
    const b = { x: c.hx[i] - a.ux[i] * 2.5, y: c.hy[i] - a.uy[i] * 2.5, r: 0.36 };
    let vmax = 0, min = 9;
    for (let n = 0; n < 360; n++) {
      const x = specX(c, i), y = specY(c, i); b.x += a.ux[i] * 1.9 * DT; b.y += a.uy[i] * 1.9 * DT;
      stepAmbient(c, DT, voit ? [b] : []); stepCrowd(c, [b], DT);
      vmax = Math.max(vmax, Math.hypot(specX(c, i) - x, specY(c, i) - y) / DT); min = Math.min(min, Math.hypot(specX(c, i) - b.x, specY(c, i) - b.y));
    }
    return { vmax, min };
  };
  it('il s\'écarte : ni poussé plus vite que son pas, ni traversé', () => {
    expect(walkers.length).toBe(20);
    // place de côté (carte d'exclusion, 1 m de part et d'autre de sa ligne, sur les 8 m à venir) : sans elle, on le pousse
    const place = (i: number) => [-1, 1].some(c2 => [4, 6, 8, 10, 12].every(s => {
      const x = a.ax[i] + a.ux[i] * s - a.uy[i] * (a.lat[i] + c2), y = a.ay[i] + a.uy[i] * s + a.ux[i] * (a.lat[i] + c2);
      return !(a.ko[Math.floor(y + WORLD.halfH) * a.kw + Math.floor(x + WORLD.halfW)] & 3); }));
    expect(walkers.filter(place).length).toBeGreaterThanOrEqual(18);
    for (const i of walkers) {
      const r = run(i, true); expect(r.min, `n° ${i}`).toBeGreaterThan(0.36 + SPEC_R - 0.01);
      if (place(i)) expect(r.vmax, `n° ${i}`).toBeLessThan(AMB_V * 1.05);
    }
  });
  it('témoin : sans le voir venir, il est poussé', () => {
    expect(walkers.filter(i => run(i, false).vmax > AMB_V * 1.3).length).toBeGreaterThanOrEqual(16);
  });
});
