// Le petit plan de l'Assaut (T1435), tourné vers où je regarde : les murs (dessinés une fois), les équipiers, les
// adversaires que l'équipe voit, les sites et la charge.
import { BOITES, EMPRISE, SITES } from '@shared/assaut/carte';
import { mondeAssaut, SOUS_YEUX, visible } from '@shared/assaut/collision';
import type { EtatPartie, NomSite } from '@shared/assaut/types';
import * as det from '@shared/maths';
import { enfume, tour } from './visee';

/** Côté du canevas (px CSS), px par mètre, demi-champ de vue d'un équipier (rad) et portée (m). */
const COTE = 108, ECHELLE = 1.5, CHAMP_VU = 1.1, PORTEE_VUE = 60;
const NOMS_SITES: readonly NomSite[] = ['A', 'B'];

export interface Radar { dessiner(etat: EtatPartie, moi: number, x: number, y: number, yaw: number): void }

export function creerRadar(canevas: HTMLCanvasElement): Radar {
  const d = Math.min(2, devicePixelRatio || 1);
  canevas.width = canevas.height = COTE * d;
  const g = canevas.getContext('2d')!;
  const fond = document.createElement('canvas'), k = 3;
  fond.width = (EMPRISE.x1 - EMPRISE.x0) * k; fond.height = (EMPRISE.y1 - EMPRISE.y0) * k;
  const f = fond.getContext('2d')!;
  f.fillStyle = 'rgba(255,255,255,.4)';
  for (const b of BOITES) if (b.z0 < 1.5 && b.z1 > 0.9) f.fillRect((b.x0 - EMPRISE.x0) * k, (EMPRISE.y1 - b.y1) * k, Math.max(1, (b.x1 - b.x0) * k), Math.max(1, (b.y1 - b.y0) * k));
  /** Adversaires vus par l'équipe, et depuis quand ils ne le sont plus. */
  const vus: boolean[] = [];
  const a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: 0 };
  let prochaine = 0;

  function regarder(etat: EtatPartie, moi: number): void {
    const camp = etat.soldats[moi].equipe;
    for (const e of etat.soldats) {
      vus[e.id] = false;
      if (e.equipe === camp || !e.vivant) continue;
      b.x = e.x; b.y = e.y; b.z = e.z + e.hauteur - SOUS_YEUX;
      for (const s of etat.soldats) {
        if (s.equipe !== camp || !s.vivant) continue;
        a.x = s.x; a.y = s.y; a.z = s.z + s.hauteur - SOUS_YEUX;
        if (det.hypot(b.x - a.x, b.y - a.y) > PORTEE_VUE || Math.abs(tour(det.atan2(b.y - a.y, b.x - a.x) - s.yaw)) > CHAMP_VU) continue;
        if (!enfume(a, b, etat.fumees) && visible(mondeAssaut(), a, b)) { vus[e.id] = true; break; }
      }
    }
  }

  return {
    dessiner(etat, moi, x, y, yaw) {
      const now = performance.now(); if (now < prochaine) return; prochaine = now + 90;
      regarder(etat, moi);
      const m = COTE / 2;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, COTE, COTE);
      g.save(); g.beginPath(); g.arc(m, m, m - 1, 0, 7); g.clip();
      // repère du plan : x à droite, y de la carte vers le haut du canevas, mon regard en haut
      g.translate(m, m); g.rotate(yaw - Math.PI / 2); g.scale(ECHELLE, ECHELLE); g.translate(-x, y);
      g.drawImage(fond, EMPRISE.x0, -EMPRISE.y1, EMPRISE.x1 - EMPRISE.x0, EMPRISE.y1 - EMPRISE.y0);
      g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const n of NOMS_SITES) {
        const s = SITES[n], sx = (s.x0 + s.x1) / 2, sy = -(s.y0 + s.y1) / 2;
        g.save(); g.translate(sx, sy); g.rotate(Math.PI / 2 - yaw); g.fillStyle = '#e9b548'; g.fillText(n, 0, 0); g.restore();
      }
      const moiS = etat.soldats[moi];
      for (const s of etat.soldats) {
        if (s.id === moi || !s.vivant) continue;
        const ami = s.equipe === moiS.equipe; if (!ami && !vus[s.id]) continue;
        g.fillStyle = ami ? '#9fc0ff' : '#ff6a58'; g.beginPath(); g.arc(s.x, -s.y, 2.2, 0, 7); g.fill();
      }
      const c = etat.charge;
      if (c.etat === 'posee' || (moiS.camp === 'attaque' && (c.etat === 'tombee' || c.etat === 'portee') && c.porteur !== moi)) { g.fillStyle = '#ffd23a'; g.fillRect(c.x - 1.8, -c.y - 1.8, 3.6, 3.6); }
      g.restore();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(m, m - 6); g.lineTo(m + 4, m + 4); g.lineTo(m - 4, m + 4); g.fill();
    },
  };
}
