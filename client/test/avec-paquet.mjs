// T74 : préchargement (`node --import ./test/avec-paquet.mjs test/x.mjs`, ou `npm run check -- --paquet`) qui fait jouer un
// script d'actions avec les personnes du paquet, sans le modifier. Les scripts ouvrent la page en fichier (ou sur le serveur
// de multi), où le paquet n'est pas demandé : ici le dossier construit est servi en http, `?hd=1` charge les deux paquets tout
// de suite (mode #test), et `goto` ne rend la main qu'une fois tous les modèles du manifeste posés sur tout le monde, joueur compris.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
let dossier = '';
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = path.join(dossier, path.normalize(u));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end('absent'); return; }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8', 'Content-Length': fs.statSync(f).size });
  fs.createReadStream(f).pipe(r);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
// le serveur ne retient pas le script : il s'arrête quand le script a fini
srv.unref();

// T303 : le nombre de modèles est celui du manifeste le plus récent du dossier servi (5 jusqu'au paquet p2, 8 avec p3)
const nModeles = () => { const d = path.join(dossier, 'tex'), m = fs.readdirSync(d).filter(f => /^p\d+-manifeste\.txt$/.test(f)).sort((x, y) => parseInt(x.slice(1), 10) - parseInt(y.slice(1), 10)).pop(); return JSON.parse(fs.readFileSync(path.join(d, m), 'utf8')).modeles.length; };

function adresse(url) {
  const u = new URL(url);
  if (!u.hash.startsWith('#test')) return null;
  u.searchParams.set('hd', '1');
  if (u.protocol !== 'file:') return u.href;
  const f = fileURLToPath(u); dossier = path.dirname(f);
  return `http://127.0.0.1:${srv.address().port}/${path.basename(f)}${u.search}${u.hash}`;
}
function page(p) {
  const goto = p.goto.bind(p);
  p.goto = async (url, o) => {
    const vers = adresse(url);
    const r = await goto(vers ?? url, o);
    if (!vers) return r;
    const nm = nModeles();
    await p.waitForFunction(n => { const e = window.__game?.proches.etat(); return e && (e.etat === 'ignore' || e.raison !== '' || e.modeles.length === n); }, nm, { timeout: 180000 });
    const e = await p.evaluate(() => window.__game.proches.etat());
    // un paquet qui manque ferait passer le script avec les personnes d'aujourd'hui sans le dire
    if (e.modeles.length !== nm) throw new Error(`avec-paquet : paquet absent (${e.etat} ${e.raison})`);
    console.log(`avec-paquet : ${e.modeles.join(' ')}`);
    return r;
  };
  return p;
}
const lancer = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const b = await lancer(...a), contexte = b.newContext.bind(b), nouvelle = b.newPage.bind(b);
  b.newContext = async (...c) => { const x = await contexte(...c), n = x.newPage.bind(x); x.newPage = async () => page(await n()); return x; };
  b.newPage = async (...c) => page(await nouvelle(...c));
  return b;
};
