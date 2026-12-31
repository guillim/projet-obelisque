// Empoignade (T1230) : deux corps posés image par image sur le banc de test/banc-pose.ts, menés par le vrai cerveau (pasReaction), dans le
// monde : poings sur les épaules de l'autre, bras hors des bustes, retour exact au repos, aucune saccade, aucun objet créé.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import * as G from '@shared/comportements/reaction-genres';
import * as R from '@shared/comportements/reactions';
import { C_BAGARREUR } from '@shared/npc';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { reguliers } from './jauge-alloc';
import { B, NB } from '../src/personnages/squelette';
import { GENRE_JOUEUR, type Pose } from '../src/people';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T1230_MESURE;
let seul: Banc, plein: Banc, t = 100;
beforeAll(async () => { seul = await banc(3); plein = await banc(3); await chargerPaquet(plein); });

interface Image { s: number; tient: number; reste: number; genre: number; /** os du monde : [celui qui tient, l'autre] */ o: THREE.Vector3[][]; d: number }
type Moi = { x: number; y: number; vx: number; vy: number; occupe: boolean };
interface Options { hz?: number; sec?: number; /** ce que fait la cause, à s secondes du départ, tenue depuis `tient` */ moi?: (m: Moi, s: number, k: R.Reac) => void; porte?: Partial<Pose>; lie?: boolean; act?: (s: number, k: R.Reac) => Partial<Pose>; /** le promeneur ne peut pas avancer (mur) */ bloque?: boolean; /** le même parcours, aux mêmes instants que la scène d'avant, sans rien poser */ muet?: boolean }
const M = new THREE.Matrix4(), V = new THREE.Vector3();
/** Les os dans le monde, puis le creux des deux poings (NB : gauche, NB + 1 : droit), 7,5 cm après le poignet dans l'axe de la main. */
const os = (b: Banc, i: number): THREE.Vector3[] => {
  const p = Array.from({ length: NB }, (_, j) => { b.P.os(i, j, M, V); return V.clone().applyMatrix4(M); });
  for (const [lo, ha] of [[B.lowerarm_l, B.hand_l], [B.lowerarm_r, B.hand_r]]) { b.P.os(i, lo, M, V); const c = V.clone(); b.P.os(i, ha, M, V); p.push(V.clone().addScaledVector(c.sub(V).normalize(), -0.075).applyMatrix4(M)); }
  return p;
};

/** Le bagarreur (place 0, au départ à 1,4 m) empoigne la cause (place 1) ; simulation à 60 pas, `hz / 60` images par pas, horloge à ±2 ms. */
function scene(b: Banc, pa: number, pb: number, { hz = 60, sec = 4, moi = () => {}, porte = {}, lie = true, act = () => ({}), bloque = false, muet = false }: Options = {}): Image[] {
  const s: R.Sujet = { ...R.makeSujet(), caractere: C_BAGARREUR }, k = R.makeReac(1), a = Object.assign(R.makeActeur(), { id: -2, x: 1.4 }), m: Moi = { x: 1.4, y: 0, vx: 0, vy: 0, occupe: false }, l: Image[] = [];
  if (!muet) t += 30; for (const [i, pf] of [[0, pa], [1, pb]]) { b.P.hide(i); b.P.look(i, pf, 0x808080, b === plein ? GENRE_JOUEUR : undefined); }
  k.acteur = k.seq = -2; k.venu = true; k.pas = R.VENU_M; k.plante = 8.99; k.averti = 2; k.dist = 1.4; let recul = 0;
  for (let n = -120; n < sec * hz; n++) {
    const u = n / hz;
    if (n >= 0 && n % (hz / 60) === 0) {
      moi(m, u, k); if (k.pousse) recul = 0.8; if (recul > 0) { m.vx = 2.2 * recul / 0.8; recul -= 1 / 60; if (recul <= 0) m.vx = 0; }
      m.x += m.vx / 60; m.y += m.vy / 60; Object.assign(a, m);
      R.pasReaction(k, [k], s, a, 1 / 60);
      s.v = 0; if (!bloque && k.ordre === R.O_PAS && Math.hypot(m.x - s.x, m.y - s.y) > 0.8) { s.x += k.ox * k.ov / 60; s.y += k.oy * k.ov / 60; s.v = k.ov; } if (k.ordre) s.h = k.ofh;
    }
    const at = t + u + (n % 3 - 1) * 0.002, base = { phase: 0, maintien: 0, cle: 5, heure: 50 + u, near: true };
    const qa: Pose = { ...base, x: s.x, y: s.y, h: s.h, speed: s.v }, qb: Pose = { ...base, x: m.x, y: m.y, h: Math.PI, speed: Math.hypot(m.vx, m.vy), ...porte, ...act(u, k) };
    if (k.genre && !muet) Object.assign(qa, { reac: k.genre, reacT: k.t, reacD: k.d, reacVers: k.vers, reacW: 1, reacSur: lie ? 1 : -1 });
    if (!muet && k.genre === G.REAC_EMPOIGNE && k.tient > 0) Object.assign(qb, { reac: G.REAC_EMPOIGNE_SUBIE, reacT: k.tient, reacD: k.tient + k.d - k.t, reacVers: k.vers + Math.PI, reacW: 1, reacSur: lie ? 0 : -1 });
    b.P.pose(0, qa, at); b.P.pose(1, qb, at);
    if (n >= 0) l.push({ s: u, tient: k.tient, reste: k.d - k.t, genre: k.genre, o: [os(b, 0), os(b, 1)], d: Math.hypot(m.x - s.x, m.y - s.y) });
  }
  return l;
}
const segment = (p: THREE.Vector3, a: THREE.Vector3, c: THREE.Vector3) => new THREE.Line3(a, c).closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);
const poing = (o: THREE.Vector3[], m: number) => o[NB + m];
/** Écart (m) de chaque poing à l'épaule en face. */
const surEpaules = (i: Image) => [0, 1].map(m => { const p = poing(i.o[0], m); return Math.min(p.distanceTo(i.o[1][B.upperarm_l]), p.distanceTo(i.o[1][B.upperarm_r])); });
/** Le plus petit écart (m) entre un bras (du coude au poing) et l'axe du tronc et du cou de l'autre. */
const brasTronc = (i: Image) => { let pire = 9; for (const [x, y] of [[0, 1], [1, 0]]) for (const m of [0, 1]) { const c = i.o[x][m ? B.lowerarm_r : B.lowerarm_l], p = poing(i.o[x], m);
  for (let f = 0; f <= 1; f += 0.125) { const w = c.clone().lerp(p, f), t = i.o[y]; pire = Math.min(pire, segment(w, t[B.pelvis], t[B.spine_03]), segment(w, t[B.spine_03], t[B.head])); } } return pire; };
const PAIRES = (): [string, Banc, number, number][] => [['repli 0-3', seul, 0, 3], ['repli 3-7', seul, 3, 7], ['repli 7-0', seul, 7, 0], ['paquet 0-2', plein, 0, 2], ['paquet 2-0', plein, 2, 0], ['paquet 1-3', plein, 1, 3], ['paquet 4-4', plein, 4, 4]];
const tenue = (l: Image[]) => l.filter(i => i.tient > 0.35);

const pire = (l: Image[], f: (i: Image) => number) => l.reduce((a, i) => Math.max(a, f(i)), 0);
/** Plus grande vitesse (m/s) d'un point par rapport au bassin, d'une image à l'autre. */
const vitesse = (l: Image[], hz: number, q: number, points: number[]) => { let x = 0; for (let n = 1; n < l.length; n++) for (const j of points) x = Math.max(x, l[n].o[q][j].clone().sub(l[n].o[q][0]).distanceTo(l[n - 1].o[q][j].clone().sub(l[n - 1].o[q][0])) * hz); return x; };
/** Plus grand écart (m) entre deux images : [le corps, les jambes sous le genou]. Un pied au sol reste où il s'est posé : lui seul dépend du chemin. */
const bas = new Set<number>([B.calf_l, B.calf_r, B.foot_l, B.foot_r, B.ball_l, B.ball_r]);
const ecart = (a: Image, b: Image, jambes = false) => Math.max(...[0, 1].map(q => Math.max(...a.o[q].map((p, j) => bas.has(j) === jambes ? p.distanceTo(b.o[q][j]) : 0))));

describe('les mains tiennent', () => {
  it('les deux poings sont sur les épaules, les bras hors des bustes, une main du saisi sur l’avant-bras ; sans le lien, non', () => {
    for (const [nom, b, pa, pb] of PAIRES()) {
      const l = tenue(scene(b, pa, pb)); expect(l.length, nom).toBeGreaterThan(30);
      // l'articulation est sous la peau : un poing posé dessus en est à 8 cm environ
      const loin = pire(l, i => Math.max(...surEpaules(i))), avant = pire(l, i => Math.min(...[0, 1].map(m => segment(i.o[1][B.hand_r], i.o[0][m ? B.lowerarm_r : B.lowerarm_l], i.o[0][m ? B.hand_r : B.hand_l]))));
      const bras = -pire(l, i => 9 - brasTronc(i)) + 9, tetes = -pire(l, i => 9 - i.o[0][B.head].distanceTo(i.o[1][B.head])) + 9;
      const seule = pire(tenue(scene(b, pa, pb, { lie: false })), i => Math.max(...surEpaules(i)));
      if (MESURE) console.log(nom, 'poing', loin.toFixed(3), 'sans lien', seule.toFixed(3), 'bras-tronc', bras.toFixed(3), 'têtes', tetes.toFixed(2), 'main-avant-bras', avant.toFixed(3));
      expect.soft(loin, `${nom} : poing`).toBeLessThan(0.145); expect.soft(seule, `${nom} : témoin`).toBeGreaterThan(loin + 0.012);
      expect.soft(bras, `${nom} : bras`).toBeGreaterThan(0.12); expect.soft(tetes, `${nom} : têtes`).toBeGreaterThan(0.2); expect.soft(avant, `${nom} : avant-bras`).toBeLessThan(0.15);
      // chaque main a son épaule
      for (const i of l) { const [g, d] = [0, 1].map(m => poing(i.o[0], m).distanceTo(i.o[1][B.upperarm_l]) < poing(i.o[0], m).distanceTo(i.o[1][B.upperarm_r])); expect(g).not.toBe(d); }
      expect.soft(l[0].o[0][B.pelvis].y - scene(b, pa, pb, { muet: true, sec: 1 })[50].o[0][B.pelvis].y, `${nom} : genoux`).toBeLessThan(-0.03);
    }
  });
  it('la cause bouge de côté : les poings suivent', () => {
    for (const [nom, b, pa, pb] of PAIRES()) { const l = tenue(scene(b, pa, pb, { moi: (m, _s, k) => { m.vy = k.tient > 0 ? 0.4 : 0; } })); expect(l.length).toBeGreaterThan(30); expect.soft(pire(l, i => Math.max(...surEpaules(i))), nom).toBeLessThan(0.2); }
  });
  it('la main droite du saisi reste à ce qu’elle porte', () => {
    const base = tenue(scene(seul, 0, 3)), l = tenue(scene(seul, 0, 3, { porte: { tel: true } }));
    const loin = (i: Image) => Math.min(...[0, 1].map(m => segment(i.o[1][B.hand_r], i.o[0][m ? B.lowerarm_r : B.lowerarm_l], i.o[0][m ? B.hand_r : B.hand_l])));
    expect(pire(base, loin)).toBeLessThan(0.15); expect(pire(l, loin)).toBeGreaterThan(0.17);
  });
});

describe('la prise se défait', () => {
  const part: Options = { moi: (m, _s, k) => { if (k.tient > 0.5 || m.vx > 0) m.vx = 2.5; } }, pris: Options = { moi: (m, _s, k) => { if (k.tient > 0.5) m.occupe = true; } };
  it('partir, ou être pris par autre chose, l’arrête à l’image même, sans bourrade ; bloqué, il renonce', () => {
    for (const o of [part, pris]) { const l = scene(seul, 0, 3, o); expect(Math.max(...l.map(i => i.tient))).toBeLessThan(0.55); expect(Math.min(...l.map(i => i.tient))).toBe(0); expect(l.filter(i => i.genre === G.REAC_EMPOIGNE).length).toBeLessThan(80); }
    const mur = scene(seul, 0, 3, { bloque: true }); expect(Math.max(...mur.map(i => i.tient))).toBe(0); expect(mur.filter(i => i.genre === G.REAC_EMPOIGNE).length).toBeLessThan(65);
    // au bout, sinon, la bourrade
    expect(Math.min(...scene(seul, 0, 3).map(i => i.tient))).toBe(-1);
  });
  it('retour exact au repos, et aucune saccade, à 60 et 120 Hz', () => {
    const cas: [string, Options][] = [['entier', {}], ['part', part], ['pris', pris], ['mur', { bloque: true }]];
    for (const [nom, b, pa, pb] of PAIRES()) for (const [c, o] of cas) for (const hz of [60, 120]) {
      const l = scene(b, pa, pb, { ...o, hz, sec: 6 }), w = scene(b, pa, pb, { ...o, hz, sec: 6, muet: true }), ou = `${nom} ${c} ${hz} Hz`;
      expect.soft(ecart(l[Math.round(0.45 * hz)], w[Math.round(0.45 * hz)]), `${ou} : quelque chose a bougé`).toBeGreaterThan(0.1);
      expect.soft(ecart(l[l.length - 1], w[w.length - 1]), `${ou} : retour`).toBeLessThan(1e-6); expect.soft(ecart(l[l.length - 1], w[w.length - 1], true), `${ou} : pieds posés`).toBeLessThan(0.03);
      for (const q of [0, 1]) {
        expect.soft(vitesse(l, hz, q, [NB, NB + 1]), `${ou} : mains ${q}`).toBeLessThan(13); expect.soft(vitesse(l, hz, q, [B.head]), `${ou} : tête ${q}`).toBeLessThan(6);
        expect.soft(vitesse(l, hz, q, [B.foot_l, B.foot_r]), `${ou} : pieds ${q}`).toBeLessThan(vitesse(w, hz, q, [B.foot_l, B.foot_r]) + 3);
      }
    }
  });
  it('un enfant n’empoigne jamais ; un seul à la fois sur la même personne', () => {
    const essai = (enfant: boolean, autre: boolean) => {
      const s: R.Sujet = { ...R.makeSujet(), caractere: C_BAGARREUR, enfant }, k = R.makeReac(1), o = R.makeReac(2), a = Object.assign(R.makeActeur(), { id: -2, x: 1 });
      Object.assign(k, { acteur: -2, seq: -2, venu: true, pas: R.VENU_M, plante: 8.99, averti: 2, dist: 1 }); if (autre) Object.assign(o, { genre: G.REAC_EMPOIGNE, acteur: -2, d: 9 });
      let vu = false; for (let n = 0; n < 60; n++) { R.pasReaction(k, [k, o], s, a, 1 / 60); vu ||= k.genre === G.REAC_EMPOIGNE; } return vu;
    };
    expect(essai(false, false)).toBe(true); expect(essai(true, false)).toBe(false); expect(essai(false, true)).toBe(false);
  });
});

describe('coût et marche', () => {
  it('aucun objet créé par image', () => {
    const base = { phase: 0, maintien: 0, cle: 5, heure: 50, near: true, x: 0, y: 0, h: 0, speed: 0 }, qa: Pose = { ...base }, qb: Pose = { ...base, x: 0.81, h: Math.PI };
    const f = () => { t += 1 / 60; seul.P.pose(0, qa, t); seul.P.pose(1, qb, t); };
    // fenêtres de 84 images : le geste entier (1,4 s) dans chacune. Échauffement de 3 000 des deux côtés : à 900, lancé seul, le témoin
    // comptait encore 4 objets par image (V8 pas fini de compiler) et masquait une vraie allocation (B1672)
    const sans = reguliers(f, 84, 3000); let n = 0;
    Object.assign(qa, { reac: G.REAC_EMPOIGNE, reacD: 1.42, reacVers: 0, reacW: 1, reacSur: 1 }); Object.assign(qb, { reac: G.REAC_EMPOIGNE_SUBIE, reacD: 1.42, reacVers: Math.PI, reacW: 1, reacSur: 0 });
    const avec = reguliers(() => { qa.reacT = qb.reacT = (n++ % 84) / 60; f(); }, 84, 3000);
    if (MESURE) console.log('objets', sans.par('run'), avec.par('run'), 'en tout', sans.parAppel, avec.parAppel);
    expect(avec.par('run')).toBeLessThanOrEqual(sans.par('run'));
  });
  it('B1631 : reculer sans se retourner joue la foulée à l’envers', () => {
    const joue = (sens: number) => { t += 30; seul.P.hide(0); let av = 0, total = 0; for (let n = 0; n < 60; n++) { const c = seul.P.foulee(0); seul.P.pose(0, { phase: 0, maintien: 0, cle: 5, heure: 50, near: true, x: sens * n / 60, y: 0, h: 0, speed: 1 }, t + n / 60); av = seul.P.foulee(0) - c; if (n > 5) total += av - Math.round(av); } return total; };
    const avant = joue(1), arriere = joue(-1); if (MESURE) console.log('foulée', avant.toFixed(2), arriere.toFixed(2));
    expect(avant).toBeGreaterThan(0.4); expect(arriere).toBeLessThan(-0.4);
  });
});
