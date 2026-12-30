// Les six postes (T856a), contre le vrai décor : libres, hors des voies, des portes et des lieux d'arrivée ; et le tirage des autres intact.
import { describe, expect, it } from 'vitest';
import { COINS, spawnPoint } from '@shared/proto';
import { COTES } from '@shared/portes';
import { makePeds, stepPeds } from '@shared/peds';
import { CHAISE, COCHONNET, epingle, POSTES, RANGS, SERVEUR, TABLE, TAXI, TAXI_GAREE } from '@shared/comportements/caracteres/postes';
import { laneDist, LANES, makeProps, PARKED, PED_ZONES, staticGap, STATICS, surfaceAt } from '@shared/world';
/** Ceux de la place ; les postes d'une zone : caracteres-zones.test.ts. */
const ICI = POSTES.filter(q => q.lieu === undefined);

describe('postes', () => {
  it('chacun a sa place au sol, hors du décor, du mobilier et des voies', () => {
    const props = makeProps();
    for (const q of [...ICI, { nom: 'cochonnet', ...COCHONNET }, { nom: 'table', ...TABLE }]) {
      // le terre-plein central porte les trois postes au pied de l'obélisque et à la fontaine (T865)
      expect(['walk', 'plaza', 'island'], q.nom).toContain(surfaceAt(q.x, q.y));
      for (const o of props) expect(Math.hypot(o.x - q.x, o.y - q.y), `${q.nom}, mobilier`).toBeGreaterThan(1);
      for (const l of LANES) expect(laneDist(l, q.x, q.y), `${q.nom}, voie`).toBeGreaterThan(8);
      for (const [x, y] of COINS) expect(Math.hypot(x - q.x, y - q.y), `${q.nom}, pièce`).toBeGreaterThan(5);
      for (let id = 0; id < 12; id++) { const [x, y] = spawnPoint(id); expect(Math.hypot(x - q.x, y - q.y), `${q.nom}, départ`).toBeGreaterThan(5); }
    }
  });
  it('posé là, le décor ne le pousse pas, et un pas de côté le laisse passer', () => {
    const peds = makePeds(42), props = makeProps(); for (let n = 0; n < 120; n++) stepPeds(peds, [], 1 / 60, undefined, props);
    POSTES.forEach((q, i) => { if (q.lieu !== undefined) return; const p = peds[RANGS[i]].st; expect(Math.hypot(p.x - q.x, p.y - q.y), q.nom).toBeLessThan(1e-6); });
  });
  it('dans aucun solide, corps compris, et un passage de 1,2 m tout autour ; le taxi est contre sa voiture, pas dedans', () => {
    // sans la voiture garée du taxi (contrôle : c'est bien elle, et elle seule, qui est tout près)
    const pres = (x: number, y: number) => Math.min(...STATICS.map(s => staticGap(s, x, y)));
    // sa table et sa chaise sont à lui : tout près, mais il tient debout devant ; le passage se mesure sans elles
    const terrasse = STATICS.filter(s => s.tag === 'gueridon' || s.tag === 'chaise'), autres = (x: number, y: number) => Math.min(...STATICS.filter(s => !terrasse.includes(s)).map(s => staticGap(s, x, y)));
    expect(terrasse.length).toBe(2); expect(pres(POSTES[SERVEUR].x, POSTES[SERVEUR].y)).toBeGreaterThan(0.4);
    for (const q of [POSTES[SERVEUR], { ...TABLE, nom: 'table' }, { ...CHAISE, nom: 'chaise' }]) expect(autres(q.x, q.y), q.nom).toBeGreaterThan(1.2);
    for (const q of ICI) if (q.nom !== POSTES[SERVEUR].nom && q.nom !== POSTES[TAXI].nom) expect(pres(q.x, q.y), q.nom).toBeGreaterThan(1.2);
    const t = POSTES[TAXI], v = PARKED[TAXI_GAREE], d = pres(t.x, t.y); expect(d).toBeGreaterThan(0.42); expect(d).toBeLessThan(1); expect(Math.hypot(v.x - t.x, v.y - t.y)).toBeLessThan(2.5);
    expect(pres(v.x, v.y)).toBeLessThan(0.05);
  });
  it('dans sa zone de promenade ou à son bord ; la table du serveur en est dehors', () => {
    for (const q of ICI) { const z = PED_ZONES[q.zone]; expect(Math.max(z[0] - q.x, q.x - z[1], z[2] - q.y, q.y - z[3]), q.nom).toBeLessThan(1.2); }
    expect(TABLE.y).toBeGreaterThan(PED_ZONES[POSTES[SERVEUR].zone][3]);
  });
  it('le tirage des autres promeneurs est celui d\'avant T856a (empreinte relevée sur ce code-là)', () => {
    // les rangs 26 et 30 changent de zone avec T932 : la valeur attendue est celle du code d'avant, ces deux-là écartés aussi
    const etat = makePeds(42).map((p, i) => epingle(i) || i === 26 || i === 30 ? 0 : [p.st, p.tx, p.ty, p.zone, p.speed, p.wait, p.phase, p.grp, p.slot]);
    let h = 2166136261; for (const c of JSON.stringify(etat)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; expect(h.toString(16)).toBe('59341a39');
  });
  it('aucun ne se tient dans un passage vers une zone', () => {
    for (const c of COTES) for (const v of c) if (v) for (const q of ICI) {
      const dx = q.x - v.x, dy = q.y - v.y, long = Math.abs(dx * v.nx + dy * v.ny), cote = Math.abs(dx * v.ny - dy * v.nx);
      expect(long < 6 && cote < 3, `${q.nom}, porte (${v.x} ; ${v.y})`).toBe(false);
    }
  });
});
