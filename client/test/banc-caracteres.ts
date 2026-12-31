// Banc commun aux essais des quatre de la place (T866a, T869a, T870a, T872a) : les vrais promeneurs, leur vrai pas, le vrai décor ; le joueur
// à pied ou sa carrosserie, et au choix la vraie circulation.
import { lullBody } from '@shared/hug';
import { BODY_R, knockPed, makePeds, stepPeds, type Autre, type PedGo } from '@shared/peds';
import { type Entree, entreeVide, makeCaracteres, V_PIED, V_TROTT } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { solDe } from '@shared/comportements/caracteres/sol';
import { PHRASES } from '@shared/comportements/caracteres/textes';
import { RANGS } from '@shared/comportements/caracteres/postes';
import { CAR_OFF, CAR_R, makeCar } from '@shared/car';
import { makeTraffic, stepTraffic } from '@shared/traffic';
import { makeProps } from '@shared/world';
import { makeFlocks, stepFlocks } from '@shared/pigeons';
export const DT = 1 / 60, N = 42;
/** `qui` a une place : le joueur arrive en (x, y). */
export function banc(qui: number, x: number, y: number, opts: { graine?: number; trafic?: boolean; vols?: boolean } = {}) {
  const peds = makePeds(N, opts.graine ?? 77), s = makeCaracteres(), e: Entree = { ...entreeVide(), x, y, coupe: true }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const moi: Autre = { x: 0, y: 0, fast: false }, auto = makeCar(0, 0, 0), ai = opts.trafic ? makeTraffic(14) : [];
  const vols = opts.vols ? makeFlocks().flocks : [];
  e.vols = vols;
  const autres: { st: { x: number; y: number; h: number } }[] = [];
  const c = s.c[qui], dit: { t: number; id: number }[] = [], gestes: number[] = [];
  let avant = -1;
  const b = {
    peds, s, e, c, props, ai, dit, gestes, vols, autres,
    /** Qui le joue. */
    get p() { return peds[c.rang]; },
    /** Distance de son corps à la carrosserie du joueur (négative : il est dedans), la plus petite depuis la remise à 9. */
    jeu: 9,
    /** Promeneurs que le banc tient immobiles : rang, x, y. */
    fixes: [] as [number, number, number][],
    pas(): void {
      e.sol = solDe(e.x, e.y);
      go.fill(null);
      for (const [i] of b.fixes) go[i] = { dx: 0, dy: 0, speed: 0 };
      stepCaracteres(s, peds, N, go, e, DT, undefined, props);
      for (const [i, fx, fy] of b.fixes) { peds[i].st.x = fx; peds[i].st.y = fy; }
      const roule = e.vehicule !== V_PIED && e.vehicule !== V_TROTT;
      moi.x = e.x; moi.y = e.y; moi.fast = roule && e.v > 2; Object.assign(auto, { x: e.x, y: e.y, h: e.h });
      const voitures = ai.map(a => a.st); if (roule) voitures.push(auto);
      if (ai.length) stepTraffic(ai, roule ? [auto] : [], DT, [...(roule ? [] : [moi]), ...peds.filter(p => !p.absent).map(p => p.st)]);
      stepPeds(peds, roule ? [] : [moi], DT, go, props, N, voitures);
      if (roule && c.rang >= 0) for (const o of [-CAR_OFF, 0, CAR_OFF]) b.jeu = Math.min(b.jeu, Math.hypot(b.p.st.x - e.x - Math.cos(e.h) * o, b.p.st.y - e.y - Math.sin(e.h) * o) - CAR_R - BODY_R);
      if (vols.length) stepFlocks(vols, s.t, moi, [...ai, ...autres], undefined, roule);
      if (c.phrase >= 0 && (c.phrase !== avant || c.tp === 0)) dit.push({ t: s.t, id: c.phrase }); avant = c.phrase;
      if (gestes[gestes.length - 1] !== c.geste) gestes.push(c.geste);
      e.coupe = false;
    },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    attend(ok: () => boolean, max: number, chaque?: () => void): number { let t = 0; while (!ok()) { if (t > max) throw new Error(`rien au bout de ${max} s (étape ${c.e}, geste ${c.geste})`); b.pas(); chaque?.(); t += DT; } return t; },
    textes: () => dit.map(d => PHRASES[d.id].texte),
    /** Le joueur marche (ou roule) jusqu'à (x, y) à v m/s, puis s'arrête. */
    va(tx: number, ty: number, v = 2): void {
      for (;;) { const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy); if (d < v * DT) break; e.x += dx / d * v * DT; e.y += dy / d * v * DT; e.h = Math.atan2(dy, dx); e.v = v; b.pas(); }
      e.x = tx; e.y = ty; e.v = 0; b.pas();
    },
    cogne(): void { knockPed(b.p, 3, 1); },
    enlace(): void { lullBody(b.p); },
    /** Un promeneur qui n'en joue aucun, à tenir immobile. */
    passant(): number { for (let i = 0; i < N; i++) if (!RANGS.includes(i) && !peds[i].absent && peds[i].grp < 0) return i; throw new Error('personne'); },
  };
  b.pas();
  if (c.rang < 0) throw new Error('il n\'a pas de place');
  return b;
}
