/* Page d'essai (T1464) : ce qu'on voit par-dessus le jeu. Aucun import du jeu. */
const el = (id: string) => document.getElementById(`essai${id}`) as HTMLElement;
const racine = document.getElementById('essai') as HTMLElement;
// le jeu dessous n'a pas à voir ces touchers
for (const t of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointermove', 'pointerup', 'contextmenu']) {
  racine.addEventListener(t, e => e.stopPropagation(), { passive: true });
}
export type Ecran = '' | 'accueil' | 'attente' | 'mesures';
let montre: Ecran = '';
/** '' : rien que le match. */
export function montrer(n: Ecran): void {
  if (montre !== n) racine.scrollTop = 0;
  montre = n; racine.dataset.ecran = n;
}
export const dire = (id: string, s: string): void => { const e = el(id); if (e.textContent !== s) e.textContent = s; };
export const bouton = (id: string) => el(id) as HTMLButtonElement;
export function tableau(lignes: readonly (readonly string[])[]): void {
  el('Tableau').replaceChildren(...lignes.map((l, i) => {
    const tr = document.createElement('tr');
    for (const c of l) { const td = document.createElement(i ? 'td' : 'th'); td.textContent = c; tr.append(td); }
    return tr;
  }));
}
export function details(lignes: readonly string[]): void {
  el('Details').replaceChildren(...lignes.map(l => { const p = document.createElement('p'); p.textContent = l; return p; }));
}
