// File des crêpes, moi dedans et immobile (suite de T410) : toujours servi ou dépassé en un temps borné, et la file derrière n'est jamais bloquée.
import { describe, expect, it } from 'vitest';
import { COUNTER, makeCrepes, place, seedCrepes, stepCrepes, STAY_MAX } from '@shared/crepes';
import { VENDOR } from '@shared/camion';
import { epingle } from '@shared/comportements/caracteres/postes';
import { makePeds, stepPeds, type PedGo } from '@shared/peds';

const DT = 1 / 60, N = 36, SEEDS = [1337, 1, 2, 3, 4, 5];
function monde(seed: number) {
  const peds = makePeds(N), q = makeCrepes(N, seed), go: (PedGo | null)[] = new Array(N).fill(null);
  seedCrepes(q, peds);
  const me = { x: 0, y: 0, vx: 0, vy: 0 };
  // le contact du jeu (jeu/calins.ts sepFromPeople) : le promeneur cède 70 %, moi 30 %, et tout moi quand on se serre ; le pouce, lui, ne bouge pas
  const contact = () => { for (const p of peds) { const dx = p.st.x - me.x, dy = p.st.y - me.y, d = Math.hypot(dx, dy); if (d < 0.8 && d > 0.01) { const o = Math.min(0.8 - d, 0.05 + Math.hypot(p.st.vx, p.st.vy) * DT) / d, c = 0.7, e = d > 0.5 ? 1 - c : 1; p.st.x += dx * o * c; p.st.y += dy * o * c; me.x -= dx * o * e; me.y -= dy * o * e; } } };
  return { peds, q, me, pas(present: boolean) { go.fill(null); const servi = stepCrepes(q, peds, N, go, present ? me : null, DT); stepPeds(peds, [], DT, go); if (present) contact(); return servi; } };
}
/** Un client devant moi, je me mets à (dx, dy) de la deuxième place et ne bouge plus. */
function deuxieme(seed: number, dx: number, dy: number) {
  const m = monde(seed); m.q.line.length = 1; m.pas(false);
  const s = place(m.q, 1, { x: 0, y: 0 }, N); m.me.x = s.x + dx; m.me.y = s.y + dy; m.pas(true);
  const entre = m.q.line.includes(N);
  let n = 0, servi = false;
  for (; n < 200 * 60 && m.q.line.includes(N); n++) if (m.pas(true)) servi = true;
  return { entre, servi, sorti: !m.q.line.includes(N), t: n * DT };
}
const AUTOUR = Array.from({ length: 8 }, (_, a) => [0.5 * Math.cos(a * Math.PI / 4), 0.5 * Math.sin(a * Math.PI / 4)]);

export const dansLaFile = () => describe('file des crêpes : moi immobile', () => {
  it('posé sur la place qu\'on m\'a donnée, je suis servi', () => {
    for (const seed of SEEDS) { const r = deuxieme(seed, 0, 0); expect(r.entre, `${seed}`).toBe(true); expect(r.servi, `${seed}`).toBe(true); }
  });

  it('qui marche droit sur moi me contourne : je ne suis pas poussé hors de ma place (T856d)', () => {
    const m = monde(1337); m.q.line.length = 1; m.pas(false);
    const s = place(m.q, 1, { x: 0, y: 0 }, N); m.me.x = s.x; m.me.y = s.y; m.pas(true);
    // un promeneur seul et hors de la file, posé à 2 m au nord et parti vers 4 m au sud : tout droit à travers moi
    const i = m.peds.findIndex((p, k) => k !== VENDOR && !epingle(k) && p.lead < 0 && p.grp < 0 && !m.q.line.includes(k)), p = m.peds[i];
    // les autres sont rangés au loin : lui seul peut me toucher
    for (const [k, o] of m.peds.entries()) if (k !== VENDOR && k !== i && !m.q.line.includes(k)) { o.st.x = o.tx = 200 + k; o.st.y = o.ty = 200; o.wait = Infinity; }
    const x0 = m.me.x, y0 = m.me.y; Object.assign(p.st, { x: x0, y: y0 + 2, vx: 0, vy: 0, h: -Math.PI / 2 }); p.tx = x0; p.ty = y0 - 4; p.wait = 0; p.zone = m.peds[0].zone; m.q.cd[i] = 1e3;
    let pire = 0, sud = Infinity;
    for (let n = 0; n < 8 * 60; n++) { p.tx = x0; p.ty = y0 - 4; m.pas(true); pire = Math.max(pire, Math.hypot(m.me.x - x0, m.me.y - y0)); sud = Math.min(sud, p.st.y - y0); }
    expect(pire).toBeLessThan(0.3);
    // et il est bien passé, sans rester planté devant moi
    expect(sud).toBeLessThan(-1.5);
  });

  it('à un demi-mètre de cette place, servi presque toujours, et sinon dépassé en un temps borné', () => {
    let entres = 0, servis = 0;
    for (const seed of SEEDS) for (const [dx, dy] of AUTOUR) {
      const r = deuxieme(seed, dx, dy); if (!r.entre) continue;
      entres++; if (r.servi) servis++;
      expect(r.sorti, `${seed} ${dx} ${dy}`).toBe(true); expect(r.t).toBeLessThan(STAY_MAX + 10);
    }
    console.log('décalé de 0,5 m', servis, '/', entres);
    expect(entres).toBeGreaterThan(40); expect(servis / entres).toBeGreaterThan(0.9);
  });

  it('en retrait hors de portée du comptoir, on me passe devant, et la file continue d\'être servie', () => {
    for (const seed of SEEDS) {
      const m = monde(seed); m.q.line.length = 1; m.pas(false);
      const s = place(m.q, 1, { x: 0, y: 0 }, N); m.me.x = s.x; m.me.y = s.y; m.pas(true);
      let tete = 0, pire = 0;
      for (let n = 0; n < 600 * 60; n++) {
        // tenu là, quoi que fassent les épaules des autres
        m.me.x = COUNTER.x - 2.8; m.me.y = COUNTER.y; m.pas(true);
        tete = m.q.line[0] === N && m.q.clock >= m.q.leave[N] ? tete + 1 : 0; pire = Math.max(pire, tete * DT);
      }
      expect(pire, `${seed}`).toBeGreaterThan(3); expect(pire, `${seed}`).toBeLessThan(4.1); expect(m.q.served, `${seed}`).toBeGreaterThan(15);
    }
  });
});

/** Les 27 places autour du comptoir, partagées entre PARTS fichiers : `autourDuComptoir(k)` pour chaque k de 0 à PARTS - 1. */
const PARTS = 2, PLACES = [0, 0.35, 0.7, 1.0, 1.35, 1.7, 2.2, 2.8, 3.5].flatMap(dx => [-0.5, 0, 0.5].map(dy => [dx, dy]));
export const autourDuComptoir = (part: number) => describe('file des crêpes : moi immobile', () => {
  it('où que je me tienne autour du comptoir, qui est en tête à son heure s\'en va vite', () => {
    let pire = 0;
    for (const [dx, dy] of PLACES.filter((_, i) => i % PARTS === part)) {
      const m = monde(1337); m.q.line.length = 1; m.pas(false);
      m.me.x = COUNTER.x - dx; m.me.y = COUNTER.y + dy;
      let du = 0, tete = -1, long = 0;
      // en tête, arrivé, son heure passée : combien de temps il y reste (une file vide ou des gens encore loin ne sont pas un blocage)
      for (let n = 0; n < 400 * 60; n++) {
        m.pas(true); const k = m.q.line[0] ?? -1;
        du = k === tete && k >= 0 && m.q.open && m.q.arr[k] >= 0 && m.q.clock >= m.q.leave[k] ? du + DT : 0; tete = k; long = Math.max(long, du);
      }
      pire = Math.max(pire, long);
      expect(long, `${dx} ${dy}`).toBeLessThan(12); expect(m.q.served, `${dx} ${dy}`).toBeGreaterThan(8);
    }
    expect(pire).toBeGreaterThan(0);
  });
});
