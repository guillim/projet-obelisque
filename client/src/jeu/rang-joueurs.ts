// T180 : avec des dizaines de joueurs, le détail et les noms vont aux plus proches de moi. Le lointain cède le premier : au-delà
// des CORPS plus proches, le corps reste aux niveaux lointains ; au-delà des NOMS plus proches, pas d'étiquette (un appel de
// dessin chacune). Jusqu'à CORPS autres joueurs, rien ne change.
export const CORPS = 8, NOMS = 8, MARGE = 2;
export interface Range { d: number; loin: boolean; nom: boolean }

/** Trie `l` sur place du plus proche au plus loin (presque triée d'une image à l'autre : aucune allocation) et pose les
 *  drapeaux ; on en sort MARGE rangs plus loin qu'on y entre, pour ne pas clignoter entre deux voisins à même distance. */
export function ranger(l: Range[]): void {
  for (let i = 1; i < l.length; i++) {
    const e = l[i];
    let j = i - 1;
    while (j >= 0 && l[j].d > e.d) { l[j + 1] = l[j]; j--; }
    l[j + 1] = e;
  }
  l.forEach((e, k) => {
    e.loin = k >= CORPS + (e.loin ? 0 : MARGE);
    e.nom = k < NOMS + (e.nom ? MARGE : 0);
  });
}
