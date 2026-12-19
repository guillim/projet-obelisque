// Noms des joueurs. Revue T23 : un nom tiré au sort ; T35 : le joueur tape son pseudo (cleanName, plus bas), le nom tiré sert de suggestion.
// Le nom tiré : un animal ou un objet de la vie
// parisienne, suivi d'un adjectif accordé (« Pigeon Pressé », « Mouette Rêveuse »). Le joueur peut en tirer un autre sur l'écran d'accueil ;
// le serveur n'accepte qu'un pseudo qui passe cleanName. Listes volontairement douces : ni insulte, ni moquerie du physique.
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
// Pseudo tapé (T35, propriétaire, 19 déc. : « on tape le pseudo » dans le parcours SE CONNECTER). Cette règle remplace « aucun texte libre »
// pour les noms seulement. Une seule fonction pour le client et le serveur : 2 à 16 caractères après nettoyage ; lettres (accents compris),
// chiffres, espace, trait d'union, apostrophe ; espaces de bord retirés, espaces répétés réduits à un seul ; commence par une lettre ou un chiffre.
// Tout le reste (ponctuation, balises, émojis, caractères de contrôle ou de sens d'écriture, accents empilés) est refusé : null.
export const PSEUDO_MIN = 2, PSEUDO_MAX = 16;
const PSEUDO_RE = /^[\p{L}\p{N}][\p{L}\p{N} '-]*$/u;
export function cleanName(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 200) return null;
  const s = v.normalize('NFC').replace(/[\u2019\u02bc]/g, "'").replace(/\s+/g, ' ').trim();
  const n = [...s].length;
  return n >= PSEUDO_MIN && n <= PSEUDO_MAX && PSEUDO_RE.test(s) ? s : null;
}
// Suggestion pour le champ du pseudo : un nom du générateur qui tient dans PSEUDO_MAX caractères ; avec `not`, jamais celui-là.
export function suggestName(rnd: () => number, not = ''): string {
  for (;;) { const s = randomName(rnd, not); if (s.length <= PSEUDO_MAX) return s; }
}
// Nom retenu par le serveur : le pseudo demandé une fois nettoyé s'il est valable, sinon un nom du générateur (assez court) tiré du numéro du joueur.
export function nameOr(v: unknown, seed: number): string {
  const c = cleanName(v); if (c !== null) return c;
  for (let k = (Math.imul(seed + 1, 2654435761) >>> 0) % NAME_COUNT; ; k++) { const s = makeName(k); if (s.length <= PSEUDO_MAX) return s; }
}
