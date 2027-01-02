// L'achat conseillé de l'Assaut (T1435), pur : ce qu'un joueur prendrait avec son argent, dans l'ordre.
import { prixArticle } from '@shared/assaut/armes';
import type { ArticleId, Soldat } from '@shared/assaut/types';

export function possede(s: Soldat, a: ArticleId): boolean {
  if (a === 'armure') return s.armure >= 100;
  if (a === 'casque') return s.casque;
  if (a === 'kit') return s.kit;
  if (a === 'explosive' || a === 'fumigene') return s.grenades[a] >= 1;
  if (a === 'aveuglante') return s.grenades[a] >= 2;
  return s.principale?.id === a || s.secondaire?.id === a;
}

export function conseil(s: Soldat): ArticleId[] {
  const out: ArticleId[] = [];
  let reste = s.argent;
  const prendre = (a: ArticleId, garde = 0): boolean => {
    if (possede(s, a) || prixArticle(a) + garde > reste) return false;
    out.push(a); reste -= prixArticle(a); return true;
  };
  if (!s.principale) {
    const fusil: ArticleId = s.camp === 'attaque' ? 'assaut' : 'carabine';
    const gilet = s.armure < 50 ? prixArticle('armure') : 0;
    if (!prendre(fusil, gilet)) prendre('pm', gilet);
    // trop juste pour une arme longue : le gilet seul, ou un meilleur pistolet
  }
  if (s.armure < 50) prendre('armure');
  const arme = s.principale !== null || out.some(a => a === 'assaut' || a === 'carabine' || a === 'pm');
  if (arme) { prendre('casque'); if (s.camp === 'defense') prendre('kit'); prendre('explosive'); prendre('aveuglante'); prendre('fumigene'); }
  else if (!out.length) prendre('pistolet_lourd');
  return out;
}
