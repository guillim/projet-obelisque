// HTTP du serveur (T156) : `/health` pour Render ; le leaderboard (leaderboard.ts, T706) ; en local, la page construite (CLIENT_DIST) ; en ligne, aucune page.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { PAGE_URL, PROTO } from '../shared/proto';

const DIST = process.env.CLIENT_DIST ?? path.resolve(process.cwd(), '../client/dist');
const THREE_DIR = process.env.THREE_DIR ?? '';
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };

export const serveurHttp = (routes: (req: http.IncomingMessage, res: http.ServerResponse) => boolean) => http.createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0];
  if (url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, proto: PROTO }));
    return;
  }
  if (routes(req, res)) return;
  const renvoi = () => { res.writeHead(302, { location: PAGE_URL }); res.end(); };
  // Sur Render (variable RENDER), aucune page : un jeu de 9 Mo servi d'ici mangerait les 5 Go du mois
  if (process.env.RENDER) { if (url === '/') renvoi(); else { res.writeHead(404); res.end(); } return; }
  // Three.js servi depuis le paquet npm installé sur le serveur (variante légère du client).
  if (THREE_DIR && /^\/vendor\/three\/(build|examples\/jsm)\/[\w./-]+\.js$/.test(url) && !url.includes('..')) {
    fs.readFile(path.join(THREE_DIR, url.slice('/vendor/three/'.length)), (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'public, max-age=31536000, immutable' }); res.end(data);
    });
    return;
  }
  const file = path.join(DIST, path.normalize(url === '/' ? '/index.html' : url));
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err && url === '/') { renvoi(); return; }
    if (err) { res.writeHead(404); res.end('Introuvable'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  });
});
