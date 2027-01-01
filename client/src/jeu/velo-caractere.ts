// Le vélo du cycliste furieux (T866b), dessiné avec les engins du parc (trottinettes.ts : même maillage, même appel) : sous lui en
// selle, debout à sa droite quand il pousse. Pris ou renversé, il le lâche : le vélo reste là, sur sa béquille, et revient sous sa main.
import { EN_SELLE, POUSSE } from '@shared/comportements/caracteres/velo';
import { GENRES, G_VELO } from '@shared/montures';
import { hypot } from '@shared/maths';
import type { Ped } from '@shared/peds';
import type { Pose } from '../people';
import { A_COTE, PIED_A_TERRE } from '../personnages/selle';
import { guidon, menerGuidon, montrerGuidons } from '../guidon';
import { nowMs } from './etat';
import { BEQUILLE, type Trottinettes } from './trottinettes';

/** Monter, descendre, être arraché de sa selle (1/s) ; le pied qui se pose ou repart (1/s) ; le vélo lâché qui revient (1/s, et m/s). */
const MONTE = 1.5, DESCEND = 1.7, ARRACHE = 4.5, PIED = 4.5, REVIENT = 1.6, V_REVIENT = 2.5;
/** Vitesse (m/s) sous laquelle il pose le pied, au-dessus de laquelle il le remonte ; plus loin que SAUT (m) d'une image à l'autre, il a changé de place. */
const ARRETE = 0.9, REPART = 1.4, SAUT = 3;
/** Teinte (rang dans celles des vélos) : l'orangé, loin du gilet jaune. */
const TEINTE = 1;
const doux = (x: number): number => x * x * (3 - 2 * x);
const tour = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export interface VeloCaractere {
  /** Complète la pose de qui le monte ou le pousse ; à chaque image où il est dessiné. */ poser(q: Pose, p: Ped, velo: number): void;
  /** Pose l'engin de cette image. */ dessiner(v: Pick<Trottinettes, 'poser'>): void;
  /** Fin de l'image. */ suivre(dt: number): void;
}
export function creerVelo(): VeloCaractere {
  // s : part en selle ; pied : part du pied à terre ; lien : 1, le vélo suit son homme ; tient : part de la main sur le guidon du vélo poussé ; (x, y, h) : son homme ; (lx, ly, lh) : là où il l'a lâché
  let s = 0, pied = 0, lien = 1, tient = 1, phase = 0, x = NaN, y = 0, h = 0, lx = 0, ly = 0, lh = 0, v = 0, enSelle = false, pris = false, pose = false, vu = false, avant = false;
  const dir = guidon();
  return {
    poser(q, p, velo) {
      vu = velo === EN_SELLE || velo === POUSSE; if (!vu) return;
      pris = !!q.tilt || !!q.hug || !!q.lull || !!q.hang || q.act !== undefined || p.duo !== 0 || p.z + p.fly.alt > 0.03;
      enSelle = velo === EN_SELLE && !pris; v = hypot(p.st.vx, p.st.vy); pose = pose ? v < REPART : v < ARRETE;
      if (!avant || !(hypot(q.x - x, q.y - y) < SAUT)) { s = enSelle ? 1 : 0; pied = pose ? 1 : 0; lien = tient = 1; }
      x = q.x; y = q.y; h = q.h;
      if (lien === 1) { lx = x; ly = y; lh = h; }
      const w = doux(s), k = doux(pied);
      montrerGuidons(nowMs); q.trottBraq = dir.a; q.trottGenre = G_VELO; q.trott = w; q.trottPhase = phase; q.trottPied = k; q.trottRoulis = PIED_A_TERRE.couche * k; q.trottCote = (1 - w) * doux(tient);
      q.speed *= 1 - w;
    },
    dessiner(m) {
      if (!vu) return;
      const w = doux(s), l = doux(lien), g = doux(tient), a = 1 - w, cap = lh + tour(h - lh) * l, c = Math.cos(cap), n = Math.sin(cap), dx = A_COTE.x * a, dz = A_COTE.z * a;
      m.poser(G_VELO, TEINTE, lx + (x - lx) * l + dx * c + dz * n, ly + (y - ly) * l + dx * n - dz * c, cap, -PIED_A_TERRE.couche * doux(pied) * w + (BEQUILLE * (1 - g) - A_COTE.couche * g) * a);
    },
    suivre(dt) {
      avant = vu; if (!vu) return; vu = false;
      // sa teinte tient lieu de rang : aucun vélo du parc n'a celui-là (trottinette.ts, `trotts`)
      menerGuidon(dir, G_VELO, TEINTE, -1, x, y, h, v, enSelle, nowMs, dt);
      s = Math.max(0, Math.min(1, s + dt * (enSelle ? MONTE : pris ? -ARRACHE : -DESCEND)));
      pied = Math.max(0, Math.min(1, pied + dt * (pose ? PIED : -PIED)));
      if (pris) { const l = doux(lien); lx += (x - lx) * l; ly += (y - ly) * l; lh += tour(h - lh) * l; lien = 0; }
      else lien = Math.min(1, lien + dt * Math.min(REVIENT, V_REVIENT / Math.max(0.1, hypot(x - lx, y - ly))));
      // sa main ne reprend le guidon que quand le vélo est revenu à côté de lui
      tient = Math.max(0, Math.min(1, tient + dt * (lien < 1 ? -ARRACHE : PIED)));
      phase = (phase + v * dt * s / GENRES[G_VELO].tour * Math.PI * 2) % (Math.PI * 2);
    },
  };
}
