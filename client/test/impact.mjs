// T61 : carte « chemin modifié → étapes profondes de check.mjs » pour `npm run check -- --impact[=<réf>]`.
// La passe rapide tourne toujours ; s'y ajoutent les étapes profondes que les fichiers modifiés demandent. Règles lues dans l'ordre,
// la première qui correspond gagne. Principe (revue du 21 déc.) : dans le doute, tirer plus ; seuls des chemins étroits, prouvés sans
// effet sur l'image, ont une liste d'étapes ; tout le reste (rendu, boucle de jeu, monde partagé, fichier sans règle) tire
// `PROFOND`, toute la passe profonde. Un test modifié relance son étape ; un script de test qui n'est pas une étape tire tout.
export const PROFOND = '*';
// T86 (propriétaire, 23 déc.) : aucun serveur n'est déployé, `multi` ne suit que le code multijoueur et son propre script ; ni
// `PROFOND` ni les autres règles ne le tirent, `--profond` le laisse de côté (`--only=multi` le lance). À rétablir avec T9.
export const MULTI = /^server\/|^shared\/(proto|instantane)\.ts$|^client\/src\/(net|jeu\/reseau)\.ts$|^client\/test\/multi\.mjs$/;
// T74 : étapes d'actions qui savent jouer avec les personnes du paquet (`check --paquet`, avec-paquet.mjs), et fichiers dont le
// changement le demande à un --impact
export const AVEC_PAQUET = ['calin', 'ballon', 't43', 'punch', 'kick', 'takedown', 'npc', 't44', 'multi'];
export const FICHIERS_PAQUET = /^client\/src\/personnages\/|^tools\/humans\/proches\/|^client\/public\/tex\/p\d|^client\/test\/avec-paquet\.mjs$/;
const FOULES = ['concert', 'densite', 'foules', 't83', 'crepes', 'ballon'];
const COMBAT = ['punch', 'kick', 'takedown', 'batte-personnes', 't44', 't5', 'calin', 'npc', 'ami', ...FOULES];
const PIETONS = ['npc', 'ami', 'but', 't43', 'crepes', 'densite', 'concert', 'calin', 'ballon'];
const JEU = [...new Set([...COMBAT, ...PIETONS, 'emote', 'voitures', 'mouvement', 'ouvertures', 'demarrage', 'passage', 'mosaique'])];
export const REGLES = [
  [/^(PLAN|PROGRESS|PLAN-archive|CLAUDE|README|CONTRIBUTING)\.md$|^docs\/|^qa\/|^\.claude\/|^deploy\/|^reports\/|^\.git(ignore|attributes)$/, []],
  [/^client\/test\/avec-paquet\.mjs$/, AVEC_PAQUET.filter(n => n !== 'multi')],
  [/^client\/test\/(check|impact|docs|garde-public|sheet|regression|chaud|accueil|hud)\.mjs$|^client\/test\/[^/]+\.test\.(ts|mjs)$|^client\/test\/docs-connus\.json$/, []],
  // gestes partagés par demarrage.mjs (profond) et chaud.mjs (rapide)
  [/^client\/test\/gl-compte\.mjs$/, ['demarrage']],
  // client/test/<x>.mjs : l'étape x si elle existe (impact(files, connues)), sinon toute la passe profonde
  [/^client\/test\/([a-z0-9]+)\.mjs$/, (m, connues) => connues.includes(m[1]) ? [m[1]] : PROFOND],
  // serveur seul (relais, contrôles) ; shared/proto.ts (départs, voitures, pièces, portée du câlin) tire tout
  [/^server\//, ['multi', 'epave-serveur', 'casse-serveur']],
  [/^client\/src\/net\.ts$/, ['multi', 'demarrage']],
  // comportements des piétons (T59c), gestes partagés, voitures
  [/^shared\/comportements\/|^shared\/(but|npc|friend|peds|crepes|camion)\.ts$/, PIETONS],
  [/^shared\/(punch|kick|takedown|duo|actor|coups)\.ts$/, COMBAT],
  [/^shared\/(car|traffic)\.ts$/, ['voitures', 'ouvertures', 'cars', 'mouvement', 't47', 'demarrage', 'densite', 'but', 't43', 'concert', 'explosion', 'casse', 'batte-personnes', 't69', 'f1', 'looping', 'drift', 'moto']],
  [/^shared\/balloon\.ts$/, ['ballon', 'demarrage']],
  [/^shared\/(emote|names)\.ts$/, ['emote']],
  // actions de jeu (T59e : client/src/jeu/actions/) : tous les gestes et ce sur quoi ils agissent
  [/^shared\/(noel|glisse|biathlon)\.ts$|^client\/src\/(neige|equipement|audio-noel)\.ts$|^client\/src\/decor\/(noel|noel-objets|traineau|betes)\.ts$|^client\/src\/jeu\/(actions\/)?(noel|biathlon|patinoire|traineau)\.ts$|^client\/src\/personnages\/glisse\.ts$/, ['noel', 'passage', 'nuit']],
  [/^shared\/stade\.ts$|^client\/src\/(decor|jeu)\/stade\.ts$/, ['stade', 'noel']],
  [/^shared\/foire(-rail)?\.ts$|^client\/src\/audio-foire\.ts$|^client\/src\/decor\/foire(-geo)?\.ts$|^client\/src\/jeu\/(actions\/)?foire\.ts$/, ['foire']],
  [/^shared\/levriers\.ts$|^client\/src\/audio-levriers\.ts$|^client\/src\/decor\/levriers?\.ts$|^client\/src\/jeu\/(actions\/)?levriers(-vue|-bourse)?\.ts$/, ['levriers']],
  [/^shared\/(sprint|contourne)\.ts$|^client\/src\/jeu\/(actions\/)?sprint\.ts$/, ['parc', 'mouvement', 'demarrage']],
  [/^shared\/(montures|trottinette)\.ts$|^client\/src\/jeu\/(montures-geo|trottinettes?|actions\/trottinette)\.ts$|^client\/src\/personnages\/(selle|trottinette)\.ts$/, ['parc', 'demarrage']],
  [/^shared\/(festival|playa)\.ts$|^client\/src\/decor\/(festival|elephants|artifice|feu)\.ts$/, ['passage', 'nuit', 'playa']],
  [/^client\/src\/jeu\/actions\//, JEU],
  // écran d'accueil et connexion (DOM seul) ; crochet de remise des tests
  [/^client\/src\/jeu\/(accueil|remise)\.ts$/, ['demarrage']],
  [/^client\/src\/finesse\.ts$/, ['demarrage', 'perf']],
  [/^client\/src\/audio\.ts$/, ['demarrage']],
  // paquet photo T52 et paquet des personnes proches T74 (même dossier, même file d'envoi)
  [/^client\/src\/hd\.ts$|^tools\/tex\/|^client\/public\/tex\//, ['hd', 'proches', 'charge', 't48', 'perf', 'demarrage', 'regression']],
];
// files : chemins depuis la racine du dépôt ; connues : noms des étapes de check.mjs → { etapes: Set (contient PROFOND pour toute la passe profonde), raisons: [chemin, étapes] }
export function impact(files, connues = []) {
  const etapes = new Set(), raisons = [];
  for (const f of files) {
    let res = PROFOND;
    for (const [re, v] of REGLES) { const m = f.match(re); if (m) { res = typeof v === 'function' ? v(m, connues) : v; break; } }
    const l = [...(res === PROFOND ? [PROFOND] : res)]; if (MULTI.test(f)) l.push('multi'); for (const e of l) etapes.add(e); raisons.push([f, l]);
  }
  return { etapes, raisons };
}
