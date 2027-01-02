// T1231 : `deploy/publication.mjs` lit les noms des têtes dans le code de `paquet.ts` ; changé d'un côté seulement, tout le monde le voit d'abord dans la CI,
// après la construction. Ici, sans construire : une page minimale et les fichiers du dépôt, puis le même script sur un code changé, qu'il doit refuser.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { TETES_GENS_FORME, fichiersTetes } from '../src/personnages/paquet';

const RACINE = fileURLToPath(new URL('../..', import.meta.url)), PAQUET = 'client/src/personnages/paquet.ts';
let t, code;
beforeAll(() => {
  t = mkdtempSync(tmpdir() + '/publication-');
  for (const d of ['deploy', 'client/dist']) mkdirSync(`${t}/${d}`, { recursive: true });
  cpSync(RACINE + 'deploy/publication.mjs', t + '/deploy/publication.mjs');
  cpSync(RACINE + 'client/src', t + '/client/src', { recursive: true });
  for (const d of ['tools', 'shared']) symlinkSync(RACINE + d, `${t}/${d}`);
  for (const f of readdirSync(RACINE + 'client/public')) if (f !== 'match') symlinkSync(`${RACINE}client/public/${f}`, `${t}/client/dist/${f}`);
  writeFileSync(t + '/client/dist/version.txt', 'abcdef0');
  writeFileSync(t + '/client/dist/index.html', '<div id="charge"></div><script id="maj">(function(){})("abcdef0");</script><script type="module"></script>');
  code = readFileSync(`${t}/${PAQUET}`, 'utf8');
  vider();
});
afterAll(() => rmSync(t, { recursive: true, force: true }));
const publier = (c = code) => { writeFileSync(`${t}/${PAQUET}`, c); const r = spawnSync(process.execPath, [t + '/deploy/publication.mjs'], { encoding: 'utf8' }); return { code: r.status, dit: r.stderr, liste: r.stdout.split('\n') }; };
const change = (de, a) => { expect(code.split(de).length, de).toBeGreaterThan(1); return code.replaceAll(de, a); };

it('publie exactement les fichiers de têtes que le jeu demande', () => {
  const r = publier(), modeles = JSON.parse(readFileSync(new URL('../public/tex/' + readdirSync(RACINE + 'client/public/tex').find(f => f.endsWith('-manifeste.txt')), import.meta.url), 'utf8')).modeles;
  expect(r.dit).toMatch(/^publication : \d+ fichiers\n$/);
  expect(r.code).toBe(0);
  const demandes = [...new Set(modeles.flatMap(fichiersTetes))].map(f => 'tex/' + f).sort();
  expect(demandes.length).toBe(13);
  expect(r.liste.filter(f => /-tete[.-]/.test(f)).sort()).toEqual(demandes);
});
it('refuse une forme de nom qu’il ne connaît pas', () => {
  const r = publier(change("export const TETE_ATTENTE", "export const autre = (m: string) => `${TETES_GENS}-${m}-chapeau.txt`;\nexport const TETE_ATTENTE"));
  expect(r.code).toBe(1);
  expect(r.dit).toContain('${TETES_GENS}-${m}-chapeau.txt');
});
it('refuse un code dont les têtes ont changé de version ou de nom', () => {
  expect(publier(change(`TETES_GENS_FORME = '${TETES_GENS_FORME}'`, "TETES_GENS_FORME = 'v0'")).dit).toContain('v0-gens-tete.txt');
  const r = publier(change('TETES_GENS', 'TETES_AUTRES'));
  expect(r.code).toBe(1);
});

// T1451 : match/. Les têtes du match sont hors de Git : fabriquées ici, au format de ranger.py ; seule la table est lue par le script
const VM = readFileSync(RACINE + 'client/src/match/tetes-table.ts', 'utf8').match(/VERSION = '(\w+)'/)[1];
const tete = n => `match/tete-${n}-${VM}.txt`;
function fabriquer(rangs) {
  const joueurs = Object.fromEntries(rangs.map(i => [i, { forme: `f${i}`, teinte: 'm', relief: 'm', iris: 'c' }]));
  const j = Buffer.from(JSON.stringify({ joueurs })), brut = Buffer.alloc(8 + j.length), taille = Buffer.alloc(4);
  brut.write('TET1'); brut.writeUInt32LE(j.length, 4); j.copy(brut, 8); taille.writeUInt32LE(brut.length);
  const noms = ['commun', 'teinte-m', 'relief-m', 'iris-c', ...rangs.map(i => `forme-f${i}`)];
  for (const n of noms) writeFileSync(`${t}/client/dist/${tete(n)}`, '');
  writeFileSync(`${t}/client/dist/${tete('joueurs')}`, Buffer.concat([taille, deflateSync(brut)]).toString('base64'));
  return [...noms, 'joueurs'].map(tete);
}
const parc = () => readdirSync(RACINE + 'client/public/match').filter(f => f.startsWith('parc-'));
const vider = () => {
  rmSync(`${t}/client/dist/match`, { recursive: true, force: true }); mkdirSync(`${t}/client/dist/match`);
  for (const f of parc()) symlinkSync(`${RACINE}client/public/match/${f}`, `${t}/client/dist/match/${f}`);
};
const duMatch = r => r.liste.filter(f => f.startsWith('match/')).sort();
const tous = [...Array(22).keys()];

it('publie le stade, et se passe des têtes du match tant qu’il n’y en a aucune', () => {
  vider();
  const r = publier();
  expect(r.code, r.dit).toBe(0);
  expect(duMatch(r)).toEqual(['match/parc-v1.txt']);
  rmSync(`${t}/client/dist/match/parc-v1.txt`);
  expect(publier().dit).toMatch(/manquant\(s\) .*match\/parc-v1\.txt/);
});
it('publie les têtes des 22 joueurs, la table et ce qu’elle cite', () => {
  vider();
  const ecrits = fabriquer(tous), r = publier();
  expect(r.code, r.dit).toBe(0);
  expect(duMatch(r)).toEqual(['match/parc-v1.txt', ...ecrits].sort());
});
it('refuse des têtes incomplètes : un fichier cité absent, la table absente, un rang sans tête, une autre version', () => {
  const refus = (rangs, abimer, dit) => {
    vider(); fabriquer(rangs); abimer?.();
    const r = publier();
    expect(r.code, dit).toBe(1);
    expect(r.dit).toContain(dit);
  };
  for (const n of ['commun', 'forme-f21', 'teinte-m', 'relief-m', 'iris-c', 'joueurs']) refus(tous, () => rmSync(`${t}/client/dist/${tete(n)}`), tete(n));
  refus(tous.slice(0, 21), null, 'rang(s) sans tête dans ' + tete('joueurs') + ' : 21');
  refus(tous, () => writeFileSync(`${t}/client/dist/match/tete-commun-v0.txt`, ''), 'personne ne demande : match/tete-commun-v0.txt');
  refus(tous, () => writeFileSync(`${t}/client/dist/${tete('joueurs')}`, 'abc'), 'illisible');
  vider();
});
