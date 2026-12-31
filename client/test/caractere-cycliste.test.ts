// Le cycliste furieux (T866a) : son va-et-vient sur les vrais promeneurs, la vraie circulation et le vrai décor, et la scène de la piste.
import { describe, expect, it } from 'vitest';
import { BODY_R } from '@shared/peds';
import { V_PIED, V_TROTT, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { CYCLISTE } from '@shared/comportements/caracteres/postes';
import { ARRET, CONTOURNE, ROULE, X0, X1 } from '@shared/comportements/caracteres/cycliste';
import { EN_SELLE, PISTE, POUSSE } from '@shared/comportements/caracteres/velo';
import { G } from '@shared/comportements/caracteres/textes';
import { staticGap, STATICS } from '@shared/world';
import { banc, DT, N } from './banc-caracteres';

/** Le joueur à 13 m, à côté de la piste. */
const neuf = (o?: { graine?: number; trafic?: boolean }) => banc(CYCLISTE, 5, -35, o);
/** Attend qu'il roule vers l'ouest, loin à l'est de `x`. */
const versOuest = (b: ReturnType<typeof neuf>, x: number) => b.attend(() => b.c.e === ROULE && b.c.n < 0 && b.p.st.x > x + 6 && b.p.st.x < x + 14, 60);

describe('seul', () => {
  it('quatre minutes par graine, vraie circulation : ni choc, ni blocage, ni demi-tour hors des bouts', () => {
    for (const graine of [77, 3, 1234]) {
      const b = neuf({ graine, trafic: true });
      let auto = Infinity, decor = Infinity, corps = Infinity, immobile = 0, pire = 0, tours = 0, absurdes = 0, sens = 0, arrets = 0, etapeAvant = ROULE;
      b.run(240, () => {
        const p = b.p.st;
        for (const a of b.ai) auto = Math.min(auto, Math.hypot(a.st.x - p.x, a.st.y - p.y));
        for (const o of STATICS) if (o.tag !== 'fountain') decor = Math.min(decor, staticGap(o, p.x, p.y));
        for (const pr of b.props) decor = Math.min(decor, Math.hypot(pr.x - p.x, pr.y - p.y) - pr.r);
        for (let i = 0; i < N; i++) if (i !== b.c.rang && !b.peds[i].absent) corps = Math.min(corps, Math.hypot(b.peds[i].st.x - p.x, b.peds[i].st.y - p.y));
        immobile = Math.hypot(p.vx, p.vy) < 0.2 ? immobile + DT : 0; pire = Math.max(pire, immobile);
        if (b.c.n !== sens) { if (sens) { tours++; if (Math.min(Math.abs(p.x - X0), Math.abs(p.x - X1)) > 1) absurdes++; } sens = b.c.n; }
        if (b.c.e === ARRET && etapeAvant !== ARRET) arrets++; etapeAvant = b.c.e;
        expect(p.x).toBeGreaterThan(X0 - 3); expect(p.x).toBeLessThan(X1 + 3); expect(Math.abs(p.y - PISTE.y)).toBeLessThan(3.5);
      });
      console.log(`graine ${graine} : ${tours} demi-tours, ${arrets} arrêts, voiture à ${auto.toFixed(1)} m, décor à ${decor.toFixed(2)} m, corps à ${corps.toFixed(2)} m, immobile ${pire.toFixed(1)} s au plus`);
      expect(auto).toBeGreaterThan(5); expect(decor).toBeGreaterThan(BODY_R - 0.02); expect(corps).toBeGreaterThan(0.45);
      expect(pire).toBeLessThan(30); expect(tours).toBeGreaterThan(8); expect(absurdes).toBe(0);
    }
  });
  it('il roule à 4,5 m/s, en selle, et sonne même quand la piste est vide', () => {
    const b = neuf(); b.fixes.push(...b.peds.map((q, i): [number, number, number] => [i, q.st.x, Math.max(q.st.y, 0)]).filter(([i]) => i !== b.c.rang));
    let v = 0; const n = b.c.klaxons;
    b.run(60, () => { v = Math.max(v, Math.hypot(b.p.st.vx, b.p.st.vy)); expect(b.c.velo).toBe(EN_SELLE); });
    expect(v).toBeGreaterThan(4.3); expect(b.c.klaxons - n).toBeGreaterThan(4); expect(b.gestes).toContain(G.SONNE); expect(b.dit).toEqual([]);
  });
});

describe('la piste est prise', () => {
  it('vous à pied : freinage net, pied à terre, la sonnette de plus en plus vite, « La piste ! », et il ne vous touche pas', () => {
    const b = neuf(); b.run(1); versOuest(b, 4); b.e.x = 4; b.e.y = PISTE.y;
    b.attend(() => b.c.e === ARRET && Math.hypot(b.p.st.vx, b.p.st.vy) < 0.1, 8);
    const d = Math.hypot(b.p.st.x - 4, b.p.st.y - PISTE.y); expect(d).toBeGreaterThan(1.1); expect(d).toBeLessThan(2.3);
    const coups: number[] = []; let n = b.c.klaxons;
    b.run(5, () => { if (b.c.klaxons !== n) { n = b.c.klaxons; coups.push(b.s.t); } });
    expect(coups.length).toBeGreaterThan(5); expect(coups[coups.length - 1] - coups[coups.length - 2]).toBeLessThan((coups[1] - coups[0]) * 0.8);
    for (const g of [G.PIED_A_TERRE, G.SONNE_VITE, G.PEINTURE]) expect(b.gestes).toContain(g);
    expect(b.textes()).toEqual(['La piste !']); expect(b.c.e).toBe(ARRET);
    // vous partez : il repart, du même côté
    b.e.y = -35; b.attend(() => b.c.e === ROULE, 3); b.attend(() => b.p.st.x < 0, 8);
  });
  it('la troisième fois : « Je descends. Content ? », il vous contourne en poussant et remonte plus loin', () => {
    const b = neuf(); b.run(1); versOuest(b, 4); b.e.x = 4; b.e.y = PISTE.y;
    let pres = 9;
    const t = b.attend(() => b.c.e === CONTOURNE, 30);
    expect(t).toBeGreaterThan(12);
    b.attend(() => b.c.e === ROULE && b.p.st.x < 2.5, 25, () => { pres = Math.min(pres, Math.hypot(b.p.st.x - 4, b.p.st.y - PISTE.y)); if (b.c.e === CONTOURNE) expect(b.c.velo).toBe(POUSSE); });
    expect(pres).toBeGreaterThan(0.9); expect(b.textes()).toContain('Je descends. Content ?'); expect(b.gestes).toContain(G.REMONTE);
    expect(b.c.velo).toBe(EN_SELLE);
  });
  it('votre voiture : il s\'arrête devant la carrosserie, puis en fait le tour sans entrer dedans', () => {
    const b = neuf(); b.run(1); versOuest(b, 4); Object.assign(b.e, { x: 4, y: PISTE.y, h: 0, vehicule: V_VOITURE }); b.jeu = 9;
    b.attend(() => b.c.e === ARRET && Math.hypot(b.p.st.vx, b.p.st.vy) < 0.1, 8);
    expect(b.jeu).toBeGreaterThan(0.2); expect(b.jeu).toBeLessThan(2);
    b.attend(() => b.c.e === ROULE && b.p.st.x < 1, 45);
    expect(b.jeu).toBeGreaterThan(-0.05);
  });
  it('un autre passant planté là : même règle', () => {
    const b = neuf(); b.run(1); versOuest(b, 4); b.fixes.push([b.passant(), 4, PISTE.y]);
    b.attend(() => b.c.e === ARRET, 8);
    expect(Math.hypot(b.p.st.x - 4, b.p.st.y - PISTE.y)).toBeGreaterThan(1.1);
    b.attend(() => b.c.e === ROULE && b.p.st.x < 2.5, 45);
  });
  it('vous à vélo : « Ah ! Enfin. », sans coup de sonnette', () => {
    const b = neuf(); b.run(1); versOuest(b, 4); Object.assign(b.e, { x: 4, y: PISTE.y, vehicule: V_TROTT, cycle: true });
    b.run(5);
    expect(b.textes()).toEqual(['Ah ! Enfin.']); expect(b.gestes).toContain(G.SALUT_VELO); expect(b.gestes).not.toContain(G.SONNE_VITE); expect(b.c.temps).toBe(0);
    expect(Math.hypot(b.p.st.x - 4, b.p.st.y - PISTE.y)).toBeGreaterThan(1.1);
  });
});

describe('mêmes règles que tout le monde', () => {
  it('un coup en selle : à terre, puis il remonte et repart ; un câlin : tout oublié', () => {
    const b = neuf(); b.run(2); b.cogne(); b.run(0.2); expect(b.c.velo).toBe(POUSSE);
    b.attend(() => b.c.geste === G.SONNE, 12); b.attend(() => b.c.geste === G.REMONTE, 5); b.attend(() => b.c.velo === EN_SELLE && b.c.e === ROULE, 3);
    versOuest(b, 4); b.e.x = 4; b.e.y = PISTE.y; b.run(4); expect(b.c.temps).toBe(1);
    b.e.y = -35; b.enlace(); b.run(7); expect(b.c.temps).toBe(0); expect(b.gestes).toContain(G.RAIDE);
    b.attend(() => b.c.e === ROULE && b.c.velo === EN_SELLE, 12);
  });
  it('le joueur au loin, il continue : c\'est un itinérant', () => {
    const b = neuf(); b.run(2); b.e.x = 80; b.e.y = -60;
    let x0 = Infinity, x1 = -Infinity; b.run(40, () => { if (b.c.rang >= 0) { x0 = Math.min(x0, b.p.st.x); x1 = Math.max(x1, b.p.st.x); } });
    expect(x1 - x0).toBeGreaterThan(40); expect(V_PIED).toBe(b.e.vehicule);
  });
});

describe('devant vous, il se range de côté', () => {
  /** Vous à pied sur la piste, la caméra derrière vous, tournée vers (cdx, cdy) ; son écart en travers de la vue (m) une fois arrêté. */
  const arret = (cdx: number, cdy: number): number => {
    const b = neuf(); b.run(1); versOuest(b, 4); Object.assign(b.e, { x: 4, y: PISTE.y, cdx, cdy });
    b.attend(() => b.c.e === ARRET, 8); b.run(3); expect(b.c.e).toBe(ARRET); expect(Math.hypot(b.p.st.vx, b.p.st.vy)).toBeLessThan(0.1);
    expect(Math.hypot(b.p.st.x - 4, b.p.st.y - PISTE.y)).toBeLessThan(2.5);
    b.run(3); expect(b.c.e).toBe(ARRET);
    b.e.y = -35; b.attend(() => b.c.e === ROULE, 3);
    return Math.abs((b.p.st.y - PISTE.y) * cdx - (b.p.st.x - 4) * cdy);
  };
  it('face à lui comme de dos à lui : plus d\'un mètre à côté de vous', () => {
    for (const s of [1, -1]) expect(arret(s, 0)).toBeGreaterThan(1.1);
  });
});
