// T1040 : la page de l'aperçu gardée ouverte entre deux passages. Lancé par ../apercu.mjs, un par version du code du jeu, pour tous les arbres de travail
// de la machine : node serveur.mjs <fichier d'état>. N'écoute que cette machine, demande le jeton du fichier d'état, s'arrête seul sans demande.
import crypto from 'node:crypto'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { lancer } from '../navigateur.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url)), etat = process.argv[2], ATTENTE = +(process.env.APERCU_ATTENTE || 1200) * 1000, jeton = crypto.randomBytes(16).toString('hex'), D = 170000;
const js = (await build({ entryPoints: [path.join(ICI, 'page.ts')], bundle: true, write: false, format: 'esm', target: 'es2022', alias: { '@shared': path.resolve(ICI, '../../../shared') }, define: { __BUILD__: '"apercu"', 'import.meta.env.DEV': 'false' }, logLevel: 'error' })).outputFiles[0].text;
const b = await lancer({ logiciel: true }), ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 }), pages = new Map(), lu = new Map();
const empreinte = f => { const s = fs.statSync(f), k = `${f} ${s.size} ${s.mtimeMs}`; if (!lu.has(k)) lu.set(k, crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex')); return lu.get(k); };

/** Une page par lieu, les deux derniers seulement (environ 1 Go chacune en rendu logiciel). */
async function page(lieu, base) {
  let q = pages.get(lieu); pages.delete(lieu);
  if (!q) {
    for (const [k, v] of [...pages].slice(0, Math.max(0, pages.size - 1))) { pages.delete(k); await v.p.close(); }
    const p = await ctx.newPage(), erreurs = []; q = { p, erreurs, sha: '' }; p.setDefaultTimeout(D); p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => m.type() === 'error' && erreurs.push(m.text().slice(0, 300)));
    await p.route('http://apercu/**', r => r.fulfill(r.request().url().endsWith('.js') ? { contentType: 'text/javascript', body: js } : { contentType: 'text/html; charset=utf-8', body: '<!doctype html><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas id=gl></canvas><script type=module src=/a.js></script>' }));
    await p.goto('http://apercu/'); await p.waitForFunction(() => window.__apercu, null, { timeout: D });
  }
  const sha = empreinte(base); if (q.sha !== sha) { q.sha = ''; q.manque = await q.p.evaluate(([t, n]) => window.__apercu.lieu(t, n), [fs.readFileSync(base, 'utf8'), lieu]); q.sha = sha; q.fait = ''; }
  pages.set(lieu, q); return q;
}
const MIME = { '.png': 'image/png', '.webp': 'image/webp' }, url = f => `data:${MIME[path.extname(f).toLowerCase()] ?? 'image/jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
/** Une ligne par pose, des colonnes titrées de même hauteur. */
async function planche({ colonnes, lignes, sortie }) {
  const p = await ctx.newPage();
  try {
    await p.setContent(`<!doctype html><meta charset=utf-8><style>body{margin:0;background:#222;color:#fff;font:14px sans-serif}table{border-spacing:4px}td{text-align:center}img{height:390px;max-width:844px;object-fit:contain;display:block;margin:auto}</style><table id=t><tr>${colonnes.map(c => `<td>${c}`).join('')}</tr>${lignes.map(l => `<tr>${l.map(f => `<td>${f ? `<img src="${url(f)}">` : ''}`).join('')}</tr>`).join('')}</table>`);
    await p.waitForFunction(() => [...document.images].every(i => i.complete)); if (await p.evaluate(() => [...document.images].some(i => !i.naturalWidth))) throw new Error('une image de la planche ne se lit pas');
    await p.locator('#t').screenshot({ path: sortie, type: 'jpeg', quality: 90 });
  } finally { await p.close(); }
}
async function faire(o) {
  if (o.planche) { await planche(o.planche); return {}; }
  const q = await page(o.lieu, o.base), images = [], greffe = o.greffe ? empreinte(o.greffe) + JSON.stringify([o.boites, o.ouvrir]) : 'bâti'; q.erreurs.length = 0;
  if (q.fait !== greffe) { q.fait = ''; q.plus = await q.p.evaluate(([t, b, m]) => window.__apercu.greffer(t, b, m), [o.greffe ? fs.readFileSync(o.greffe, 'utf8') : null, o.boites, o.ouvrir]); q.fait = greffe; }
  for (const [i, [x, y, h]] of o.vues.entries()) { await q.p.evaluate(([x, y, h]) => { window.__apercu.vue(x, y, h * Math.PI / 180); }, [x, y, h]); const f = `${o.sortie}-${i + 1}.jpg`; await q.p.screenshot({ path: f, type: 'jpeg', quality: 92 }); images.push(f); }
  return { images, manque: [...new Set([...q.manque, ...q.plus])], erreurs: [...new Set(q.erreurs)] };
}
let file = Promise.resolve(), minuterie;
const fermer = async () => { try { if (JSON.parse(fs.readFileSync(etat, 'utf8')).pid === process.pid) fs.unlinkSync(etat); } catch { /* déjà ôté */ } await b.close(); process.exit(0); };
const veiller = () => { clearTimeout(minuterie); minuterie = setTimeout(fermer, ATTENTE); };
const s = http.createServer((q, r) => {
  if (q.headers['x-jeton'] !== jeton) { r.writeHead(403); r.end(); return; }
  if (q.method === 'DELETE') { r.end('{}'); file = file.then(fermer); return; }
  let c = ''; q.setEncoding('utf8').on('data', t => { c += t; }).on('end', () => { clearTimeout(minuterie); file = file.then(async () => {
    let R; try { R = await faire(JSON.parse(c)); } catch (e) { R = { faute: e.message.split('\n')[0] }; const l = c && JSON.parse(c).lieu, v = l && pages.get(l); if (v) { pages.delete(l); await v.p.close().catch(() => {}); } }
    r.end(JSON.stringify(R)); veiller(); }); });
});
b.on('disconnected', () => process.exit(1)); for (const k of ['SIGTERM', 'SIGINT']) process.on(k, fermer);
s.listen(0, '127.0.0.1', () => { fs.writeFileSync(etat + '.n', JSON.stringify({ port: s.address().port, pid: process.pid, jeton }), { mode: 0o600 }); fs.renameSync(etat + '.n', etat); veiller(); });
