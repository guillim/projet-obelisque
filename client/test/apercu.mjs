// T1040 : l'aperçu d'une devanture sans bâtir son lieu (docs/lieux/devantures.md, « L'aperçu »).
//   npm run apercu -- <lieu> <fichier de numéro> [--vue x,y,cap]… [--sortie dossier] [--photo image]… [--avant image]… [--planche] [--sans-image]
//   npm run apercu -- --fermer
// Le fichier de numéro peut être dans un autre arbre de travail : son dépôt donne alors la fiche, le relevé et le paquet du lieu.
// Code de sortie : 0 tout va, 1 un défaut ou un plafond dépassé (l'image est écrite quand même), 2 l'aperçu n'a pas pu se faire.
import { execFile, spawn } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { promisify } from 'node:util';

const CLIENT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), DEPOT = path.dirname(CLIENT), CACHE = process.env.APERCU_CACHE || path.join(os.tmpdir(), 'obelisque-apercu'), t0 = Date.now();
const stop = t => { console.error('aperçu : ' + t); process.exit(2); }, arg = process.argv.slice(2), O = { vue: [], photo: [], avant: [] }, libres = [];
for (let i = 0; i < arg.length; i++) {
  const n = arg[i].startsWith('--') ? arg[i].slice(2) : null;
  if (n === null) libres.push(arg[i]);
  else if (['vue', 'photo', 'avant', 'sortie'].includes(n)) { const v = arg[++i]; if (v === undefined) stop(`--${n} attend une valeur`); if (n === 'sortie') O.sortie = v; else O[n].push(v); }
  else if (['planche', 'sans-image', 'fermer'].includes(n)) O[n] = true;
  else stop(`option inconnue : --${n}`);
}
const { build } = await import('esbuild').catch(() => stop('rien n’est installé dans cet arbre : `npm run arbre -- <lieu>` depuis client/'));
fs.mkdirSync(CACHE, { recursive: true, mode: 0o700 });
const lister = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(e => (e.isDirectory() ? lister(path.join(d, e.name)) : /\.(ts|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []));
/** Le serveur appartient à une version du code du jeu : deux arbres qui ne diffèrent que par leurs numéros partagent le même. */
function etatServeur() {
  const h = crypto.createHash('sha1'); for (const f of [...lister(path.join(CLIENT, 'src')), ...lister(path.join(DEPOT, 'shared')), ...lister(path.join(CLIENT, 'test/apercu')), path.join(CLIENT, 'package-lock.json')]) h.update(path.relative(DEPOT, f)).update(fs.readFileSync(f));
  return path.join(CACHE, `serveur-${h.digest('hex').slice(0, 16)}.json`);
}
const lireEtat = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }, dort = ms => new Promise(ok => { setTimeout(ok, ms); });
const demander = async (e, corps, method = 'POST') => (await fetch(`http://127.0.0.1:${e.port}/`, { method, headers: { 'x-jeton': e.jeton }, body: corps && JSON.stringify(corps) })).json();
const vivant = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
if (O.fermer) {
  for (const f of fs.readdirSync(CACHE).filter(q => /^serveur-\w+\.json$/.test(q))) { const e = lireEtat(path.join(CACHE, f)); try { await demander(e, null, 'DELETE'); console.log(`aperçu : serveur ${e.pid} fermé`); } catch { fs.rmSync(path.join(CACHE, f), { force: true }); } }
  process.exit(0);
}
async function serveur() {
  const f = etatServeur(), e = lireEtat(f); if (e && vivant(e.pid)) return e;
  fs.rmSync(f, { force: true }); const journal = f.replace('.json', '.log'), verrou = f + '.verrou'; let enfant = null;
  // deux dessinateurs lancés ensemble : un seul ouvre, l'autre attend son fichier d'état
  try { fs.writeFileSync(verrou, String(process.pid), { flag: 'wx' }); } catch { const p = +fs.readFileSync(verrou, 'utf8'); if (!vivant(p)) { fs.rmSync(verrou, { force: true }); return serveur(); } }
  if (fs.existsSync(verrou) && +fs.readFileSync(verrou, 'utf8') === process.pid) { const j = fs.openSync(journal, 'w'); enfant = spawn(process.execPath, [path.join(CLIENT, 'test/apercu/serveur.mjs'), f], { cwd: CLIENT, detached: true, stdio: ['ignore', j, j] }); enfant.unref(); }
  try { for (let i = 0; i < 1200; i++) { const q = lireEtat(f); if (q) return q; if (enfant && enfant.exitCode !== null) break; await dort(100); } } finally { if (enfant) fs.rmSync(verrou, { force: true }); }
  return stop(`le serveur ne s'ouvre pas :\n${fs.readFileSync(journal, 'utf8').slice(-1500)}`);
}

const [lieu, donne] = libres; if (!lieu || !donne || libres.length > 2) stop('usage : npm run apercu -- <lieu> <fichier de numéro> [--vue x,y,cap]… [--sortie dossier] [--photo image]… [--avant image]… [--planche] [--sans-image], ou --fermer');
// `npm run` part de client/ ; les chemins sont ceux du dossier d'où la commande est tapée
const ou = f => path.resolve(process.env.INIT_CWD || process.cwd(), f), fichier = ou(donne); if (!fs.existsSync(fichier)) stop(`fichier de numéro introuvable : ${fichier}`);
const vues = O.vue.map(v => { const q = v.split(',').map(Number); if (q.length !== 3 || q.some(n => !Number.isFinite(n))) stop(`--vue x,y,cap : « ${v} » n'est pas une pose`); return q; });
for (const f of [...O.photo, ...O.avant]) if (!fs.existsSync(ou(f))) stop(`image introuvable : ${f}`);
let racine = path.dirname(fichier); while (racine !== path.dirname(racine) && !fs.existsSync(path.join(racine, 'tools/lieux/lieu.py'))) racine = path.dirname(racine); if (!fs.existsSync(path.join(racine, 'tools/lieux/apercu.py'))) racine = DEPOT;
const greffe = path.join(CACHE, `${lieu}-${path.basename(fichier, '.py')}-${process.pid}.txt`); process.on('exit', () => fs.rmSync(greffe, { force: true }));
const regles = (async () => { await build({ entryPoints: [path.join(CLIENT, 'test/apercu/regles.ts'), path.join(CLIENT, 'src/zones/paquet.ts')], outdir: path.join(CACHE, `js-${process.pid}`), outbase: CLIENT, bundle: true, format: 'esm', outExtension: { '.js': '.mjs' }, alias: { '@shared': path.join(DEPOT, 'shared') }, define: { __BUILD__: '"apercu"', 'import.meta.env.DEV': 'false' }, logLevel: 'error' });
  const d = path.join(CACHE, `js-${process.pid}`), r = await Promise.all(['test/apercu/regles.mjs', 'src/zones/paquet.mjs'].map(q => import(pathToFileURL(path.join(d, q)).href))); fs.rmSync(d, { recursive: true, force: true }); return r; })();
const ouvert = O['sans-image'] ? null : serveur(); ouvert?.catch(() => {});
let R; try { const { stdout, stderr } = await promisify(execFile)('python3', [path.join(racine, 'tools/lieux/apercu.py'), lieu, fichier, greffe], { maxBuffer: 1 << 26 }); if (stderr) process.stderr.write(stderr); R = JSON.parse(stdout.trim().split('\n').at(-1)); }
catch (e) { stop((e.stderr || e.message).trim().split('\n').slice(-12).join('\n').replace(/^apercu : /m, '')); }
const [G, Z] = await regles, base = path.join(racine, 'client/public/zones', R.paquet); if (!fs.existsSync(base)) stop(`le paquet bâti ${R.paquet} manque dans ${racine}/client/public/zones : bâtir le lieu une fois`);
const lire = async f => { const b = await Z.decompresser(Z.deBase64(fs.readFileSync(f, 'utf8'))), version = JSON.parse(Buffer.from(b.subarray(8, 8 + new DataView(b.buffer, b.byteOffset).getUint32(4, true))).toString()).version; return Z.lirePaquet(b, { nom: lieu, version }); };
const [P, N] = [await lire(base), await lire(greffe)], boites = R.boites.map(q => [...q.boite, +q.arcade]), voisins = R.voisins, ouvrir = [];
console.log(`${lieu}, ${R.fichier} : ${R.boites.map(q => `${q.cle}${q.arcade ? ' (sous arcades)' : ''} ${(q.boite[7] - q.boite[6]).toFixed(1).replace('.', ',')} m`).join(' ; ')}`);
R.boites.forEach((q, i) => {
  const { mur, reste } = G.emprise(P, { ...q, boite: boites[i] }, boites, voisins), m = n => n.toFixed(1).replace('.', ',');
  if (mur > 0.3) { ouvrir.push(boites[i]); console.log(`PLACE NEUVE  ${q.cle} : le mur du lieu bâti est encore fermé sur ${m(mur)} m ; l'aperçu l'ouvre lui-même (le bord du mur peut différer du bâti)`); }
  if (reste > 0.3) console.log(`PLACE CHANGÉE  ${q.cle} : ${m(reste)} m de l'ancienne devanture restent montrés à côté ; au vrai bâti le mur s'y referme`);
});
const otes = P.mailles.filter(m => !m.modele).reduce((n, m) => n + (G.preparer(m, boites)?.otes ?? 0), 0), { lignes, fautes } = G.poids(R, G.lieuBati(P, fs.statSync(base).size), otes), toutes = G.juger(N, boites.map((b, i) => ({ ...R.boites[i], boite: b })));
// hors des lieux que `t553` juge, une devanture sans glace (rideau baissé) est permise : dite, pas comptée
const juge = new RegExp(`const LIEUX = \\{[^}]*\\b${lieu}:`).test(fs.readFileSync(path.join(CLIENT, 'test/t553-commerces.test.mjs'), 'utf8')), sansGlace = q => !juge && q.includes('aucune glace'), regle = toutes.filter(q => !sansGlace(q));
for (const q of toutes.filter(sansGlace)) console.log(`À VOIR  ${q} : normal si le rideau est baissé`);
console.log('Poids (triangles comptés, octets et texture approchés) :\n  ' + lignes.join('\n  ')); if (R.jamais.length) console.log(`  images jamais posées, à retirer : ${R.jamais.join(', ')}`);
console.log(regle.length ? 'Règles de t553, ce numéro seul :\n  DÉFAUT  ' + regle.join('\n  DÉFAUT  ') : 'Règles de t553, ce numéro seul : aucun défaut');
let casse = false;
if (!O['sans-image']) {
  // sans pose donnée : de face, le joueur à 5 m du milieu de chaque façade
  if (!vues.length) for (const b of new Map(R.boites.map((q, i) => [q.cle, boites[i]])).values()) { const s = (b[6] + b[7]) / 2; vues.push([b[0] + b[2] * s + b[4] * 5, b[1] + b[3] * s + b[5] * 5, Math.atan2(-b[5], -b[4]) * 180 / Math.PI].map(v => +v.toFixed(2))); }
  const dossier = O.sortie ? ou(O.sortie) : path.join(racine, 'client/qa/apercu'), nom = path.join(dossier, `${lieu}-${path.basename(fichier, '.py')}`); fs.mkdirSync(dossier, { recursive: true });
  const e = await ouvert, demande = { lieu, base, boites, ouvrir, vues }, envoyer = async q => { let r; try { r = await demander(e, q); } catch (x) { stop(`le serveur ne répond plus (${x.cause?.code ?? x.message}) ; relancer la commande`); } if (r.faute) stop(r.faute); return r; };
  const planche = O.planche || O.photo.length > 0 || O.avant.length > 0, avant = O.avant.length ? O.avant.map(ou) : planche ? (await envoyer({ ...demande, sortie: nom + '-avant' })).images : [], r = await envoyer({ ...demande, greffe, sortie: nom });
  if (planche) { const photos = O.photo.map(ou), colonnes = [...(photos.length ? ['photo'] : []), O.avant.length ? 'avant' : `avant (paquet bâti ${R.paquet})`, 'aperçu']; await envoyer({ planche: { colonnes, lignes: r.images.map((f, i) => [...(photos.length ? [photos[i] ?? null] : []), avant[i] ?? null, f]), sortie: nom + '-planche.jpg' } }); }
  r.images.forEach((f, i) => console.log(`image ${f}  (--vue ${vues[i].join(',')})`)); if (planche) console.log(`planche ${nom}-planche.jpg`);
  if (r.manque.length) console.log(`non montré par l'aperçu : ${r.manque.join(', ')}`);
  if (r.erreurs.length) { casse = true; console.log('ERREUR de la page : ' + r.erreurs.join(' ; ')); }
}
console.log(`${fautes.length + regle.length ? `${fautes.length + regle.length} à corriger${fautes.length ? ' ; poids : ' + fautes.join(', ') : ''}` : 'rien à corriger'} ; ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exitCode = casse ? 2 : fautes.length + regle.length ? 1 : 0;
