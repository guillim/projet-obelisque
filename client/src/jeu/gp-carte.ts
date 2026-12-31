// La petite carte de la course (T756) : le circuit entier en haut à droite, translucide, un point par voiture, le mien plus gros et
// cerclé de blanc. Le tracé et la ligne de départ sont dessinés une fois, au chargement, dans une image gardée à part ; en course on
// recopie cette image et on pose huit points, dix fois par seconde au plus, et seulement si l'un d'eux a bougé. Rien n'est créé en
// course.
import { demi, DEPART_S, PISTE, pose } from '@shared/gp';

/** Taille de l'image (px, deux par point d'écran environ) et marge du tracé. */
export const CARTE_L = 460, CARTE_H = 196, MARGE = 20;
/** Un dessin tous les CADENCE pas de jeu (1/60 s) : dix par seconde. */
export const CADENCE = 6;
/** Ma couleur : aucun concurrent n'est rouge. */
export const MOI = '#ff2d3a';
/** Demi-largeur de piste (m) au-delà de laquelle le trait double. */
const DOUBLE = 10;
const LISERE = '#ffffff', R_MOI = 9, R_AUTRE = 6, R_HUMAIN = 7.5;
export interface Voiture { x: number; y: number }
export interface CarteGp {
  /** À chaque pas de course : 0 = moi. */
  suivre(autos: readonly Voiture[]): void;
  /** Au départ : à plusieurs (B1133), les livrées des huit places et les humains, cerclés ; null : les teintes d'une course seule. */
  peindre(teintes: readonly number[] | null, humains?: readonly boolean[]): void;
}

/** Le cadre de la piste : mètres du jeu → pixels de l'image, l'Étoile à gauche, les palais à droite (les axes de la place). Le
 *  circuit, 1 690 m sur 238, serait un trait à l'échelle : il est étiré 2,6 fois en travers, ce qui sépare l'aller du retour. */
export function cadre(): { x(x: number): number; y(y: number): number } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of PISTE) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const ex = (CARTE_L - 2 * MARGE) / (x1 - x0), ey = (CARTE_H - 2 * MARGE) / (y1 - y0);
  return { x: x => MARGE + (x - x0) * ex, y: y => CARTE_H - MARGE - (y - y0) * ey };
}

/** `creer` : une toile de travail (le document, sauf aux essais). */
export function carteGp(toile: HTMLCanvasElement, teintes: readonly number[], creer: () => HTMLCanvasElement = () => document.createElement('canvas')): CarteGp {
  const c = cadre(), fond = creer(), css = (t: number): string => `#${t.toString(16).padStart(6, '0')}`, seul = [MOI, ...teintes.map(css)];
  let couleurs = seul, cercles: readonly boolean[] = [];
  toile.width = fond.width = CARTE_L; toile.height = fond.height = CARTE_H;
  const g = toile.getContext('2d')!, f = fond.getContext('2d')!;
  f.lineJoin = 'round';
  // le tour entier, ou (T762) les seuls endroits où la piste double de largeur, tracés deux fois plus épais
  const tracer = (larges: boolean, teinte: string, ep: number): void => {
    f.beginPath(); let suite = !larges;
    PISTE.forEach((p, i) => {
      if (i % 4) return; const x = c.x(p.x), y = c.y(p.y), dedans = !larges || demi(i) > DOUBLE;
      if (dedans && !suite) f.moveTo(x, y); else if (dedans) f.lineTo(x, y);
      suite = dedans;
    });
    if (!larges) f.closePath(); f.strokeStyle = teinte; f.lineWidth = ep; f.stroke();
  };
  // un bord sombre sous le trait clair : lisible sur le ciel comme sur les arbres
  tracer(false, '#000000a0', 8.5); tracer(true, '#000000a0', 13); tracer(false, '#ffffffd9', 4.5); tracer(true, '#ffffffd9', 9);
  // la ligne de départ, un trait en travers
  const l = pose(DEPART_S), x = c.x(l.x), y = c.y(l.y);
  f.fillStyle = '#ffd34d'; f.fillRect(x - 11, y - 2.5, 22, 5);
  const vus = new Int16Array(couleurs.length * 2).fill(-1);
  const point = (k: number): void => {
    const r = k ? cercles[k] ? R_HUMAIN : R_AUTRE : R_MOI;
    g.fillStyle = k && !cercles[k] ? '#000000' : LISERE; g.beginPath(); g.arc(vus[k * 2], vus[k * 2 + 1], r + (k ? cercles[k] ? 2 : 1.5 : 3), 0, 7); g.fill();
    g.fillStyle = couleurs[k]; g.beginPath(); g.arc(vus[k * 2], vus[k * 2 + 1], r, 0, 7); g.fill();
  };
  let pas = 0;
  return {
    peindre(t, humains = []) {
      couleurs = t ? t.map(css) : seul; cercles = t ? [...humains] : [];
      // tout se redessine au prochain pas
      vus.fill(-1); pas = 0;
    },
    suivre(autos) {
      if (pas++ % CADENCE) return;
      let bouge = false;
      for (let k = 0; k < couleurs.length; k++) {
        const px = Math.round(c.x(autos[k].x)), py = Math.round(c.y(autos[k].y));
        if (px !== vus[k * 2] || py !== vus[k * 2 + 1]) { vus[k * 2] = px; vus[k * 2 + 1] = py; bouge = true; }
      }
      if (!bouge) return;
      g.clearRect(0, 0, CARTE_L, CARTE_H); g.drawImage(fond, 0, 0);
      // moi en dernier : jamais caché par les autres
      for (let k = couleurs.length - 1; k >= 0; k--) point(k);
    },
  };
}
