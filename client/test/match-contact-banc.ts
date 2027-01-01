// T1396 : banc des contacts. Des matchs entiers du joueur simulé ; à chaque pas où la simulation change la vitesse du ballon par un geste,
// le corps du joueur est redessiné (personnages/football.ts) sur ses 60 derniers pas et on lit où en est le membre qui joue le ballon.
import { BALLE_R, EV, EV_N, GESTE, PAS } from '@shared/match-types';
import type { Match } from '@shared/match-types';
import { B } from '../src/personnages/squelette';
import { ballonVu } from '../src/personnages/football';
import { jouerMatch } from './match-banc';
import type { Banc } from './banc-pose';

const N = 60, CAP = 66, PIEDS = [[16, 17], [20, 21]], MAINS = [9, 13];
export interface Contact { nom: string; /** secondes de geste au contact de la simulation */ t: number; D: number; /** vide entre le membre et le ballon, m */ vide: number; /** hauteur du ballon, m */ z: number; /** plus grand déplacement d'une main ou d'un pied par rapport au bassin en une image, m */ saut: number }

function segment(p: number[], a: number[], b: number[]): number {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1;
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] + (p[2] - a[2]) * u[2]) / l));
  return Math.hypot(a[0] + k * u[0] - p[0], a[1] + k * u[1] - p[1], a[2] + k * u[2] - p[2]);
}

export function contacts({ P, J }: Banc, graines: readonly number[], sansAller = false): Contact[] {
  const out: Contact[] = []; let T = 1000;
  for (const graine of graines) {
    const H = Array.from({ length: 22 }, () => [] as number[][]); let dernierCapte = -1;
    jouerMatch(graine, 0.5, (m: Match) => {
      for (let i = 0; i < 22; i++) { const h = H[i]; h.push([m.x[i], m.y[i], m.h[i], m.v[i], m.geste[i], m.gesteT[i], m.gesteD[i], m.gesteK[i], ...ballonVu(new Float32Array(6), m, i, 1)]); if (h.length > N) h.shift(); }
      for (let e = 0; e < m.nEv; e++) {
        const code = m.ev[e * EV_N], j = m.ev[e * EV_N + 1]; if (j < 0 || j > 21) continue;
        const g = m.geste[j], frappe = code === EV.frappe || code === EV.passe;
        let nom = '';
        if (frappe) nom = g === GESTE.tete ? 'tête' : g === GESTE.touche ? 'touche' : g === GESTE.frappe ? 'frappe' : g === GESTE.degage ? (dernierCapte === j ? 'volée du gardien' : 'dégagement') : g === GESTE.passe ? 'passe' : '';
        else if (code === EV.controle) nom = g === GESTE.controle ? 'contrôle' : g === GESTE.capte ? 'capte' : g === GESTE.plongeon ? 'plongeon' : '';
        else if (code === EV.arret && g === GESTE.plongeon && m.balle.porteur !== j) nom = 'plongeon';
        if (code === EV.controle) dernierCapte = m.balle.z > 0.5 && j % 11 === 0 ? j : -1;
        if (!nom) continue;
        P.hide(j); P.look(j, 0, 0x808080); P.probe(j); T += 10;
        let saut = 0, avant: number[] | null = null;
        for (const [k, s] of H[j].entries()) { P.pose(j, { x: s[0], y: s[1], h: s[2], phase: 0, speed: s[3], loin: true, foot: s[4], footT: s[5], footD: s[6], footK: s[7], footB: sansAller ? undefined : Float32Array.from(s.slice(8)) }, T + k * PAS);
          // les premières images posent le corps : on compte ensuite
          const c = Math.cos(J[CAP]), n = Math.sin(J[CAP]), ici = [...MAINS, ...PIEDS.map(p => p[0])].flatMap(q => { const X = J[q * 3] - J[0], Z = J[q * 3 + 2] - J[2]; return [X * c + Z * n, J[q * 3 + 1] - J[1], Z * c - X * n]; });
          if (avant && k > 4) for (let q = 0; q < ici.length; q += 3) saut = Math.max(saut, Math.hypot(ici[q] - avant[q], ici[q + 1] - avant[q + 1], ici[q + 2] - avant[q + 2]));
          avant = ici; }
        const x = H[j][H[j].length - 1][0], y = H[j][H[j].length - 1][1], ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]);
        const os = (q: number) => [x + J[q * 3] * ch + J[q * 3 + 2] * sh, J[q * 3 + 1], -y - J[q * 3] * sh + J[q * 3 + 2] * ch];
        // le ballon là où il est frappé : sa place au sol de l'événement, sa hauteur du pas d'avant
        const z = m.balle.pz, balle = [m.ev[e * EV_N + 2], z, -m.ev[e * EV_N + 3]];
        let d = 99, marge = 0.05;
        if (nom === 'tête') { const t = os(B.head); t[1] += 0.1; d = Math.hypot(t[0] - balle[0], t[1] - balle[1], t[2] - balle[2]); marge = 0.11; }
        else if (nom === 'touche' || nom === 'capte' || nom === 'plongeon') { for (const q of MAINS) d = Math.min(d, segment(balle, os(q), os(q))); marge = 0.08; }
        else for (const [a, b] of PIEDS) d = Math.min(d, segment(balle, os(a), os(b)));
        out.push({ nom, t: m.gesteT[j], D: m.gesteD[j], vide: Math.max(0, d - BALLE_R - marge), z, saut });
      }
    });
  }
  return out;
}
