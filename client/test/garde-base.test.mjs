// La garde de la structure de la base (T728, garde-base.mjs) : chaque cas est écrit dans un dépôt Git jetable.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { inspecter } from './garde-base.mjs';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const dossiers = [];
afterAll(() => { for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });
function juger(fichiers) {
  const d = mkdtempSync(path.join(tmpdir(), 'garde-base-')); dossiers.push(d);
  execFileSync('git', ['init', '-q'], { cwd: d });
  for (const [f, texte] of Object.entries(fichiers)) { mkdirSync(path.join(d, path.dirname(f)), { recursive: true }); writeFileSync(path.join(d, f), texte); }
  return inspecter(d);
}
const q = sql => ({ 'server/autre.ts': `export const f = p => p.query(\`${sql}\`);\n` });

describe('garde de la base', () => {
  it.each([
    'create table t (a int)', 'CREATE\n\n  Table if not exists t (a int)', 'alter\ttable t add b int', 'drop table t', 'truncate table t', 'truncate leaderboard;',
    'TRUNCATE a, b CASCADE', 'alter table t rename to u', 'rename table t to u', 'create database x', 'drop schema s cascade', 'create unique index i on t (a)',
    'create or replace view v as select 1', 'create materialized view v as select 1', 'create type e as enum ()', 'create sequence s', 'create temp table t as select 1',
    'create or replace function f() returns int', 'create extension pgcrypto', 'alter system set x = 1', 'drop role r',
  ])('refuse le SQL « %s »', sql => {
    expect(juger(q(sql)).map(t => t.quoi.split(' :')[0])).toContain('SQL de structure');
  });

  it('donne la bonne ligne, et lit le code qui suit un commentaire sur la même ligne', () => {
    expect(juger({ 'server/a.ts': '// en tête\n\n/* b */ q(`drop table t`);\n' })).toMatchObject([{ fichier: 'server/a.ts', ligne: 3 }]);
    expect(juger({ 'shared/a.json': '{"sql":"drop table t"}', 'tools/a.py': 'q("""\ncreate table t (a int)\n""")\n' })).toHaveLength(2);
  });

  it.each([
    "import pg from 'pg';", "import { Pool } from \"pg\";", "const { Client } = await import('../../server/node_modules/pg/lib/index.js');",
    "const pg = require('pg');", "requireServeur('postgres');", "import { neon } from '@neondatabase/serverless';", "import 'mongoose';",
    "import { DatabaseSync } from 'node:sqlite';", "export * from 'drizzle-orm/node-postgres';",
  ])('refuse une connexion hors de server/base.ts : %s', ligne => {
    expect(juger({ 'server/autre.ts': ligne })).toHaveLength(1);
    expect(juger({ 'client/test/autre.test.mjs': ligne })).toHaveLength(1);
  });

  it('refuse un client ou un ORM dans un package.json, pg compris hors du serveur', () => {
    const paquet = d => JSON.stringify(d);
    for (const [f, d] of [['server/package.json', { dependencies: { 'drizzle-orm': '1' } }], ['server/package.json', { devDependencies: { bdd: 'npm:pg@8' } }],
      ['client/package.json', { devDependencies: { pg: '8' } }], ['tools/x/package.json', { optionalDependencies: { '@prisma/client': '6' } }],
      ['package.json', { peerDependencies: { mysql2: '3' } }]]) expect(juger({ [f]: paquet(d) }), paquet(d)).toHaveLength(1);
    expect(juger({ 'server/package.json': paquet({ dependencies: { pg: '8', ws: '8' }, devDependencies: { '@types/pg': '8' } }) })).toEqual([]);
  });

  it('refuse une base déclarée chez Render et un fichier de schéma', () => {
    for (const y of ['databases:\n  - name: x\n', 'envVars:\n  - fromDatabase:\n      name: x\n', '- type: keyvalue\n']) expect(juger({ 'render.yaml': y }), y).toHaveLength(1);
    expect(juger({ 'render.yaml': '# databases: aucune\nservices:\n  - type: web\n' })).toEqual([]);
    expect(juger({ 'server/migrations/001.sql': 'select 1', 'a.prisma': '' })).toHaveLength(2);
  });

  it('laisse passer les documents, les commentaires, le code ordinaire et les fichiers réservés', () => {
    expect(juger({
      'docs/a.md': 'drop table leaderboard; create database x',
      'server/a.ts': "// create table plus tard\n/**\n * alter table\n */\nimport x from './pg';\nq('select * from t where a = 1'); q('update t set a = 1'); q('delete from t');\n",
      'client/src/a.ts': "el.className = 'truncate'; const createView = 1; // drop cast shadows\nc.create(table);\n",
      '.github/w.yml': '# drop table\nname: x\n',
      'server/schema.ts': 'create table t (a int)',
      'server/base.ts': "import pg from 'pg';",
      'client/test/t727.test.mjs': "import pg from 'pg'; q('drop table t')",
    })).toEqual([]);
  });

  it('server/base.ts ne garde aucun droit sur la structure', () => {
    expect(juger({ 'server/base.ts': "import pg from 'pg';\nq('alter table t add b int');" })).toMatchObject([{ fichier: 'server/base.ts', ligne: 2 }]);
  });

  it('le dépôt passe, et la garde y est branchée et réservée', () => {
    expect(inspecter(RACINE)).toEqual([]);
    const lire = f => readFileSync(path.join(RACINE, f), 'utf8');
    const documents = lire('.github/workflows/publication.yml').split('\n  documents:\n')[1].split('\n  publier:\n')[0];
    expect(documents).toMatch(/^ +- run: node client\/test\/garde-base\.mjs$/m);
    for (const f of ['/server/schema.ts', '/client/test/garde-base.mjs', '/client/test/garde-base.test.mjs', '/render.yaml', '/.github/workflows/', '/.github/CODEOWNERS'])
      expect(lire('.github/CODEOWNERS'), f).toMatch(new RegExp(`^${f.replaceAll('.', '\\.')} +@guillim$`, 'm'));
  });
});
