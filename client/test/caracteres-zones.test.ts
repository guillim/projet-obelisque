// Un poste dans une zone (T856c) : quatre postes d'essai aux quatre lieux des personnages à venir, sur les vrais paquets. Chacun paraît zone
// ouverte et sans surprise, rend sa place en partant, subit tout comme un autre et retrouve son poste autour du décor de la zone.
import { beforeAll, describe, expect, it } from 'vitest';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { installer, peupler, reserver } from '@shared/comportements/vie-zones';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { lullBody } from '@shared/hug';
import { applyPunch } from '@shared/punch';
import { makeCar } from '@shared/car';
import { absenter, BODY_R, knockPed, makePeds, type PedGo, stepPeds } from '@shared/peds';
import { type Conduite, type Entree, entreeVide, makeCaracteres } from '@shared/comportements/caracteres/etat';
import { detour } from '@shared/comportements/caracteres/detour';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { DOS, LOIN_VUE, MONTEE } from '@shared/comportements/caracteres/places';
import { type Poste, POSTES, RANGS } from '@shared/comportements/caracteres/postes';
import { fermerZone, makeProps, ouvrirZone, type Prop, staticGap, STATICS } from '@shared/world';
import { dansAire, nomPaquet, type ZoneSim, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

/** Les six de la place du départ. */
const PLACE = POSTES.slice(0, 6);
const DT = 1 / 60, N = 42;
/** Les postes vérifiés, écrits tels quels dans docs/personnages-memorables.md. */
const ESSAIS = {
  gardienne: { nom: 'gardienne', lieu: 'royale', x: 13.3, y: 230.4, h: Math.PI, zone: 19 },
  banc: { nom: 'banc', lieu: 'champs', x: -115, y: -14.9, h: Math.PI / 2, zone: 12 },
  chaisiere: { nom: 'chaisiere', lieu: 'tuileries', x: 233, y: 37.2, h: -1.26, zone: 15 },
  bouquiniste: { nom: 'bouquiniste', lieu: 'galerie', x: 925, y: -181.2, h: 1.7, zone: 15 },
  tireur: { nom: 'tireur', lieu: 'tuileries', x: 164, y: 16, h: Math.PI / 2, zone: 15 },
  pointeur: { nom: 'pointeur', lieu: 'tuileries', x: 165.3, y: 16.3, h: Math.PI / 2, zone: 15 },
  terrasse: { nom: 'terrasse', lieu: 'royale', x: -11.3, y: 220.8, h: 0, zone: 19 },
} satisfies Record<string, Poste>;
const COCHONNET = { x: 164.5, y: 24 };
const QUATRE: Poste[] = [ESSAIS.gardienne, ESSAIS.banc, ESSAIS.chaisiere, ESSAIS.bouquiniste];
/** Ceux de la table du jeu, quand il y en aura : même contrôle. */
const DU_JEU = POSTES.filter(q => q.lieu !== undefined);
const LIEUX = QUATRE.map((q): [string, Poste] => [q.nom, q]);
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default' }), paquets = new Map<string, ReturnType<typeof lirePaquet>>();
const cat = (nom: string) => ZONES.find(z => z.nom === nom)!;
beforeAll(async () => { for (const q of [...QUATRE, ...DU_JEU]) { const c = cat(q.lieu!); paquets.set(c.nom, lirePaquet(await decompresser(deBase64(await textes[`../public/zones/${nomPaquet(c)}`]())), c)); } }, 60000);
const ouvre = (nom: string) => ouvrirZone(paquets.get(nom)!.sim as ZoneSim, cat(nom).porte), ferme = (nom: string) => fermerZone(nom, cat(nom).porte);
/** Zone ouverte le temps de l'essai. */
const dans = (nom: string, f: () => void) => { ouvre(nom); try { f(); } finally { ferme(nom); } };
const degage = (x: number, y: number) => Math.min(...STATICS.map(s => staticGap(s, x, y)));

function banc(postes: Poste[], props: Prop[] = makeProps(), conduites: Conduite[] = postes.map(() => () => {})) {
  const peds = makePeds(N), s = makeCaracteres(postes), e: Entree = { ...entreeVide(), x: 0, y: 0, cx: 0, cy: 0, cdx: 1, cdy: 0 }, go: (PedGo | null)[] = new Array(N).fill(null);
  for (const r of RANGS) if (!s.c.some(c => c.rang === r)) absenter(peds[r]);
  const b = { peds, s, e, props, pas(cars: ReturnType<typeof makeCar>[] = []): void { go.fill(null); stepCaracteres(s, peds, N, go, e, DT, conduites, props); stepPeds(peds, [], DT, go, props, N, cars); },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    place(x: number, y: number, vers: number): void { e.x = e.cx = x; e.y = e.cy = y; e.cdx = Math.cos(vers); e.cdy = Math.sin(vers); },
    /** Le promeneur qui joue le dernier de la table, ou rien. */ corps: () => { const r = s.c[s.c.length - 1].rang; return r < 0 ? null : peds[r]; } };
  return b;
}
/** Joueur à `d` mètres du poste, qui le regarde (`dos` : qui lui tourne le dos). */
const devant = (b: ReturnType<typeof banc>, q: Poste, d: number, dos = false) => b.place(q.x + d * Math.cos(q.h), q.y + d * Math.sin(q.h), q.h + (dos ? 0 : Math.PI));
/** La table du jeu et ce poste ; sa zone vient de s'ouvrir, le joueur est loin : il est à son poste. */
const pose = (q: Poste, props?: Prop[]) => { const b = banc([...PLACE, q], props); devant(b, q, 30); b.run(0.1); expect(b.corps(), q.nom).not.toBeNull(); b.run(MONTEE); return b; };

describe('les postes', () => {
  it('chacun est dans l\'aire de sa zone, à un corps et demi du décor, et hors des pelouses', () => {
    for (const q of [...Object.values(ESSAIS) as Poste[], ...DU_JEU]) dans(q.lieu!, () => {
      expect(dansAire(q.x, q.y, 0.45), q.nom).toBe(true); expect(degage(q.x, q.y), q.nom).toBeGreaterThan(0.5);
      for (const p of paquets.get(q.lieu!)!.vie.pelouses ?? []) expect(dedans(p as number[][], q.x, q.y), q.nom).toBe(false);
    });
  });
  it('le terrain des boulistes : huit mètres de sable libres jusqu\'au cochonnet, et deux de chaque côté', () => dans('tuileries', () => {
    for (let t = 0; t <= 1; t += 0.05) { const x = 164.65 + (COCHONNET.x - 164.65) * t, y = 16 + 8 * t; expect(degage(x, y)).toBeGreaterThan(2); for (const p of paquets.get('tuileries')!.vie.pelouses!) expect(dedans(p as number[][], x, y)).toBe(false); }
  }));
});
const dedans = (p: number[][], x: number, y: number) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };

describe('il paraît et s\'en va', () => {
  // T980 : à l'ouverture il paraît avec le décor, même près et en vue ; ensuite (`DOS`, `LOIN_VUE`) il ne surgit plus sous les yeux
  it.each(LIEUX)('%s : personne zone fermée ; posé au pas où elle s\'ouvre, même en vue à 8 m ; manqué ce pas, il attend le dos du joueur à plus de 20 m', (_n, q) => {
    const b = banc([...PLACE, q]); devant(b, q, 8); b.run(3); expect(b.corps()).toBeNull();
    dans(q.lieu!, () => { b.pas(); expect(b.corps()!.st).toMatchObject({ x: q.x, y: q.y, h: q.h }); expect(b.s.c[PLACE.length].paru).toBe(1); });
    b.pas(); expect(b.corps(), 'sa zone fermée').toBeNull();
    const f = banc([...PLACE, q]); devant(f, q, 1);
    dans(q.lieu!, () => {
      f.run(3); expect(f.corps(), 'sur ses pieds').toBeNull(); devant(f, q, DOS - 2); f.run(3); expect(f.corps(), 'à 18 m, en vue').toBeNull();
      devant(f, q, DOS - 2, true); f.run(1); expect(f.corps(), 'à 18 m, de dos').toBeNull(); devant(f, q, DOS + 3); f.run(3); expect(f.corps(), 'à 23 m, en vue').toBeNull();
      devant(f, q, DOS + 3, true); f.run(1); expect(f.corps()!.st).toMatchObject({ x: q.x, y: q.y }); expect(f.s.c[PLACE.length].paru).toBe(1);
    });
  });
  it.each(LIEUX)('%s : en pleine vue, il sort de terre, et pas à moins de 45 m', (_n, q) => {
    const b = banc([...PLACE, q]), c = b.s.c[PLACE.length]; devant(b, q, LOIN_VUE - 2);
    dans(q.lieu!, () => {
      // l'ouverture se fait dans la vie d'un autre : au pas où elle s'ouvre, le joueur est contre le poste
      const d = { x: b.e.x, y: b.e.y }; b.e.x = q.x; b.e.y = q.y; b.pas(); Object.assign(b.e, d);
      b.run(3); expect(b.corps()).toBeNull(); devant(b, q, LOIN_VUE + 1); let n = 0; while (!b.corps() && n++ < 60) b.pas();
      expect(b.corps()).not.toBeNull(); expect(c.paru).toBeLessThan(0.05); let avant = c.paru, sauts = 0;
      b.run(MONTEE + 0.1, () => { sauts = Math.max(sauts, c.paru - avant); avant = c.paru; }); expect(c.paru).toBe(1); expect(sauts).toBeLessThan(0.02);
    });
  });
  it('les quatre à la fois, trois zones fermées : seul celui de la zone ouverte paraît, ceux de la place restent tenus', () => {
    const b = banc([...PLACE, ...QUATRE]); devant(b, ESSAIS.chaisiere, 30);
    dans('tuileries', () => { b.run(2); const l = b.s.c.filter(c => c.rang >= 0); expect(l.length).toBe(PLACE.length + 1); expect(l.filter(c => c.poste.lieu).map(c => c.poste.nom)).toEqual(['chaisiere']); });
    b.run(0.1); expect(b.s.c.some(c => c.rang >= 0 && c.poste.lieu)).toBe(false);
    // son rang reste le sien, absent : chaque rang est tenu ou absent, jamais un corps sans personnage
    b.run(10, () => { for (const r of RANGS) { const tenu = b.s.c.some(c => c.rang === r); expect(tenu).toBe(!b.peds[r].absent); } });
    expect(b.s.c.filter(c => c.rang >= 0).length).toBe(PLACE.length);
  });
  it('une table de postes de zones seulement : les six corps sont absents, loin de tout, et ne bougent pas', () => {
    const b = banc(QUATRE); b.run(5); for (const r of RANGS) { expect(b.peds[r].absent).toBe(true); expect(b.peds[r].st.x).toBeGreaterThan(3500); }
    ouvre('royale'); try { devant(b, ESSAIS.gardienne, 30); b.run(1); expect(b.corps()).toBeNull(); expect(RANGS.filter(r => !b.peds[r].absent).map(r => b.peds[r].st.y)).toEqual([ESSAIS.gardienne.y]); } finally { ferme('royale'); }
  });
  it('sa zone fermée pendant qu\'il est sur la place : il attend debout, et ne disparaît que caché', () => {
    const q = ESSAIS.banc; ouvre(q.lieu); const b = pose(q), p = b.corps()!; Object.assign(p.st, { x: -90, y: 0 }); ferme(q.lieu); b.place(-60, 0, Math.PI);
    b.run(5); expect(b.corps()).toBe(p); expect(Math.hypot(p.st.x + 90, p.st.y)).toBeLessThan(0.05);
    b.place(-20, 0, 0); b.run(1); expect(b.corps()).toBeNull();
  });
  it('l\'image coupée par un voyage : à l\'arrivée il est déjà là, tout près et en face', () => {
    const q = ESSAIS.chaisiere, b = banc([...PLACE, q]); b.place(0, 0, 0); b.run(1);
    dans(q.lieu, () => { devant(b, q, 6); b.e.coupe = true; b.pas(); b.e.coupe = false; expect(b.corps()!.st).toMatchObject({ x: q.x, y: q.y }); expect(b.s.c[PLACE.length].paru).toBe(1); });
  });
  it('les autres promeneurs, zones fermées ou ouvertes, vivent au millimètre la même vie que sans lui', () => {
    const a = banc([...POSTES]), b = banc([...PLACE, ...QUATRE]); a.place(0, 0, 0); b.place(0, 0, 0);
    for (let n = 0; n < 1200; n++) { a.pas(); b.pas(); } const autres = (l: typeof a.peds) => l.filter((_, i) => !RANGS.includes(i)).map(p => p.st);
    expect(autres(b.peds)).toEqual(autres(a.peds));
  });
});

/** Ramené à son poste : temps mis, plus petit écart au décor en marchant, chemin fait. */
function retour(b: ReturnType<typeof banc>, q: Poste, max = 60, cars: ReturnType<typeof makeCar>[] = []) {
  const p = b.corps()!; let t = 0, serre = 9, long = 0, sauts = 0;
  while (t < max && Math.hypot(p.st.x - q.x, p.st.y - q.y) > 0.5) { const { x, y } = p.st; b.pas(cars); t += DT; const d = Math.hypot(p.st.x - x, p.st.y - y); long += d; sauts = Math.max(sauts, d); serre = Math.min(serre, degage(p.st.x, p.st.y)); }
  return { t, serre, long, sauts, droit: Math.hypot(p.st.x - q.x, p.st.y - q.y) };
}
/** Où une chute l'a laissé : derrière un obstacle de sa zone, vu de son poste. */
const DERRIERE: Record<string, [number, number]> = { gardienne: [8.4, 233.9], banc: [-115, -16.9], chaisiere: [235, 34.3], bouquiniste: [917.6, -174.55] };
describe('il subit tout, et retrouve son poste autour du décor de la zone', () => {
  it.each(LIEUX)('%s : projeté derrière un obstacle, il en fait le tour ; sans l\'obstacle, il va droit', (_n, q) => {
    dans(q.lieu!, () => {
      const [x, y] = DERRIERE[q.nom], l: number[] = []; detour(x, y, q.x, q.y, [], l); expect(l.length, 'un détour').toBeGreaterThan(2);
      const b = pose(q), p = b.corps()!; p.st.x = x; p.st.y = y; const droit = Math.hypot(x - q.x, y - q.y), r = retour(b, q);
      expect(r.droit).toBeLessThanOrEqual(0.5); expect(r.serre).toBeGreaterThan(0.25); expect(r.sauts).toBeLessThan(0.1); expect(r.t).toBeLessThan(droit / 0.5 + 6);
      // témoin : le décor de la zone ôté, même départ, plus court
      const garde = STATICS.splice(0); try { const c = pose(q), o = c.corps()!; o.st.x = x; o.st.y = y; expect(retour(c, q).long).toBeLessThan(r.long - 0.15); } finally { STATICS.push(...garde); }
    });
  });
  it.each(LIEUX)('%s : coup, chute, choc de voiture, câlin : le même effet que chacun, puis son poste', (_n, q) => dans(q.lieu!, () => {
    const vers = [Math.cos(q.h), Math.sin(q.h)];
    const chocs: [string, (p: NonNullable<ReturnType<ReturnType<typeof banc>['corps']>>) => void, (p: NonNullable<ReturnType<ReturnType<typeof banc>['corps']>>) => boolean][] = [
      ['coup', p => applyPunch(p, 1, vers[0], vers[1]), p => p.stag > 0], ['chute', p => applyPunch(p, 2, vers[0], vers[1]), p => p.down > 0 || p.tilt > 0],
      ['voiture', p => knockPed(p, vers[0] * 7, vers[1] * 7), p => p.down > 0 || p.tilt > 0 || p.fly.ph > 0], ['câlin', p => lullBody(p), p => p.lull > 0]];
    for (const [nom, choc, pris] of chocs) {
      const b = pose(q), p = b.corps()!; choc(p); b.pas(); expect(pris(p), nom).toBe(true);
      b.run(20); expect(b.corps(), nom).toBe(p); expect(Math.hypot(p.st.x - q.x, p.st.y - q.y), nom).toBeLessThan(0.5); expect(p.down <= 0 && p.stag <= 0 && p.lull <= 0, nom).toBe(true); expect(Math.cos(p.st.h - q.h), nom).toBeGreaterThan(0.99);
    }
  }));
  it.each(LIEUX)('%s : le mobilier et une voiture en travers, il ne les traverse pas', (_n, q) => dans(q.lieu!, () => {
    const dx = Math.cos(q.h), dy = Math.sin(q.h), [ox, oy] = [q.x + dx * 1.6, q.y + dy * 1.6], dep = [q.x + dx * 3.2, q.y + dy * 3.2];
    const modele = makeProps().find(p => !p.down && p.r > 0.1)!, borne: Prop = { ...modele, x: ox, y: oy }, long = [true, false].map(la => {
      const b = pose(q, la ? [borne] : []), p = b.corps()!; p.st.x = dep[0]; p.st.y = dep[1]; let pres = 9, long = 0, t = 0;
      while (t < 40 && Math.hypot(p.st.x - q.x, p.st.y - q.y) > 0.5) { const { x, y } = p.st; b.pas(); t += DT; long += Math.hypot(p.st.x - x, p.st.y - y); pres = Math.min(pres, Math.hypot(p.st.x - ox, p.st.y - oy)); }
      expect(t).toBeLessThan(40); if (la) expect(pres).toBeGreaterThan(0.25); else expect(pres).toBeLessThan(0.15); return long; });
    expect(long[0]).toBeGreaterThan(long[1]);
  }));
  it('dans un cul-de-sac ouvert à l\'opposé de son poste, il recule, en fait le tour et rentre, sous les yeux du joueur', () => dans('tuileries', () => {
    const q = ESSAIS.tireur, b = pose(q), p = b.corps()!; devant(b, q, 15); p.st.x = q.x; p.st.y = q.y + 5;
    STATICS.push(...[[0, 3.6, 4, 0.1], [-4, 6.6, 0.1, 3], [4, 6.6, 0.1, 3]].map(([u, v, hw, hh]) => ({ kind: 'box', x: q.x + u, y: q.y + v, hw, hh }) as (typeof STATICS)[number]));
    try { const r = retour(b, q); expect(r.droit).toBeLessThanOrEqual(0.5); expect(r.serre).toBeGreaterThan(0.25); expect(r.sauts).toBeLessThan(0.1); expect(r.long).toBeGreaterThan(15); expect(r.t).toBeLessThan(25); } finally { STATICS.splice(-3); }
  }));
  it.each(LIEUX)('%s : aucun chemin : il reste où il est tant qu\'on le voit, et reparaît à son poste quand personne ne regarde', (_n, q) => dans(q.lieu!, () => {
    // enfermé : quatre murs autour de lui
    const b = pose(q), p = b.corps()!, [x, y] = [q.x + 3 * Math.cos(q.h), q.y + 3 * Math.sin(q.h)], murs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]) => ({ kind: 'box', x: x + u, y: y + v, hw: u ? 0.1 : 1.1, hh: v ? 0.1 : 1.1 }) as (typeof STATICS)[number]);
    p.st.x = x; p.st.y = y; devant(b, q, 15); STATICS.push(...murs);
    try { b.run(60, () => expect(Math.hypot(p.st.x - x, p.st.y - y)).toBeLessThan(1)); devant(b, q, 100, true); b.run(60); expect(Math.hypot(p.st.x - q.x, p.st.y - q.y)).toBeLessThan(0.5); } finally { STATICS.splice(-4); }
  }));
});
it('les passants de la zone le contournent : posé en travers du chemin de l\'un d\'eux, il n\'est jamais traversé ; sans lui, on y passe', () => dans('royale', () => {
  const paq = paquets.get('royale')!, rue = () => { const c = reserver(addAmbient(makeCrowd(), makeProps())); const rangs = installer(c, peupler(paq.sim, paq.vie, cat('royale'))); for (const k of rangs) c.out[k] = 0; return { c, rangs }; };
  // où sera, dans 6 s, un passant qui marche : le poste d'essai est là
  const e = rue(), i = e.rangs.find(k => e.c.amb.kind[k] && e.c.amb.v[k] > 0.8)!; for (let n = 0; n < 6 / DT; n++) { stepAmbient(e.c, DT, []); stepCrowd(e.c, [], DT); }
  const q: Poste = { ...ESSAIS.gardienne, x: specX(e.c, i), y: specY(e.c, i) };
  const pres = [true, false].map(la => {
    const { c, rangs } = rue(), b = pose(q), o = b.corps()!, corps = la ? [{ x: q.x, y: q.y, r: BODY_R }] : []; let d = 9;
    for (let n = 0; n < 40 / DT; n++) { b.pas(); if (la) { corps[0].x = o.st.x; corps[0].y = o.st.y; } stepAmbient(c, DT, corps); stepCrowd(c, corps, DT); for (const k of rangs) d = Math.min(d, Math.hypot(specX(c, k) - q.x, specY(c, k) - q.y)); }
    return d; });
  expect(pres[0]).toBeGreaterThan(0.4); expect(pres[1]).toBeLessThan(0.2);
}));
it('un détour coûte peu, et rien quand la voie est libre', () => dans('galerie', () => {
  const l: number[] = [], q = ESSAIS.bouquiniste; detour(q.x + 4, q.y + 1, q.x, q.y, [], l); expect(l).toEqual([]);
  const t = performance.now(); for (let k = 0; k < 20; k++) detour(917.6, -174.55, q.x, q.y, [], l); const ms = (performance.now() - t) / 20; expect(ms).toBeLessThan(25);
}));
