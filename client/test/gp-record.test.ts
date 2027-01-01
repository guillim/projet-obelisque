// Record du meilleur tour du Grand Prix (T765) : ce que le jeu envoie (jeu/gp-record.ts, branché sur une course conduite avec les règles
// du jeu) et ce que le serveur en accepte (shared/trace/verif.ts) : les tours conduits, et eux seuls.
import { describe, expect, it, vi } from 'vitest';
import { BARRIERES, demi, DEPART_S, grille, LONGUEUR, nouvelleCourse, pose, projeter, TOURS } from '@shared/gp';
import { F1_DRS } from '@shared/drs';
import { EPREUVE_GP, PLANCHER_GP } from '@shared/records';
import { cleNom, IDS, lignes, PLANCHERS, ranger, rangerTout, tableau } from '@shared/records';
import { debut, finir, lire, makeTrace, noter, sauter, type Point } from '@shared/trace/trace';
import { verifier } from '@shared/trace/verif';
import { courseGp, toursGp } from './courses';
import type { Resultat } from '../src/jeu/carte-resultat';

const vu = vi.hoisted(() => ({ notes: [] as { id: string; t: number; tr: string | null; muet?: boolean }[], relances: 0, battre: 0, connu: true, cartes: [] as { r: Resultat; ouverte: boolean }[], texte: new Map<string, string>() }));
vi.mock('../src/jeu/monde', () => ({ el: (id: string) => ({ set textContent(t: string) { vu.texte.set(id, t); }, get textContent() { return vu.texte.get(id) ?? ''; }, replaceChildren() {}, append() {} }) }));
vi.mock('../src/jeu/records', () => ({
  noter: (id: string, t: number, tr: string | null, muet?: boolean) => { vu.notes.push({ id, t, tr, muet }); return { v: vu.battre, nom: 'Léa' }; },
  avant: () => vu.battre ? { v: vu.battre, nom: 'Léa' } : 'inconnu',
  bat: (t: number, a: Resultat['absolu']) => typeof a === 'object' && Math.round(t * 100) < Math.round(a.v * 100),
  envois: { relancer: () => { vu.relances++; }, meilleurs: () => [], connu: () => vu.connu },
}));

vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (r: Resultat) => { const c = { r, ouverte: true }; vu.cartes.push(c); return { maj() {}, fermer() { c.ouverte = false; } }; } }));

const juge = (s: number, tr: string) => verifier(EPREUVE_GP, s, tr);
/** Refait une trace à partir de points (le dernier porte le temps). */
function trace(l: Point[]): [number, string] {
  const r = makeTrace(), fin = l[l.length - 1]; debut(r, l[0].x, l[0].y);
  l.slice(1, -1).forEach((p, i) => { r.t[i + 1] = p.t; r.x[i + 1] = p.x; r.y[i + 1] = p.y; r.k[i + 1] = p.k; });
  r.n = l.length - 1; r.dt = l[l.length - 2].t; r.dx = fin.x; r.dy = fin.y;
  return [fin.t, finir(r, fin.t, fin.x, fin.y)!];
}

describe('meilleur tour du Grand Prix : le nom et le plancher', () => {
  it('tirés du tracé ; le plancher reste sous ce que la physique permet et loin sous les temps conduits', () => {
    expect(EPREUVE_GP).toContain(`gp-${LONGUEUR}-`);
    expect(PLANCHERS[EPREUVE_GP]).toBe(PLANCHER_GP);
    expect(PLANCHER_GP).toBeGreaterThan(0.6 * LONGUEUR / F1_DRS.maxSpeed);
    expect(PLANCHER_GP).toBeLessThan(LONGUEUR / F1_DRS.maxSpeed);
  });
  it('une page d’avant (qui ne connaît pas l’épreuve) garde les autres lignes', () => {
    const t = tableau(); ranger(t, 'tour', 'Paul', 40); ranger(t, EPREUVE_GP, 'Anna', 100);
    // les épreuves neuves sont en dernier (le Grand Prix, la descente T1248, puis le pigeon et l'Arc T1370) : leurs lignes arrivent après les autres
    expect(IDS.slice(-4)).toEqual([EPREUVE_GP, 'bosses', 'pigeon-1', 'arc-1']);
    const d = tableau(); rangerTout(d, [...lignes(t).filter(q => q[0] !== EPREUVE_GP), ['inconnue', 'Anna', 100]]);
    expect(lignes(d)).toEqual([['tour', 'Paul', 40]]);
    expect(cleNom('Anna')).toBe('anna');
  });
});

describe('meilleur tour du Grand Prix : les tours conduits à la limite passent', () => {
  for (const [bord, audace] of [[0, 1], [1, 1], [-1, 1], ['zigzag', 1], [0, 1.6], [1, 1.6], [-1, 1.6]] as const)
    it(`bord ${bord}, audace ${audace} : les trois tours, départ arrêté compris`, () => {
      const t = toursGp(bord, audace);
      expect(t.length).toBe(TOURS);
      for (const q of t) { expect(juge(q.s, q.tr)).toBe(null); expect(q.s).toBeGreaterThan(PLANCHER_GP * 1.1); }
    }, 30_000);
});

describe('meilleur tour du Grand Prix : le reste est refusé', () => {
  const [premier, lance] = toursGp(0, 1), l = lire(lance.tr)!;
  it('le témoin refait à la main passe', () => { expect(juge(...trace(l))).toBe(null); expect(juge(...trace(lire(premier.tr)!))).toBe(null); });
  it('à l’envers', () => {
    const n = l.length - 1, fin = l[n].t;
    expect(['ligne', 'tour']).toContain(juge(...trace(l.map((p, i) => ({ ...l[n - i], t: fin - l[n - i].t, k: p.k })))));
  });
  it('raccourci : un morceau du tour sauté, le temps rendu d’autant', () => {
    for (let i = 4; i + 14 < l.length; i += 7) {
      const gagne = l[i + 12].t - l[i].t, court = [...l.slice(0, i + 1), ...l.slice(i + 13).map(p => ({ ...p, t: p.t - gagne }))];
      expect(['vitesse', 'piste', 'trou', 'tour'], `depuis le point ${i}`).toContain(juge(...trace(court)));
    }
  });
  it('à travers les murets : tout droit d’un brin de piste à un autre, à une allure honnête', () => {
    // deux points proches à vol d'oiseau et loin l'un de l'autre le long du tour (deux brins dos à dos), sans que le temps tombe sous le plancher
    let i = -1, j = -1;
    for (let a = 0; a < l.length && i < 0; a++) for (let b = a + 12; b < l.length - 1; b++)
      if (Math.hypot(l[a].x - l[b].x, l[a].y - l[b].y) < 40 && l[b].t - l[a].t > 5 && l[b].t - l[a].t < 25) { i = a; j = b; break; }
    expect(i).toBeGreaterThanOrEqual(0);
    const a = l[i], b = l[j], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 15), tout = a.t + n * 0.5, gagne = b.t - tout;
    const droit = Array.from({ length: n - 1 }, (_, k) => ({ t: a.t + (k + 1) * 0.5, x: a.x + (b.x - a.x) * (k + 1) / n, y: a.y + (b.y - a.y) * (k + 1) / n, k: 0 }));
    const court = [...l.slice(0, i + 1), ...droit, ...l.slice(j).map(p => ({ ...p, t: p.t - gagne }))];
    expect(court[court.length - 1].t).toBeGreaterThan(PLANCHER_GP);
    expect(['piste', 'tour']).toContain(juge(...trace(court)));
  });
  it('rognée : sans son début, sa fin, ou son milieu', () => {
    expect(juge(...trace(l.slice(8).map(p => ({ ...p, t: p.t - l[8].t }))))).toBe('ligne');
    expect(juge(...trace(l.slice(0, -8)))).toBe('ligne');
    expect(juge(...trace([...l.slice(0, 40), ...l.slice(44)]))).toBe('trou');
  });
  it('accélérée', () => expect(juge(...trace(l.map(p => ({ ...p, t: p.t * 0.6 }))))).toBe('vitesse'));
  it('un temps qui ne colle pas à la trace, ou sous le plancher', () => {
    expect(juge(lance.s - 1, lance.tr)).toBe('duree');
    expect(juge(PLANCHER_GP - 1, lance.tr)).toBe('plancher');
  });
  it('posé ailleurs d’un coup : marqué, c’est refusé ; non marqué, la trace ne vaut plus rien', () => {
    const marque = l.map((p, i) => ({ ...p, k: i === 20 ? 2 : p.k }));
    expect(juge(...trace(marque))).toBe('vitesse');
    // « Encore » au milieu d'un tour : remis sur la grille
    const r = makeTrace(), g = grille(0), loin = pose(DEPART_S + 500); debut(r, loin.x, loin.y); noter(r, 0.5, g.x, g.y);
    expect(finir(r, 100, g.x, g.y)).toBe(null);
    const s = makeTrace(); debut(s, loin.x, loin.y); sauter(s); noter(s, 0.5, g.x, g.y);
    expect(verifier(EPREUVE_GP, 100, finir(s, 100, g.x, g.y))).toBe('vitesse');
  });
  it('à côté de la piste', () => {
    const de = l.map((p, i) => { if (i < 30 || i > 34) return p; const s = projeter(p.x, p.y).s, q = pose(s, demi(s) + 4); return { ...p, x: q.x, y: q.y }; });
    expect(juge(...trace(de))).toBe('piste');
  });
  it('deux tours d’un coup', () => {
    const fin = l[l.length - 1].t;
    expect(juge(...trace([...l, ...l.slice(1).map(p => ({ ...p, t: p.t + fin }))]))).toBe('tour');
  });
  it('les murets sont bien là pendant la conduite d’essai', () => expect(BARRIERES.length).toBeGreaterThan(100));
});

describe('meilleur tour du Grand Prix : le jeu (jeu/gp-record.ts)', () => {
  it('propose chaque tour, départ arrêté compris, sans carte pendant la course ; annonce le record battu puis l’efface', async () => {
    const R = await import('../src/jeu/gp-record');
    const [premier] = toursGp(0, 1); vu.battre = premier.s - 0.5;
    R.brancherRecordGp(); let parti = false, annonce = '';
    const c = courseGp(0, 1, (c, s, dt) => {
      if (!parti) { R.departRecordGp(s); parti = true; }
      R.pasRecordGp(c, s, dt); annonce ||= vu.texte.get('gpRecord') ?? '';
    });
    expect(c.pilotes[0].tour).toBe(TOURS);
    expect(vu.notes.map(n => n.id)).toEqual(Array(TOURS).fill(EPREUVE_GP));
    for (const n of vu.notes) { expect(n.muet).toBe(true); expect(juge(n.t, n.tr!)).toBe(null); }
    expect(Math.min(...vu.notes.map(n => n.t))).toBeCloseTo(c.pilotes[0].meilleur, 6);
    // le premier tour, départ arrêté, ne le bat pas ; un tour lancé le bat : annoncé, puis effacé avant l'arrivée
    expect(annonce).toContain('1:'); expect(vu.texte.get('gpRecord')).toBe('');
    const n = nouvelleCourse(); expect(n.pilotes[0].tour).toBe(0);
    // la carte : mon meilleur tour face au record d'avant la course, ma place au sceau ; la course suivante la ferme
    R.montrerArriveeGp([{ rang: 1, nom: 'Anna', valeur: '5:00' }, { rang: 2, nom: 'moi', valeur: '5:01', moi: true }], []);
    const { r } = vu.cartes[0]; expect(r.score).toBe(Math.min(...vu.notes.map(x => x.t))); expect([r.absolu, r.perso, r.sens]).toEqual([{ v: vu.battre, nom: 'Léa' }, null, 'bas']);
    expect(r.sceau!.sous).toContain('2'); expect(r.classement).toHaveLength(2);
    R.departRecordGp({ x: 0, y: 0 }); expect(vu.cartes[0].ouverte).toBe(false);
    // ni à l'arrivée, ni au nouveau départ : la fiche du pseudo couvrirait la carte ou les feux
    expect(vu.relances).toBe(0);
    // aucun tour bouclé : pas de temps, rien d'inventé
    R.montrerArriveeGp([{ rang: 1, nom: 'moi', valeur: '', moi: true }], []); expect(vu.cartes[1].r.score).toBe(null); R.arretRecordGp();
    expect([vu.relances, vu.cartes[1].ouverte]).toEqual([1, false]);
  }, 30_000);
  /** Une course entière ; `reponse` : pendant quel tour le serveur répond (0 : avant le départ, null : jamais). Rend le record montré. */
  const course = async (garde: number, serveur: number, reponse: number | null) => {
    const R = await import('../src/jeu/gp-record'); vu.cartes.length = 0; vu.connu = reponse === 0; vu.battre = vu.connu ? serveur : garde;
    R.brancherRecordGp(); let parti = false, annonce = '';
    courseGp(0, 1, (c, s, dt) => {
      if (!parti) { R.departRecordGp(s); parti = true; }
      R.pasRecordGp(c, s, dt); annonce ||= vu.texte.get('gpRecord') ?? '';
      if (!vu.connu && reponse !== null && c.ph !== 'feux' && c.pilotes[0].tour === reponse - 1) { vu.connu = true; vu.battre = serveur; }
    });
    R.montrerArriveeGp([{ rang: 1, nom: 'moi', valeur: '5:01', moi: true }], []); R.arretRecordGp(); vu.connu = true;
    return { absolu: vu.cartes[0].r.absolu, annonce: annonce !== '' };
  };
  it('T1371 : sans réponse du serveur, un tableau gardé ne fait jamais annoncer un record battu', async () => {
    const t = toursGp(0, 1), mien = Math.min(...t.map(x => x.s)), lent = t[0].s + 5, rapide = mien - 5, lea = (v: number) => ({ v, nom: 'Léa' });
    expect(await course(lent, lent, 0)).toEqual({ absolu: lea(lent), annonce: true });
    expect(await course(lent, lent, null)).toEqual({ absolu: 'inconnu', annonce: false });
    expect(await course(rapide, rapide, null)).toEqual({ absolu: lea(rapide), annonce: false });
    // la réponse arrive pendant le premier tour : c'est elle qui compte ; plus tard, le tableau a pu recevoir mes tours
    expect(await course(lent, rapide, 1)).toEqual({ absolu: lea(rapide), annonce: false });
    expect(await course(0, lent, 1)).toEqual({ absolu: lea(lent), annonce: true });
    expect(await course(lent, rapide, 2)).toEqual({ absolu: 'inconnu', annonce: false });
  }, 60_000);
});
