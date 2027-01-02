// Page d'essai du match (T1464) : `npm run essai` (ou `npm run essai -- <dossier>`) construit la page, range à côté d'elle les seuls
// paquets que le match demande (essai/paquets.txt, relevés sur les requêtes), les notices de licence et les têtes détaillées, puis
// écrit fichiers.tsv à côté du dossier (chemin servi, octets). Les têtes viennent de client/public/match/ (ranger.py), jamais de Git.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembler } from './assembler.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url)), client = path.dirname(ici);
execFileSync('npx', ['vite', 'build', '--config', 'essai/vite.config.ts'], { cwd: client, stdio: 'inherit' });
const sortie = path.resolve(process.argv[2] ?? path.join(ici, 'dist'));
const lignes = assembler({ page: path.join(ici, 'dist', 'index.html'), publics: path.join(client, 'public'), liste: path.join(ici, 'paquets.txt'), sortie });
const total = lignes.reduce((s, [, o]) => s + o, 0);
console.log(`${lignes.length} fichiers, ${total} octets : ${sortie}`);
