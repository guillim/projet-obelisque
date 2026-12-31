// Captures du jeu pour docs/marketing/ (T150). Vraies images du jeu : page construite de la branche courante, servie en http avec ses
// deux paquets (photos, personnes), finesse la plus haute, caméra du jeu derrière le joueur, interface comprise. Aucune retouche :
// l'image rendue en 1920×1080 est seulement réduite à 1280×720 et compressée en JPEG sous 200 Ko.
// Usage, depuis client/ après `npx vite build` :  node ../docs/marketing/source/captures.mjs [--out=<dossier>] [--only=a,b] [--essai]
// Une vue qui porte `cam`, ou dont la pose la renvoie, est prise à la caméra libre, sans l'interface (image de partage, T1261) ; `taille` change ses dimensions, `credit`
// écrit la mention du plan, `sortie` son fichier. Marquée `seule`, elle n'est refaite que nommée : --only=partage.
// Marquée `gardee` (les six de la Concorde, que le propriétaire garde), elle n'est refaite que nommée, ou vers un autre dossier (--out, --essai).
// --essai : images en 640×360 pour régler une vue ; sans --out elles vont dans un dossier temporaire, jamais sur les captures suivies.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = n => { const a = process.argv.find(s => s.startsWith(`--${n}`)); return a ? (a.split('=')[1] ?? '1') : null; };
const DIST = path.resolve('dist'), ESSAI = !!arg('essai'), SUIVIES = path.resolve('../docs/marketing/captures'), OUT = path.resolve(arg('out') ?? (ESSAI ? path.join(os.tmpdir(), 'obelisque-captures-essai') : SUIVIES)), SEULES = arg('only')?.split(',');
const { lancer } = await import(pathToFileURL(path.resolve('test/navigateur.mjs')).href), { horloge, voile } = await import(pathToFileURL(path.resolve('test/lieu/voile.mjs')).href);
fs.mkdirSync(OUT, { recursive: true });
console.log('sortie :', OUT);

// la page pose un cookie et tex/ le demande, comme l'hébergement réel (docs/domaines/livraison.md)
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(DIST, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(DIST, u) : null;
  if (u.startsWith('/tex/') && !String(q.headers.cookie || '').includes('sid=1')) { r.writeHead(403); r.end(); return; }
  if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8', 'Set-Cookie': 'sid=1; HttpOnly; Path=/', 'Content-Length': fs.statSync(f).size });
  fs.createReadStream(f).pipe(r);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));

const b = await lancer();
const VUE = { width: 960, height: 540 };
const ctx = await b.newContext({ viewport: VUE, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errs = [];
const VUES = (await import(pathToFileURL(path.resolve(arg('vues') ?? '../docs/marketing/source/vues.mjs')).href)).default;
const voulues = Object.entries(VUES).filter(([nom, v]) => (SEULES ? SEULES.includes(nom) : !v.seule && !(v.gardee && OUT === SUIVIES)));

// Les outils des poses, dans la page. Chaque pas avance l'horloge du jeu de 1/60 s ; une seule image est dessinée, à la fin.
const outils = () => {
  const g = window.__game;
  window.__tick = n => { for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); g.step(1); } return g.render(); };
  // caméra du jeu derrière le joueur à pied, posé en (x, y), tourné vers h
  window.__pied = (x, y, h, pas = 30) => { g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); window.__tick(pas); };
  // au volant de la voiture i, lancée à v m/s
  window.__volant = async (i, x, y, h, v, pas = 20) => {
    if (g.driving() >= 0 && g.driving() !== i) await window.__apied();
    if (g.driving() !== i) { g.setCar(i, { x, y, h, vx: 0, vy: 0, vf: 0, steer: 0 }); g.setWalker({ x: x + 2.3 * Math.sin(h), y: y - 2.3 * Math.cos(h), vx: 0, vy: 0 }); window.__tick(2); g.enter(); await new Promise(r => setTimeout(r, 200)); window.__tick(2); }
    g.setCar(i, { x, y, h, vx: v * Math.cos(h), vy: v * Math.sin(h), vf: v, steer: 0 }); g.keys.clear?.(); window.__tick(pas);
    return g.driving();
  };
  window.__apied = async () => { if (g.driving() >= 0) { const i = g.driving(); g.setCar(i, { vx: 0, vy: 0, vf: 0 }); window.__tick(1); g.exit(); await new Promise(r => setTimeout(r, 200)); window.__tick(60); } };
};
const ouvrir = async adresse => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.setDefaultTimeout(240000); await p.goto(`http://127.0.0.1:${srv.address().port}/${adresse}`); await p.waitForFunction(() => window.__game); return p; };
// les deux paquets posés, sinon on photographierait le jeu sans eux sans le savoir
const paquetsPoses = () => { const g = window.__game, h = g.hd.etat(), q = g.proches.etat(); return h.poses.length === (g.hd.n ?? 2) && q.etat === 'actif' && q.modeles.length >= 8; };

// La place et le festival : page « #test », sans boucle, tout se fait par pas.
const pageDeLaPlace = async () => {
  const p = await ouvrir('?hd=1#test');
  await p.evaluate(() => Promise.all([window.__game.world?.ready, window.__game.people?.ready]));
  await p.waitForFunction(paquetsPoses);
  await p.evaluate(outils);
  await p.evaluate(() => { const g = window.__game; g.garde(false); g.finesse(2); g.render(); g.prechauffer?.(); window.__t = 1e6; window.__tick(900); });
  return p;
};

// Un autre lieu (T1262) : la partie reprend là où l'on s'était arrêté, donc au point `lieu` [x, y, cap], ses rues ouvertes. Les rues se bâtissent
// d'image en image : la boucle tourne dans une petite fenêtre, sans dessiner et à l'horloge pressée (client/test/lieu/voile.mjs), puis elle est
// arrêtée (`__fige`) et la pose se prend par pas, comme sur la place.
const pageDuLieu = async ([x, y, h]) => {
  const p = await ctx.newPage(); await p.setViewportSize({ width: 104, height: 58 });
  await p.addInitScript(horloge);
  await p.addInitScript(l => {
    localStorage.setItem('obelisque.lieu', l);
    const raf = window.requestAnimationFrame;
    window.__images = [];
    window.requestAnimationFrame = f => (window.__fige ? window.__images.push(f) : raf(f));
  }, JSON.stringify({ v: 1, x, y, h }));
  p.on('pageerror', e => errs.push(String(e))); p.setDefaultTimeout(400000);
  await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1#boucle`, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__game, null, { polling: 500 });
  await p.evaluate(voile); await p.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); });
  await p.waitForFunction(() => window.__game.started(), null, { polling: 200 });
  await p.evaluate(() => window.__game.finesse(2));
  await p.waitForFunction(paquetsPoses, null, { polling: 500 });
  const avancer = n => p.evaluate(n => new Promise(fin => { let i = 0; window.__presse = true; const tour = () => { if (++i < n) requestAnimationFrame(tour); else { window.__presse = false; fin(); } }; requestAnimationFrame(tour); }), n);
  const enRoute = () => p.evaluate(() => window.__game.zones().zones.some(z => [z, ...(z.pres ?? [])].some(q => q.etat === 'charge' || q.etat === 'chantier')));
  let calme = 0; for (const fin = Date.now() + 120000; calme < 3 && Date.now() < fin;) { await avancer(30); calme = await enRoute() ? 0 : calme + 1; }
  console.log('lieux ouverts :', await p.evaluate(() => window.__game.zones().zones.filter(z => z.etat === 'ouverte' || z.etat === 'dedans').map(z => z.nom).join(', ')), calme < 3 ? '(CHARGEMENT INACHEVÉ)' : '');
  await p.evaluate(() => { window.__fige = true; }); await p.setViewportSize({ width: 960, height: 540 });
  await p.evaluate(outils);
  // ici un pas est une image entière de la boucle du jeu (non dessinée), pas un simple `step` : c'est l'image, et non le pas, qui retire de la vue
  // la ville lointaine quand un lieu voisin s'ouvre ou se ferme. Sans elle, le Louvre simplifié vu de la place recouvrait le vrai (T1262)
  await p.evaluate(() => {
    const g = window.__game;
    window.__tick = n => { window.__voit = false; for (let i = 0; i < n; i++) { window.__t += 1000 / 60; g.clock(window.__t); for (const f of window.__images.splice(0)) f(window.__t); } window.__voit = true; return g.render(); };
    window.__voit = true; window.__t = performance.now(); window.dispatchEvent(new Event('resize'));
  });
  return p;
};

// Passe la porte secrète (cabine) et attend la fin du passage, dans un sens ou dans l'autre
const passer = async p => {
  await p.evaluate(async () => { const g = window.__game; await window.__apied(); const c = g.cabines[g.secrete], q = g.devantPorte(c, 0.66); g.setWalker({ x: q.x, y: q.y, vx: 0, vy: 0, h: c.h + Math.PI }, c.h + Math.PI); window.__tick(4); g.enter(); });
  for (let i = 0; i < 400; i++) if (!await p.evaluate(() => { window.__tick(6); return window.__game.passage().e; })) break;
  return p.evaluate(() => window.__game.passage().monde);
};

// la mention du plan (OpenStreetMap), dans un coin que la coupe carrée peut perdre sans perdre le sujet
const CREDIT = '<span style="position:absolute;right:14px;bottom:9px;font:500 15px -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#f4e7cc;text-shadow:0 0 3px #000,0 1px 4px #000">© OpenStreetMap contributors</span>';
let place = null, lieu = null, ici = '';
for (const [nom, vue] of voulues) {
  // des vues qui se suivent dans le même lieu partagent sa page
  const cle = JSON.stringify(vue.lieu ?? 0);
  if (vue.lieu && cle !== ici) { await lieu?.close(); lieu = await pageDuLieu(vue.lieu); ici = cle; }
  const p = vue.lieu ? lieu : (place ??= await pageDeLaPlace());
  if (vue.monde) { const m = await p.evaluate(() => window.__game.passage().monde); if (m !== vue.monde) console.log('passage →', await passer(p)); }
  const info = await p.evaluate(vue.pose);
  const [l, h] = vue.taille ?? [1280, 720], ech = ESSAI ? 2 : 1;
  await p.setViewportSize(vue.taille ? { width: l, height: h } : VUE);
  // la page a pris sa nouvelle taille : une image après l'événement
  await p.waitForFunction(([a, b]) => Math.abs(window.__game.camera.aspect - a / b) < 0.01, vue.taille ?? [VUE.width, VUE.height], { polling: 100 });
  await p.addStyleTag({ content: 'body.sans-interface > *:not(#gl){visibility:hidden!important}' });
  await p.evaluate(cam => { document.body.classList.toggle('sans-interface', !!cam); window.__game.render(); if (cam) window.__game.shot(...cam); }, vue.cam ?? info?.cam ?? null);
  const brut = await p.screenshot({ type: 'png' });
  // réduction à la taille voulue dans une page à part, puis JPEG à la meilleure qualité qui tient sous 200 Ko
  const q2 = await ctx.newPage(); await q2.setViewportSize({ width: l / ech, height: h / ech });
  await q2.setContent(`<meta name="viewport" content="width=device-width"><body style="margin:0"><img style="width:100vw;height:100vh;display:block" src="data:image/png;base64,${brut.toString('base64')}">${vue.credit ? CREDIT : ''}`);
  await q2.evaluate(() => document.images[0].decode());
  let buf, q = 90; do { buf = await q2.screenshot({ type: 'jpeg', quality: q, scale: 'css' }); q -= 4; } while (buf.length > 200000 && q > 50);
  await q2.close();
  fs.writeFileSync(vue.sortie && !arg('out') && !ESSAI ? path.resolve(vue.sortie) : path.join(OUT, `${nom}.jpg`), buf);
  console.log(nom, `${Math.round(buf.length / 1024)} Ko q${q + 4}`, info === undefined ? '' : JSON.stringify(info));
}
if (errs.length) console.log('ERREURS DE PAGE :', errs.slice(0, 5).join(' | '));
await b.close(); srv.close();
process.exit(errs.length ? 1 : 0);
