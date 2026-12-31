// B1065 : le commit auquel `raccord.mjs` compare. `origin/main`, sauf si le code jugé y est déjà : comparé à lui-même, un défaut qu'une
// livraison vient d'apporter se lirait « déjà là ». On compare alors à l'état d'avant la fusion qui l'a apportée.
// À appeler sur le dossier tel qu'il est livré, avant toute reconstruction.
const JEU = ['client', 'shared', 'server', 'tools'];

/** `git(...a)` : { status, stdout }, lancé à la racine du dépôt ; `demandee` : le `--ref` de la ligne de commande. Rend { ref, nom }, `ref` null si rien à comparer. */
export function reference(git, demandee) {
  const lire = (...a) => { const q = git(...a); return q.status === 0 ? q.stdout.trim() : null; }, commit = r => lire('rev-parse', '-q', '--verify', `${r}^{commit}`), court = c => c.slice(0, 8);
  const main = commit(demandee ?? 'origin/main');
  if (!main) return { ref: null, nom: demandee ?? 'origin/main' };
  if (demandee) return { ref: main, nom: `${demandee} (${court(main)})` };
  const propre = lire('status', '--porcelain', '--', ...JEU) === '', deja = propre && (git('diff', '--quiet', 'HEAD', main, '--', ...JEU).status === 0 || git('merge-base', '--is-ancestor', 'HEAD', main).status === 0);
  if (!deja) return { ref: main, nom: `origin/main (${court(main)})` };
  // `ligne` : le commit d'origin/main d'où l'on remonte. Une branche fusionnée, un ou plusieurs commits : la fusion qui l'a fait entrer, soit le
  // plus ancien commit de la ligne principale qui descend de HEAD. Sur la ligne principale elle-même : HEAD
  const tete = commit('HEAD'), suite = (...o) => (lire('rev-list', ...o) ?? '').split('\n').filter(Boolean); let ligne = main;
  if (git('merge-base', '--is-ancestor', tete, main).status === 0) {
    const principale = suite('--first-parent', main), descend = new Set(suite('--ancestry-path', `${tete}..${main}`));
    ligne = principale.includes(tete) ? tete : principale.filter(q => descend.has(q)).at(-1) ?? main;
  }
  // premier parent seulement : une fusion compte pour un changement, son parent est l'état d'avant elle
  const dernier = lire('rev-list', '-1', '--first-parent', ligne, '--', ...JEU), avant = dernier && commit(`${dernier}^1`);
  return avant ? { ref: avant, nom: `${court(avant)}, l'état d'avant ${court(dernier)} (le code jugé est déjà sur origin/main)` } : { ref: null, nom: `l'état d'avant (le code jugé est déjà sur origin/main, et son parent manque ici)` };
}
