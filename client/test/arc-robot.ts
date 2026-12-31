// T1281 : robots de l'Arc : un débutant (toujours vers le haut), un bon joueur (sauts au rythme, repos), un hasard ; et un parachutiste.
import { ARC, FACES, H, VOIES, nouveauGrimpeur, nouveauSaut, stepGrimpe, stepSaut, type EntreeGrimpe, type EntreeSaut, type Grimpeur, type Saut } from '@shared/arc';

export type PiloteGrimpe = (g: Grimpeur, e: EntreeGrimpe) => void;
export function hasard(graine: number) { let a = graine; return () => (a = (a * 48271) % 2147483647) / 2147483647; }
/** Point au sol à `u` m du milieu de la voie, à `d` m du nu du mur (ou du piédestal). */
export function pied(voie: number, u = 0, d = 1): { x: number; y: number; h: number } {
  const v = VOIES[voie], f = FACES[v.face], s = v.s0 + u, o = f.fond + d + (v.groupe >= 0 && Math.abs(u) < ARC.socleL + 0.4 ? ARC.socleP : 0);
  return { x: ARC.x + f.nx * o + f.tx * s, y: ARC.y + f.ny * o + f.ty * s, h: Math.atan2(-f.ny, -f.nx) };
}
/** Stick vers le haut, tremblé de ±`tremble` rad ; `lacets` : il cherche aussi sur les côtés de temps en temps. */
export function naif(graine = 1, tremble = 0): PiloteGrimpe {
  const r = hasard(graine); let k = 0, a = 0;
  return (_, e) => { if (k++ % 40 === 0) a = (r() * 2 - 1) * tremble; e.x = Math.sin(a); e.y = Math.cos(a); e.saut = false; };
}
/** Saute de prise en prise à l'arrivée (écart de l'appui : ±`erreur` s), se repose sur les rebords, finit au bras quand le souffle manque. */
export function bon(graine = 1, erreur = 0.06): PiloteGrimpe {
  const r = hasard(graine); let but = -1, ecart = 0, manque = -1;
  return (g, e) => {
    const a = VOIES[g.voie].prises[g.de]; e.x = 0; e.y = 0; e.saut = false;
    if (g.geste === 'repos') { but = -1; if (g.vers < 0 && g.souffle > 0.97) { e.saut = g.etourdi <= 0 && g.tPrise > 0.05; } return; }
    // rien à portée de saut d'ici : au bras
    if (g.geste === 'saut' && g.vers === g.de) manque = g.de; else if (g.vers >= 0) manque = -1;
    if (manque === g.de) { e.y = 1; return; }
    if (g.geste === 'saut' && g.vers !== but) { but = g.vers; ecart = (r() * 2 - 1) * erreur; }
    const cible = g.vers >= 0 ? VOIES[g.voie].prises[g.vers] : a;
    if (cible.bord) { e.y = 1; return; }
    // il ne saute que s'il lui reste de quoi finir l'étage au bras, surplomb compris
    const fin = VOIES[g.voie].prises.find(p => p.etage === a.etage && p.bord)!.z, corniche = fin > 39 && fin < 40;
    if (!cible.plafond && g.souffle - 0.12 < (fin - cible.z - 2.4) * 0.045 + (corniche ? 0.22 : 0.03)) { e.y = 1; return; }
    const reste = g.vers >= 0 ? (1 - g.k) * g.dur : -g.tPrise;
    if (reste <= -ecart) e.saut = true;
  };
}
/** N'importe quoi, changé toutes les 0,1 à 0,4 s. */
export function fou(graine: number): PiloteGrimpe {
  const r = hasard(graine); let k = 0;
  return (_, e) => { if (k-- > 0) return; k = 12 + r() * 36; e.x = r() * 2 - 1; e.y = r() * 2 - 1; e.saut = r() < 0.4; e.lacher = false; };
}
export function grimper(voie: number, pil: PiloteGrimpe, u = 0, max = 300, suivre?: (g: Grimpeur) => void): Grimpeur {
  const p = pied(voie, u), g = nouveauGrimpeur(voie, p.x, p.y), e: EntreeGrimpe = { x: 0, y: 0, saut: false };
  while (g.issue === '' && g.t < max) { pil(g, e); stepGrimpe(g, e, H); suivre?.(g); }
  return g;
}
/** Saute du bord `face`, `le` m le long du bord, à `recul` m de lui ; ouvre au premier pas sous `h` (jamais si `h` < 0) ; `stick` conduit. */
export function sauterDe(face: number, le: number, recul: number, h: number, stick: (s: Saut, e: EntreeSaut) => void = () => {}, pas = H, suivre?: (s: Saut) => void): Saut {
  const f = FACES[face], o = f.fond - recul, s = nouveauSaut(ARC.x + f.nx * o + f.tx * le, ARC.y + f.ny * o + f.ty * le, face), e: EntreeSaut = { x: 0, y: 0, ouvrir: false };
  while (s.etape !== 'fini' && s.t < 60) { stick(s, e); e.ouvrir = s.etape === 'chute' && s.z + s.vz * pas <= h; stepSaut(s, e, pas); suivre?.(s); }
  return s;
}
