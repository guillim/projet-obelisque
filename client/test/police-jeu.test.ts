// T1252 : la police de la Butte côté jeu (jeu/police-chasse.ts), avec un jeu factice sur la vraie butte sans décor.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as W from '@shared/world';
import { boiteAire } from '@shared/zones';
import { makeBody, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import type { CarState } from '@shared/car';
import { PIED_BUTTE } from '@shared/comportements/police-butte';
import * as C from '../src/jeu/police-chasse';
import { objets } from './jauge-alloc';

const DT = 1 / 60, X = PIED_BUTTE.x, Y = PIED_BUTTE.y;
beforeAll(() => { W.ouvrirZone({ nom: 'essai', aire: [boiteAire([X, Y, 90, 90])], solides: [], trottoirs: [] }, -2); });
afterAll(() => W.fermerZone('essai', -2));

function jeu() {
  const peds: Ped[] = Array.from({ length: 12 }, (_, i) => makeBody(makeWalker(X - 40 + i * 3, Y - 30, 0.3)));
  const moi = makeBody(makeWalker(X, Y, 0)), cars: CarState[] = [], disques: never[] = [], pretes = new Set<number>(), j = { verrou: false, plaque: -1, relaches: 0, pied: true, effets: [] as string[] };
  const hote: C.Hote = {
    peds, moi, prenable: i => i % 2 === 0 && !pretes.has(i), preter: (i, oui) => { if (oui) pretes.add(i); else pretes.delete(i); },
    aPied: () => j.pied, abri: () => false, cars: () => cars, discs: () => disques,
    plaquer: i => { j.plaque = i; moi.duo = 2; }, relacher: () => { j.relaches++; moi.duo = 0; moi.tilt = 0; moi.down = 0; moi.tk = 0; },
    verrouiller: v => { j.verrou = v; }, replacer: (x, y, h) => { moi.st.x = x; moi.st.y = y; moi.st.h = h; }, effet: t => { if (j.effets.length < 500) j.effets.push(t); },
  };
  const places = () => peds.map(p => [p.st.x, p.st.y, p.st.h]);
  return { peds, moi, cars, pretes, j, hote, places };
}
/** Une chasse où le premier policier me voit, à 6 m. */
function face(arrestations = 0) {
  const s = jeu(), avant = s.places(), c = C.creerChasse(s.hote, false, arrestations)!;
  const pas = (n = 1) => { for (let i = 0; i < n; i++) expect(C.pasChasse(c, false, DT)).toBe(true); };
  c.regle.agents.forEach((a, k) => { a.corps.x = X - 40 + k; a.corps.y = Y - 45; a.corps.h = Math.PI; a.pause = 1e9; });
  const a = c.regle.agents[0]; a.corps.x = X - 6; a.corps.y = Y; a.corps.h = 0;
  const jusqua = (f: () => boolean, max = 20) => { for (let i = 0; i < max / DT; i++) { if (f()) return true; C.pasChasse(c, false, DT); } return f(); };
  return { ...s, c, avant, pas, jusqua };
}
const phase = (s: ReturnType<typeof face>) => s.c.regle.prise.phase;

describe('T1252 : les corps empruntés', () => {
  it('cinq corps prêtés, puis rendus à leur place, immobiles et libres', () => {
    const s = face(); expect(s.pretes.size).toBe(5); expect([...s.pretes].every(i => i % 2 === 0)).toBe(true);
    s.jusqua(() => s.c.regle.agents[0].etat === 'poursuite', 3); s.pas(90);
    expect(s.places()).not.toEqual(s.avant);
    C.rendreChasse(s.c); expect(s.places()).toEqual(s.avant); expect(s.pretes.size).toBe(0); expect(s.peds.every(p => p.amp === 0)).toBe(true);
  });
  it('après trois arrestations de suite, trois seulement ; les deux autres corps restent chez eux', () => {
    const s = face(3); expect(s.pretes.size).toBe(3); C.rendreChasse(s.c); expect(s.places()).toEqual(s.avant);
  });
  it('deux démarrages de suite partent des mêmes places', () => {
    const s = jeu(), avant = s.places();
    for (let n = 0; n < 2; n++) { const c = C.creerChasse(s.hote, false, 0)!; expect(s.pretes.size).toBe(5); for (let i = 0; i < 60; i++) C.pasChasse(c, false, DT); C.rendreChasse(c); expect(s.places()).toEqual(avant); }
  });
  it('personne à emprunter : pas de chasse', () => { const s = jeu(); s.hote.prenable = () => false; expect(C.creerChasse(s.hote, false, 0)).toBeNull(); });
});

describe("T1252 : l'arrestation", () => {
  it('plaquage, mains dans le dos, commande coupée, reprise au pied de la butte en 8 s au plus', () => {
    const s = face(); expect(s.jusqua(() => phase(s) !== 'aucune', 10)).toBe(true);
    let t = 0, mains = 0;
    // comme jeu/plaquage.ts : lâché vers 3,7 s, je reste au sol avec `tk` puis me relève
    while (phase(s) !== 'aucune' && t < 12) { s.pas(); t += DT; mains = Math.max(mains, s.c.mains); if (t > 2.3 && s.moi.duo) { s.moi.duo = 0; s.moi.tk = 1; s.moi.down = 0.001; } if (s.moi.down > 0) s.moi.down += DT; }
    expect(t).toBeLessThanOrEqual(8); expect(s.j.plaque).toBeGreaterThanOrEqual(0); expect(mains).toBe(1); expect(s.c.mains).toBe(0); expect(s.j.verrou).toBe(false);
    expect([s.moi.st.x, s.moi.st.y]).toEqual([X, Y]); expect(s.moi.duo).toBe(0);
    for (const e of ['menottes', 'carton', 'fondu', 'reprise']) expect(s.j.effets).toContain(e);
  });
  it('un coup sur le policier en pleine arrestation : elle est annulée et la commande rendue', () => {
    const s = face(); s.jusqua(() => phase(s) !== 'aucune', 10); expect(s.j.verrou).toBe(true);
    s.peds[s.c.rangs[0]].down = 1.5; s.pas();
    expect(phase(s)).toBe('aucune'); expect(s.j.verrou).toBe(false); expect(s.j.effets).toContain('annule'); expect(s.c.mains).toBe(0);
  });
  it('renversé par une voiture ou un coup pendant la prise : de même', () => {
    const s = face(); s.jusqua(() => phase(s) === 'menottes', 10); s.moi.stag = 0.6; s.pas(); expect(phase(s)).toBe('aucune'); expect(s.j.verrou).toBe(false); expect(s.c.mains).toBe(0);
  });
  it('une voiture me projette pendant la prise : annulée, sans me remettre debout', () => {
    const s = face(); s.jusqua(() => phase(s) !== 'aucune', 10); s.jusqua(() => s.moi.duo === 2, 3); s.moi.duo = 0; s.moi.down = 0.001; s.moi.tk = 0; s.pas();
    expect(phase(s)).toBe('aucune'); expect(s.j.relaches).toBe(0); expect(s.moi.down).toBeGreaterThan(0);
  });
  it('le policier renversé pendant la prise à deux : elle s\'arrête et me voici debout', () => {
    const s = face(); s.jusqua(() => s.moi.duo === 2, 10); s.peds[s.c.rangs[0]].stag = 0.5; s.pas(); expect(s.j.relaches).toBe(1); expect(s.moi.duo).toBe(0);
  });
  it('quitter le lieu par la carte en pleine arrestation : tout est rendu', () => {
    const s = face(); s.jusqua(() => phase(s) === 'menottes', 10);
    s.moi.st.x = X + C.HORS_BUTTE_M + 1; expect(C.pasChasse(s.c, false, DT)).toBe(false);
    C.rendreChasse(s.c); expect(s.j.verrou).toBe(false); expect(s.j.relaches).toBe(1); expect(s.pretes.size).toBe(0); expect(s.places()).toEqual(s.avant);
  });
});

describe('T1252 : ESQUIVER et images', () => {
  it('le stick est figé pendant le pas de côté ; refusé sur les skis et commande coupée', () => {
    const s = face(); s.pas(); expect(C.figeChasse(s.c)).toBe(false); expect(C.esquiverChasse(s.c, 0, 1)).toBe(true); expect(C.figeChasse(s.c)).toBe(true);
    const k = face(); C.pasChasse(k.c, true, DT); expect(C.esquiverChasse(k.c, 0, 1)).toBe(false);
    const v = face(); v.jusqua(() => phase(v) !== 'aucune', 10); expect(C.esquiverChasse(v.c, 0, 1)).toBe(false); expect(C.figeChasse(v.c)).toBe(true);
  });
  it('un policier qui court remue les jambes ; arrêté, il ne glisse plus', () => {
    const s = face(); s.jusqua(() => s.c.regle.agents[0].etat === 'poursuite', 3); s.pas(30);
    const p = s.peds[s.c.rangs[0]], phase0 = p.phase; expect(p.amp).toBeGreaterThan(2); s.pas(5); expect(p.phase).toBeGreaterThan(phase0); expect(p.st.vx).toBe(0);
    expect(s.peds[s.c.rangs[1]].amp).toBeLessThan(0.05);
  });
  it('aucune allocation par image', () => {
    const s = face(); s.pas(30); let k = 0;
    const r = objets(() => { k += DT; s.moi.st.x = X + Math.sin(k) * 8; s.moi.st.y = Y + Math.cos(k) * 8; s.moi.st.vx = 6; C.pasChasse(s.c, true, DT); }, 400, 6000);
    expect(r.parAppel, r.ou).toBeLessThan(1);
  });
});

describe('T1252 : au départ du skieur', () => {
  it('les policiers s\'arrêtent, le plus proche applaudit, et aucun ne me saisit ; skis reposés, plus d\'applaudissements', () => {
    const s = face(); s.jusqua(() => s.c.regle.agents[0].etat === 'poursuite', 3);
    const pas = (skis: boolean, n: number) => { for (let i = 0; i < n; i++) C.pasChasse(s.c, skis, DT); };
    pas(true, 1); const avant = s.c.regle.agents.map(a => [a.corps.x, a.corps.y]);
    pas(true, 300);
    expect(s.c.bravo).toBe(0); expect(s.c.bravoT).toBeGreaterThan(4.5); expect(phase(s)).toBe('aucune'); expect(s.j.verrou).toBe(false);
    s.c.regle.agents.forEach((a, k) => expect(Math.hypot(a.corps.x - avant[k][0], a.corps.y - avant[k][1])).toBeLessThan(0.2));
    pas(false, 1); expect(s.c.bravo).toBe(-1);
  });
});
