// T481 : le lieu retenu d'une partie solo à la suivante (position et cap, rien d'autre). Logique pure : encodage, lecture d'une
// valeur qui n'est pas sûre, place libre la plus proche, et quand écrire. Le stockage et le jeu : jeu/souvenir.ts.
import * as det from '@shared/maths';
import { horsVoitures, WALKER_R } from '@shared/walker';
import { fixesPres, STATICS, staticGap } from '@shared/world';
import { dansAire, rangEn } from '@shared/zones';
import type { CarState } from '@shared/car';

export interface Lieu { x: number; y: number; h: number }
const cm = (v: number) => Math.round(v * 100) / 100;
export const encoderLieu = (l: Lieu): string => JSON.stringify({ v: 1, x: cm(l.x), y: cm(l.y), h: cm(l.h) });
/** null : rien de retenu, ou une valeur abîmée (autre version, nombre absent ou non fini, loin de tout). */
export function decoderLieu(texte: string | null): Lieu | null {
  if (!texte) return null;
  try {
    const o = JSON.parse(texte) as Partial<Lieu & { v: number }> | null;
    if (!o || o.v !== 1) return null;
    const { x, y, h } = o;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(h) || Math.abs(x!) > 5000 || Math.abs(y!) > 5000) return null;
    return { x: x!, y: y!, h: h! };
  } catch { return null; }
}
/** Le lieu est dans une zone du catalogue qui n'est pas ouverte : on ne peut pas y poser le joueur maintenant. */
export const zoneAbsente = (l: Lieu): boolean => !dansAire(l.x, l.y) && rangEn(l.x, l.y, -1) >= 0;

const PAS = 0.5, LOIN = 16, CAPS = 16;
// À distance de tout solide : le repoussement seul (walker.ts) a des points fixes À L'INTÉRIEUR de boîtes qui se chevauchent (les
// bandes qui remplissent les bassins des Tuileries), un corps poussé de l'une dans l'autre y revient.
export function degage(x: number, y: number): boolean {
  const pres = fixesPres(x, y);
  for (let k = 0, n = pres ? pres.length : STATICS.length; k < n; k++) if (staticGap(STATICS[pres ? pres[k] : k], x, y) < WALKER_R - 0.01) return false;
  return true;
}
/** Point libre (aire de jeu, hors décor et voitures) le plus proche du lieu, à `loin` m au plus ; null : départ habituel. */
export function placeLibre(l: Lieu, voitures: readonly CarState[], loin = LOIN): Lieu | null {
  if (zoneAbsente(l)) return null;
  const s = { x: 0, y: 0, h: l.h, vx: 0, vy: 0 };
  for (let k = 0; k * PAS <= loin; k++) for (let i = 0; i < (k ? CAPS : 1); i++) {
    const a = (i / CAPS) * 2 * Math.PI, x = l.x + det.cos(a) * k * PAS, y = l.y + det.sin(a) * k * PAS;
    if (!dansAire(x, y, WALKER_R) || !degage(x, y)) continue;
    s.x = x; s.y = y; horsVoitures(s, voitures);
    if (det.hypot(s.x - x, s.y - y) < 0.02) return { x, y, h: l.h };
  }
  return null;
}

/** Une écriture au plus toutes les PERIODE s de jeu. */
export const PERIODE = 3;
/** Après un départ habituel subi (zone qui n'a pas chargé), le souvenir n'est remplacé qu'une fois que le joueur est allé à plus de
 *  RETENUE m de ce départ. */
export const RETENUE = 30;
export class Carnet {
  private dernier: Lieu | null = null;
  private depuis = 0;
  private ecrit = '';
  constructor(private repli: Lieu | null = null) {}
  /** Un pas de jeu : `ailleurs` (passage, autre monde) garde le dernier lieu de Paris. Rend le texte à écrire, ou null. */
  noter(dt: number, x: number, y: number, h: number, ailleurs: boolean): string | null {
    if (!ailleurs) {
      if (this.repli && det.hypot(x - this.repli.x, y - this.repli.y) > RETENUE) this.repli = null;
      if (!this.repli) { this.dernier ??= { x, y, h }; this.dernier.x = x; this.dernier.y = y; this.dernier.h = h; }
    }
    this.depuis += dt;
    return this.depuis >= PERIODE ? this.vider() : null;
  }
  /** Tout de suite (page quittée) : le texte à écrire, ou null s'il n'a pas changé. */
  vider(): string | null {
    this.depuis = 0;
    if (!this.dernier) return null;
    const t = encoderLieu(this.dernier);
    if (t === this.ecrit) return null;
    this.ecrit = t; return t;
  }
}
