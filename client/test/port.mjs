// Port d'un serveur de test (B155) : refuser de tourner si quelqu'un écoute déjà dessus, au lieu de rejoindre le serveur d'un autre.
import net from 'node:net';
import { utiliser } from './verrou-dist.mjs';

// B206 : le port d'un essai qui lance son serveur. Sa variable l'emporte ; sinon il suit MULTI_PORT, pour que deux contrôles
// tournent à la fois sur la machine ; sinon le défaut. Les décalages sont loin de ceux de check.mjs (+100 à +300).
export const DECALAGES = { PERSONNES_PORT: 10000, AUSOL_PORT: 11000, EPAVE_PORT: 12000, CASSE_PORT: 13000 };
export function portEssai(variable, defaut, env = process.env) {
  return +(env[variable] || (env.MULTI_PORT ? +env.MULTI_PORT + DECALAGES[variable] : defaut));
}

const repond = (port, host) => new Promise(ok => {
  const s = net.connect({ port, host }), fin = v => { s.destroy(); ok(v); };
  s.once('connect', () => fin(true)); s.once('error', () => fin(false)); s.setTimeout(1000, () => fin(true));
});

export async function portLibre(port) {
  if (await repond(port, '127.0.0.1') || await repond(port, '::1')) {
    throw new Error(`port ${port} déjà pris : un autre serveur écoute, rien n'est lancé (choisir un autre port)`);
  }
}

// serveur lancé par le test : s'il s'arrête sans avoir été tué par le test, le test s'arrête aussi
export function surveiller(srv) {
  // server/dist réservé par mutants-monde.mjs : le serveur qu'on vient de lancer n'est pas le bon
  try { utiliser(); } catch (e) { srv.kill(); throw e; }
  srv.once('exit', code => { if (!srv.killed) { console.log(`ÉCHEC le serveur du test s'est arrêté seul (code ${code})`); process.exit(1); } });
  // un test qui plante ne laisse pas son serveur derrière lui (il tiendrait le port)
  process.once('exit', () => srv.kill());
  return srv;
}
