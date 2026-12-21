// T61 : carte « chemin modifié → étapes profondes de check.mjs » pour `npm run check -- --impact[=<réf>]`.
// La passe rapide tourne toujours ; s'y ajoutent les étapes profondes que les fichiers modifiés demandent. Règles lues dans l'ordre,
// la première qui correspond gagne. `PROFOND` (toute la passe profonde) : le rendu ou un fichier sans règle, par prudence.
// Ordre de tête : un test modifié relance son étape ; les documents et les captures ne demandent rien.
export const PROFOND = '*';
const COMBAT = ['punch', 'kick', 'takedown', 't44', 't5', 'calin', 'npc', 'ami', 'multi'];
const PIETONS = ['npc', 'ami', 'but', 't43', 'crepes', 'densite', 'concert', 'calin', 'ballon', 'multi'];
const JEU = [...COMBAT, 'emote', 'voitures', 'ballon', 'crepes', 'mouvement', 'ouvertures', 'demarrage'];
export const REGLES = [
  [/^(PLAN|PROGRESS|PLAN-archive|CLAUDE|README)\.md$|^docs\/|^qa\/|^\.claude\/|^deploy\/|^reports\//, []],
  [/^client\/test\/(check|impact|docs|sheet|regression|chaud|accueil|hud)\.mjs$|^client\/test\/[^/]+\.test\.ts$|^client\/test\/docs-connus\.json$/, []],
  // gestes partagés par demarrage.mjs (profond) et chaud.mjs (rapide)
  [/^client\/test\/gl-compte\.mjs$/, ['demarrage']],
  [/^client\/test\/([a-z0-9]+)\.mjs$/, m => [m[1]]],
  // réseau et serveur
  [/^server\/|^shared\/proto\.ts$|^client\/src\/net\.ts$/, ['multi']],
  // comportements des piétons (T59c), places et foules
  [/^shared\/comportements\/|^shared\/(but|npc|friend|peds|crepes|camion)\.ts$/, PIETONS],
  [/^shared\/(punch|kick|takedown|duo|actor|coups)\.ts$/, COMBAT],
  [/^shared\/(car|traffic)\.ts$/, ['voitures', 'ouvertures', 'cars', 'mouvement', 't47', 'multi', 'demarrage']],
  [/^shared\/balloon\.ts$/, ['ballon', 'multi']],
  [/^shared\/concert\.ts$/, ['concert', 'multi']],
  [/^shared\/ambiance\.ts$/, ['densite', 'concert']],
  [/^shared\/(emote|names)\.ts$/, ['emote', 'multi']],
  [/^shared\/lap\.ts$/, ['multi']],
  // boucle de jeu et modes (T59a) ; jeu/rendu.ts (caméra, image) relève du rendu
  [/^client\/src\/jeu\/rendu\.ts$/, PROFOND],
  [/^client\/src\/jeu\/(hud|accueil|remise)\.ts$/, ['demarrage', 'multi']],
  [/^client\/src\/jeu\//, JEU],
  [/^client\/src\/(input|tuning)\.ts$/, ['voitures', 'mouvement', 'ouvertures']],
  [/^client\/src\/finesse\.ts$/, ['demarrage', 'perf']],
  [/^client\/src\/audio\.ts$/, ['demarrage']],
  // paquet photo T52
  [/^client\/src\/hd\.ts$|^tools\/tex\/|^client\/public\/tex\//, ['hd', 'charge', 't48', 'perf', 'demarrage']],
  // tout le reste de client/src (décor, personnages, voitures, nuanceurs), shared/ (monde, carte) et tools/ : rendu
  [/^client\/src\/|^shared\/|^tools\/|^client\/(index\.html|vite\.config\.ts|package(-lock)?\.json|tsconfig\.json)$/, PROFOND],
];
// files : chemins depuis la racine du dépôt → { etapes: Set (contient PROFOND pour toute la passe profonde), raisons: [chemin, étapes] }
export function impact(files) {
  const etapes = new Set(), raisons = [];
  for (const f of files) {
    let res = PROFOND;
    for (const [re, v] of REGLES) { const m = f.match(re); if (m) { res = typeof v === 'function' ? v(m) : v; break; } }
    const l = res === PROFOND ? [PROFOND] : res; for (const e of l) etapes.add(e); raisons.push([f, l]);
  }
  return { etapes, raisons };
}
