// T1231 : `deploy/publication.mjs` lit les noms des têtes dans le code de `paquet.ts` ; changé d'un côté seulement, tout le monde le voit d'abord dans la CI,
// après la construction. Ici, sans construire : une page minimale et les fichiers du dépôt, puis le même script sur un code changé, qu'il doit refuser.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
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
  symlinkSync(RACINE + 'tools', t + '/tools');
  for (const f of readdirSync(RACINE + 'client/public')) symlinkSync(`${RACINE}client/public/${f}`, `${t}/client/dist/${f}`);
  writeFileSync(t + '/client/dist/version.txt', 'abcdef0');
  writeFileSync(t + '/client/dist/index.html', '<div id="charge"></div><script id="maj">(function(){})("abcdef0");</script><script type="module"></script>');
  code = readFileSync(`${t}/${PAQUET}`, 'utf8');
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
