// T1281 : l'Arc de triomphe : prises sur la vraie pierre, escalade et ses robots, terrasse, saut en parachute, record.
import { beforeAll, describe, expect, it } from 'vitest';
import { ARC, bordSaut, ESCALIER, ETAPE_ARC, etapeAdmise, EN_AIR, EVT_GRIMPE, EVT_SAUT, FACES, GRIMPE, H, H_ARC, H_MIN, lireRecordArc, mieuxArc, noterSaut, nouveauGrimpeur, nouveauSaut, nouvelOu, OBSTACLES, ouGrimpe, piedVoie, REPLATS,
  SAC, stepGrimpe, stepSaut, surface, surTerrasse, tenirTerrasse, TERRASSE, VOIES, voieSous, type EntreeGrimpe, type EntreeSaut, type Grimpeur, type NoteSaut, type OuGrimpe, type Saut } from '@shared/arc';
// @ts-expect-error module JavaScript sans types
import { charger } from './lieu/monde.mjs';
import { bon, fou, grimper, hasard, naif, pied, sauterDe, type PiloteGrimpe } from './arc-robot';
import { objets } from './jauge-alloc';

const DEPARTS = [-2, -1.3, 0, 1.3, 2];
const toutes = (f: (v: number, u: number, graine: number) => void) => { for (let v = 0; v < VOIES.length; v++) for (const u of DEPARTS) for (let g = 1; g <= 5; g++) f(v, u, g); };

interface Solide { kind: string; x: number; y: number; hw: number; hh: number; r?: number; ca?: number; sa?: number }
let tri: Float64Array, solides: Solide[];
beforeAll(async () => {
  const { paquet } = await charger('etoile'), out: number[] = [];
  for (const m of paquet.mailles) if (m.nom === 'etoile-arc' || m.nom === 'etoile-arc-dos') { const p = m.att.position.a; for (const i of m.idx) out.push(p[i * 3] - ARC.x, -p[i * 3 + 2] - ARC.y, p[i * 3 + 1]); }
  tri = Float64Array.from(out); solides = paquet.sim.solides;
});
/** Avancée du maillage dessiné hors du nu du mur, au point (`s`, `z`) de la face : le triangle le plus au-dehors. */
function pierre(face: number, s: number, z: number): number {
  const f = FACES[face]; let d = NaN;
  for (let i = 0; i < tri.length; i += 9) {
    const S = (k: number) => tri[i + k * 3] * f.tx + tri[i + k * 3 + 1] * f.ty, N = (k: number) => tri[i + k * 3] * f.nx + tri[i + k * 3 + 1] * f.ny, Z = (k: number) => tri[i + k * 3 + 2];
    const x0 = S(0), y0 = Z(0), x1 = S(1) - x0, y1 = Z(1) - y0, x2 = S(2) - x0, y2 = Z(2) - y0, q = x1 * y2 - x2 * y1; if (Math.abs(q) < 1e-9) continue;
    const a = ((s - x0) * y2 - x2 * (z - y0)) / q, b = (x1 * (z - y0) - (s - x0) * y1) / q; if (a < -1e-6 || b < -1e-6 || a + b > 1 + 1e-6) continue;
    const v = N(0) + a * (N(1) - N(0)) + b * (N(2) - N(0)) - f.fond; if (!(v <= d)) d = v;
  }
  return d;
}

describe('les prises', () => {
  it('mains et pieds touchent la pierre dessinée, à moins de 8 cm', () => {
    let n = 0, pire = 0;
    for (const v of VOIES) v.prises.forEach((p, i) => {
      if (p.genre === 'rebord' || i % 3) return;
      const m = GRIMPE.mains;
      for (const [s, z, d] of [[p.s, p.z, p.d], [p.s - m, p.z, p.mg], [p.s + m, p.z, p.md], [p.s - m, p.z - 1.3, p.pg]]) { n++; pire = Math.max(pire, Math.abs(pierre(v.face, s, z) - d)); }
    });
    expect(n).toBeGreaterThan(1000); expect(pire).toBeLessThan(0.08);
  });
  it('le contrôle échoue si les groupes sont échangés', () => {
    // le même relevé, avec la sculpture d'à côté : la règle ne passe pas par hasard
    const v = VOIES[0], faux = { ...v, groupe: 1 };
    expect(Math.max(...v.prises.filter(p => p.genre !== 'rebord' && p.etage === 1).map(p => Math.abs(surface(faux, p.s, p.z) - p.d)))).toBeGreaterThan(0.3);
  });
  it('de toute prise, un chemin sûr monte au replat du dessus et redescend, à bout de bras', () => {
    for (const v of VOIES) v.prises.forEach((p, i) => {
      for (const cle of ['haut', 'bas'] as const) {
        let k = i, n = 0;
        while (n++ < 60) {
          const a = v.prises[k], j = a[cle]; if (j === -2 || (cle === 'haut' && a.z === REPLATS.terrasse)) break;
          expect(j, `${v.s0} ${i} ${cle}`).toBeGreaterThanOrEqual(0); const b = v.prises[j];
          if (a.genre !== 'rebord' && b.genre !== 'rebord' && a.levre === b.levre) expect(Math.hypot(a.s - b.s, a.z - b.z)).toBeLessThanOrEqual(GRIMPE.bras);
          k = j;
        }
        expect(n).toBeLessThan(60);
      }
      if (p.genre === 'friable') expect(v.prises[p.repli].genre).toBe('main');
    });
  });
  it('on grimpe des quatre côtés, face au mur et à moins de 2,5 m seulement', () => {
    for (let v = 0; v < VOIES.length; v++) {
      for (const u of [-3, 0, 3]) for (const d of [0.4, 2.4]) { const p = pied(v, u, d); expect(voieSous(p.x, p.y, p.h)).toBe(v); expect(voieSous(p.x, p.y, p.h + Math.PI)).toBe(-1); }
      const loin = pied(v, 0, 2.6); expect(voieSous(loin.x, loin.y, loin.h)).toBe(-1);
    }
    expect(voieSous(ARC.x, ARC.y, 0)).toBe(-1); expect(voieSous(0, 0, 0)).toBe(-1);
  });
});

describe('les robots', () => {
  const temps = (f: (g: number) => PiloteGrimpe) => { const t: number[] = [], c: number[] = []; toutes((v, u, g) => { const q = grimper(v, f(g * 7), u); expect(q.issue, `voie ${v} ${u} ${g}`).toBe('haut'); t.push(q.t); c.push(q.chutes); }); return { t: t.sort((a, b) => a - b), c }; };
  it('le débutant (stick vers le haut, tremblé ou non) arrive toujours, avec une chute au plus', () => {
    for (const tremble of [0, 0.45]) { const { t, c } = temps(g => naif(g, tremble)); expect(Math.max(...c)).toBeLessThanOrEqual(1); expect(t[0]).toBeGreaterThan(38); expect(t[t.length - 1]).toBeLessThan(80); }
  });
  it('le bon joueur monte en moins de 30 s le plus souvent, toujours devant le débutant le plus rapide', () => {
    const { t } = temps(g => bon(g));
    expect(t[0]).toBeGreaterThan(20); expect(t[Math.floor(t.length * 0.85)]).toBeLessThan(30); expect(t[t.length - 1]).toBeLessThan(39);
  });
  it('marteler SAUTER en montant ne vaut pas le rythme, mais finit par passer', () => {
    const mart: number[] = [], { t } = temps(g => bon(g));
    for (const hz of [2, 4, 8, 15]) toutes((v, u, g) => {
      if (g > 1) return;
      const q = grimper(v, (r, e) => { e.x = 0; e.y = 1; e.saut = Math.floor(r.t * hz * 2) % 2 === 0; }, u);
      expect(['sol', 'haut'], `${hz} Hz, voie ${v}`).toContain(q.issue); if (q.issue === 'haut') mart.push(q.t);
    });
    mart.sort((a, b) => a - b); expect(mart.length).toBeGreaterThan(60); expect(mart[mart.length >> 1]).toBeGreaterThan(1.2 * t[t.length >> 1]);
  });
  it('n’importe quoi : jamais bloqué, jamais dehors, jamais NaN', () => {
    const o = nouvelOu();
    for (let g = 1; g <= 80; g++) {
      const v = VOIES[g % 8], f = FACES[v.face], pil = fou(g); let dernier = 0, avant = '';
      const q = grimper(g % 8, pil, 0, 120, r => {
        const cle = `${r.geste}${r.de}${r.vers}`; if (cle !== avant) { avant = cle; dernier = r.t; }
        ouGrimpe(r, r.k, o); const s = (o.x - ARC.x) * f.tx + (o.y - ARC.y) * f.ty - v.s0, d = (o.x - ARC.x) * f.nx + (o.y - ARC.y) * f.ny - f.fond;
        if (!(Math.abs(s) < 3.3 && d > -1 && d < 3.5 && o.z >= 0 && o.z <= 49.54 && r.souffle >= 0 && r.souffle <= 1)) throw new Error(`graine ${g} : ${s} ${d} ${o.z}`);
      });
      // après le hasard, un débutant repart de là et finit
      const e: EntreeGrimpe = { x: 0, y: 1, saut: false }; const t0 = q.t; while (q.issue === '' && q.t < t0 + 100) stepGrimpe(q, e, H);
      expect(q.issue, `graine ${g}, dernier geste ${dernier}`).not.toBe('');
    }
  });
});

describe('la règle de l’escalade', () => {
  const jusqua = (g: Grimpeur, e: EntreeGrimpe, fin: (g: Grimpeur) => boolean, max = 60) => { let vus = 0; const t0 = g.t; while (!fin(g) && g.issue === '' && g.t - t0 < max) { stepGrimpe(g, e, H); vus |= g.evts; } return vus; };
  const neuf = (v: number, u = 0) => { const p = pied(v, u); return nouveauGrimpeur(v, p.x, p.y); };
  it('même partie à 30, 60 et 120 images par seconde', () => {
    const passer = (n: number, v: number) => {
      const p = pied(v, 1), g = nouveauGrimpeur(v, p.x, p.y), e: EntreeGrimpe = { x: 0, y: 0, saut: false }, pil = bon(3), o = nouvelOu();
      while (g.issue === '' && g.t < 60) { pil(g, e); for (let i = 0; i < 4 / n; i++) stepGrimpe(g, e, H * n); }
      ouGrimpe(g, g.k, o); return JSON.stringify([{ ...g, evts: 0, reste: 0 }, o]);
    };
    for (let v = 0; v < 8; v++) { expect(passer(2, v)).toBe(passer(1, v)); expect(passer(4, v)).toBe(passer(1, v)); }
  });
  it('sans rien toucher, le souffle s’épuise et la main lâche ; la chute ramène au sol, ou au dernier replat, souffle plein', () => {
    const g = neuf(0); const rien = { x: 0, y: 0, saut: false }; let vus = jusqua(g, rien, () => false);
    expect(g.issue).toBe('sol'); expect(vus & EVT_GRIMPE.vide).toBeTruthy(); expect(g.t).toBeGreaterThan(25); expect(g.t).toBeLessThan(35);
    const q = neuf(0); jusqua(q, { x: 0, y: 1, saut: false }, r => r.geste === 'tient' && VOIES[0].prises[r.de].z > 12); expect(q.replat).toBeGreaterThan(0);
    vus = jusqua(q, rien, r => r.geste === 'repos'); expect(vus & EVT_GRIMPE.tombe).toBeTruthy(); expect(VOIES[0].prises[q.de].z).toBe(REPLATS.socle); expect(q.souffle).toBe(1); expect(q.chutes).toBe(1);
  });
  it('un repos de 2 s rend tout le souffle', () => {
    const g = neuf(1); jusqua(g, { x: 0, y: 1, saut: false }, r => r.geste === 'repos'); g.souffle = 0.01; const t = g.t;
    jusqua(g, { x: 0, y: 0, saut: false }, r => r.souffle >= 1); expect(g.t - t).toBeCloseTo(1.98, 1);
  });
  it('une prise friable craque, puis cède après 1,5 s ; on se rattrape plus bas, ou l’on tombe sans souffle', () => {
    for (const souffle of [0.9, 0.2]) {
      const g = neuf(0), P = VOIES[0].prises, k = P.findIndex(p => p.genre === 'friable' && p.etage === 1);
      jusqua(g, { x: 0, y: 1, saut: false }, r => r.geste === 'repos'); Object.assign(g, { geste: 'tient', de: k, tPrise: 0, souffle }); const t = g.t;
      const vus = jusqua(g, { x: 0, y: 0, saut: false }, r => r.geste === 'glisse'); expect(g.t - t).toBeCloseTo(GRIMPE.friable, 1); expect(vus & EVT_GRIMPE.craque).toBeTruthy(); expect(vus & EVT_GRIMPE.casse).toBeTruthy();
      jusqua(g, { x: 0, y: 0, saut: false }, r => r.geste === 'tient' || r.geste === 'repos'); expect(g.geste).toBe(souffle > 0.5 ? 'tient' : 'repos');
      if (souffle > 0.5) { expect(P[g.de].z).toBeLessThan(P[k].z); expect(g.casse & P[k].bit).toBeTruthy(); }
    }
  });
  it('un élan (appui à l’arrivée) coûte moins de souffle qu’un saut à froid', () => {
    const cout = (attente: number) => { const g = neuf(0, 1.1), rien = { x: 0, y: 0, saut: false }; jusqua(g, rien, r => r.geste === 'tient'); for (let i = 0; i < attente * 120; i++) stepGrimpe(g, rien, H); const a = g.souffle; stepGrimpe(g, { x: 0, y: 0, saut: true }, H); expect(g.geste).toBe('saut'); expect(g.vers).not.toBe(g.de); return a - g.souffle; };
    expect(cout(0.05)).toBeCloseTo(GRIMPE.coutElan, 2); expect(cout(0.4)).toBeCloseTo(GRIMPE.coutSaut, 2);
  });
  it('on redescend au stick jusqu’au sol ; LÂCHER ne vaut que sous 6 m', () => {
    for (let v = 0; v < 8; v++) {
      const g = neuf(v); jusqua(g, { x: 0, y: 1, saut: false }, r => VOIES[v].prises[r.de].z > 24 && r.geste === 'tient');
      g.souffle = 1; jusqua(g, { x: 0, y: 0, saut: false, lacher: true }, r => r.t > 0 && r.geste === 'tient' && r.tPrise > 0.2); expect(g.geste).toBe('tient');
      while (g.issue === '' && g.t < 200) { stepGrimpe(g, { x: 0, y: g.geste === 'repos' && g.souffle < 1 ? 0 : -1, saut: false }, H); }
      expect(g.issue).toBe('sol'); expect(g.chutes, `voie ${v}`).toBe(0);
      const q = neuf(v); jusqua(q, { x: 0, y: 1, saut: false }, r => VOIES[v].prises[r.de].z > 3); expect(jusqua(q, { x: 0, y: 0, saut: false, lacher: true }, () => false, 4) & EVT_GRIMPE.tombe).toBeTruthy(); expect(q.issue).toBe('sol');
    }
  });
  it('corps hors de la pierre, membres sans saut d’une image à l’autre, chutes comprises', () => {
    const o = nouvelOu(), av = nouvelOu(), pas = { corps: 0, membre: 0 }; let dedans = -9;
    const loin = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), corps = (q: OuGrimpe) => [q.x, q.y, q.z];
    for (let i = 0; i < 48; i++) {
      const v = i % 8, f = FACES[VOIES[v].face]; let vu = false;
      grimper(v, i < 16 ? naif(i, 0.45) : i < 32 ? bon(i) : fou(i), DEPARTS[i % 5], 80, g => {
        ouGrimpe(g, g.k, o);
        if (vu) { pas.corps = Math.max(pas.corps, loin(corps(o), corps(av))); for (const m of ['mg', 'md', 'pg', 'pd'] as const) pas.membre = Math.max(pas.membre, loin(o[m], av[m])); }
        vu = true; av.x = o.x; av.y = o.y; av.z = o.z; for (const m of ['mg', 'md', 'pg', 'pd'] as const) for (let k = 0; k < 3; k++) av[m][k] = o[m][k];
        // la poitrine, 1,2 m au-dessus des pieds ; au-dessus de la terrasse, il n'y a plus de pierre
        const s = (o.x - ARC.x) * f.tx + (o.y - ARC.y) * f.ty, d = (o.x - ARC.x) * f.nx + (o.y - ARC.y) * f.ny - f.fond; if (g.geste !== 'approche' && o.z + 1.2 < ARC.haut) dedans = Math.max(dedans, surface(VOIES[v], s, o.z + 1.2) - d);
      });
    }
    expect(pas.corps).toBeLessThan(0.17); expect(pas.membre).toBeLessThan(0.22); expect(dedans).toBeLessThan(0);
  });
  it('rendu au sol devant la voie, hors de la pierre et des solides du lieu', () => {
    for (let v = 0; v < 8; v++) { const g = neuf(v), o = { x: 0, y: 0 }; piedVoie(g, o); expect(solides.some(q => touche(q, o.x, o.y, 0.3))).toBe(false); expect(voieSous(o.x, o.y, pied(v).h)).toBe(v); }
  });
});

/** Un corps de rayon `r` en (x, y) touche-t-il ce solide du lieu ? */
function touche(q: Solide, x: number, y: number, r: number): boolean {
  const ca = q.ca ?? 1, sa = q.sa ?? 0, dx = x - q.x, dy = y - q.y; if (q.r !== undefined) return Math.hypot(dx, dy) < q.r + r;
  return Math.hypot(Math.max(0, Math.abs(dx * ca + dy * sa) - q.hw), Math.max(0, Math.abs(-dx * sa + dy * ca) - q.hh)) < r;
}

describe('la terrasse', () => {
  it('bornée, percée de ses trois obstacles (T1294 : le bloc central) ; le marcheur y est retenu', () => {
    expect(surTerrasse(ARC.x, ARC.y)).toBe(false); expect(surTerrasse(ARC.x + 8, ARC.y)).toBe(true); expect(surTerrasse(SAC.x, SAC.y)).toBe(false); expect(surTerrasse(ESCALIER.x, ESCALIER.y)).toBe(false); expect(surTerrasse(ARC.x + 10.7, ARC.y)).toBe(false);
    expect(surTerrasse(ESCALIER.px, ESCALIER.py)).toBe(true);
    const r = hasard(5); for (let i = 0; i < 4000; i++) { const p = { x: ARC.x + (r() * 2 - 1) * 14, y: ARC.y + (r() * 2 - 1) * 26 }; tenirTerrasse(p, 0.3); if (!surTerrasse(p.x, p.y)) throw new Error(`${p.x} ${p.y}`); }
    // obstacles et bords : le marcheur a la place de passer partout autour
    for (const b of OBSTACLES) expect(Math.min(TERRASSE.hw - Math.abs(b.x - ARC.x) - b.hw, TERRASSE.hh - Math.abs(b.y - ARC.y) - b.hh)).toBeGreaterThan(1.5);
  });
  it('arrivé en haut, on est sur la terrasse ; l’escalier ressort au sol en place libre', () => {
    for (let v = 0; v < 8; v++) { const g = grimper(v, naif()), o = nouvelOu(); ouGrimpe(g, g.k, o); expect(surTerrasse(o.x, o.y)).toBe(true); expect(o.z).toBe(TERRASSE.z); }
    expect(solides.some(q => touche(q, ESCALIER.bx, ESCALIER.by, 0.6))).toBe(false);
  });
  it('on saute à moins de 3 m d’un bord ; dans un angle, le regard choisit', () => {
    expect(bordSaut(ARC.x, ARC.y, 0)).toBe(-1); expect(bordSaut(ARC.x + 8.2, ARC.y, 2)).toBe(0); expect(bordSaut(ARC.x - 9, ARC.y, 0)).toBe(1);
    expect(bordSaut(ARC.x + 9, ARC.y + 20.5, 0)).toBe(0); expect(bordSaut(ARC.x + 9, ARC.y + 20.5, Math.PI / 2)).toBe(2);
  });
});

describe('le saut', () => {
  const dehors = (s: Saut) => { const m = s.z > 41.5 ? 0 : s.z > 6 ? 1.6 : 2.55; return Math.abs(s.x - ARC.x) > ARC.demiX + m - 1e-6 || Math.abs(s.y - ARC.y) > ARC.demiY + m - 1e-6; };
  const partout = (f: (face: number, le: number) => void) => FACES.forEach((q, i) => { for (const l of [-0.9, -0.4, 0, 0.6, 0.9]) f(i, l * (q.demi - 0.6)); });
  it('toute hauteur valable mène au sol, debout ou en roulade ; en dessous, la boule', () => {
    const n: NoteSaut = { valide: false, hauteur: 0, medaille: 0, raison: '' };
    for (let h = 0.5; h < 50; h += h < 8 ? 0.25 : 2) {
      const s = sauterDe(0, 5, 1.5, h); noterSaut(s, n); expect(s.etape).toBe('fini'); expect(Math.abs(s.ouvert - h)).toBeLessThan(0.2);
      expect(s.arrivee, `${h}`).toBe(s.ouvert < H_MIN ? 'boule' : s.ouvert < 6 ? 'roule' : 'debout'); expect(n.valide).toBe(s.ouvert >= H_MIN);
      expect(n.medaille).toBe(s.ouvert < 4 ? 0 : s.ouvert <= 5 ? 4 : s.ouvert <= 8 ? 3 : s.ouvert <= 12 ? 2 : s.ouvert <= 20 ? 1 : 0);
    }
    const s = sauterDe(2, 0, 1, -1); noterSaut(s, n); expect(s.arrivee).toBe('boule'); expect(n).toEqual({ valide: false, hauteur: 0, medaille: 0, raison: 'jamais' }); expect(s.t).toBeLessThan(9);
  });
  it('jamais dans l’Arc, jamais hors de l’anneau, posé en place libre, quel que soit le stick', () => {
    let k = 1;
    partout((face, le) => { for (const h of [49, 35, 22, 10, 4.5, -1]) for (const mode of [0, 1, 2]) {
      const r = hasard(k++), f = FACES[face]; let bond = 9;
      const s = sauterDe(face, le, 3 * r(), h, (q, e) => { if (mode === 0) { const v = Math.hypot(ARC.x - q.x, ARC.y - q.y); e.x = ((ARC.x - q.x) * Math.sin(q.cap) - (ARC.y - q.y) * Math.cos(q.cap)) / v; e.y = ((ARC.x - q.x) * f.nx + (ARC.y - q.y) * f.ny) / v; } else if (Math.floor(q.t * 120) % 50 === 0) { e.x = mode === 1 ? 1 : r() * 2 - 1; e.y = r() * 2 - 1; } }, H, q => {
        if (q.etape === 'elan') return; bond = Math.min(bond, q.z);
        if (!dehors(q) || Math.hypot(q.x - ARC.x, q.y - ARC.y) > 30.5 || !Number.isFinite(q.z + q.cap)) throw new Error(`${face} ${le} ${h} ${mode} : ${q.x - ARC.x} ${q.y - ARC.y} ${q.z}`);
      });
      expect(s.etape).toBe('fini'); expect(solides.some(q => touche(q, s.x, s.y, 0.3)), `${face} ${le} ${h} ${mode}`).toBe(false);
    } });
  });
  it('4 à 5 s de chute ; près du sol, 0,1 s vaut environ 1 m', () => {
    const s = sauterDe(0, 0, 1, -1), H4 = sauterDe(0, 0, 1, H_MIN + 0.1); expect(H4.tChute).toBeGreaterThan(4); expect(H4.tChute).toBeLessThan(5); expect(s.tChute).toBeLessThan(5.2);
    const z: number[] = []; sauterDe(0, 0, 1, -1, undefined, H, q => { if (q.etape === 'chute' && q.z < 14) z.push(q.z); }); const m = (z[0] - z[z.length - 1]) / (z.length - 1) * 12; expect(m).toBeGreaterThan(0.85); expect(m).toBeLessThan(1.05);
  });
  it('même saut à 30, 60 et 120 images par seconde', () => {
    const passer = (n: number, face: number) => { const f = FACES[face], s = nouveauSaut(ARC.x + f.nx * (f.fond - 2), ARC.y + f.ny * (f.fond - 2), face), e: EntreeSaut = { x: 0, y: 0, ouvrir: false }; let k = 0;
      while (s.etape !== 'fini' && k++ < 1200) { e.x = Math.sin(k); e.y = Math.cos(k / 3); e.ouvrir = s.etape === 'chute' && s.z < 9; for (let i = 0; i < 4 / n; i++) stepSaut(s, e, H * n); } return JSON.stringify({ ...s, evts: 0, reste: 0 }); };
    for (let f = 0; f < 4; f++) { expect(passer(2, f)).toBe(passer(1, f)); expect(passer(4, f)).toBe(passer(1, f)); }
  });
  it('le doigt resté posé depuis SAUTER n’ouvre pas ; la roulade et l’ouverture se signalent', () => {
    const s = nouveauSaut(ARC.x + 10, ARC.y, 0); while (s.etape !== 'fini') stepSaut(s, { x: 0, y: 0, ouvrir: true }, H); expect(s.ouvert).toBe(-1);
    let vus = 0; sauterDe(0, 0, 1, 5, undefined, H, q => { vus |= q.evts; }); expect(vus).toBe(EVT_SAUT.pas | EVT_SAUT.bond | EVT_SAUT.ralenti | EVT_SAUT.ouvre | EVT_SAUT.gonfle | EVT_SAUT.pose | EVT_SAUT.roule | EVT_SAUT.fini);
  });
});

describe('coût, record, réseau', () => {
  it('aucun objet par pas ni par pose', () => {
    const g = grimper(0, naif(), 0, 20), o = nouvelOu(), eg: EntreeGrimpe = { x: 0, y: 0, saut: false }, es: EntreeSaut = { x: 0.3, y: 0, ouvrir: false }; g.souffle = 1;
    expect(objets(() => { g.souffle = 1; stepGrimpe(g, eg, 1 / 60); ouGrimpe(g, g.k, o); }, 20000).parAppel).toBeLessThan(0.5);
    const s = nouveauSaut(ARC.x + 10, ARC.y, 0); while (s.etape !== 'chute') stepSaut(s, es, H);
    expect(objets(() => { s.z = 30; stepSaut(s, es, 1 / 60); }, 20000).parAppel).toBeLessThan(0.5);
  });
  it('le record se relit borné et ne garde que le mieux', () => {
    for (const t of [null, '', '{', '[]', 'null', '3', '{"hauteur":3.9,"montee":"40"}', '{"hauteur":1e9,"montee":-1}']) expect(lireRecordArc(t)).toEqual({ hauteur: 0, montee: 0 });
    expect(lireRecordArc('{"hauteur":4.6,"montee":31.2}')).toEqual({ hauteur: 4.6, montee: 31.2 });
    const r = { hauteur: 9, montee: 40 }; expect(mieuxArc(r, 10, 0)).toBe(r); expect(mieuxArc(r, 3, 41)).toBe(r); expect(mieuxArc(r, 5, 0)).toEqual({ hauteur: 5, montee: 40 }); expect(mieuxArc({ hauteur: 0, montee: 0 }, 0, 50)).toEqual({ hauteur: 0, montee: 50 });
  });
  it('tout le jeu tient dans la hauteur que le serveur admet', () => {
    expect(H_ARC).toBeGreaterThan(ARC.haut + 0.25);
    let z = 0; sauterDe(0, 0, 1, 40, undefined, H, s => { z = Math.max(z, s.z); }); expect(z).toBeLessThan(H_ARC); expect(new Set(Object.values(ETAPE_ARC)).size).toBe(6);
  });
  it('T1285 : le serveur admet l’étape d’un joueur honnête à chaque pas : au pied, sur toutes les voies, en haut, en l’air et en se relevant', () => {
    const E = ETAPE_ARC, o = nouvelOu(); let refus = 0, vus = 0, air = 1e9;
    const dire = (ar: number, x: number, y: number, z: number) => { air = z > EN_AIR ? 0 : air + H * 1000; vus++; if (etapeAdmise(ar, x, y, z, air) !== ar) refus++; };
    for (let v = 0; v < VOIES.length; v++) for (const u of DEPARTS) for (const p of [bon(1), fou(v + 1)]) { const d = pied(v, u, GRIMPE.portee - 0.01); dire(E.grimpe, d.x, d.y, 0); air = 1e9; grimper(v, p, u, 120, g => { ouGrimpe(g, g.k, o); dire(E.grimpe, o.x, o.y, o.z); }); }
    const fins = new Set<string>();
    for (let f = 0; f < 4; f++) for (const h of [-1, 1, 4.5, 20, 48]) for (const [x, y] of [[0, 1], [1, 0], [-1, 1]]) {
      air = 1e9; const s = sauterDe(f, 0, 1, h, (_, e) => { e.x = x; e.y = y; }, H, s => dire(s.etape === 'elan' ? E.terrasse : s.etape === 'chute' ? E.chute : s.etape === 'boule' ? E.boule : E.voile, s.x, s.y, s.z)); fins.add(s.arrivee);
    }
    expect(refus).toBe(0); expect(vus).toBeGreaterThan(50_000); expect(fins.size).toBe(3);
    for (const ar of [E.chute, E.voile, E.boule]) expect(etapeAdmise(ar, ARC.x + 28, ARC.y, 0, 5000)).toBe(0);
  });
});
