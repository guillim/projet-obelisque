// Vérification complète (CLAUDE.md §7) en une commande : `npm run check` (depuis client/).
// Chaque étape écrit sa sortie intégrale dans qa/.logs/<étape>.log ; seul un résumé compact est affiché, avec le temps de chaque étape.
// T57 : tsc, vitest, build et server d'abord, l'un après l'autre ; puis les étapes qui ne chronomètrent pas d'images tournent en parallèle
// (réserve de --jobs=N processus, défaut selon les cœurs et la mémoire), les plus longues d'abord ; enfin les étapes `timed` (temps d'image,
// temps de chargement) une à une, seules, chacune sous le verrou de mesure de la machine (/tmp/obelisque-mesure.lock), tenu seulement
// pendant elle. État de la dernière passe : qa/.logs/etat.json (--resume relance seulement les étapes en échec ou pas lancées).
// T61 : deux passes. Par défaut, la passe rapide (`rapide: true` : tsc, vitest, build, server, chaud, regression, docs ; < 10 min visé).
// --profond : passe rapide + passe profonde (toutes les étapes sauf `multi`, T86 : temps d'image, planches, longues étapes visuelles ;
// `--only=multi` lance le multijoueur à vrais navigateurs). --impact[=<réf>] : passe rapide + les étapes profondes que demandent les fichiers modifiés depuis <réf> (défaut
// origin/main ; carte dans test/impact.mjs ; le rendu ou un fichier sans règle demande toute la passe profonde).
// --vues : captures du banc chaud (qa/chaud/).
// Options : --fast (tsc, vitest, build) · --lot=i/n (vitest : une part des fichiers, pour la CI) · --only=a,b (toutes passes) · --profond · --impact[=réf] · --vues · --skip=a,b · --seq=nom[,nom] (anim) · --jobs=N (1 = à la suite) · --paquet (étapes d'actions avec les personnes du paquet T74)
//           --lieu <nom> [<nom>…] (T364 : le temps de faire un lieu, sous la minute : son contrôle, les essais des zones, tsc, docs, garde de la base ; `--fast` en entier une fois à la fin)
//           --devanture <lieu> (T1041 : le contrôle court d'un dessinateur, sans tsc ni essais des zones ; options d'images comme --lieu) : lieu.mjs, docs, essais du quartier (lieu/devanture.mjs)
//           --selection[=<base>] (T766, CI des PR : seuls les essais concernés par le changement depuis <base> ; test/selection.mjs)
//           --resume (même code exigé : commit, diff et fichiers non suivis identiques) · --keepGoing · --lockWait=<min> (défaut 45)
// Ports : MULTI_PORT (multi, défaut 2599) ; HD_PORT (hd) vaut MULTI_PORT + 100 si MULTI_PORT est donné et HD_PORT non ; de même
// PROCHES_PORT (proches) vaut MULTI_PORT + 200, T83_PORT (t83) MULTI_PORT + 300.
// Liste des étapes : une ligne par étape ; `timed: true` = chronomètre des images ou un chargement (sous verrou, jamais en parallèle).
import { essaisDevanture } from './lieu/devanture.mjs';
import { lieuxDemandes, optionsImages, sansServeur } from './lieu/noms.mjs';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AVEC_PAQUET, FICHIERS_PAQUET, impact, PROFOND } from './impact.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // client/
process.chdir(root);
const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const list = v => (typeof v === 'string' ? v.split(',').filter(Boolean) : []);
const logDir = path.join(root, '..', 'qa', '.logs'); fs.mkdirSync(logDir, { recursive: true }); for (const f of ['vitest.json', 'durees.json']) fs.rmSync(path.join(logDir, f), { force: true });

// T1200 : l'empreinte des durées, la même dans tous les lots d'un passage (test/lots.mjs)
if (typeof opt.lot === 'string') {
  const { DUREES } = await import('./lots.mjs'), { createHash } = await import('node:crypto');
  console.log(`durées : ${process.env.DUREES_ESSAIS ? 'communes au passage' : 'liste versionnée'}, empreinte ${createHash('sha256').update(JSON.stringify(Object.entries(DUREES).sort())).digest('hex').slice(0, 12)}`);
}

// T766 : sur une PR, `--selection=<base>` ne garde que les essais que le changement peut faire rougir (test/selection.mjs) ; le lot est
// alors découpé ici, parmi les essais retenus, et vitest doit en lancer exactement ce nombre.
let retenus = null;
if (opt.selection) {
  const { selection, selectionDuLot } = await import('./selection.mjs'), { partage, dureeEssai } = await import('./lots.mjs');
  const base = typeof opt.selection === 'string' ? opt.selection : 'origin/main';
  // T1205 : sur un lot, un choix impossible arrête en rouge avant vitest ; seul, tout lancer reste sûr
  const r = typeof opt.lot !== 'string' ? selection(base) : await selectionDuLot(base).catch(e => { console.error(e.message); process.exit(1); });
  const relatifs = r.essais.map(f => f.replace(/^client\//, ''));
  const [i, n] = typeof opt.lot === 'string' ? opt.lot.split('/').map(Number) : [1, 1], lots = partage(relatifs, n);
  retenus = lots[i - 1].fichiers;
  const total = fs => Math.round(fs.reduce((a, f) => a + dureeEssai(f), 0));
  // quatre essais à la fois sur une machine de GitHub, et aucun lot plus court que son plus long fichier
  const prevu = Math.round(Math.max(0, ...lots.map(l => Math.max(l.total / 4, ...l.fichiers.map(f => dureeEssai(f))))));
  console.log(`sélection : ${r.tout ? 'tout' : 'choix'}, ${r.essais.length} essais (${r.raison}) ; ce lot : ${retenus.length} fichiers, ${total(retenus)} s d'essais ; lot le plus long prévu ≈ ${prevu} s`);
}

const statePath = path.join(logDir, 'etat.json');
function readState() { try { return JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch { return null; } }
const node = f => ['node', [`test/${f}.mjs`]];
// deux fois : personnes de base, puis personnes du paquet (T74), dont le squelette est ajouté après la création des poses
const deuxCorps = f => ['sh', ['-c', `node test/${f}.mjs && node --import ./test/avec-paquet.mjs test/${f}.mjs`]];
const STEPS = [
  { name: 'base', cmd: ['node', ['test/garde-base.mjs']], fast: true },   // T728 : structure de la base hors de server/schema.ts
  { name: 'tsc', cmd: ['npm', ['run', 'types']], fast: true },   // T1027 : incrémental ; la CI part sans fichier d'état, donc complet
  { name: 'vitest', cmd: ['npx', ['vitest', 'run', '--reporter=default', '--reporter=json', '--outputFile.json=../qa/.logs/vitest.json', '--reporter=./test/durees.mjs', ...(typeof opt.lot === 'string' && !opt.selection ? [`--shard=${opt.lot}`] : [])]], fast: true },
  { name: 'build', cmd: ['npx', ['vite', 'build']], fast: true },
  { name: 'server', cmd: ['npm', ['run', 'build', '--prefix', '../server']], rapide: true },
  { name: 'chaud', cmd: ['node', ['test/chaud.mjs', ...(opt.vues ? ['--vues'] : [])]], rapide: true },   // T63 : banc chaud (accueil, préchauffage, hud, budgets)
  { name: 'shots', cmd: node('shots') },
  { name: 'cast', cmd: node('cast') },
  { name: 'looks', cmd: node('looks') },
  { name: 'env', cmd: node('env'), cap: 3, timed: true },   // cap : 3 min (le délai de 1 min coupait l'étape sous charge, avant ses contrôles)
  { name: 'cars', cmd: node('cars') },
  { name: 'anim', cmd: node('anim'), env: opt.seq ? { SEQ: String(opt.seq) } : {}, timed: true },   // coût de pose chronométré
  { name: 'marche', cmd: node('marche') },   // T77 : démarche (hanches, épaules, bras, différences par personne), mains hors des hanches, gestes coupés sans saut
  { name: 'postures', cmd: node('postures') },   // T73 : maintiens à l'arrêt (variété, bras, passages image par image)
  { name: 'visages', cmd: node('visages') },
  { name: 'punch', cmd: node('punch') },
  { name: 'kick', cmd: node('kick') },
  { name: 'takedown', cmd: node('takedown') },
  { name: 'npc', cmd: node('npc') },
  { name: 'emote', cmd: node('emote') },
  { name: 'voitures', cmd: node('voitures') },
  { name: 'ballon', cmd: node('ballon') },
  { name: 'passage', cmd: node('passage') },   // T64a : toilettes du passage secret, ENTRER, séquence, nuit et retour
  { name: 'mosaique', cmd: node('mosaique') },   // T64e : mosaïque de pixels, REGARDER, ligne discrète, chevrons lumineux
  { name: 'nuit', cmd: node('nuit'), timed: true },   // T64b : nuit du festival (ciel, lasers, réverbères), aucun programme nouveau, budgets, temps d'image, retour de jour
  { name: 'ami', cmd: node('ami') },
  { name: 'calin', cmd: node('calin') },
  { name: 't5', cmd: node('t5'), cap: 40 },   // cap : délai propre en minutes (défaut 20) ; t5 rend chaque image (pose suivie à son horloge), 20-25 min sous charge   // poses du câlin, des chutes, du sol, du relevé et de la prise (planches qa/t5/)
  { name: 'crepes', cmd: node('crepes') },
  { name: 'but', cmd: node('but') },
  { name: 't43', cmd: node('t43') },
  { name: 'concert', cmd: node('concert') },
  { name: 'densite', cmd: node('densite') },
  { name: 'foules', cmd: node('foules') },   // T78 : corps des foules (budgets, tenues sans jumeaux voisins, maintiens, tenue gardée en sortant de la foule, seuils)
  { name: 'sol', cmd: node('sol') },
  { name: 'mobilier', cmd: node('mobilier') },
  { name: 'ouvertures', cmd: node('ouvertures') },
  { name: 'dorures', cmd: node('dorures') },
  { name: 'saison', cmd: node('saison') },
  { name: 'contact', cmd: node('contact') },
  { name: 'mouvement', cmd: node('mouvement') },   // T49 : champ selon la vitesse, fumée et poussière, vent, secousse
  { name: 'explosion', cmd: node('explosion') },   // une voiture en heurte une autre ; épaves
  { name: 'ausol', cmd: deuxCorps('ausol') },   // coups vers le bas sur une personne au sol, en jeu et au serveur
  { name: 'casse', cmd: deuxCorps('casse') },   // obstacles, voiture abîmée, batte
  { name: 'casse-serveur', cmd: node('casse-serveur') },   // obstacles et batte tenus par le serveur
  { name: 'batte-personnes', cmd: node('batte-personnes') },   // T87 : batte lâchée dès qu'une action touche une personne
  { name: 't69', cmd: node('t69') },   // T69 : étincelles, poussière, fumée et feu des chocs ; réserve de débris pleine
  { name: 'epave-serveur', cmd: node('epave-serveur') },   // T66 : dégâts tenus par le serveur
  { name: 'f1', cmd: node('f1') },   // la monoplace : planches et performances
  { name: 'drift', cmd: node('drift') },   // frein à main, dérapage, tonneau
  { name: 'playa', cmd: node('playa') },   // nuit de fête : éléphants, feu d'artifice
  { name: 'noel', cmd: node('noel') },   // monde de Noël : passage, patins, skis, scooter, biathlon
  { name: 'stade', cmd: node('stade') },   // stade de biathlon des Tuileries : épreuves, relief, budgets, scooter dans la boucle
  { name: 'parc', cmd: node('parc') },   // jardin au doigt : sprint, réverbères, moto-cross, quad, rosalie, vélo
  { name: 'levriers', cmd: node('levriers') },   // courses de lévriers des Invalides : paris, course, paiement, budgets
  { name: 'foire', cmd: node('foire') },   // foire des Tuileries : roue, autos tamponneuses, grand huit
  { name: 'moto', cmd: node('moto') },   // roue arrière, roue avant, pilote
  { name: 'looping', cmd: node('looping') },   // la boucle et la moto de course
  { name: 'lointain', cmd: node('lointain') },
  { name: 'reflets', cmd: node('reflets') },
  { name: 'ressemblance', cmd: node('ressemblance') },   // T42 : vues des photos du propriétaire, granit gris, vasques de bronze
  { name: 't48', cmd: node('t48') },   // T48 : relief des façades proches (bascule à 45 m, budgets des vues, pierre crème)
  { name: 't84', cmd: node('t84') },   // T84 : façades (ombres cuites des palais nord, galerie, bascule à 45 m, palais de la rive gauche)
  { name: 't81', cmd: node('t81') },   // T81 : sol (une seule couleur d'ombre, ombres fines des candélabres, bordures, scintillement des joints)
  { name: 't80', cmd: node('t80') },   // T80 : arbres et ciel (aucun alpha sur les arbres lointains, couches de feuilles, changement de niveau invisible)
  { name: 'hd', cmd: node('hd'), timed: true },   // T52 : paquet de textures photo (sert la page en http : port HD_PORT, défaut 2671)
  { name: 't83', cmd: node('t83') },   // T83 : près de la caméra, personne en corps de foule (sert la page en http : port T83_PORT, défaut 2683)
  { name: 'proches', cmd: node('proches') },   // T74 : paquet des personnes proches (sert la page en http : port PROCHES_PORT, défaut 2675)
  { name: 't47', cmd: node('t47') },   // voiture détaillée : planches qa/t47/ et 8 contrôles
  { name: 't44', cmd: node('t44') },   // coups variés : expressions, planches qa/t44/jeu-*.jpg
  { name: 'accueil', cmd: node('accueil') },
  { name: 'hud', cmd: node('hud') },
  { name: 'demarrage', cmd: node('demarrage'), timed: true },   // T34 : rien de neuf au GPU après le départ, indicateur de chargement
  { name: 'perf', cmd: node('perf'), timed: true },
  { name: 'charge', cmd: node('charge'), timed: true },
  { name: 'multi', cmd: node('multi') },
  { name: 'regression', cmd: node('regression'), rapide: true },   // T58 : vues fixes contre la référence (planche qa/regression/planche.jpg)
  { name: 'docs', cmd: node('docs'), fast: true, rapide: true },   // T58 : PLAN « Next », carte des domaines, commentaires avaleurs, noms interdits
];
for (const s of STEPS) if (s.fast) s.rapide = true;
// T364 : la passe d'un lieu, ou de plusieurs (T506) : `--lieu <nom> <nom>`, `--lieu=<nom>,<nom>`, gardés pour --resume
let lieux = [];
try { lieux = lieuxDemandes(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
if (!lieux.length && opt.resume) lieux = readState()?.lieux ?? [];
let devanture = '';
try { devanture = lieuxDemandes(process.argv.slice(2), '--devanture').join(); } catch (e) { console.error(e.message); process.exit(2); }
if (!devanture && !lieux.length && opt.resume) devanture = readState()?.devanture ?? '';
if (devanture && (lieux.length || devanture.includes(','))) { console.error('--devanture : un seul lieu à la fois, et sans --lieu'); process.exit(2); }
const lieu = lieux.length > 0;
let images = optionsImages(process.argv.slice(2));
if (!images.length && opt.resume) images = readState()?.images ?? [];
if (images.length && !lieu && !devanture) { console.error(`${images[0]} ne va qu'avec --lieu <nom> ou --devanture <nom>`); process.exit(2); }
// les essais anciens propres aux deux premiers lieux ; un nouveau lieu nomme les siens `<nom>*.test.*`
const ESSAIS_LIEU = { royale: ['t260', 't271', 't282', 't284', 't302', 't556'], madeleine: ['t260', 't271', 't282', 't284', 't302', 't322', 't383', 't556'], tuileries: ['t285', 't287'], haussmann: ['t389', 't530', 't559'], opera: ['t452', 't530', 't551', 't559'] };
if (lieu) STEPS.push(
  { name: 'lieu', cmd: ['node', ['test/lieu.mjs', ...lieux, ...images]], cap: 40, lieu: true },
  { name: 'zones', cmd: ['npx', ['vitest', 'run', 'zones', 'place-loin', 'camera-mur', 'vie-zones', 'assis', 'lieux', 'notables', 't286', 'relais', ...lieux.map(l => `${l}.`), ...new Set(lieux.flatMap(l => ESSAIS_LIEU[l] ?? []))]], lieu: true },
);
// sans `ws`, l'essai `relais` tombait au bout de plusieurs minutes, sans dire pourquoi (19 dessinateurs, 30 déc.) : le dire avant de commencer
const manque = lieu ? sansServeur() : null;
if (manque) { console.error(manque); process.exit(2); }
if (devanture) {
  let e;
  try { e = essaisDevanture(devanture); } catch (x) { console.error(x.message); process.exit(2); }
  console.log(`devanture (${devanture}) : ${e.lances.map(f => f.replace('.test.mjs', '')).join(', ')}, sans les essais propres aux autres lieux\n  laissés à l'assemblage : tsc, zones, vitest entier, dont ${e.laisses.length} fichiers qui parlent du lieu : ${e.laisses.map(f => f.replace(/\.test\.\w+$/, '')).join(', ')}${e.sansEssai.length ? `\n  numéros sans essai à eux : ${e.sansEssai.join(', ')}` : ''}`);
  STEPS.push({ name: 'lieu', cmd: ['node', ['test/lieu.mjs', devanture, ...images]], cap: 40, devanture: true },
    { name: 'quartier', cmd: ['npx', ['vitest', 'run', ...e.lances.map(f => `test/${f}`), '-t', e.filtre]], devanture: true });
}
let steps = STEPS.filter(s => s.rapide);   // défaut : passe rapide
// T86 : `multi` n'est pas dans la passe profonde tant qu'aucun serveur n'est déployé (impact.mjs, MULTI)
if (opt.profond) steps = STEPS.filter(s => s.name !== 'multi');
if (opt.only) steps = STEPS;
let paquetImpact = false;
if (opt.impact && !opt.profond && !opt.only) {
  const ref = typeof opt.impact === 'string' ? opt.impact : 'origin/main', gi = a => execFileSync('git', a, { cwd: root, encoding: 'utf8' });
  // fichiers modifiés depuis le point de départ (merge-base), plus le travail non commité et les fichiers non suivis
  const files = [...new Set([...gi(['diff', '--name-only', `${ref}...HEAD`]).split('\n'), ...gi(['diff', '--name-only', 'HEAD']).split('\n'), ...gi(['ls-files', '-o', '--exclude-standard', '--full-name', '..']).split('\n')].filter(Boolean))];
  const { etapes, raisons } = impact(files, STEPS.map(s => s.name)), tout = etapes.has(PROFOND);
  paquetImpact = files.some(f => FICHIERS_PAQUET.test(f));
  steps = STEPS.filter(s => s.rapide || (tout && s.name !== 'multi') || etapes.has(s.name));
  const parRendu = raisons.filter(r => r[1].includes(PROFOND)).map(r => r[0]);
  console.log(`impact (${ref}) : ${files.length} fichier(s) ; ${tout ? `passe profonde entière (rendu ou sans règle : ${parRendu.slice(0, 4).join(', ')}${parRendu.length > 4 ? '…' : ''})` : `étapes profondes : ${STEPS.filter(s => !s.rapide && etapes.has(s.name)).map(s => s.name).join(', ') || 'aucune'}`}`);
}
if (opt.fast) steps = STEPS.filter(s => s.fast);
if (lieu) steps = STEPS.filter(s => s.lieu || s.name === 'base' || s.name === 'tsc' || s.name === 'docs').map(s => ({ ...s, fast: false }));
if (devanture) steps = STEPS.filter(s => s.devanture || s.name === 'docs').map(s => ({ ...s, fast: false }));
if (opt.only) steps = steps.filter(s => list(opt.only).includes(s.name));
if (opt.skip) steps = steps.filter(s => !list(opt.skip).includes(s.name));
// aucun fichier pour ce lot : vitest, sans filtre, les lancerait tous
if (retenus) steps = steps.flatMap(s => s.name !== 'vitest' ? [s] : retenus.length ? [{ ...s, cmd: ['npx', [...s.cmd[1], ...retenus]] }] : []);
// --paquet : les étapes d'actions jouent avec les personnes du paquet (T74, avec-paquet.mjs) ; --impact le prend de lui-même
// quand le paquet ou le rendu des personnes change (--paquet=0 pour s'en passer)
const paquet = opt.paquet === '0' ? false : !!opt.paquet || paquetImpact;
if (paquet) steps = steps.map(s => AVEC_PAQUET.includes(s.name) ? { ...s, cmd: ['node', ['--import', './test/avec-paquet.mjs', ...s.cmd[1]]] } : s);
if (paquet) console.log(`personnes du paquet : ${steps.filter(s => AVEC_PAQUET.includes(s.name)).map(s => s.name).join(', ') || 'aucune étape d\'actions dans cette passe'}`);
const unknown = [...list(opt.only), ...list(opt.skip)].filter(n => !STEPS.some(s => s.name === n));
if (unknown.length) { console.error('étape inconnue :', unknown.join(', '), '— étapes :', STEPS.map(s => s.name).join(', ')); process.exit(2); }

// État de la passe (--resume) : code vérifié (commit + empreinte du diff), étapes choisies, résultat et durée de chaque étape
const git = a => { try { return execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }); } catch { return ''; } };
// empreinte : HEAD + diff des fichiers suivis + fichiers non suivis (non ignorés) et leur contenu (un fichier neuf change l'empreinte)
const code = (() => { const h = crypto.createHash('sha1'), where = ['--', '.', '../shared', '../server'];
  h.update(git(['diff', 'HEAD', ...where]));
  for (const f of git(['ls-files', '-o', '--exclude-standard', ...where]).split('\n').filter(Boolean).sort()) { h.update(f + '\0'); try { h.update(fs.readFileSync(path.join(root, f))); } catch { /* disparu entre-temps */ } }
  return git(['rev-parse', 'HEAD']).trim() + ':' + h.digest('hex').slice(0, 12); })();
const prev = readState();
// avisMulti : la passe devait tout couvrir ; gardé dans l'état pour que --resume le dise aussi (T86)
let state = { code, lieux, devanture, images, steps: steps.map(s => s.name), avisMulti: !!((opt.profond || opt.impact) && !opt.only), res: {}, ms: prev?.ms ?? {} };   // ms : dernière durée connue de chaque étape (ordre de départ)
let reused = [];
if (opt.resume) {
  if (!prev) { console.error('--resume : aucune passe précédente (qa/.logs/etat.json)'); process.exit(2); }
  if (prev.code !== code && !opt.force) { console.error(`--resume : le code a changé depuis la passe précédente (${prev.code} → ${code}) ; relancer sans --resume (ou --force)`); process.exit(2); }
  state = { ...prev, ms: prev.ms ?? {} };
  steps = STEPS.filter(s => prev.steps.includes(s.name));
  reused = steps.filter(s => prev.res[s.name]?.ok);
  steps = steps.filter(s => !prev.res[s.name]?.ok);
}
const saveState = () => fs.writeFileSync(statePath, JSON.stringify(state, null, 1));
saveState();

const CAP = 20 * 60e3, LOCK = '/tmp/obelisque-mesure.lock', LOCK_WAIT = +(opt.lockWait ?? 45);   // --lockWait=<min> : attente maximale du verrou
const multiPort = process.env.MULTI_PORT, portEnv = multiPort && !process.env.HD_PORT ? { HD_PORT: String(+multiPort + 100) } : {};
if (multiPort && !process.env.PROCHES_PORT) portEnv.PROCHES_PORT = String(+multiPort + 200);
if (multiPort && !process.env.T83_PORT) portEnv.T83_PORT = String(+multiPort + 300);
// Chaque étape tourne dans son propre groupe de processus : au délai (ou si check est interrompu), tout le groupe est tué
// (flock, sh, node, Chrome), sinon le test continuait orphelin en gardant le verrou de mesure.
// Sans la commande flock (macOS), même verrou flock(2) pris par perl (B142), puis hérité par la commande ($^F).
const FLOCK = spawnSync('flock', ['--version']).error ? ['perl', ['-e', '$^F = 255; my ($w, $f) = splice(@ARGV, 0, 2); open(my $h, ">>", $f) or die; my $fin = time + $w; until (flock($h, 6)) { exit 1 if time > $fin; sleep 1 } exec @ARGV or die;', '--']] : ['flock', ['-w']];
const groups = new Set(), killGroup = pid => { try { process.kill(-pid, 'SIGKILL'); } catch { /* déjà fini */ } };
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { for (const g of groups) killGroup(g); process.exit(130); });
const run = step => new Promise(resolve => {
  const logPath = path.join(logDir, step.name + '.log'), out = fs.createWriteStream(logPath), t0 = Date.now();
  // étape chronométrée : le verrou de mesure n'est tenu que pendant elle, attendu au plus LOCK_WAIT min (sinon échec « verrou non obtenu ») ;
  // l'attente ne compte ni dans son temps ni dans son délai
  const [cmd, args] = step.timed ? [FLOCK[0], [...FLOCK[1], String(LOCK_WAIT * 60), LOCK, 'sh', '-c', 'echo "[check] verrou de mesure pris"; exec "$@"', 'sh', ...step.cmd.flat()]] : step.cmd;
  const child = spawn(cmd, args, { cwd: root, detached: true, env: { ...process.env, ...portEnv, ...step.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  groups.add(child.pid);
  let t1 = step.timed ? 0 : t0, kill = null;
  const arm = () => { t1 = Date.now(); kill = setTimeout(() => { out.write(`\n[check] délai dépassé (${step.cap ?? CAP / 60e3} min), arrêt du groupe\n`); killGroup(child.pid); }, (step.cap ?? CAP / 60e3) * 60e3); };
  if (!step.timed) arm(); else child.stdout.once('data', arm);
  child.stdout.pipe(out, { end: false }); child.stderr.pipe(out, { end: false });
  const done = code => { clearTimeout(kill); killGroup(child.pid); groups.delete(child.pid);   // restes éventuels du groupe (serveur, Chrome)
    if (step.timed && !t1) out.write(`\n[check] verrou de mesure non obtenu en ${LOCK_WAIT} min\n`);
    out.end(() => resolve({ step, code: step.timed && !t1 ? 124 : code, ms: Date.now() - (t1 || t0), wait: t1 ? t1 - t0 : Date.now() - t0, nolock: step.timed && !t1, logPath })); };
  child.on('error', e => { out.write(String(e)); done(127); });
  child.on('close', done);
});

// Lecture du journal : chiffres clés et verdict
const range = a => a.length ? (Math.min(...a) === Math.max(...a) ? `${a[0]}` : `${Math.min(...a)}-${Math.max(...a)}`) : '?';
function analyse(r) {
  const text = fs.readFileSync(r.logPath, 'utf8'), lines = text.split('\n'), n = r.step.name;
  let ok = r.code === 0, info = [];
  if (n === 'lieu') {
    info.push(...lines.filter(l => / v\d+ : (OK|FAIL)/.test(l)), ...lines.filter(l => /^  (planche|temps|net) : /.test(l)).map(l => l.trim()), ...lines.filter(l => /^(ATTENTION|  FAIL)/.test(l)).map(l => l.trim().slice(0, 120)));
  } else if (n === 'vitest' || n === 'zones' || n === 'quartier') {
    const m = text.match(/Tests\s+(?:(\d+) failed \| )?(\d+) passed(?: \| \d+ \w+)? \((\d+)\)/);
    info.push(m ? `${m[2]}/${m[3]} tests` : 'tests ?'); if (m?.[1]) ok = false;
    // un filtre qui ne garde rien laisse vitest vert
    if (n === 'quartier' && !m) ok = false;
    if (n === 'vitest' && retenus) {
      const lances = +(text.match(/Test Files\s+.*\((\d+)\)/)?.[1] ?? 0);
      info.push(`${lances}/${retenus.length} fichiers`); if (lances !== retenus.length) ok = false;
    }
  } else if (n === 'build') {
    try { info.push(`index.html ${fs.statSync(path.join(root, 'dist/index.html')).size} o`); } catch { ok = false; info.push('dist/index.html absent'); }
  } else if (n === 'server') {
    try { info.push(`server.mjs ${fs.statSync(path.join(root, '../server/dist/server.mjs')).size} o`); } catch { ok = false; }
  } else if (n === 'multi') {
    const good = lines.filter(l => /^OK /.test(l)).length, bad = lines.filter(l => /^ÉCHEC/.test(l)).length;
    info.push(`${good}/${good + bad} contrôles`); if (bad || good === 0) ok = false;
  }
  // vues mesurées (shots, cast, looks, env, multi) : appels de dessin et triangles
  const views = [];
  // le contrôle d'un lieu écrit ses budgets, pas des vues
  for (const l of n === 'lieu' ? [] : lines) {
    const c = l.match(/\b(?:calls|appels)"?\s*[:=]\s*(\d+)/i) || l.match(/draw calls[^:]*:\s*(\d+)/i), t = l.match(/\b(?:tris|triangles)"?\s*[:=]\s*(\d+)/i);
    if (c || t) views.push({ name: l.split(/[\s:]/)[0], calls: c ? +c[1] : null, tris: t ? +t[1] : null });
  }
  const calls = views.map(v => v.calls).filter(Number.isFinite), tris = views.filter(v => v.tris != null);
  if (calls.length) info.push(`appels ${range(calls)}`);
  if (tris.length) { const w = tris.reduce((a, b) => b.tris > a.tris ? b : a); info.push(`tris ${range(tris.map(v => v.tris))} (max ${w.name})`); }
  // erreurs de page : lignes « console [...] », « errs [...] », « erreurs page : [...] »
  let pageErrs = 0, seen = false;
  for (const l of lines) { const m = l.match(/^(?:console|errs|erreurs page)\s*:?\s*(\[.*\])\s*$/); if (m) { seen = true; try { pageErrs += JSON.parse(m[1]).filter(e => !/GL Driver Message|GPU stall/.test(e)).length; } catch { pageErrs += m[1] === '[]' ? 0 : 1; } } }
  if (seen) { info.push(`${pageErrs} erreur(s) page`); if (pageErrs) ok = false; }
  return { ok, info: info.join(', ') };
}
const fmt = ms => ms >= 60e3 ? `${Math.floor(ms / 60e3)}m${String(Math.round(ms % 60e3 / 1e3)).padStart(2, '0')}s` : `${(ms / 1e3).toFixed(1)}s`;
function tail(logPath) {
  const L = fs.readFileSync(logPath, 'utf8').split('\n').filter(l => l.trim());
  const key = L.filter(l => /error|erreur|fail|échec|Error:|^  (machine|vues déjà|à faire) /i.test(l) && !/^(console|errs|erreurs page)\s*:?\s*\[\]\s*$/.test(l));
  return (key.length ? key : L).slice(-15).map(l => '    ' + l.slice(0, 200));
}

const T0 = Date.now(), results = [];
const record = r => { const a = analyse(r); r.a = a; state.res[r.step.name] = { ok: a.ok, ms: r.ms, info: a.info }; if (a.ok) state.ms[r.step.name] = r.ms; saveState(); results.push(r); return r; };
// 1) compilation, tests unitaires, constructions : à la suite ; tsc ou build cassé rend le reste inutile
const first = steps.filter(s => s.fast || s.name === 'server');
let broken = false;
for (const s of first) { const r = record(await run(s)); if (r.code !== 0 && (s.name === 'tsc' || s.name === 'build') && !opt.keepGoing) { broken = true; break; } }
const rest = steps.filter(s => !first.includes(s));
if (broken) for (const s of rest.concat(first.filter(f => !results.some(r => r.step === f)))) results.push({ step: s, skipped: true });
else {
  // 2) étapes sans chronomètre en parallèle, les plus longues d'abord (durées de la dernière passe réussie) ;
  //    réserve par défaut : un processus par 1,5 cœur et par 3 Go de mémoire, entre 1 et 4
  const jobs = Math.max(1, +opt.jobs || (lieu || devanture ? 4 : 0) || Math.min(4, Math.floor(os.cpus().length / 1.5), Math.floor(os.totalmem() / 3e9)) || 1);
  const pool = rest.filter(s => !s.timed).sort((a, b) => (state.ms[b.name] ?? 6e4) - (state.ms[a.name] ?? 6e4));
  let k = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, pool.length) }, async () => { while (k < pool.length) record(await run(pool[k++])); }));
  // 3) étapes chronométrées : une à une, rien d'autre de cette passe ne tourne, chacune sous le verrou de mesure
  for (const s of rest.filter(s => s.timed)) record(await run(s));
  console.log(`réserve : ${jobs} processus en parallèle`);
}
// T223 : la durée des dix fichiers d'essai les plus longs, seule trace de ce qui pèse sur la machine de GitHub
function lents() {
  try {
    const t = Object.entries(JSON.parse(fs.readFileSync(path.join(logDir, 'durees.json'), 'utf8'))).sort((a, b) => b[1] - a[1]);
    // T725 : sur un lot, toutes les durées, que `node test/lots.mjs <passage>` relit pour équilibrer les lots
    const tout = opt.lot ? `\n      durées (s) : ${JSON.stringify(Object.fromEntries(t))}` : '';
    return `      plus longs (s) : ${t.slice(0, 10).map(([n, d]) => `${n} ${d.toFixed(1)}`).join(', ')}${tout}`;
  } catch { return '      plus longs : rapport absent'; }
}
let failed = 0; const out = [];
const order = s => STEPS.findIndex(t => t.name === s.step.name);
for (const s of reused) results.push({ step: s, reused: state.res[s.name] });
results.sort((x, y) => order(x) - order(y));
for (const r of results) {
  if (r.skipped) { out.push(`SKIP  ${r.step.name.padEnd(7)} (étape précédente en échec)`); continue; }
  if (r.reused) { out.push(`ok    ${r.step.name.padEnd(7)} ${fmt(r.reused.ms).padStart(6)}  ${r.reused.info} (passe précédente)`); continue; }
  const a = r.a; if (!a.ok) failed++;
  out.push(`${a.ok ? 'ok   ' : 'FAIL '} ${r.step.name.padEnd(7)} ${fmt(r.ms).padStart(6)}  ${a.info}${r.nolock ? ` (verrou de mesure non obtenu en ${fmt(r.wait)})` : r.wait > 1000 ? ` (verrou attendu ${fmt(r.wait)})` : ''}`);
  if (r.step.name === 'vitest') out.push(lents());
  if (!a.ok) { out.push(...tail(r.logPath)); out.push(`    journal : ${path.relative(process.cwd(), r.logPath)}`); }
}
if (state.avisMulti && !results.some(r => r.step.name === 'multi')) out.push('multi non lancé (T86 : aucun serveur déployé) : npm run check -- --only=multi');
out.push(`${failed ? 'ÉCHEC' : 'OK'} : ${results.length} étape(s), ${fmt(Date.now() - T0)}${failed ? `, ${failed} en échec` : ''}`);
console.log(out.join('\n'));
process.exit(failed ? 1 : 0);
