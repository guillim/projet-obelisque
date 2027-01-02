// Armes tombées de l'Assaut (T1434) : chaque arme de `armesSol` part de la main qui la lâche et finit à plat, là où le jeu la pose.
import * as THREE from 'three';
import type { EtatPartie, Evenement } from '@shared/assaut/types';
import type { Objets } from './objets';
import type { Soldats } from './soldats';

/** Armes au sol dessinées à la fois (les plus récentes). */
export const AU_SOL = 9;
const CHUTE = 0.42;
interface Tombee { num: number; t: number; p: THREE.Vector3; q: THREE.Quaternion; fin: THREE.Quaternion; vue: boolean }
export interface Sol { pas(dt: number, e: EtatPartie, ev: readonly Evenement[]): void; vider(): void }
/** `base` : première place d'objet réservée aux armes au sol. */
export function creerSol(objets: Objets, soldats: Soldats, base: number): Sol {
  const l: Tombee[] = Array.from({ length: AU_SOL }, () => ({ num: -1, t: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), fin: new THREE.Quaternion(), vue: false }));
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ');
  function naitre(a: EtatPartie['armesSol'][number], ev: readonly Evenement[]): Tombee | null {
    let c: Tombee | null = null; for (let k = 0; k < AU_SOL; k++) if (l[k].num < 0) { c = l[k]; break; }
    if (!c) return null;
    c.num = a.num; c.t = CHUTE; E.set(0, a.num * 2.4, (a.num % 2 ? 1 : -1) * Math.PI / 2); c.fin.setFromEuler(E);
    for (let k = 0; k < ev.length; k++) {
      const b = ev[k]; if (b.type !== 'abandon' || b.objet !== a.arme.id || b.x !== a.x || b.y !== a.y || !soldats.poses[b.soldat]) continue;
      soldats.poses[b.soldat].arme.decompose(c.p, c.q, v); const dx = c.p.x - a.x, dz = c.p.z + a.y; if (dx * dx + dz * dz < 6) c.t = 0;
    }
    return c;
  }
  return {
    pas(dt, e, ev) {
      for (let k = 0; k < AU_SOL; k++) l[k].vue = false;
      const n = e.armesSol.length, d = Math.max(0, n - AU_SOL);
      // places libérées d'abord, pour que les nouvelles armes en trouvent une
      for (let k = 0; k < AU_SOL; k++) { let la = false; for (let i = d; i < n; i++) if (e.armesSol[i].num === l[k].num) la = true; if (!la) l[k].num = -1; }
      for (let i = d; i < n; i++) {
        const a = e.armesSol[i]; let k = 0; while (k < AU_SOL && l[k].num !== a.num) k++;
        const c = k < AU_SOL ? l[k] : naitre(a, ev); if (!c) continue;
        const place = base + l.indexOf(c); c.vue = true; c.t = Math.min(CHUTE, c.t + dt); const u = c.t / CHUTE;
        p.set(a.x, a.z + 0.035, -a.y);
        if (u < 1) { const y = c.p.y + (p.y - c.p.y) * u * u; p.lerpVectors(c.p, p, u); p.y = y; q.copy(c.q).slerp(c.fin, u); } else q.copy(c.fin);
        objets.M[place].compose(p, q, un); objets.soleil[place] += (soldats.soleil(a.x, a.y, a.z + 0.1) - objets.soleil[place]) * Math.min(1, u < 1 ? 1 : dt * 6); objets.poser(place, a.arme.id, true);
      }
      for (let k = 0; k < AU_SOL; k++) if (!l[k].vue) objets.poser(base + k, null);
    },
    vider() { for (let k = 0; k < AU_SOL; k++) { l[k].num = -1; objets.poser(base + k, null); } },
  };
}
