// T56c : les gestes dessinés de l'escalade (personnages/escalade.ts), mesurés sur les os, sans navigateur. La simulation
// (shared/escalade.ts) joue de vrais obstacles de la carte ; chaque pas est posé deux fois (écrans 120 Hz), l'horloge décalée de
// quelques ms. Pose de départ : le corps au repos, bras le long du corps (pas de clip : on mesure la couche, pas la marche).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { META } from '../src/humans-data';
import { B, NB } from '../src/personnages/squelette';
import { escalade } from '../src/personnages/escalade';
import type { Ctx, Noyau, Pose } from '../src/personnages/couche';
import { APPUI, AUCUN, DESCENDRE, formesPres, GRIMPER, libreAuSol, makeGrimpe, PROP_TOP, stepEscalade, vueGrimpe, type Entour, type Forme } from '../../shared/escalade';
import { makeBody } from '../../shared/peds';
import { makeWalker, stepWalker, DEFAULT_WALKER, WALKER_R } from '../../shared/walker';
import { BALUSTRADES, HERAS_HALF, makeProps, PARKED, pushFromProps, STONE_BLOCKS } from '../../shared/world';
import { STAGE } from '../../shared/concert';
import * as det from '../../shared/maths';

const DT = 1 / 60;
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const REPOS = META.profiles.map(p => p.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])));
const MAINS = [B.hand_l, B.hand_r], CHEVILLES = [B.foot_l, B.foot_r], POINTES = [B.ball_l, B.ball_r], GENOUX = [B.calf_l, B.calf_r];

// [mx, my, secondes, lâcher le stick après le premier geste, interrompre (titubation) quand l'avancement passe cette valeur]
type Temps = [number, number, number, boolean?, number?];
// mince : ce que l'emprise au sol a de plus que l'objet dessiné, de chaque côté (plots d'une clôture)
interface Cas { nom: string; x: number; y: number; h: number; e: Entour; temps: Temps[]; mince?: number }
interface Image { bassin: number[]; mv: number; t: number; haut: number; x: number; y: number; px: number; py: number; pr: number; ex: number; ey: number; main: number[][]; cheville: number[][]; rel: number[][]; dedans: number; saut: number; ou: string }

function jouer(cas: Cas, pf: number, avecGeste = true, decalage = 0): Image[] {
  const R = REPOS[pf], Q = Array.from({ length: NB }, () => new THREE.Quaternion()), P = Array.from({ length: NB }, () => new THREE.Vector3());
  const noyau = { n: 1, rest: REPOS, corr: REPOS.map(R => R.map(() => new THREE.Quaternion())), Q, P } as unknown as Noyau;
  const etape = escalade(noyau).etapes[0];
  const bas = [[B.upperarm_l, B.lowerarm_l, B.hand_l], [B.upperarm_r, B.lowerarm_r, B.hand_r]].map(os => ({ os, q: new THREE.Quaternion().setFromUnitVectors(R[os[1]].clone().sub(R[os[0]]).normalize(), new THREE.Vector3(0.05, -1, 0).normalize()) }));
  const g = makeGrimpe(), p = makeBody(makeWalker(cas.x, cas.y, cas.h)), vue = makeGrimpe(), v = new THREE.Vector3();
  const images: Image[] = [], avant: number[][] = [];
  let pas = 0, frais = true, tPrec = 0;
  for (const [mx, my, s, lache, coupe] of cas.temps) {
    let fini = false;
    for (let i = 0; i < Math.round(s / DT); i++, pas++) {
      const x0 = p.st.x, y0 = p.st.y, mvAvant = g.mv, pousse = lache && fini ? 0 : 1;
      if (p.lock > 0) p.lock = Math.max(0, p.lock - DT);
      if (p.stag > 0) p.stag = Math.max(0, p.stag - DT);
      if (coupe !== undefined && g.mv !== AUCUN && g.t >= coupe) p.stag = 0.5;
      if (!stepEscalade(g, p, mx * pousse, my * pousse, DEFAULT_WALKER, cas.e, false, DT) && p.stag <= 0) { stepWalker(p.st, mx * pousse, my * pousse, DEFAULT_WALKER, cas.e.cars, DT); pushFromProps(cas.e.props as never, p.st, WALKER_R); }
      if (mvAvant !== AUCUN && g.mv === AUCUN) fini = true;
      for (const alpha of [0.5, 1]) {
        const perche = g.mv === AUCUN ? p.fly.alt : 0, lift = p.z + p.fly.alt - perche;
        const q: Pose = { x: x0 + (p.st.x - x0) * alpha, y: y0 + (p.st.y - y0) * alpha, h: p.st.h, phase: 0, speed: 0, lift, floor: perche, grimpe: avecGeste && g.mv !== AUCUN ? vueGrimpe(vue, g, (1 - alpha) * DT) : undefined };
        const t = (pas + alpha) * DT + (alpha < 1 ? decalage : 0);
        for (let b = 0; b < NB; b++) Q[b].identity();
        for (const { os, q: qb } of bas) for (const b of os) Q[b].copy(qb);
        P[0].copy(R[0]);
        for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
        const c = { i: 0, q, t, dt: frais ? 0 : t - tPrec, fresh: frais, pf, R, ex: 1, ey: 1, rh: q.h, lean: 0, pitch: 0 } as unknown as Ctx;
        etape.run(c); frais = false; tPrec = t;
        const ch = Math.cos(q.h), sh = Math.sin(q.h), monde = (b: number) => [q.x + P[b].x * ch + P[b].z * sh, q.y + P[b].x * sh - P[b].z * ch, lift + perche + P[b].y];
        const rel = [...MAINS, ...CHEVILLES].map(b => [P[b].x - P[0].x, P[b].y - P[0].y, P[b].z - P[0].z]);
        // pieds et genoux dans l'emprise d'un obstacle, sous son dessus
        const fs = formesPres(q.x, q.y, cas.e); let dedans = 0, ou = '';
        const sous = (b: number, garde: number) => { const [X, Y, Z] = monde(b); for (const f of fs) { const d = enfonce(f, X, Y) - (cas.mince ?? 0) > 0.03 ? f.top - (Z - garde) : 0; if (d > dedans) { dedans = d; ou = `${META.bones[b]} enfoncé de ${(enfonce(f, X, Y) - (cas.mince ?? 0)).toFixed(2)}`; } } };
        for (let j = 0; j < 2; j++) { sous(CHEVILLES[j], R[CHEVILLES[j]].y); sous(POINTES[j], R[POINTES[j]].y); sous(GENOUX[j], 0.05); }
        let saut = 0;
        let qui = 0;
        if (avant.length) rel.forEach((r, k) => { const d = Math.hypot(r[0] - avant[k][0], r[1] - avant[k][1], r[2] - avant[k][2]); if (d > saut) { saut = d; qui = k; } });
        if (saut > dedans) ou += ` saut ${['main g', 'main d', 'pied g', 'pied d'][qui]}`;
        avant.length = 0; avant.push(...rel);
        images.push({ bassin: monde(0), mv: g.mv, t: g.t, haut: g.z0 + (g.mv === DESCENDRE ? 0 : g.h), x: q.x, y: q.y, px: g.px, py: g.py, pr: g.pr, ex: g.ex, ey: g.ey, main: MAINS.map(monde), cheville: CHEVILLES.map(monde), rel, dedans, saut, ou });
      }
    }
  }
  return images;
}
// Profondeur d'un point dans l'emprise d'une forme (> 0 : dedans)
function enfonce(f: Forme, x: number, y: number): number {
  const lx = (x - f.x) * f.c + (y - f.y) * f.s, ly = -(x - f.x) * f.s + (y - f.y) * f.c;
  // une voiture : là où l'on tient debout et son rebord (autour, la tôle dessinée est plus basse que le dessus de la règle)
  return f.r > 0 ? f.r - Math.hypot(lx, ly) : f.voit >= 0 ? Math.min(f.pw + f.rb - Math.abs(lx - f.ou), f.ph + f.rb - Math.abs(ly)) : Math.min(f.hw - Math.abs(lx), f.hh - Math.abs(ly));
}

const bal = BALUSTRADES.map(([x, y, hw, hh]) => ({ x, y, hw, hh })).find(b => b.hh > 3 && b.hw < 1 && libreAuSol(b.x - 2, b.y, vide()) && libreAuSol(b.x + 2, b.y, vide()))!;
const props = makeProps(), borne = props.find(q => q.kind === 2 && libreAuSol(q.x - 4, q.y, vide({ props })) && libreAuSol(q.x + 2, q.y, vide({ props })))!;
const garee = PARKED[0], nx = -det.sin(garee.h), ny = det.cos(garee.h), cote = libreAuSol(garee.x + nx * 2.4, garee.y + ny * 2.4, vide()) ? 1 : -1;
const CAS: Cas[] = [
  { nom: 'clôture Heras', x: 102.8, y: 90, h: 0, e: vide(), temps: [[1, 0, 2.6]], mince: HERAS_HALF - 0.04 },
  { nom: 'balustrade', x: bal.x - 2, y: bal.y, h: 0, e: vide(), temps: [[1, 0, 1.4]] },
  { nom: 'borne en courant', x: borne.x - 4, y: borne.y, h: 0, e: vide({ props }), temps: [[1, 0, 0.95]] },
  { nom: 'bloc de pierre', x: STONE_BLOCKS[0][0], y: STONE_BLOCKS[0][1] - 2, h: Math.PI / 2, e: vide(), temps: [[0, 1, 1.6, true], [0, -1, 1.6]] },
  { nom: 'borne au pas', x: borne.x - 0.8, y: borne.y, h: 0, e: vide({ props }), temps: [[0.65, 0, 0.9]] },
  { nom: 'borne abordée de côté', x: borne.x - 4, y: borne.y + 0.17, h: 0, e: vide({ props }), temps: [[1, 0, 1.05]] },
  { nom: 'scène', x: STAGE.x - STAGE.hw - 2, y: STAGE.y, h: 0, e: vide(), temps: [[1, 0, 2.6, true], [-1, 0, 1.8]] },
  { nom: 'toit d\'une voiture', x: garee.x + nx * 2.4 * cote - det.cos(garee.h) * 0.6, y: garee.y + ny * 2.4 * cote - det.sin(garee.h) * 0.6, h: 0, e: vide(), temps: [[-nx * cote, -ny * cote, 2.4, true], [nx * cote, ny * cote, 1.1]] },
];
const gestes = (im: Image[]) => im.filter((f, k) => f.mv !== AUCUN && (k === 0 || im[k - 1].mv !== f.mv)).map(f => f.mv);
// Main la plus immobile pendant que les mains sont posées (avancement `de` à 0,56 du premier geste) : écart au point moyen,
// hauteur au-dessus du bord, distance au point du bord donné par la règle
function prise(im: Image[], de = 0.28) {
  const k0 = im.findIndex(f => f.mv !== AUCUN), mv = im[k0].mv; let k1 = k0; while (im[k1 + 1].mv === mv && im[k1 + 1].t >= im[k1].t) k1++;
  const pose = im.slice(k0, k1 + 1).filter(f => f.t >= de && f.t <= 0.56);
  return [0, 1].map(a => {
    const m = [0, 1, 2].map(c => pose.reduce((s, f) => s + f.main[a][c], 0) / pose.length);
    return { glisse: Math.max(...pose.map(f => Math.hypot(f.main[a][0] - m[0], f.main[a][1] - m[1], f.main[a][2] - m[2]))), dessus: m[2] - pose[0].haut, bord: Math.hypot(m[0] - pose[0].ex, m[1] - pose[0].ey) };
  }).sort((a, b) => a.glisse - b.glisse);
}
const DIAG = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.ESC_DIAG;

describe('les gestes de l\'escalade sur les os', () => {
  it('chaque cas joue les gestes attendus', () => {
    expect(CAS.map(c => gestes(jouer(c, 0)))).toEqual([[GRIMPER], [APPUI], [APPUI], [APPUI, DESCENDRE], [APPUI], [APPUI], [APPUI, DESCENDRE], [GRIMPER, DESCENDRE]]);
  });
  it('la main posée reste sur le bord, sur les dix profils ; sans la couche, elle suit le corps', () => {
    // Heras, scène, toit : deux mains ; balustrade : une
    for (const [k, deux] of [[0, true], [6, true], [7, true], [1, false]] as const) {
      let pire = 0;
      for (let pf = 0; pf < REPOS.length; pf++) {
        // l'appui d'une main se pose plus tard : le corps doit d'abord arriver près du bord
        const m = prise(jouer(CAS[k], pf), deux ? 0.28 : 0.36);
        for (const a of deux ? m : m.slice(0, 1)) {
          pire = Math.max(pire, a.glisse);
          if (DIAG) { if (pf === 0) console.log(CAS[k].nom, a.glisse.toFixed(4), a.dessus.toFixed(3), a.bord.toFixed(3)); continue; }
          expect(a.glisse, `${CAS[k].nom}, profil ${pf} : glissement`).toBeLessThan(0.004);
          expect(a.dessus, `${CAS[k].nom}, profil ${pf} : hauteur`).toBeGreaterThan(0.03); expect(a.dessus).toBeLessThan(0.06);
          // à côté du corps (0,36 m au plus), au milieu du dessus d'une balustrade ou d'une clôture
          expect(a.bord, `${CAS[k].nom}, profil ${pf} : distance au bord`).toBeLessThan(0.5);
        }
      }
      if (DIAG) console.log(CAS[k].nom, 'glissement max', pire.toFixed(4));
      expect(prise(jouer(CAS[k], 0, false))[0].glisse).toBeGreaterThan(0.15);
    }
  });
  it('saute-mouton sur une borne, au pas, en courant et abordée de côté : deux mains sur sa tête, les jambes de part et d\'autre', () => {
    const HAUT = PROP_TOP[borne.kind];
    for (const k of [2, 4, 5]) for (let pf = 0; pf < REPOS.length; pf++) {
      const mesure = (avec: boolean) => {
        const im = jouer(CAS[k], pf, avec).filter(f => f.mv === APPUI);
        // mains sur la tête du poteau : à 8 cm au plus de son axe, 3 à 6 cm au-dessus
        const tenu = im.filter(f => f.main.every(m => Math.hypot(m[0] - f.px, m[1] - f.py) < 0.08 && m[2] - HAUT > 0.03 && m[2] - HAUT < 0.06));
        // bassin au-dessus du poteau : la cheville la plus proche de son axe
        const dessus = im.filter(f => Math.hypot(f.bassin[0] - f.px, f.bassin[1] - f.py) < 0.12);
        return { n: im.length, pr: im[0].pr, tenu: tenu.length, dessus: dessus.length, axe: Math.min(...dessus.map(f => Math.hypot(f.bassin[0] - f.px, f.bassin[1] - f.py))),
          jambes: Math.min(...dessus.flatMap(f => f.cheville.map(c => Math.hypot(c[0] - f.px, c[1] - f.py)))), fourche: Math.min(...dessus.map(f => f.bassin[2] - HAUT)) };
      };
      const m = mesure(true);
      if (DIAG) { console.log(CAS[k].nom, pf, m.n, 'tenu', m.tenu, 'dessus', m.dessus, 'jambes', m.jambes.toFixed(2), 'fourche', m.fourche.toFixed(2)); continue; }
      expect(m.pr, `${CAS[k].nom} : poteau reconnu`).toBe(borne.r);
      // deux images par pas : 8 images = 0,067 s les deux mains sur la tête (7 arrêté puis parti de côté, un peu plus vif au milieu, T246)
      expect(m.tenu, `${CAS[k].nom}, profil ${pf} : images mains posées sur ${m.n}`).toBeGreaterThanOrEqual(k === 5 ? 7 : 8);
      expect(m.dessus, `${CAS[k].nom}, profil ${pf} : le bassin passe au-dessus du poteau`).toBeGreaterThanOrEqual(2);
      expect(m.jambes, `${CAS[k].nom}, profil ${pf} : chevilles écartées du poteau`).toBeGreaterThan(0.3);
      expect(m.fourche, `${CAS[k].nom}, profil ${pf} : bassin au-dessus de la tête`).toBeGreaterThan(0.15);
      expect(m.fourche).toBeLessThan(0.4);
      if (pf === 0) expect(mesure(false).tenu, `${CAS[k].nom} : sans la couche, aucune main sur le poteau`).toBe(0);
    }
  });
  it('ni pied ni genou dans l\'obstacle, sur les dix profils', () => {
    for (const c of CAS) for (let pf = 0; pf < REPOS.length; pf++) {
      const im = jouer(c, pf), pire = im.reduce((a, f) => f.dedans > a.dedans ? f : a);
      if (DIAG && pf % 5 === 0) console.log(c.nom, pf, 'dedans', pire.dedans.toFixed(3), 'geste', pire.mv, 't', pire.t.toFixed(2), pire.ou);
      if (!DIAG) expect(pire.dedans, `${c.nom}, profil ${pf}, geste ${pire.mv} à ${pire.t.toFixed(2)} : ${pire.ou}`).toBeLessThan(0.03);
    }
  });
  it('aucun saut des mains ni des pieds par rapport au bassin : début, fin, geste interrompu, horloge décalée', () => {
    let pire = 0;
    for (const c of CAS) for (const pf of [0, 4, 8]) for (const d of [0, 0.002, -0.002]) for (const coupe of [undefined, 0.2, 0.5, 0.8]) {
      const temps = c.temps.map(t => [t[0], t[1], t[2], t[3], coupe] as Temps), im = jouer({ ...c, temps }, pf, true, d), m = im.reduce((a, f) => f.saut > a.saut ? f : a);
      if (DIAG && (m.saut > pire || coupe === undefined && d === 0 && pf === 0)) console.log(c.nom, pf, d, coupe, 'saut', m.saut.toFixed(3), 'geste', m.mv, 't', m.t.toFixed(2), m.ou);
      pire = Math.max(pire, m.saut);
      if (!DIAG) expect(m.saut, `${c.nom}, profil ${pf}, coupé à ${coupe}, geste ${m.mv} à ${m.t.toFixed(2)}`).toBeLessThan(0.1);
    }
  });
});
