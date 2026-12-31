// Garde de la structure de la base (T728, propriétaire, 28 déc.) : tables et bases ne se définissent que dans server/schema.ts, que
// .github/CODEOWNERS réserve à @guillim. Elle lit le texte des fichiers suivis (ou neufs), sans dépendance ni navigateur :
// `node client/test/garde-base.mjs`, lancée par GitHub (publication.yml) et par `npm run check`. Elle ne voit ni un SQL composé à
// l'exécution ni un contournement voulu : limites dans docs/domaines/livraison.md.
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SCHEMA = 'server/schema.ts';
/** Fichiers non lus : le schéma, la garde et son essai (tous trois réservés au propriétaire). */
const RESERVES = [SCHEMA, 'client/test/garde-base.mjs', 'client/test/garde-base.test.mjs'];
/** Essais qui créent et effacent des tables sur la base jetable de LEADERBOARD_PG, jamais sur celle du jeu. */
const ESSAIS = ['client/test/leaderboard.test.mjs', 'client/test/t727.test.mjs'];
const CONNEXION = 'server/base.ts';

// Entre deux mots : espaces et retours à la ligne, en toute casse.
const OBJET = '(?:table|database|schema|index|view|type|sequence|function|procedure|trigger|extension|role|user|policy|domain|publication|subscription|tablespace|aggregate|collation|owned|default\\s+privileges)';
const QUALITE = '(?:(?:or\\s+replace|global|local|temp|temporary|unlogged|unique|materialized|recursive|foreign|trusted|procedural|constraint|event)\\s+)*';
const SQL = [
  new RegExp(`(?<![\\w.$-])(?:create|alter|drop)\\s+${QUALITE}${OBJET}(?![\\w-])`, 'gi'),
  /(?<![\w.$-])alter\s+system(?![\w-])/gi,
  /(?<![\w.$-])rename\s+(?:table|database|schema|index|view|column)(?![\w-])/gi,
  // `truncate` sans « table » est valide : un nom suivi de la fin de l'instruction
  /(?<![\w.$-])truncate\s+(?:(?:table|only)\s+[\w"]|[\w."]+(?:\s*,\s*[\w."]+)*\s*(?:[;'`]|cascade\b|restart\b))/gi,
];

const PAQUETS = new Set(('pg pg-pool pg-native pg-promise postgres slonik knex sequelize typeorm prisma drizzle-orm drizzle-kit kysely objection massive ' +
  'node-pg-migrate db-migrate umzug mongodb mongoose mysql mysql2 mariadb sqlite sqlite3 better-sqlite3 redis ioredis firebase firebase-admin ' +
  'cassandra-driver neo4j-driver couchbase duckdb lowdb nedb level @vercel/postgres @planetscale/database').split(' '));
const PORTEES = /^@(?:neondatabase|prisma|mikro-orm|libsql|supabase)\//;
const nomPaquet = s => s.split('/').slice(0, s.startsWith('@') ? 2 : 1).join('/');
const estBase = s => s === 'node:sqlite' || s === 'bun:sqlite' || PAQUETS.has(nomPaquet(s)) || PORTEES.test(s);
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\w*\s*\(\s*)(['"`])([^'"`\n]+)\1/g;

/** Les commentaires qui tiennent des lignes entières sont blanchis (les numéros de ligne restent) ; ceux qui suivent du code sont lus. */
function sansCommentaires(fichier, texte) {
  const blanc = m => m.replace(/[^\n]/g, ' ');
  if (/\.(ya?ml|py|sh|toml)$/.test(fichier)) return texte.replace(/^[ \t]*#.*$/gm, blanc);
  if (/\.([cm]?[jt]sx?|rs|c|css|jsonc)$/.test(fichier)) {
    return texte.replace(/^[ \t]*\/\*(?:(?!\*\/)[\s\S])*\*\/[ \t]*$/gm, blanc).replace(/^[ \t]*\/\/.*$/gm, blanc);
  }
  return texte;
}

function dependances(fichier, texte) {
  let json;
  try { json = JSON.parse(texte); } catch { return [{ fichier, ligne: 1, quoi: 'package.json illisible' }]; }
  const trouves = [];
  for (const champ of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const [nom, version] of Object.entries(json[champ] ?? {})) {
      const vrai = String(version).startsWith('npm:') ? String(version).slice(4).replace(/(.)@.*$/, '$1') : nom.replace(/^@types\//, '');
      // un alias est refusé même vers pg : sous un autre nom, son import ne se verrait plus
      const permis = fichier === 'server/package.json' && (nom === 'pg' || nom === '@types/pg') && !String(version).startsWith('npm:');
      if (!estBase(vrai) || permis) continue;
      const i = texte.indexOf(`"${nom}"`);
      trouves.push({ fichier, ligne: texte.slice(0, Math.max(0, i)).split('\n').length, quoi: `client de base de données ou ORM dans les dépendances : ${nom}` });
    }
  }
  return trouves;
}

/** Tout ce qui définit une structure de base hors de server/schema.ts, dans les fichiers de `racine`. */
export function inspecter(racine) {
  const fichiers = execFileSync('git', ['ls-files', '-z', '-co', '--exclude-standard'], { cwd: racine, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);
  const trouves = [];
  for (const fichier of fichiers) {
    if (fichier.endsWith('.md') || RESERVES.includes(fichier)) continue;
    const chemin = path.join(racine, fichier);
    if (!lstatSync(chemin, { throwIfNoEntry: false })?.isFile()) continue;
    if (/\.(sql|prisma)$/i.test(fichier)) { trouves.push({ fichier, ligne: 1, quoi: 'fichier de schéma ou de migration' }); continue; }
    const octets = readFileSync(chemin);
    if (octets.subarray(0, 8000).includes(0)) continue;
    const brut = octets.toString('utf8'), texte = sansCommentaires(fichier, brut);
    const noter = (i, quoi) => trouves.push({ fichier, ligne: texte.slice(0, i).split('\n').length, quoi });
    const nom = path.posix.basename(fichier);
    if (nom === 'package.json') trouves.push(...dependances(fichier, brut));
    if (/^render\.ya?ml$/.test(nom)) {
      for (const m of texte.matchAll(/(?<![\w-])["']?(?:databases|fromDatabase)["']?\s*:|\btype\s*:\s*["']?(?:redis|keyvalue)\b/g)) noter(m.index, 'base de données déclarée chez Render');
    }
    if (ESSAIS.includes(fichier)) continue;
    for (const motif of SQL) for (const m of texte.matchAll(motif)) noter(m.index, `SQL de structure : ${m[0].replace(/\s+/g, ' ').replace(/\W+$/, '')}`);
    if (fichier !== CONNEXION) {
      for (const m of texte.matchAll(IMPORT)) {
        const module = m[2].split('node_modules/').pop();
        if (estBase(module)) noter(m.index, `client de base de données importé hors de ${CONNEXION} : ${nomPaquet(module)}`);
      }
    }
  }
  return trouves;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const trouves = inspecter(fileURLToPath(new URL('../..', import.meta.url)));
  if (trouves.length) {
    console.log(`ÉCHEC garde de la base : la structure de la base ne se change que dans ${SCHEMA}.`);
    for (const t of trouves) console.log(`ÉCHEC ${t.fichier}:${t.ligne} : ${t.quoi}`);
    console.log(`Déplacer les définitions de tables dans ${SCHEMA} (les requêtes ordinaires et la connexion restent dans ${CONNEXION}).\n` +
      'Toute modification de ce fichier, de cette garde ou de render.yaml doit être approuvée par @guillim (docs/domaines/livraison.md).');
    process.exit(1);
  }
  console.log('OK garde de la base : aucune structure de base hors de ' + SCHEMA);
}
