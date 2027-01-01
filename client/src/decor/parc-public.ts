// T1397 : le public du stade. Quatre temps peints côte à côte (calme, calme décalé, bras levés, bras levés décalés) : chaque famille de
// gradins choisit le sien par le décalage de son image, les bustes en relief des premiers rangs sautent sur place.
import type * as THREE from 'three';

/** `seuils` : ambiance à laquelle la première et la dernière famille se lèvent ; `marge` : de part et d'autre, pour ne pas hésiter.
 *  `calme`, `debout` : secondes par temps ; `saut` : hauteur (m) des gradins puis des bustes ; `leve` : ce que gagne un buste qui se lève. */
export const VIE = { seuils: [0.2, 0.85], marge: 0.05, calme: 1.7, debout: 0.34, saut: [0.05, 0.1], leve: 0.14, rapide: 3.2 };
/** Ordre dans lequel les familles se lèvent : jamais deux voisines de suite. */
const ORDRE = [3, 0, 6, 2, 7, 5, 1, 4];

interface Famille { o: THREE.Mesh; offset: THREE.Vector2 | null; seuil: number; phase: number; debout: boolean; leve: number }
export class Public {
  private readonly familles: Famille[] = [];
  private k = 0;
  ajouter(o: THREE.Mesh): void {
    const gradin = /gradin/.test(o.name), n = this.familles.length, r = ORDRE[n % ORDRE.length] / (ORDRE.length - 1);
    this.familles.push({ o, offset: gradin ? (o.material as THREE.MeshBasicMaterial).map!.offset : null, seuil: VIE.seuils[0] + (VIE.seuils[1] - VIE.seuils[0]) * r, phase: (n * 0.618) % 1, debout: false, leve: 0 });
  }
  /** Ambiance de 0 (assis, calme) à 1 (tout le stade debout). */
  viser(k: number): void { this.k = Math.min(1, Math.max(0, k)); }
  image(t: number, dt: number): void {
    const pas = Math.min(1, dt * VIE.rapide);
    for (let i = 0; i < this.familles.length; i++) {
      const f = this.familles[i];
      f.debout = this.k > f.seuil + (f.debout ? -VIE.marge : VIE.marge); f.leve += ((f.debout ? 1 : 0) - f.leve) * pas; if (!f.debout && f.leve < 0.002) f.leve = 0;
      if (f.offset) f.offset.y = -0.25 * ((f.debout ? 2 : 0) + (Math.floor(t / (f.debout ? VIE.debout : VIE.calme) + f.phase) & 1));
      const y = f.leve && f.leve * ((f.offset ? 0 : VIE.leve) + VIE.saut[f.offset ? 0 : 1] * Math.abs(Math.sin((t / VIE.debout + f.phase) * Math.PI / 2)));
      if (y !== f.o.position.y) { f.o.position.y = y; f.o.updateMatrix(); }
    }
  }
}
