// T361 : `node test/lieu.mjs <nom> --images`. Ouvre le jeu une fois (rendu logiciel, `dist/`), pose le joueur à une douzaine de vues
// choisies d'après ce qu'on atteint dans le lieu, à la caméra de jeu, et en fait UNE planche (qa/lieu/<nom>.jpg). Une sonde : pas dans
// `--fast` ni dans `npm run check`. La dernière vue est la sortie vue de la place dans la nuit de fête (aucune zone n'y ouvre).
// T748 : `--net` rend à `deviceScaleFactor: 2` et garde aussi chaque vue (planche « noms cachés »).
// T1027 : entre deux photos rien n'est dessiné, le jeu tourne à l'horloge pressée et l'on attend ce qui arrive par le réseau (`voile.mjs`,
// docs/lieux/controle.md). `IMAGES=anciennes` : l'ancienne façon, tout dessiné, sans horloge ni attente.
// T1041 : la page s'ouvre dans une fenêtre de 104 × 48 (le départ dessine toute la place une dizaine de fois), agrandie le temps de chaque
// photo ; la finesse est imposée, sinon le jeu, mesuré lent, restait à 0,75 point par pixel et les vues étaient floues. Un échec dit où et quoi faire.
// T364 : `--court` ne garde que cinq vues, sans la nuit ; `--vue x,y,cap` remplace les vues par les siennes (planche <nom>-vues.jpg).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { lancer } from '../navigateur.mjs';
import { messageEchec } from './noms.mjs';
import { horloge, voile } from './voile.mjs';

/** Les vues : [nom, x, y, cap]. Chaque pose est la case atteinte la plus proche du point voulu (profondeur, travers). */
function vues(k) {
  const { G, g, cat, monde } = k, n = [cat.nx, cat.ny], cap = Math.atan2(n[1], n[0]), cases = [];
  for (let c = 0; c < G.n; c += 2) if (g[c] === 2) { const x = G.x(c), y = G.y(c); cases.push({ x, y, p: (x - cat.x) * n[0] + (y - cat.y) * n[1], t: (x - cat.x) * n[1] - (y - cat.y) * n[0] }); }
  const fond = cases.reduce((m, q) => Math.max(m, q.p), 0);
  const pres = (p, t) => cases.reduce((m, q) => (Math.hypot(q.p - p, q.t - t) < Math.hypot(m.p - p, m.t - t) ? q : m), cases[0]);
  const vue = (nom, q, h) => [nom, q.x, q.y, h];
  // le bord : la case la plus écartée de l'axe au tiers du lieu
  const tiers = cases.filter(q => Math.abs(q.p - fond / 3) < 2), bord = tiers.reduce((m, q) => (q.t > m.t ? q : m), tiers[0] ?? cases[0]);
  const vers = cap - Math.PI / 2;
  // sous les arbres : la case atteinte qui a le plus de troncs à 8 m
  const troncs = monde.statics.filter(s => /arbre/.test(s.tag ?? ''));
  let arbres = pres(fond / 2, 0), mieux = 0;
  for (let i = 0; i < cases.length; i += 211) { const q = cases[i]; if (q.p < 5) continue; const nb = troncs.reduce((t, s) => t + (Math.abs(s.x - q.x) < 8 && Math.abs(s.y - q.y) < 8), 0); if (nb > mieux) { mieux = nb; arbres = q; } }
  return [
    ['porte, de la place', cat.x - n[0] * 9, cat.y - n[1] * 9, cap],
    vue('porte, retour vers la place', pres(14, 0), cap + Math.PI),
    vue('axe, 15 %', pres(fond * 0.15, 0), cap), vue('axe, 50 %', pres(fond * 0.5, 0), cap),
    vue('fond', pres(fond * 0.92, 0), cap), vue('regard vers la place', pres(fond * 0.8, 0), cap + Math.PI),
    vue('face au bord', bord, vers), vue('le long du bord', bord, cap),
    vue('sous les arbres', arbres, cap), vue('travers, 65 %', pres(fond * 0.65, 0), cap + Math.PI / 2),
    vue('au loin, biais', pres(fond * 0.35, 0), cap - Math.PI / 4),
  ];
}

/** Vues de `--court`, prises dans celles de `vues`. */
const COURT = ['porte, de la place', 'axe, 15 %', 'axe, 50 %', 'fond', 'regard vers la place'];

/** La fenêtre d'une photo (l'iPhone tenu en paysage), et celle du reste du temps : soixante-six fois moins de points à dessiner. */
const FENETRE = { width: 844, height: 390 }, PETITE = { width: 104, height: 48 };
/** Délai d'une attente (s) : le départ prend 20 à 110 s sur une machine libre, plus de 180 s à quatre dessinateurs. */
const DELAI = 600;

/** T720b : `fermees` ([nom, x, y, cap en radians]) : vues prises avant d'ouvrir le dernier lieu de `chemin`, par sa porte `porte` si ce n'est pas celle du catalogue ;
 *  un quatrième champ d'une vue libre est son nom ; `seuls` : le catalogue
 *  d'essai, ces lieux-là en chaîne et aucun autre (le premier s'ouvre sans ses parents : bien plus vite au bout d'une longue chaîne). */
export async function planche(racine, k, { court = false, libres = [], net = false, chemin = [k.cat], horsJeu = false, fermees = [], porte = null, seuls = horsJeu ? [k.cat.nom] : null } = {}) {
  const { cat, G, g } = k, anciennes = process.env.IMAGES === 'anciennes', nuit = !court && !libres.length, dist = path.join(racine, 'dist'), qa = path.resolve(racine, '../qa/lieu'), t0 = Date.now();
  // toujours reconstruit : une planche d'un `dist/` d'avant ferait juger un autre lieu
  // T385 : un lieu hors du jeu s'ouvre seul, sans son parent, dans un catalogue d'essai écrit le temps de cette construction
  const index = path.resolve(racine, '../shared/lieux/index.ts'), livre = fs.readFileSync(index, 'utf8');
  if (seuls) fs.writeFileSync(index, `import type { ZoneCat } from '../zones';\n${seuls.map((n, i) => `import { lieu as l${i} } from './${n}';\n`).join('')}const garde = (z: ZoneCat, parent?: string): ZoneCat => ({ ...z, parent${seuls.length > 1 ? ', liens: undefined, carrefour: undefined' : ''} });\nexport const LIEUX: ZoneCat[] = [${seuls.map((n, i) => `garde(l${i}.zone${i ? `, '${seuls[i - 1]}'` : ''})`).join(', ')}];\n`);
  try { execFileSync('npx', ['vite', 'build'], { cwd: racine, stdio: 'ignore' }); } finally { if (seuls) fs.writeFileSync(index, livre); }
  fs.mkdirSync(qa, { recursive: true });
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x').pathname, f = u === '/' ? path.join(dist, 'index.html') : /^\/(tex|zones)\/[\w.-]+$/.test(u) ? path.join(dist, u) : null;
    if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain; charset=utf-8' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const b = await lancer({ logiciel: true }), erreurs = [], faites = [], fichiers = [], delai = DELAI * 1000, temps = {};
  let etape = 'construction', debut = t0, p = null;
  // la durée de chaque étape, affichée à la fin ; l'étape en cours est dite si la capture échoue
  const passerA = nom => { temps[etape] = (temps[etape] ?? 0) + Date.now() - debut; etape = nom; debut = Date.now(); };
  passerA('page');
  try {
    const points = net ? 2 : 1, contexte = () => b.newContext({ viewport: anciennes ? FENETRE : PETITE, deviceScaleFactor: points, hasTouch: true, isMobile: true });
    p = await (await contexte()).newPage();
    p.on('pageerror', e => erreurs.push(e.message));
    if (!anciennes) await p.addInitScript(horloge);
    // T1244 : un lieu sans rue ne s'ouvre pas à l'approche ; la partie reprend chez lui, comme en solo (`jeu/souvenir.ts`)
    if (cat.sansRue) await p.addInitScript(l => localStorage.setItem('obelisque.lieu', l), JSON.stringify({ v: 1, x: cat.x, y: cat.y, h: Math.atan2(cat.ny, cat.nx) }));
    // la boucle du jeu tourne (comme `zones.mjs`) : le chantier d'une zone avance d'image en image
    await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1&proches=0&hd=0#boucle`, { waitUntil: 'commit', timeout: delai });
    await p.waitForFunction(() => window.__game, null, { timeout: delai, polling: 500 });
    await p.evaluate(() => window.__game.garde(false));
    passerA('départ du jeu');
    await p.evaluate(() => document.getElementById('go').click());
    await p.waitForFunction(() => window.__game.started(), null, { timeout: delai, polling: 200 });
    // avant d'approcher un lieu : à 0,75 le jeu prendrait aussi les images réduites des petits téléphones
    const finesse = () => (anciennes ? null : p.evaluate(r => window.__game.finesse(r), points));
    await finesse();
    await p.evaluate(() => window.__game.npcCalm(true));
    if (!anciennes) await p.evaluate(voile);
    const avancer = nb => p.evaluate(nb => new Promise(fin => { let i = 0; const tour = () => (++i < nb ? requestAnimationFrame(tour) : fin()); requestAnimationFrame(tour); }), nb);
    const voir = v => (anciennes ? null : p.evaluate(v => { window.__voit = v; }, v)), presser = v => (anciennes ? null : p.evaluate(v => { window.__presse = v; }, v));
    // `nb` images de jeu, pressées et sans dessin
    const passer = async nb => { await presser(true); await avancer(nb); await presser(false); };
    // ce qui arrive par le réseau suit le vrai temps : on l'attend, au lieu de le photographier en route
    const enRoute = () => p.evaluate(() => window.__game.zones().zones.some(z => [z, ...(z.pres ?? [])].some(q => q.etat === 'charge' || q.etat === 'chantier')));
    const stable = async ou => {
      const dire = () => console.log(`  ATTENTION ${ou} : un voisin ou une devanture est encore en chargement, la vue peut en manquer`);
      for (let k = 0; k < 4; k++) {
        let vu = false;
        for (const fin = Date.now() + 60_000; await enRoute();) {
          vu = true;
          if (Date.now() > fin) return dire();
          await avancer(4);
        }
        if (!vu && k) return;
        await passer(vu ? 90 : 20);
      }
      if (await enRoute()) dire();
    };
    // `attendre` à faux : les vues `fermees` montrent le lieu avant son ouverture
    const poser = async (x, y, h, attendre = true) => {
      await p.evaluate(([x, y, h]) => window.__game.setWalker({ x, y, h, vx: 0, vy: 0 }, h), [x, y, h]);
      await passer(20);
      if (attendre && !anciennes) await stable(`pose (${x.toFixed(0)}, ${y.toFixed(0)})`);
    };
    const prendre = async nom => {
      // T1041 : les trois images d'avant (ombres, foule) se dessinent en petit ; en grand, une seule, celle de la photo, puis plus rien : la
      // capture en redessinait plusieurs, à 2 s pièce en rendu logiciel
      if (!anciennes) { await voir(true); await avancer(3); await voir(false); await p.setViewportSize(FENETRE); await avancer(2); }
      const { large, ...i } = await p.evaluate(() => {
        const g = window.__game, r = g.renderer; window.__voit = true; g.render(); window.__voit = false;
        return { appels: r.info.render.calls, triangles: r.info.render.triangles, large: r.domElement.width };
      });
      if (!anciennes && large < FENETRE.width * points) console.log(`  ATTENTION ${nom} : image de ${large} points de large au lieu de ${FENETRE.width * points}, floue`);
      const f = path.join(qa, `${cat.nom}-${String(faites.length + 1).padStart(2, '0')} ${nom.replace(/[^\p{L}\p{N}]+/gu, '-')} ${i.appels}dc ${Math.round(i.triangles / 1000)}k.jpg`);
      await p.screenshot({ path: f, type: 'jpeg', quality: net ? 92 : 80, timeout: delai }); fichiers.push(f); faites.push({ nom, ...i });
      if (!anciennes) await p.setViewportSize(PETITE);
    };
    // approcher chaque porte, de la place jusqu'au lieu (T383 : les zones qu'on traverse s'ouvrent d'abord), et l'attendre ouverte
    passerA('ouverture des lieux');
    const etats = () => p.evaluate(() => window.__game.zones());
    for (const c of chemin) {
      const dernier = c === chemin.at(-1), z = dernier && porte ? { ...c, ...porte, nom: c.nom } : c;
      if (dernier) for (const [nom, x, y, h] of fermees) { await poser(x, y, h, false); await prendre(nom); }
      await poser(z.x - z.nx * 20, z.y - z.ny * 20, Math.atan2(z.ny, z.nx));
      const prete = async () => (await etats()).zones.some(q => q.nom === z.nom && ['ouverte', 'dedans'].includes(q.etat));
      for (const fin = Date.now() + delai; Date.now() < fin && !await prete();) await avancer(4);
      if (!await prete()) throw new Error(`délai dépassé, la zone ${z.nom} ne s'est pas ouverte : ${JSON.stringify(await etats())}`);
      // la barrière d'une zone en chaîne finit de s'enfoncer
      if (z.parent) await passer(90);
    }
    await passer(20);
    passerA('vues');
    const L = libres.length ? libres.map(([x, y, deg, nom]) => [nom ?? `vue ${x} ${y} ${deg}`, x, y, deg * Math.PI / 180]) : vues(k).filter(([nom]) => !court || COURT.includes(nom));
    // une pose libre hors de ce qu'on atteint montre souvent l'intérieur d'un solide : le dire plutôt que de la faire juger
    for (const [x, y, , nom] of libres) if (!nom && g[G.c(x, y)] !== 2) console.log(`  ATTENTION vue (${x}, ${y}) : hors de ce qu'on atteint en marchant`);
    for (const [nom, x, y, h] of L) { await poser(x, y, h); await prendre(nom); }
    if (nuit) {
      // la nuit de fête, sur une page neuve au temps tenu à la main (comme `nuit.mjs`), devant la sortie
      passerA('vue de nuit');
      await p.close();
      p = await (await contexte()).newPage(); p.on('pageerror', e => erreurs.push(e.message));
      await p.goto(`http://127.0.0.1:${srv.address().port}/?proches=0&hd=0#test`, { waitUntil: 'commit', timeout: delai });
      await p.waitForFunction(() => window.__game, null, { timeout: delai, polling: 500 });
      const tenu = nb => p.evaluate(nb => { const g = window.__game; for (let i = 0; i < nb; i++) { g.clock(window.__t = (window.__t ?? 1e6) + 1000 / 60); g.step(1); } g.render(); }, nb);
      await p.evaluate(() => { const g = window.__game; g.garde(false); g.npcCalm(true); g.prechauffer(); });
      await finesse();
      await p.waitForFunction(() => window.__game.preparerNuit(50), null, { timeout: delai, polling: 50 });
      await p.evaluate(([x, y, h]) => { const g = window.__game; g.basculerNuit(true); g.setWalker({ x, y, h, vx: 0, vy: 0 }, h); }, [cat.x - cat.nx * 12, cat.y - cat.ny * 12, Math.atan2(cat.ny, cat.nx)]);
      await tenu(30); await prendre('nuit de fête, la sortie');
    }
    passerA('planche');
  } catch (e) {
    const page = await Promise.race([p?.evaluate(() => JSON.stringify(window.__game?.chargement?.() ?? null)), new Promise(ok => setTimeout(ok, 5000))]).catch(() => '');
    throw new Error(messageEchec({ etape, secondes: Math.round((Date.now() - debut) / 1000), raison: String(e.message ?? e), page: (page ?? '').slice(0, 300), erreurs, prises: fichiers }));
  } finally { await b.close(); srv.close(); }
  execFileSync('node', ['test/sheet.mjs', ...fichiers.map(f => path.relative(racine, f)), '--cols', '3', '--width', '1800'], { cwd: racine, encoding: 'utf8' });
  const feuilles = path.resolve(racine, '../qa/.sheets'), derniere = fs.readdirSync(feuilles).map(f => path.join(feuilles, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  const fichier = path.join(qa, `${cat.nom}${libres.length ? '-vues' : court ? '-court' : ''}.jpg`); fs.renameSync(derniere, fichier);
  // T748, `net` : les vues restent, une à une (la planche d'ensemble les réduit à 900 px au plus)
  const nettes = net ? fichiers.map((f, i) => { const g = path.join(qa, `${cat.nom}-net-${String(i + 1).padStart(2, '0')}.jpg`); fs.renameSync(f, g); return g; }) : [];
  if (!net) for (const f of fichiers) fs.rmSync(f);
  passerA('');
  return { fichier, nettes, vues: faites, erreurs, temps: Object.fromEntries(Object.entries(temps).map(([n, ms]) => [n, Math.round(ms / 1000)])), secondes: Math.round((Date.now() - t0) / 1000) };
}
