// T56c — l'escalade dessinée, branchée dans le jeu (vitest, sans navigateur). La couche testée seule (escalade-pose.test.ts) ne dit
// pas qu'elle est branchée : ici le rendu entier des personnages (buildPeople, registre des couches compris) pose un corps que la
// règle fait passer à saute-mouton par-dessus une vraie borne de la carte, et jeu/rendu.ts est relu pour ses trois demandes de pose.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { NB } from '../src/personnages/squelette';
import { B } from '../src/personnages/squelette';
import { APPUI, AUCUN, libreAuSol, makeGrimpe, PROP_TOP, stepEscalade, vueGrimpe, type Entour } from '../../shared/escalade';
import { makeBody } from '../../shared/peds';
import { makeWalker, stepWalker, DEFAULT_WALKER, WALKER_R } from '../../shared/walker';
import { makeProps, pushFromProps } from '../../shared/world';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';

const DT = 1 / 60, CAP = NB * 3;
const props = makeProps(), e: Entour = { voitures: [], cars: [], props, gens: [] };
const borne = props.find(q => q.kind === 2 && libreAuSol(q.x - 4, q.y, e) && libreAuSol(q.x + 2, q.y, e))!;
const DIAG = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.ESC_DIAG;

interface Mesure { tenu: number; images: number; saut: number; tard: number }
/** Le corps `i` court droit sur la borne (cap de départ `h0` : 0, face à elle ; autre, il vient de tourner), posé deux fois par pas
 *  comme en jeu. `avec` : la demande de pose de l'escalade est passée (ce que fait jeu/rendu.ts). */
function sauteMouton({ P, J }: Banc, i: number, pf: number, avec: boolean, h0 = 0): Mesure {
  P.hide(i); P.look(i, pf, 0x808080);
  const g = makeGrimpe(), p = makeBody(makeWalker(borne.x - 4, borne.y, 0)), vue = makeGrimpe(), haut = PROP_TOP[borne.kind];
  const m: Mesure = { tenu: 0, images: 0, saut: 0, tard: 0 }; let prec: number[][] | null = null, t = 3000, vu = false;
  for (let k = 0; k < 80; k++) {
    const x0 = p.st.x, y0 = p.st.y, avant = g.mv;
    if (p.lock > 0) p.lock = Math.max(0, p.lock - DT);
    if (!stepEscalade(g, p, 1, 0, DEFAULT_WALKER, e, false, DT)) { stepWalker(p.st, 1, 0, DEFAULT_WALKER, [], DT); pushFromProps(props, p.st, WALKER_R); }
    // il vient de tourner : au premier pas du geste, le cap de la simulation est encore loin de la direction du geste
    if (vu && g.mv === AUCUN) break;
    if (avant === AUCUN && g.mv !== AUCUN) { vu = true; p.st.h = h0; }
    for (const al of [0.5, 1]) {
      t += DT / 2;
      P.probe(i); P.pose(i, { x: x0 + (p.st.x - x0) * al, y: y0 + (p.st.y - y0) * al, h: p.st.h, phase: 0, speed: Math.hypot(p.st.vx, p.st.vy), sobre: true, lift: p.z + p.fly.alt, grimpe: avec && g.mv !== AUCUN ? vueGrimpe(vue, g, (1 - al) * DT) : undefined }, t);
      if (g.mv !== APPUI) continue;
      const [ex, ey] = P.gabarit(i)!.ech, ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]), X = x0 + (p.st.x - x0) * al, Y = y0 + (p.st.y - y0) * al;
      const mains = [B.hand_l, B.hand_r].map(b => [X + (J[b * 3] * ch + J[b * 3 + 2] * sh) * ex, Y + (J[b * 3] * sh - J[b * 3 + 2] * ch) * ex, J[b * 3 + 1] * ey + p.z + p.fly.alt]);
      m.images++;
      if (mains.every(q => Math.hypot(q[0] - g.px, q[1] - g.py) < 0.08 && q[2] - haut > 0.03 && q[2] - haut < 0.06)) m.tenu++;
      // mains et pieds par rapport au bassin, dans le monde
      const rel = [B.hand_l, B.hand_r, B.foot_l, B.foot_r].map(b => { const a = (J[b * 3] - J[0]) * ex, c = (J[b * 3 + 2] - J[2]) * ex; return [a * ch + c * sh, (J[b * 3 + 1] - J[1]) * ey, a * sh - c * ch]; });
      if (prec) for (let q = 0; q < 4; q++) m.saut = Math.max(m.saut, Math.hypot(rel[q][0] - prec[q][0], rel[q][1] - prec[q][1], rel[q][2] - prec[q][2]));
      prec = rel;
      // images où le corps dessiné n'a pas encore rejoint le cap de la simulation (0,3 rad)
      if (Math.abs(Math.atan2(Math.sin(p.st.h - J[CAP]), Math.cos(p.st.h - J[CAP]))) > 0.3) m.tard++;
    }
  }
  P.hide(i); return m;
}

describe('l\'escalade dessinée est branchée', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(2); });
  it('par le registre des couches : le saute-mouton pose les deux mains sur la tête de la borne, sur un corps mince et un corps large', () => {
    for (const pf of [0, 2, 7]) {
      const avec = sauteMouton(b, 0, pf, true), sans = sauteMouton(b, 0, pf, false);
      if (DIAG) { console.log('profil', pf, JSON.stringify(avec), JSON.stringify(sans), 'après un virage', JSON.stringify(sauteMouton(b, 0, pf, true, 2.5))); continue; }
      expect(avec.images).toBeGreaterThan(30);
      // 8 images à 120 Hz : 0,067 s les deux mains sur la tête ; sans la demande de pose, aucune
      expect(avec.tenu, `profil ${pf}`).toBeGreaterThanOrEqual(8);
      expect(sans.tenu, `profil ${pf}, sans la pose`).toBe(0);
    }
  });
  it('par jeu/rendu.ts : mon personnage, les promeneurs et les joueurs relayés demandent la pose, et tiennent debout là-haut', () => {
    const src: string = readFileSync(new URL('../src/jeu/rendu.ts', import.meta.url), 'utf8');
    for (const demande of ['q.grimpe = maVue(alpha)', 'q.grimpe = vueDe(g)', 'q.grimpe = vueDe(grimpeDistante(r.id))', 'const q = posee(SLOT_PED + i), g = grimpeurs.g[i];']) expect(src.split(demande).length - 1, demande).toBe(1);
    // debout sur un obstacle, sa hauteur passe du `lift` au `floor` (pieds plantés) : moi et chaque promeneur
    for (const qui of ['perche(maGrimpe, meBody.fly)', 'perche(g, p.fly)']) expect(src.split(qui).length - 1, qui).toBe(2);
  });
});
