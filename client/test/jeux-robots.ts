// T1370 : deux joueurs pour les essais des tableaux communs (jeux-classes*), qui notent leur preuve comme la page.
import { ARC, bordSaut, nouveauSaut, stepSaut, type EntreeSaut } from '../../shared/arc';
import { appuyer, avancer, DELAI, flaner, nouvellePartie, type Partie } from '../../shared/pigeon';
import { filmPigeon, filmSaut, noterAppui, noterAttente, noterCote, noterSautPas, PAS_JEU, preuvePigeon, preuveSaut, reprendreFilmSaut } from '../../shared/trace/jeux';

/** Une manche par un robot qui suit le premier passant à portée et lâche avec la bonne avance ; stick analogique, comme un pouce. */
export function jouer(graine: number, attente = 0): { p: Partie; preuve: string; pas: number } {
  const p = nouvellePartie(graine), f = filmPigeon();
  for (let i = 0; i < attente; i++) { noterAttente(f); flaner(p, PAS_JEU); }
  let pas = 0;
  while (!p.fini) {
    let cote = Math.sin(pas / 37) * 0.31;
    for (const q of p.passants) {
      const dans = q.la && q.va > 0 ? -q.d / (q.sens * q.va) : -1;
      if (dans > 0 && dans < DELAI + 0.6) { cote = Math.max(-1, Math.min(1, (q.s - p.s) * 3)); if (Math.abs(dans - DELAI) < 0.02 && appuyer(p)) noterAppui(f); break; }
    }
    avancer(p, PAS_JEU, noterCote(f, cote)); pas++;
  }
  return { p, preuve: preuvePigeon(f, p)!, pas };
}
/** Un saut depuis le bord est, ouvert à `a` m ou plus bas. */
export function sauter(a: number, y = ARC.y + 1.234): { hauteur: number; preuve: string } {
  const x = ARC.x + ARC.demiX - 1.3, s = nouveauSaut(x, y, bordSaut(x, y, 0)), f = filmSaut(), e: EntreeSaut = { x: 0, y: 0, ouvrir: false };
  reprendreFilmSaut(f, s);
  for (let i = 0; i < 2000 && s.ouvert < 0 && s.etape !== 'fini'; i++) {
    e.x = Math.sin(i / 11) * 0.4; e.y = 0.33; e.ouvrir = s.etape === 'chute' && s.z <= a; noterSautPas(f, s, e); stepSaut(s, e, PAS_JEU);
  }
  return { hauteur: s.ouvert, preuve: preuveSaut(f)! };
}
