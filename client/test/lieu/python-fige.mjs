// T971 : les essais d'un numéro lancent son dessin en Python, mais la machine de GitHub n'a ni numpy ni Pillow. Là où ils manquent, l'essai relit la
// sortie figée du même code dans `python-fige.json` : rien n'est sauté. Une sortie figée tient au code qui l'a faite et au fichier du numéro ; si l'un des
// deux a changé, l'essai tombe partout et donne la commande qui la refait (là où numpy est) : `FIGER=1 npx vitest run t971-numeros`.
import { spawnSync as lancer } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const FIGE = path.resolve(import.meta.dirname, 'python-fige.json'), NUMEROS = path.resolve(import.meta.dirname, '../../../tools/lieux/commun/numeros');
const SONDE = 'import numpy, PIL', vivant = lancer('python3', ['-c', SONDE]).status === 0, refaire = !!process.env.FIGER;
if (refaire && !vivant) throw new Error('FIGER : il faut python3, numpy et Pillow');
const fige = refaire ? {} : JSON.parse(fs.readFileSync(FIGE, 'utf8'));
const sha = t => createHash('sha256').update(t).digest('hex').slice(0, 16), empreinte = f => sha(fs.readFileSync(path.join(NUMEROS, f)));

/** Les fichiers de numéro que lit ce code : nommés, ou trouvés par les devantures (clefs de `FACADES`) qu'il demande. */
function fichiers(code) {
  const tous = fs.readdirSync(NUMEROS).filter(f => f.endsWith('.py') && f !== '__init__.py'), nommes = tous.filter(f => new RegExp(`\\b${f.slice(0, -3)}\\b`).test(code));
  if (nommes.length) return nommes;
  const clefs = [...code.matchAll(/'([\w-]+)'/g)].map(m => m[1]);
  const r = tous.filter(f => { const l = fs.readFileSync(path.join(NUMEROS, f), 'utf8').split('\n').find(q => q.startsWith('FACADES')) ?? ''; return clefs.some(c => l.includes(`'${c}':`)); });
  if (!r.length) throw new Error('python-fige : aucun fichier de numéro dans ce code');
  return r;
}

/** Comme `spawnSync('python3', ['-c', code, ...])` de Node, sortie en texte. */
export function spawnSync(cmd, args, options) {
  const code = args[1]; if (code === SONDE) return { status: 0 };
  const cle = sha(code), r = vivant ? lancer(cmd, args, options) : null;
  if (refaire) {
    fige[cle] = { sources: Object.fromEntries(fichiers(code).map(f => [f, empreinte(f)])), status: r.status, stdout: r.stdout, stderr: r.stderr };
    fs.writeFileSync(FIGE, `${JSON.stringify(fige, null, 1)}\n`);
  }
  const f = fige[cle], change = f && Object.keys(f.sources).filter(q => empreinte(q) !== f.sources[q]);
  if (!f || change.length) throw new Error(`sortie figée à refaire (${f ? change.join(', ') : 'code de l\'essai changé'}) : FIGER=1 npx vitest run t971-numeros`);
  return r ?? f;
}
export function execFileSync(cmd, args, options) {
  const r = spawnSync(cmd, args, options); if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout;
}
