// Noms des joueurs (revue T23) : aucun texte libre visible des autres. Le nom est tiré au sort : un animal ou un objet de la vie
// parisienne, suivi d'un adjectif accordé (« Pigeon Pressé », « Mouette Rêveuse »). Le joueur peut en tirer un autre sur l'écran d'accueil ;
// le serveur n'accepte que les noms que ce générateur peut produire. Listes volontairement douces : ni insulte, ni moquerie du physique.
// Déterministe, sans rendu (client et serveur).

// Noms masculins puis féminins (genre pour l'accord de l'adjectif)
export const NOUNS_M = ['Pigeon', 'Moineau', 'Hérisson', 'Escargot', 'Canard', 'Hibou', 'Renard', 'Panda', 'Koala', 'Chaton', 'Lapin', 'Castor',
  'Croissant', 'Macaron', 'Biscuit', 'Béret', 'Parapluie', 'Pinceau', 'Bouquet', 'Lampion', 'Manège', 'Ballon'] as const;
export const NOUNS_F = ['Mouette', 'Girafe', 'Tortue', 'Loutre', 'Chouette', 'Abeille', 'Fourmi', 'Licorne', 'Sardine', 'Libellule', 'Grenouille', 'Coccinelle',
  'Baguette', 'Brioche', 'Crêpe', 'Madeleine', 'Toupie', 'Pomme', 'Châtaigne', 'Plume', 'Péniche', 'Bicyclette'] as const;
// Adjectifs : [masculin, féminin]
export const ADJS = [['Pressé', 'Pressée'], ['Curieux', 'Curieuse'], ['Joyeux', 'Joyeuse'], ['Rêveur', 'Rêveuse'], ['Malicieux', 'Malicieuse'],
  ['Élégant', 'Élégante'], ['Gourmand', 'Gourmande'], ['Distrait', 'Distraite'], ['Pimpant', 'Pimpante'], ['Câlin', 'Câline'], ['Rieur', 'Rieuse'],
  ['Timide', 'Timide'], ['Agile', 'Agile'], ['Paisible', 'Paisible'], ['Sage', 'Sage'], ['Rapide', 'Rapide'], ['Frisé', 'Frisée'], ['Doré', 'Dorée'],
  ['Pétillant', 'Pétillante'], ['Flâneur', 'Flâneuse'], ['Bavard', 'Bavarde'], ['Rigolo', 'Rigolote'], ['Discret', 'Discrète'], ['Malin', 'Maligne'],
  ['Mignon', 'Mignonne'], ['Sportif', 'Sportive'], ['Poli', 'Polie'], ['Chic', 'Chic'], ['Intrépide', 'Intrépide'], ['Enjoué', 'Enjouée']] as const;
export const NAME_MAX = 22;              // caractères, au plus (« Coccinelle Malicieuse »)

const NOUNS: readonly [string, 0 | 1][] = [...NOUNS_M.map(n => [n, 0] as [string, 0]), ...NOUNS_F.map(n => [n, 1] as [string, 1])];
export const NAME_COUNT = NOUNS.length * ADJS.length;

// Nom de rang k (0 ≤ k < NAME_COUNT ; tout entier est ramené dans l'intervalle).
export function makeName(k: number): string {
  const i = ((Math.floor(k) % NAME_COUNT) + NAME_COUNT) % NAME_COUNT;
  const [noun, g] = NOUNS[i % NOUNS.length]; return noun + ' ' + ADJS[Math.floor(i / NOUNS.length)][g];
}
// Nom au hasard ; `rnd` renvoie un réel dans [0, 1). Avec `not`, jamais ce nom-là (pour « un autre nom »).
export function randomName(rnd: () => number, not = ''): string {
  for (;;) { const s = makeName(Math.floor(rnd() * NAME_COUNT)); if (s !== not) return s; }
}
// Le nom vient-il du générateur (mêmes mots, même accord) ?
export function isName(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > NAME_MAX) return false;
  const sp = v.indexOf(' '); if (sp < 0) return false;
  const n = NOUNS.find(([w]) => w === v.slice(0, sp)); if (!n) return false;
  const a = v.slice(sp + 1); return ADJS.some(p => p[n[1]] === a);
}
// Nom accepté par le serveur : celui demandé s'il vient du générateur, sinon un nom tiré du numéro du joueur.
export const nameOr = (v: unknown, seed: number): string => (isName(v) ? v : makeName((Math.imul(seed + 1, 2654435761) >>> 0) % NAME_COUNT));
