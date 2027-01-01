// La caméra à la première personne de l'Assaut (T1435) : yeux, accroupi, recul de la simulation, petit pas chaloupé,
// réception, mort puis suivi d'un équipier, lunette. Elle lit l'état, elle n'y écrit rien.
import * as THREE from 'three';
import { creerImpact, mondeAssaut, rayon, SOUS_YEUX } from '@shared/assaut/collision';
import type { Evenement, Soldat } from '@shared/assaut/types';
import * as det from '@shared/maths';
import type { Regard } from './commandes';

/** Champs verticaux (degrés) : ordinaire, en visant, à la lunette (le premier grossissement des fiches). */
export const CHAMP = 58, CHAMP_VISE = 44;
/** Après la mort : s avant de suivre un équipier ; recul et hauteur de la caméra de suivi (m). */
export const CHUTE = 2.2, RECUL = 2.6, DESSUS = 0.55;

export interface Vue {
  /** Après chaque pas : la place de mon soldat, pour l'interpolation. `saut` : il vient d'être replacé. */
  noter(s: Soldat, saut?: boolean): void;
  evenement(e: Evenement, moi: number): void;
  voir(dt: number, alpha: number, soldats: readonly Soldat[], moi: number, regard: Regard, zoom: number): void;
  /** Équipier suivi après la mort, ou -1. */
  suivi(): number;
  suivant(): void;
}

export function creerVue(camera: THREE.PerspectiveCamera): Vue {
  const p0 = { x: 0, y: 0, z: 0 }, p1 = { x: 0, y: 0, z: 0 };
  let haut = 1.8, phase = 0, creux = 0, vCreux = 0, mort = 0, cible = -1, demande = false, champ = CHAMP, tueur = -1, rp = 0, ry = 0;
  const oeil = { x: 0, y: 0, z: 0 }, dir = { x: 0, y: 0, z: 0 }, impact = creerImpact();
  camera.rotation.order = 'YXZ';

  function poser(x: number, y: number, z: number, yaw: number, pitch: number, roulis: number): void {
    camera.position.set(x, z, -y);
    camera.rotation.set(pitch, yaw - Math.PI / 2, roulis);
  }

  return {
    noter(s, saut) {
      p0.x = p1.x; p0.y = p1.y; p0.z = p1.z; p1.x = s.x; p1.y = s.y; p1.z = s.z;
      if (saut || Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y) > 2) { p0.x = s.x; p0.y = s.y; p0.z = s.z; haut = s.hauteur; mort = 0; cible = -1; creux = vCreux = 0; }
    },
    evenement(e, moi) {
      if (e.type === 'atterrissage' && e.soldat === moi) vCreux -= Math.min(1.6, e.vitesse * 0.16);
      else if (e.type === 'mort' && e.victime === moi) { tueur = e.tueur ?? -1; mort = 0; cible = -1; }
    },
    suivi: () => cible,
    suivant() { demande = true; },
    voir(dt, alpha, soldats, moi, regard, zoom) {
      const s = soldats[moi];
      const x = p0.x + (p1.x - p0.x) * alpha, y = p0.y + (p1.y - p0.y) * alpha, z = p0.z + (p1.z - p0.z) * alpha;
      const k = 1 - Math.exp(-dt * 16);
      haut += (s.hauteur - haut) * k;
      rp += (s.reculPitch - rp) * Math.min(1, dt * 30); ry += (s.reculYaw - ry) * Math.min(1, dt * 30);
      // le ressort de la réception
      vCreux += (-creux * 120 - vCreux * 16) * Math.min(dt, 1 / 30); creux += vCreux * Math.min(dt, 1 / 30);
      const v = det.hypot(s.vx, s.vy), marche = s.auSol && s.vivant ? Math.min(1, v / 5.2) : 0;
      phase += v * dt * 1.9;
      const pas = Math.sin(phase * 2) * 0.022 * marche, balance = Math.sin(phase) * 0.004 * marche;

      const voulu = s.vivant && zoom > 1 ? 2 * Math.atan(Math.tan(CHAMP * Math.PI / 360) / zoom) * 180 / Math.PI : s.vivant && regard.viser ? CHAMP_VISE : CHAMP;
      champ += (voulu - champ) * (1 - Math.exp(-dt * 18));
      if (Math.abs(camera.fov - champ) > 0.02) { camera.fov = champ; camera.updateProjectionMatrix(); }

      if (s.vivant) { mort = 0; demande = false; poser(x, y, z + haut - SOUS_YEUX + pas + creux, regard.yaw + ry, regard.pitch + rp, balance); return; }

      mort += dt;
      let q = cible >= 0 ? soldats[cible] : null;
      if (mort > CHUTE && (!q || !q.vivant || demande)) {
        const n = soldats.length; let trouve = -1;
        for (let i = 1; i <= n; i++) { const j = (Math.max(0, cible) + i) % n; const o = soldats[j]; if (j !== moi && o.vivant && o.equipe === s.equipe) { trouve = j; break; } }
        cible = trouve; q = cible >= 0 ? soldats[cible] : null;
      }
      demande = false;
      if (!q) {
        // la chute : l'œil descend au sol, penche, et se tourne vers celui qui a tiré
        const u = Math.min(1, mort / 0.7), t = tueur >= 0 && tueur !== moi ? soldats[tueur] : null;
        const cap = t ? det.atan2(t.y - y, t.x - x) : regard.yaw;
        const d = cap - regard.yaw, plus = d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        const w = Math.min(1, mort / 1.2);
        poser(x, y, z + haut - SOUS_YEUX - (haut - 0.5) * u * u, regard.yaw + plus * w * w * (3 - 2 * w), regard.pitch * (1 - w), 0.55 * u);
        return;
      }
      // par-dessus l'épaule de l'équipier, raccourcie devant un mur
      oeil.x = q.x; oeil.y = q.y; oeil.z = q.z + q.hauteur - SOUS_YEUX + DESSUS * 0.4;
      const cp = Math.cos(q.pitch * 0.5);
      dir.x = -det.cos(q.yaw) * cp * RECUL; dir.y = -det.sin(q.yaw) * cp * RECUL; dir.z = DESSUS - Math.sin(q.pitch * 0.5) * RECUL;
      const l = Math.sqrt(dir.x * dir.x + dir.y * dir.y + dir.z * dir.z); dir.x /= l; dir.y /= l; dir.z /= l;
      const toucher = rayon(mondeAssaut(), oeil, dir, l, impact);
      const d = Math.max(0.05, Math.min(l, toucher >= 0 ? toucher - 0.25 : l));
      const vers = { x: oeil.x + dir.x * d, y: oeil.y + dir.y * d, z: Math.max(0.2, oeil.z + dir.z * d) };
      const j = 1 - Math.exp(-dt * 10);
      const px = camera.position.x, py = -camera.position.z, pz = camera.position.y;
      const loin = Math.abs(px - vers.x) + Math.abs(py - vers.y) > 5;
      poser(loin ? vers.x : px + (vers.x - px) * j, loin ? vers.y : py + (vers.y - py) * j, loin ? vers.z : pz + (vers.z - pz) * j, q.yaw, q.pitch * 0.5 - 0.08, 0);
    },
  };
}
