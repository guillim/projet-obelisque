// T1248 : la descente à ski sur bosses de la Butte (shared/bosses.ts) : règle, robots, neige sur le vrai relief, record et tableau.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOSSES, CHAMPS, DEMI_TOUR, ECART, EVT, H, PERILLEUX, PISTE, REGLES, SAUTS, altitudeNeige, bosse, hauteurBosses, lireRecordBosses, noter, nouvelleDescente, stepDescente, versJeu, versLieu,
  type Descente, type Entree } from '@shared/bosses';
import { EPREUVE_GP, EPREUVE_PIGEON, EPREUVE_SAUT, IDS, PLANCHERS, PLANCHER_BOSSES, RECENTES, ranger, rangerTout, tableau } from '@shared/records';
import { reliefDeGrille } from '@shared/relief';
import { debut, finir, makeTrace, noter as suivre } from '@shared/trace/trace';
import { verifier } from '@shared/trace/verif';
// @ts-expect-error module JavaScript sans types
import { charger } from './lieu/monde.mjs';
import { descendre, piloter, type Style } from './bosses-robot';
import { objets } from './jauge-alloc';

const PARFAIT: Style = { carre: 0.4, figure: PERILLEUX };
const repos = (): Entree => ({ x: 0, y: 0, absorber: false });
const etat = (d: Descente) => JSON.stringify({ ...d, reste: 0, evts: 0 });
function hasard(graine: number) { let a = graine; return () => (a = (a * 48271) % 2147483647) / 2147483647; }
/** Avance avec la même entrée jusqu'à `fin(d)` ; rend les évènements vus. */
function jusqua(d: Descente, e: Entree, fin: (d: Descente) => boolean, max = 60): number {
  let vus = 0; const t0 = d.t;
  while (!fin(d) && d.t - t0 < max) { stepDescente(d, e, H); vus |= d.evts; }
  return vus;
}

describe('la règle', () => {
  it('même entrée, même descente, quelle que soit la cadence d’image', () => {
    // l'entrée change au plus 30 fois par seconde : à 30, 60 et 120 images par seconde, la descente est la même
    const passer = (parImage: number) => {
      const d = nouvelleDescente(), e = repos(), pil = piloter(PARFAIT);
      while (d.phase !== 'fini' && d.t < 90) { pil(d, e); for (let i = 0; i < 4 / parImage; i++) stepDescente(d, e, H * parImage); }
      return etat(d);
    };
    const a = passer(4);
    expect(passer(4)).toBe(a); expect(passer(2)).toBe(a); expect(passer(1)).toBe(a);
  });
  it('robot parfait : plus de 90 sur 100, sans chute, en 20 à 30 s', () => {
    for (const st of [PARFAIT, { carre: 0.25, figure: PERILLEUX }, { carre: 0.4, figure: DEMI_TOUR }]) {
      const d = descendre(piloter(st)), n = noter(d);
      expect(d.phase).toBe('fini'); expect(d.chutes).toBe(0); expect(n.total).toBeGreaterThan(90); expect(n.t).toBeGreaterThan(20); expect(n.t).toBeLessThan(30);
    }
  });
  it('sans toucher à rien, on tombe ou on finit sous 30', () => {
    const d = descendre(() => {}), n = noter(d);
    expect(d.phase).toBe('fini'); expect(d.chutes).toBeGreaterThan(0); expect(n.total).toBeLessThan(30);
  });
  it('marteler ABSORBER ne paie pas, à toutes les cadences', () => {
    for (const f of [2, 4, 8, 12, 16, 30, 60]) {
      const d = descendre((q, e) => { e.absorber = Math.floor(q.t * f * 2) % 2 === 0; });
      expect(noter(d).total, `${f} Hz`).toBeLessThan(30);
    }
  });
  it('on ne reste jamais coincé, et on ne sort jamais du couloir', () => {
    for (let graine = 1; graine <= 60; graine++) {
      const r = hasard(graine), d = nouvelleDescente(), e = repos(); let k = 0;
      while (d.phase !== 'fini' && d.t < 120) {
        if (k++ % 9 === 0) { e.x = r() < 0.2 ? 0 : r() * 2 - 1; e.y = r() * 2 - 1; e.absorber = r() < 0.4; }
        stepDescente(d, e, r() * 0.05);
        expect(d.u >= PISTE.u0 && d.u <= PISTE.u1 && Number.isFinite(d.v + d.z + d.vitesse)).toBe(true);
      }
      expect(d.phase, `graine ${graine}`).toBe('fini');
    }
  });
  it('les filets ramènent en piste', () => {
    for (const x of [1, -1]) {
      const d = nouvelleDescente(), e = { ...repos(), x }; let filets = 0, pire = 99;
      while (d.phase !== 'fini' && d.t < 150) { stepDescente(d, e, H); if (d.evts & EVT.filet) filets++; pire = Math.min(pire, d.u - PISTE.u0, PISTE.u1 - d.u); }
      expect(filets).toBeGreaterThan(0); expect(pire).toBeGreaterThan(PISTE.marge - 0.01); expect(d.phase).toBe('fini');
    }
  });
  it('ABSORBER : parfait à ±0,12 s, correct à ±0,25 s, secoué au-delà', () => {
    // instant du premier sommet du premier champ, puis appui décalé
    const depart = () => Object.assign(nouvelleDescente(), { v: CHAMPS[0][0] - 1, dernierSommet: CHAMPS[0][0] - 1 });
    const t0 = depart(); jusqua(t0, repos(), q => q.sommet >= 0);
    const tc = t0.sommet;
    const appui = (ecart: number) => {
      const d = depart(), e = repos(); let vus = 0;
      while (d.sommets === 0 && !(vus & EVT.raide) && d.t < 5) { e.absorber = d.t >= tc + ecart - H / 2; stepDescente(d, e, H); vus |= d.evts; }
      return vus & (EVT.parfait | EVT.correct | EVT.secoue | EVT.raide);
    };
    for (const e of [-0.1, 0, 0.1]) expect(appui(e), `${e}`).toBe(EVT.parfait);
    for (const e of [-0.2, -0.15, 0.15, 0.2]) expect(appui(e), `${e}`).toBe(EVT.correct);
    expect(appui(0.3)).toBe(EVT.secoue); expect(appui(-0.35)).toBe(EVT.raide);
  });
  it('déséquilibre plein : chute, roulade, relevé sur place, le chrono tourne', () => {
    const d = nouvelleDescente(), e = repos();
    jusqua(d, e, q => q.phase === 'chute');
    expect(d.phase).toBe('chute'); expect(d.desequilibre).toBe(1);
    const { u, v, t } = d;
    jusqua(d, e, q => q.phase === 'course');
    expect([d.u, d.v]).toEqual([u, v]); expect(d.t - t).toBeCloseTo(REGLES.roulade + REGLES.releve, 1); expect(d.desequilibre).toBeLessThan(0.5);
  });
  it('une figure finie paie, une figure inachevée fait tomber', () => {
    const vol = (haut: number) => {
      const d = Object.assign(nouvelleDescente(), { phase: 'air', v: 112, envol: 0, neutre: true });
      d.z = altitudeNeige(d.u, d.v) + haut;
      const e = { ...repos(), y: -1 }; jusqua(d, e, q => q.phase !== 'air'); return d;
    };
    expect(vol(0.3).phase).toBe('chute');
    const d = vol(9); expect(d.phase).toBe('course'); expect(d.ptsSauts).toBeGreaterThan(5);
  });
  it('les deux sauts : la détente porte au-delà de la rue et de la terrasse, sans elle le premier retombe à plat', () => {
    const sauter = (detente: boolean) => {
      const d = nouvelleDescente(), e = repos(), pil = piloter({ carre: 0.4, detente }), vols: { de: number; a: number; pts: number }[] = [];
      let de = 0, pts = 0;
      while (d.phase !== 'fini' && d.t < 90) { pil(d, e); stepDescente(d, e, H); if (d.evts & EVT.saut) de = d.v; if (d.evts & EVT.reception) { vols.push({ de, a: d.v, pts: d.ptsSauts - pts }); pts = d.ptsSauts; } }
      return vols;
    };
    const avec = sauter(true), sans = sauter(false);
    expect(avec.map(s => s.pts)).toEqual([6, 6]);
    for (let i = 0; i < 2; i++) { expect(Math.abs(avec[i].de - SAUTS[i].v)).toBeLessThan(0.2); expect(avec[i].de - avec[i].a).toBeGreaterThan(4); }
    // la rue va de v 128,5 à 119,4 ; le premier saut la passe tout entière
    expect(avec[0].a).toBeLessThan(119.4); expect(sans[0].a).toBeGreaterThan(119.4); expect(sans[0].pts).toBe(0);
  });
  it('n’alloue rien par pas', () => {
    const d = nouvelleDescente(), e = repos(), pil = () => { e.x = d.t % 2 < 1 ? 0.4 : -0.4; e.absorber = d.t % 0.4 < 0.1; };
    const r = objets(() => { if (d.phase === 'fini') Object.assign(d, { phase: 'course', v: PISTE.depart, t: 0, dernierSommet: 1e9 }); pil(); stepDescente(d, e, 1 / 60); }, 600);
    expect(r.parAppel, r.ou).toBeLessThan(0.5);
  });
  it('repère du lieu : aller et retour', () => {
    const p = versJeu(10, 140, { x: 0, y: 0 }), q = versLieu(p.x, p.y, { x: 0, y: 0 });
    expect(q.x).toBeCloseTo(10, 9); expect(q.y).toBeCloseTo(140, 9);
  });
});

describe('la neige sur le relief du paquet', () => {
  let sol: (u: number, v: number) => number, solides: { x: number; y: number; hw: number; hh: number; z?: number; tag?: string; ca?: number; sa?: number }[];
  beforeAll(async () => {
    const { paquet } = await charger('butte'), r = reliefDeGrille('essai', paquet.sim.relief), p = { x: 0, y: 0 };
    sol = (u, v) => { versJeu(u, v, p); return r.f(p.x, p.y); };
    solides = paquet.sim.solides;
  });
  it('couvre le relief partout dans le couloir ; rien dehors', () => {
    let pire = 1e9;
    for (let u = PISTE.u0; u <= PISTE.u1; u += 0.5) for (let v = PISTE.v0; v <= PISTE.v1; v += 0.25) pire = Math.min(pire, altitudeNeige(u, v) - sol(u, v));
    expect(pire).toBeGreaterThanOrEqual(0);
    expect(hauteurBosses(10, 60, sol(10, 60))).toBeCloseTo(altitudeNeige(10, 60) - sol(10, 60), 9);
    expect(hauteurBosses(PISTE.u1 + 0.1, 60, 0)).toBe(0); expect(hauteurBosses(10, PISTE.v1 + 0.1, 0)).toBe(0);
  });
  it('couvre ou survole chaque solide du couloir (grand mur, fer à cheval, limons)', () => {
    // les deux volées d'un garde-corps montent : deux segments bout à bout, dont `z` est le haut
    const liste = solides.map(s => { const p = versLieu(s.x, s.y, { x: 0, y: 0 }); return { u: p.x, v: p.y, hw: s.hw, hh: s.hh, z: s.z!, tag: s.tag }; })
      .filter(s => s.u > PISTE.u0 && s.u < PISTE.u1 && s.v > PISTE.v0 && s.v < PISTE.v1);
    const murs = liste.filter(s => s.tag === 'zone-mur'), rails = liste.filter(s => s.tag !== 'zone-mur');
    expect(murs.length).toBeGreaterThanOrEqual(4); expect(rails.length).toBeGreaterThanOrEqual(4);
    for (const s of murs) expect(altitudeNeige(s.u, s.v), `mur u ${s.u.toFixed(1)} v ${s.v.toFixed(1)}`).toBeGreaterThanOrEqual(s.z);
    for (const s of rails) {
      const paire = rails.filter(q => Math.abs(q.u - s.u) < 0.1 && Math.abs(q.v - s.v) < 7).sort((a, b) => a.v - b.v);
      expect(paire.length).toBe(2);
      const pente = (paire[1].z - paire[0].z) / (paire[1].v - paire[0].v), long = Math.max(s.hw, s.hh);
      for (let k = -1; k <= 1; k += 0.1) {
        const v = Math.min(PISTE.v1, s.v + k * long);
        expect(altitudeNeige(s.u, v), `rail u ${s.u.toFixed(1)} v ${v.toFixed(1)}`).toBeGreaterThanOrEqual(s.z - (s.v + long - v) * pente - 0.05);
      }
    }
  });
  it('bosses : 3,5 m en quinconce, creux de 0,45 m', () => {
    const c = PISTE.milieu;
    expect(bosse(c, 56)).toBeCloseTo(BOSSES.creux, 6); expect(bosse(c, 56 - BOSSES.pas / 2)).toBeCloseTo(0, 6);
    expect(bosse(c + BOSSES.colonne, 56)).toBeCloseTo(0, 6); expect(bosse(c, 124)).toBe(0);
  });
});

describe('record et tableau', () => {
  const trace = (st: Style) => {
    const d = nouvelleDescente(), e = repos(), pil = piloter(st), r = makeTrace(), p = versJeu(d.u, d.v, { x: 0, y: 0 });
    debut(r, p.x, p.y);
    for (;;) { pil(d, e); stepDescente(d, e, 1 / 60); versJeu(d.u, d.v, p); if (d.phase === 'fini') break; suivre(r, d.t, p.x, p.y); }
    return { s: Math.round(d.t * 100) / 100, tr: finir(r, d.t, p.x, p.y)! };
  };
  it('plancher : 85 % du meilleur temps des robots parfaits', () => {
    let mieux = 99;
    for (const carre of [0, 0.1, 0.25, 0.4, 0.6]) for (const rythme of [1, 2, 4]) for (const figure of [0, ECART]) {
      const d = descendre(piloter({ carre, rythme, figure })); if (d.phase === 'fini' && d.chutes === 0) mieux = Math.min(mieux, d.t);
    }
    expect(PLANCHER_BOSSES).toBe(Math.floor(0.85 * mieux));
  });
  it('le tableau prend la descente après les épreuves d’avant : une page ou un serveur d’avant l’ignore', () => {
    // les épreuves d'avant gardent leur place, seuls les deux jeux classés la suivent
    expect(IDS).toEqual(['tour', 'etoiles', 'sprint', 'individuelle', 'groupe', 'vitesse', EPREUVE_GP, 'bosses', EPREUVE_PIGEON, EPREUVE_SAUT]); expect(RECENTES).toContain('bosses'); expect(PLANCHERS.bosses).toBe(PLANCHER_BOSSES);
    const t = tableau();
    expect(ranger(t, 'bosses', 'Essai', PLANCHER_BOSSES - 0.01)).toBe(false); expect(ranger(t, 'bosses', 'Essai', 22.05)).toBe(true);
    const u = tableau(); expect(rangerTout(u, [['bosses', 'Essai', 22.05], ['inconnue', 'X', 30]])).toBe(true); expect(u.bosses).toEqual([['Essai', 22.05]]);
  });
  it('le serveur relit la trace : les descentes honnêtes passent, les fausses non', () => {
    for (const st of [PARFAIT, { carre: 0 }, { carre: 0.4, retard: 0.3 }]) { const q = trace(st); expect(verifier('bosses', q.s, q.tr)).toBeNull(); }
    const q = trace(PARFAIT);
    expect(verifier('bosses', q.s - 1, q.tr)).toBe('duree');
    const faux = (pts: (t: number) => [number, number], s: number) => {
      const r = makeTrace(), p = { x: 0, y: 0 }, a = pts(0); versJeu(a[0], a[1], p); debut(r, p.x, p.y);
      for (let t = 0.1; t < s; t += 0.1) { const b = pts(t); versJeu(b[0], b[1], p); suivre(r, t, p.x, p.y); }
      const b = pts(s); versJeu(b[0], b[1], p); return verifier('bosses', s, finir(r, s, p.x, p.y)!);
    };
    expect(faux(t => [10, 140 - 7.8 * t], 20)).toBeNull();
    expect(faux(t => [10, 60 - 3.8 * t], 20)).toBe('depart');
    expect(faux(t => [10, 140 - 4 * t], 20)).toBe('arrivee');
    expect(faux(t => [10 + Math.min(12, t * 3), 140 - 7.8 * t], 20)).toBe('piste');
  });
  it('record du téléphone : lu avec méfiance', () => {
    const n = noter(descendre(piloter(PARFAIT)));
    expect(lireRecordBosses(JSON.stringify(n))).toEqual(n);
    for (const mauvais of [null, '', '{', '12', '[]', 'null', JSON.stringify({ ...n, total: 101 }), JSON.stringify({ ...n, t: 0 }), JSON.stringify({ ...n, virages: -1 }), JSON.stringify({ ...n, t: 'vite' })])
      expect(lireRecordBosses(mauvais), String(mauvais)).toBeNull();
  });
});
