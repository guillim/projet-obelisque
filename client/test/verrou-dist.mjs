// B132 : un seul bâtiment du serveur par arbre (server/dist). mutants-monde.mjs y reconstruit un serveur au code cassé : il le
// réserve, et refuse si un essai s'en sert ; les essais (surveiller de port.mjs, relais.test.mjs) refusent tant qu'il est réservé.
// Des fichiers au nom du processus ; celui d'un processus mort ne compte pas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../server/dist');
const RESERVE = '.reserve', USAGE = '.usage-';

const vivant = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const lire = f => { try { return +fs.readFileSync(f, 'utf8'); } catch { return 0; } };
const ecrire = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, String(process.pid), o); };
// processus vivant qui a réservé `dist`, ou 0 ; la réservation d'un processus mort est retirée
function reservant(dist) {
  const f = path.join(dist, RESERVE), pid = lire(f);
  if (pid && vivant(pid)) return pid;
  if (pid) fs.rmSync(f, { force: true });
  return 0;
}

/** Déclare que ce processus se sert de `dist` ; rend la fonction qui s'en retire (appelée aussi à la sortie). */
export function utiliser(dist = DIST) {
  const f = path.join(dist, USAGE + process.pid), rendre = () => fs.rmSync(f, { force: true });
  ecrire(f);
  const r = reservant(dist);
  // les essais que lance celui qui a réservé passent : il leur donne son numéro dans SERVEUR_RESERVE
  if (r && r !== +process.env.SERVEUR_RESERVE) { rendre(); throw new Error(`${dist} est réservé par mutants-monde.mjs (processus ${r}), qui y construit un serveur au code cassé : attendre sa fin`); }
  process.once('exit', rendre);
  return rendre;
}

/** Réserve `dist` pour soi seul ; lève si un autre l'a réservé ou s'en sert. Rend la fonction qui le rend. */
export function reserver(dist = DIST) {
  const f = path.join(dist, RESERVE), deja = reservant(dist);
  if (deja) throw new Error(`${dist} est déjà réservé (processus ${deja})`);
  ecrire(f, { flag: 'wx' });
  const rendre = () => fs.rmSync(f, { force: true });
  const autres = fs.readdirSync(dist).filter(n => n.startsWith(USAGE)).map(n => +n.slice(USAGE.length)).filter(pid => pid !== process.pid && (vivant(pid) || (fs.rmSync(path.join(dist, USAGE + pid), { force: true }), false)));
  if (autres.length) { rendre(); throw new Error(`${dist} sert à un essai en cours (multi, relais…, processus ${autres.join(', ')}) : attendre sa fin`); }
  process.once('exit', rendre);
  return rendre;
}
