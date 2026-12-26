// Écran de chargement : ce que le montage du jeu (chargement.ts) lui dit (T444). Version minimale, le dessin est à T458.
import { indicateur } from '../prechauffe';

const charge = indicateur(), e = document.getElementById('charge'), msg = e?.querySelector?.('.msg') ?? null;
/** `part` de 0 à 1, clé d'étape, secondes restantes (null : on ne sait pas encore). */
export function avancer(part: number, etape: string, resteS: number | null): void {
  if (e) e.dataset.etape = etape;
  if (msg) msg.textContent = `Chargement de la place… ${Math.floor(part * 100)} %${resteS === null ? '' : `, ${resteS} s`}`;
}
/** Tout est prêt : l'accueil, dessous, apparaît (sans fondu sur une page de test). */
export function finir(): void { charge.fondre(location.hash === '#test'); }
