// Banc de mesure (T60) : le parcours et les statistiques, sans rendu (testés par test/banc.test.ts). Coordonnées de simulation : x est,
// y nord, h cap ; la position ne dépend que du temps écoulé dans la vue, sans tirage au sort.
export const DUREE = 5;          // s mesurées par vue
// installation avant la mesure (modèles, ombres, textures de la vue), non mesurée : en durée ET en images (un seul long à-coup
// ne doit pas l'épuiser)
export const POSE = 1.2, POSE_IMAGES = 30;

export interface Pose { x: number; y: number; h: number; vx: number; vy: number }
/** Caméra imposée en repère de rendu (x, hauteur, -y), à la place de la caméra qui suit le joueur. */
export interface Camera { px: number; py: number; pz: number; tx: number; ty: number; tz: number; fov: number }
export interface Vue { nom: string; nuit: boolean; pose(t: number): Pose; camera?(t: number): Camera }

const fige = (x: number, y: number, h: number): Pose => ({ x, y, h, vx: 0, vy: 0 });
/** Marche en ligne droite à vitesse constante (m/s) : le personnage marche, la caméra le suit. */
const marche = (x: number, y: number, h: number, v: number) => (t: number): Pose => {
  const vx = Math.cos(h) * v, vy = Math.sin(h) * v;
  return { x: x + vx * t, y: y + vy * t, h, vx, vy };
};
/** Balayage sur place d'un cap à un autre. */
const balaye = (x: number, y: number, h0: number, h1: number) => (t: number): Pose => fige(x, y, h0 + (h1 - h0) * Math.min(1, Math.max(0, t / DUREE)));

export const VUES: Vue[] = [
  { nom: 'Au niveau des yeux', nuit: false, pose: marche(24.5, -45, 2.3, 1.2) },
  {
    nom: 'Vue oblique', nuit: false, pose: () => fige(0, -20, 1.57),
    camera: t => {
      // tour lent autour de l'obélisque, à 24 m de haut
      const a = -2.06 + 0.5 * t / DUREE, r = 85;
      return { px: Math.cos(a) * r, py: 24, pz: -Math.sin(a) * r, tx: 5, ty: 0, tz: 0, fov: 50 };
    },
  },
  { nom: 'Îlot de l’obélisque', nuit: false, pose: marche(-6, -34, 1.2, 1.2) },
  { nom: 'Foule du concert', nuit: false, pose: balaye(71, -64, -1.95, -1.2) },
  // le long des arbres des jardins : la seule vue où les cartes de feuilles sont à portée (« ?feuilles=0 » s'y mesure)
  { nom: 'Bord des jardins', nuit: false, pose: marche(-90, 62, 1.5708, 1.2) },
  { nom: 'Nuit', nuit: true, pose: balaye(18, -30, -0.3, 1.2) },
];

export interface Mesure { moyenne: number; mediane: number; lent: number; n: number; s: number }
/** Cadence moyenne (images / temps mesuré : la seule en i/s, juste même avec l'horloge à 1 ms de Safari), médiane et 1 % le plus lent (moyenne des plus longues, au moins une) d'une liste d'intervalles d'image en ms. */
export function mesure(ms: readonly number[]): Mesure | null {
  if (!ms.length) return null;
  const d = [...ms].sort((a, b) => a - b), n = d.length, pires = d.slice(n - Math.max(1, Math.round(n / 100)));
  const somme = d.reduce((a, b) => a + b, 0);
  return { moyenne: n * 1000 / somme, mediane: mediane(d), lent: pires.reduce((a, b) => a + b, 0) / pires.length, n, s: somme / 1000 };
}
export function mediane(v: readonly number[]): number {
  const d = [...v].sort((a, b) => a - b), n = d.length;
  return n % 2 ? d[n >> 1] : (d[n / 2 - 1] + d[n / 2]) / 2;
}
