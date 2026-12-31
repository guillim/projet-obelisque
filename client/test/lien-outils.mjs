// T156, T161 : outils communs de lien.test.mjs (le serveur) et lien-page.test.mjs (la page), contre le vrai serveur construit depuis
// server/. Horloge avancée par horloge-serveur.mjs (SIGUSR2). Rien n'attend une durée : on attend un événement (T161).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { PROTO } from '@shared/proto';

export const SERVER = path.resolve(import.meta.dirname, '../../server');
// pris avant que lien-page.test.mjs ne remplace les minuteries par une horloge commandée
const minuterie = setTimeout;
export const sleep = ms => new Promise(r => minuterie(r, ms));
export const libre = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
// l'attente d'un événement : le délai, large, ne sert qu'à ne pas rester bloqué quand il n'arrive jamais
export const jusqua = async (f, ms = 20_000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(5)) if (f()) return true; return false; };
// le client de `ws` : celui de Node ne signale pas la fermeture d'une connexion refusée, ce que tous les navigateurs font
export const VraiWS = createRequire(SERVER + '/x.js')('ws');

/** Un banc : un dossier, un serveur construit (`nom` : un fichier par suite, elles tournent en même temps), et ce qu'il faut fermer. */
export function banc(nom) {
  const OUT = `${SERVER}/dist/${nom}.mjs`;
  let serveurs = [], phones = [];
  const b = {
    dir: '',
    /** `plugins` (T611) : greffons esbuild, pour construire le serveur avec un autre catalogue. */
    async construire(plugins = []) {
      b.dir = fs.mkdtempSync(path.join(os.tmpdir(), 't156-'));
      await build({ entryPoints: [SERVER + '/index.ts'], bundle: true, platform: 'node', format: 'esm', external: ['ws', 'pg'], outfile: OUT, logLevel: 'silent', plugins });
    },
    fermer() { for (const q of phones) q.ws.close(); for (const s of serveurs) s.p.kill('SIGKILL'); phones = []; serveurs = []; },
    ranger() { b.fermer(); fs.rmSync(b.dir, { recursive: true, force: true }); },
    // T223 (vu sur GitHub) : entre le port trouvé libre et l'écoute, un autre peut le prendre : un autre port est alors essayé
    async serveur(env = {}, port) {
      for (let essai = 1; ; essai++) {
        try { return await b.lancer(env, port ?? await libre()); }
        catch (e) { if (port !== undefined || essai >= 5 || !e.message.includes('EADDRINUSE')) throw e; }
      }
    },
    async lancer(env, port) {
      const saut = path.join(b.dir, 'saut-' + port);
      const s = { port, sorti: null, journal: '' };
      s.p = spawn('node', ['--import', path.resolve(import.meta.dirname, 'horloge-serveur.mjs'), OUT], { env: { ...process.env, RENDER: '', CLIENT_DIST: b.dir, PORT: String(port), HORLOGE_SAUT: saut, HORLOGE_TOURS: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
      serveurs.push(s);
      s.p.stderr.on('data', d => { s.journal += d; });
      s.p.on('exit', (code, sig) => { s.sorti = code ?? sig; });
      await new Promise((res, rej) => { s.p.stdout.on('data', d => { s.journal += d; if (String(d).includes('localhost')) res(); }); s.p.on('close', c => rej(new Error('serveur arrêté ' + c + s.journal))); });
      const ordre = async o => { fs.rmSync(saut + '.ok', { force: true }); fs.writeFileSync(saut, o); s.p.kill('SIGUSR2'); if (!await jusqua(() => fs.existsSync(saut + '.ok'))) throw new Error('horloge sans réponse'); };
      // au retour, l'horloge a avancé ET le serveur a fait un tour de ses minuteries (dont le balayage des muets)
      s.avance = ms => ordre(String(ms));
      // l'heure du serveur ne bouge plus que par `avance` : les cadences ne dépendent plus de la charge de la machine
      s.fige = () => ordre('fige');
      return s;
    },
    /** Un téléphone nu. */
    async phone(s, { origine, hello = { v: PROTO }, entetes = {} } = {}) {
      const ws = new VraiWS(`ws://127.0.0.1:${s.port}/ws`, { headers: { ...(origine ? { origin: origine } : {}), ...entetes } });
      const q = { ws, l: [], ferme: null, send: o => ws.send(typeof o === 'string' ? o : JSON.stringify(o)), a: t => q.l.find(m => m.t === t) };
      // Un aller-retour : au retour, le serveur a traité tout ce que ce téléphone a envoyé, et ce qu'il lui avait écrit est arrivé
      // (les trames gardent leur ordre). Rend aussi la main si la connexion est fermée.
      q.vu = () => new Promise(res => {
        if (ws.readyState !== 1) { if (ws.readyState === 3) res(); else ws.once('close', () => res()); return; }
        const fin = () => { ws.off('pong', fin); ws.off('close', fin); res(); };
        ws.on('pong', fin); ws.on('close', fin); ws.ping();
      });
      ws.onmessage = e => q.l.push(JSON.parse(String(e.data)));
      ws.onclose = e => { q.ferme = e.code; };
      q.ouvert = await new Promise(res => { ws.onopen = () => res(true); ws.onerror = () => res(false); });
      if (q.ouvert && hello) { q.send({ t: 'hello', name: 'Zoé', color: 0, ...hello }); await jusqua(() => q.a('welcome') || q.a('non')); }
      phones.push(q);
      return q;
    },
  };
  return b;
}
export const st = (x, y) => ({ t: 'st', m: 0, x, y, h: 0, steer: 0 });
