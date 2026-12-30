// Le socle des huit suivants (T865 à T872) : rouler à vélo, s'asseoir, une volée qui suit, et ce que les conduites lisent du joueur.
import { describe, expect, it } from 'vitest';
import { asseoir, lever } from '@shared/comportements/caracteres/assis';
import { SIEGE_BANC } from '@shared/comportements/caracteres/banc';
import { effraie } from '@shared/comportements/caracteres/dame';
import { type Conduite, type Entree, entreeVide, makeCaracteres, PAS, SOL_AUTRE, SOL_BANDES, SOL_CHAUSSEE, SOL_TROTTOIR } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { PIGEONS, type Poste, poser, POSTES, RANGS } from '@shared/comportements/caracteres/postes';
import { solDe } from '@shared/comportements/caracteres/sol';
import { EN_SELLE, freiner, PISTE, POUSSE, pousser, rouler, V_VELO } from '@shared/comportements/caracteres/velo';
import { lullBody } from '@shared/hug';
import { absenter, knockPed, makePeds, type PedGo, stepPeds } from '@shared/peds';
import { FLIGHT, type Flock, makeFlocks, type Near, PAR_JOUEUR, PAR_PERSONNE, PAR_VOITURE, stepFlocks, SUIT_ECART, SUIT_PERDU, SUIT_V, suivre } from '@shared/pigeons';
import { DUREE_CHUTE, DUREE_LEVE, DUREE_POSE, siegesDe } from '@shared/siege';
import { fermerZone, makeProps, ouvrirZone } from '@shared/world';
import { nomPaquet, type ZoneSim, ZONES } from '@shared/zones';
import { BIKE_LANES } from '../src/decor/sol-texture';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const DT = 1 / 60, N = 42;
/** Un seul personnage, à ce poste, sa conduite à l'essai ; le joueur à 8 m. */
function banc(q: Poste, conduite: Conduite) {
  const peds = makePeds(N), s = makeCaracteres([q]), props = makeProps(), e: Entree = { ...entreeVide(), x: q.x, y: q.y + 8 }, go: (PedGo | null)[] = new Array(N).fill(null);
  for (const r of RANGS) if (r !== s.c[0].rang) absenter(peds[r]);
  const p = peds[s.c[0].rang]; poser(p, q);
  const b = { s, p, e, c: s.c[0], pas(): void { go.fill(null); stepCaracteres(s, peds, N, go, e, DT, [conduite], props); stepPeds(peds, [], DT, go, props, N); },
    /** Jusqu'à la condition, au plus `max` s ; rend le temps passé. */ jusqua(f: () => boolean, max: number): number { for (let n = 0; n < max / DT; n++) { if (f()) return n * DT; b.pas(); } throw new Error('jamais'); },
    run(sec: number): void { for (let n = Math.round(sec / DT); n > 0; n--) b.pas(); } };
  return b;
}
const vitesse = (p: { st: { vx: number; vy: number } }) => Math.hypot(p.st.vx, p.st.vy);

describe('le vélo', () => {
  const Q = POSTES.find(q => q.nom === 'cycliste')!;
  /** Va et vient d'un bout à l'autre, le joueur qui le suit à 8 m. */
  const navette = () => {
    let but: number = PISTE.x0; const etat = { demi: 0, stop: false };
    const b = banc(Q, (_s, c, p) => {
      if (etat.stop) return freiner(c, p);
      if (Math.abs(p.st.x - but) < 0.5) { but = but === PISTE.x0 ? PISTE.x1 : PISTE.x0; etat.demi++; }
      rouler(c, p, but, PISTE.y);
    });
    const pas = b.pas; b.pas = () => { b.e.x = b.p.st.x; b.e.y = b.p.st.y + 8; pas(); };
    return { ...b, b, etat };
  };
  it('sa piste est celle qui est peinte au sud de l\'obélisque, et son poste est dessus', () => {
    const [x0, x1, y0, y1] = BIKE_LANES[0];
    expect([PISTE.x0, PISTE.x1]).toEqual([x0, x1]);
    for (const y of [PISTE.y, Q.y]) { expect(y).toBeGreaterThan(y0); expect(y).toBeLessThan(y1); }
  });
  it('roule à sa vitesse d\'un bout à l\'autre, fait demi-tour et reste sur la piste', () => {
    const { b, etat } = navette(); let vmax = 0, ecart = 0, xmin = 1e9;
    for (let n = 0; n < 45 / DT; n++) { b.pas(); vmax = Math.max(vmax, vitesse(b.p)); ecart = Math.max(ecart, Math.abs(b.p.st.y - PISTE.y)); xmin = Math.min(xmin, b.p.st.x); }
    expect(vmax).toBeGreaterThan(V_VELO - 0.1); expect(vmax).toBeLessThan(V_VELO + 0.1); expect(ecart).toBeLessThan(0.6);
    expect(etat.demi).toBeGreaterThanOrEqual(2); expect(xmin).toBeLessThan(PISTE.x0 + 0.6); expect(b.c.velo).toBe(EN_SELLE);
  });
  it('freine net : un mètre et demi depuis sa vitesse, sans revenir en arrière', () => {
    const { b, etat } = navette(); b.jusqua(() => b.p.st.x < 0 && vitesse(b.p) > V_VELO - 0.05, 10);
    const x = b.p.st.x; etat.stop = true; let loin = x; for (let n = 0; n < 2 / DT; n++) { b.pas(); loin = Math.min(loin, b.p.st.x); }
    expect(x - loin).toBeGreaterThan(1.1); expect(x - loin).toBeLessThan(1.8); expect(vitesse(b.p)).toBeLessThan(0.05); expect(b.p.st.x - loin).toBeLessThan(0.15);
  });
  it('touché, il est à côté de son vélo et au pas ; il peut le pousser', () => {
    const { b } = navette(); b.run(3); knockPed(b.p, 4, 0); b.pas(); expect(b.c.velo).toBe(POUSSE); expect(b.c.allure).toBe(PAS);
    let vmax = 0; const c = banc(Q, (_s, k) => pousser(k, PISTE.x0, PISTE.y)); for (let n = 0; n < 6 / DT; n++) { c.pas(); vmax = Math.max(vmax, vitesse(c.p)); }
    expect(vmax).toBeGreaterThan(PAS - 0.2); expect(vmax).toBeLessThan(PAS + 0.1); expect(c.c.velo).toBe(POUSSE);
  });
});

describe('s\'asseoir', () => {
  const S = SIEGE_BANC, Q: Poste = { nom: 'banc', x: -115, y: -14.9, h: S.h, zone: 12 };
  const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default' });
  const champs = ZONES.find(z => z.nom === 'champs')!;
  const paquet = async () => lirePaquet(await decompresser(deBase64(await textes[`../public/zones/${nomPaquet(champs)}`]())), champs);
  const dans = async (f: () => void) => { ouvrirZone((await paquet()).sim as ZoneSim, champs.porte); try { f(); } finally { fermerZone('champs', champs.porte); } };
  let veut = true;
  const conduite: Conduite = (_s, c) => { if (veut) asseoir(c, S); };
  const installe = () => { veut = true; const b = banc(Q, conduite); b.jusqua(() => b.c.assis === 1, 3); return b; };
  it('son siège est une vraie place du premier banc, et son poste est devant', async () => {
    const P = await paquet(); ouvrirZone(P.sim as ZoneSim, champs.porte);
    try {
      const s = siegesDe(P.sim as ZoneSim, P.vie as never, []).find(k => Math.hypot(k.x - S.x, k.y - S.y) < 0.02)!;
      expect(s).toBeDefined(); expect(Math.hypot(s.dx - S.dx, s.dy - S.dy)).toBeLessThan(0.02); expect(s.z).toBe(S.z); expect(s.h).toBeCloseTo(S.h, 2);
      const q = POSTES.find(k => k.nom === 'dame du banc')!; expect(Math.hypot(q.x - S.dx, q.y - S.dy)).toBeLessThan(0.1);
    } finally { fermerZone('champs', champs.porte); }
  }, 60000);
  it('elle s\'assoit à la durée de tout le monde, debout devant le banc pour la simulation, et se relève', () => dans(() => {
    veut = true; const b = banc(Q, conduite), t = b.jusqua(() => b.c.assis === 1, 3);
    expect(t).toBeGreaterThan(DUREE_POSE - 0.05); expect(t).toBeLessThan(DUREE_POSE + 0.1); expect(Math.hypot(b.p.st.x - S.dx, b.p.st.y - S.dy)).toBeLessThan(0.15);
    veut = false; lever(b.c); const u = b.jusqua(() => b.c.assis === 0, 3); expect(u).toBeGreaterThan(DUREE_LEVE - 0.05); expect(u).toBeLessThan(DUREE_LEVE + 0.1);
  }), 60000);
  it('envoyée ailleurs, elle se lève d\'abord, sur place', () => dans(() => {
    const b = installe(); veut = false; b.c.bx = S.dx + 3; const x = b.p.st.x;
    b.run(DUREE_LEVE * 0.8); expect(b.c.assis).toBeGreaterThan(0); expect(Math.abs(b.p.st.x - x)).toBeLessThan(0.02);
    b.run(2); expect(b.c.assis).toBe(0); expect(b.p.st.x - x).toBeGreaterThan(0.5);
  }), 60000);
  it.each([['un coup', (p: Parameters<typeof knockPed>[0]) => knockPed(p, 0, 4)], ['un câlin', (p: Parameters<typeof knockPed>[0]) => lullBody(p)]])('%s la relève vite, comme n\'importe qui', (_n, toucher) => dans(() => {
    const b = installe(); veut = false; toucher(b.p); b.pas(); expect(b.c.assis).toBeLessThan(1); b.run(DUREE_CHUTE); expect(b.c.assis).toBe(0);
  }), 60000);
});

describe('une volée qui suit', () => {
  const volee = () => { const { flocks } = makeFlocks(), f = flocks[4]; return { flocks, f }; };
  const ou = (f: Flock) => (f.at ? f.b : f.a);
  const loin = { x: 500, y: 500 };
  function monde() {
    const { flocks, f } = volee(); let t = 0;
    const m = { flocks, f, foc: { x: 500, y: 500 }, near: undefined as Near | undefined, pas(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { t += DT; stepFlocks([f], t, m.foc, [], m.near); chaque?.(); } } };
    m.pas(1); return m;
  }
  it('suit le joueur trente secondes sans le fuir, au pas qu\'elle peut, puis rentre', () => {
    const m = monde(), dep = [...ou(m.f)]; m.foc = { x: dep[0], y: dep[1] }; suivre(m.f, 30); const envols = m.f.envols;
    let max = 0, avant = [...ou(m.f)];
    m.pas(10, () => { m.foc.x -= 1.3 * DT; const q = ou(m.f); max = Math.max(max, Math.hypot(q[0] - avant[0], q[1] - avant[1]) / DT); avant = [...q]; });
    expect(m.f.envols).toBe(envols); expect(Math.hypot(ou(m.f)[0] - m.foc.x, ou(m.f)[1] - m.foc.y)).toBeLessThan(SUIT_ECART + 0.1);
    expect(dep[0] - ou(m.f)[0]).toBeGreaterThan(10); expect(max).toBeLessThan(SUIT_V + 0.01);
    m.pas(19.8); expect(m.f.suit).toBeGreaterThan(0); m.pas(0.4); expect(m.f.suit).toBe(0); expect(m.f.envols).toBe(envols + 1);
    m.pas(FLIGHT + 1); expect([...ou(m.f)]).toEqual(dep);
  });
  it('le joueur parti au loin, elle rentre sans attendre', () => {
    const m = monde(), dep = [...ou(m.f)]; suivre(m.f, 30); m.foc = { ...loin }; expect(SUIT_PERDU).toBeLessThan(Math.hypot(loin.x - dep[0], loin.y - dep[1]));
    m.pas(0.1); expect(m.f.suit).toBe(0); m.pas(FLIGHT + 1); expect([...ou(m.f)]).toEqual(dep);
  });
  it('dit qui l\'a fait s\'envoler et où il était : moi, une autre personne, une voiture', () => {
    const a = monde(), q = [...ou(a.f)], n = a.f.envols; a.foc = { x: q[0] + 1, y: q[1] }; a.pas(DT);
    expect([a.f.envols - n, a.f.par, a.f.px, a.f.py]).toEqual([1, PAR_JOUEUR, q[0] + 1, q[1]]);
    const b = monde(), r = [...ou(b.f)]; b.near = (x, y, d, _v, qui) => { if (d > 4 || Math.hypot(x - r[0], y - r[1]) > 0.1) return false; if (qui) { qui.x = r[0] + 2; qui.y = r[1] - 1; } return true; }; b.pas(DT);
    expect([b.f.par, b.f.px, b.f.py]).toEqual([PAR_PERSONNE, r[0] + 2, r[1] - 1]);
    const c = monde(), s = [...ou(c.f)]; stepFlocks([c.f], 2, c.foc, [{ st: { x: s[0] + 3, y: s[1] } }]);
    expect([c.f.par, c.f.px]).toEqual([PAR_VOITURE, s[0] + 3]);
  });
  it('la dame n\'effraie pas les siens, tout autre promeneur à sa place si', () => {
    const s = makeCaracteres(); expect(effraie(s, 3)).toBe(true); s.c[PIGEONS].rang = 3; expect(effraie(s, 3)).toBe(false); expect(effraie(s, 6)).toBe(true);
    s.c[PIGEONS].rang = -1; expect(effraie(s, 3)).toBe(true);
  });
});

describe('ce que le joueur a sous lui', () => {
  it.each([['bandes', -63.4, -0.4, SOL_BANDES], ['chaussée', -55, -40, SOL_CHAUSSEE], ['trottoir', 13.3, 230.4, SOL_TROTTOIR], ['terre-plein', 0, 40, SOL_AUTRE]] as const)('%s', (_n, x, y, sol) => expect(solDe(x, y)).toBe(sol));
});
