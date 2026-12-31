// T725 : partage des essais entre les machines de GitHub (`--lot=i/n` de check.mjs), selon la durée de chaque fichier et non leur nombre.
// Chaque machine fait le partage seule : il doit donc être le même partout, sinon un essai ne tournerait nulle part. Les durées viennent
// de durees-essais.json, versionné, et depuis T1200, sur GitHub, des passages de `main` : chaque lot lit seul la dernière liste déposée
// par `main` avant la création du passage (une date qu'une relance garde), donc la même. Jamais de durée propre à une machine.
//   node test/lots.mjs [passage…]      réécrit durees-essais.json : médiane de ces passages (sans numéro, les derniers verts de main)
//   --vers=<f> | --lire=<f>   les deux pas de publication.yml
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url)), JSON_DUREES = path.join(ici, 'durees-essais.json');
export const VERSIONNEES = JSON.parse(fs.readFileSync(JSON_DUREES, 'utf8'));
/** Les durées du partage : la liste versionnée, recouverte par `fichier` (commun à tous les lots du passage). Un fichier absent lève une
 * erreur : un lot qui se rabattrait seul sur la liste versionnée partagerait autrement que les autres. Un contenu illisible est, lui, le
 * même pour tous : la liste versionnée. */
export function lireDurees(fichier, versionnees = VERSIONNEES) {
  if (!fichier) return versionnees;
  const texte = fs.readFileSync(fichier, 'utf8');
  try {
    return { ...versionnees, ...Object.fromEntries(Object.entries(JSON.parse(texte)).filter(([, d]) => Number.isFinite(d) && d >= 0)) };
  } catch { return versionnees; }
}
export const DUREES = lireDurees(process.env.DUREES_ESSAIS);
/** Durée supposée d'un fichier absent de la liste (nouveau, ou trop court pour y être), en secondes. */
export const DEFAUT = 3;
export const nomEssai = f => path.basename(f).replace(/\.test\.\w+$/, '');
export const dureeEssai = (f, durees = DUREES) => (Object.hasOwn(durees, nomEssai(f)) ? durees[nomEssai(f)] : DEFAUT);

/** Partage `fichiers` (chemins) en `n` lots : du plus long au plus court, chacun va au lot le moins chargé. Ne dépend pas de l'ordre reçu. */
export function partage(fichiers, n, durees = DUREES) {
  const lots = Array.from({ length: n }, () => ({ total: 0, fichiers: [] }));
  const tri = fichiers.map(f => [f, dureeEssai(f, durees)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  for (const [f, d] of tri) {
    const lot = lots.reduce((m, l) => (l.total < m.total ? l : m));
    lot.total += d; lot.fichiers.push(f);
  }
  return lots;
}

const DEPOT = process.env.GITHUB_REPOSITORY || 'guillim/projet-obelisque', R = `repos/${DEPOT}/actions`;
const executer = args => execFileSync('gh', args, { maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] });
/** `gh api` en octets. gh 2.103 refuse un journal qui contient des séquences de terminal sans le drapeau, qu'un gh plus ancien ignore. */
export function api(chemin, lancer = executer) {
  try { return lancer(['api', '--allow-escape-sequences', chemin]); } catch (e) {
    if (!/unknown flag/.test(`${e.stderr ?? ''}${e.message}`)) throw e;
    return lancer(['api', chemin]);
  }
}
const json = (chemin, lancer) => JSON.parse(api(chemin, lancer).toString());

export function mediane(valeurs) {
  const t = [...valeurs].sort((a, b) => a - b), m = t.length >> 1;
  return t.length % 2 ? t[m] : Math.round((t[m - 1] + t[m]) * 5) / 10;
}

/** Les durées d'un passage dont tous les lots sont verts et complets, ou `null` avec la raison. */
export function dureesDuPassage(passage, lancer = executer) {
  const jobs = json(`${R}/runs/${passage}/jobs?per_page=100`, lancer).jobs.filter(j => j.name.startsWith('Essais (lot '));
  if (!jobs.length || jobs.some(j => j.conclusion !== 'success')) return { raison: 'lots absents ou pas tous verts' };
  const durees = {};
  for (const j of jobs) {
    const journal = api(`${R}/jobs/${j.id}/logs`, lancer).toString(), m = journal.match(/durées \(s\) : (\{.*\})/);
    // une PR peut n'avoir lancé qu'une partie des essais (T766) : la liste se réécrit d'après des passages entiers
    if (journal.includes('sélection : choix')) return { raison: `${j.name} : essais choisis` };
    if (!m) return { raison: `${j.name} : ligne « durées (s) » absente` };
    Object.assign(durees, JSON.parse(m[1]));
  }
  return { durees };
}

/** Médiane par fichier des passages lisibles (les machines de GitHub varient d'environ 1,8 fois en vitesse). */
export function releve(passages, lancer = executer) {
  const vus = {};
  let lus = 0;
  for (const p of passages) {
    let r;
    try { r = dureesDuPassage(p, lancer); } catch (e) { r = { raison: String(e.message).split('\n')[0] }; }
    if (!r.durees) { console.error(`passage ${p} laissé : ${r.raison}`); continue; }
    lus++;
    for (const [n, d] of Object.entries(r.durees)) (vus[n] ??= []).push(d);
  }
  return { lus, durees: Object.fromEntries(Object.entries(vus).map(([n, v]) => [n, mediane(v)])) };
}

export function ecrire(fichier, durees) {
  const tri = Object.entries(durees).filter(([, d]) => d >= 1).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, `{\n${tri.map(([n, d]) => `${JSON.stringify(n)}: ${d}`).join(',\n')}\n}\n`);
  return tri.length;
}

/** Le contenu de durees-essais.json dans l'artefact `id` (une archive zip d'un seul fichier). */
function artefact(id, lancer) {
  const zip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'durees-')), 'a.zip');
  fs.writeFileSync(zip, api(`${R}/artifacts/${id}/zip`, lancer));
  return execFileSync('unzip', ['-p', zip, 'durees-essais.json']);
}

/** Marge avant la création du passage : un artefact plus récent pourrait n'être listé que pour une partie des lots. */
export const MARGE = 60_000;
/** Pauses entre deux demandes à GitHub, environ 20 s en tout avec les demandes. */
const PAUSES = [1000, 2000, 4000, 8000];

/** L'artefact `durees-main` que tous les lots du passage choisissent, ou `null` s'il n'y en a aucun. Une panne lève une erreur. */
function artefactDuPassage(passage, lancer) {
  // `created_at` reste celui du premier essai quand on relance (`run_started_at`, lui, change)
  const creation = Date.parse(json(`${R}/runs/${passage}`, lancer).created_at);
  if (!Number.isFinite(creation)) throw new Error('date du passage illisible');
  // une relance tardive peut avoir des pages entières d'artefacts plus récents que le passage : on tourne jusqu'à en trouver un d'avant
  for (let page = 1; ; page++) {
    const { artifacts } = json(`${R}/artifacts?name=durees-main&per_page=100&page=${page}`, lancer);
    // le dépôt d'origine et la branche main : une PR d'un fork peut déposer un artefact du même nom ; l'expiration se juge à la date du
    // passage, pas à l'heure du lot
    const bons = artifacts.filter(x => x.workflow_run?.head_branch === 'main' && x.workflow_run.head_repository_id === x.workflow_run.repository_id
      && Date.parse(x.created_at) <= creation - MARGE && Date.parse(x.expires_at) > creation);
    if (bons.length) return bons.sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at) || y.id - x.id)[0];
    if (artifacts.length < 100) return null;
  }
}

/** Écrit dans `fichier` les durées communes au passage : `{}` (la liste versionnée, pour tous) s'il n'existe aucun artefact. Si GitHub ne
 * répond pas après quelques essais, le lot échoue : il ne partage jamais seul. */
export async function lireDuPassage(fichier, passage, { lancer = executer, ouvrir = artefact, pauses = PAUSES } = {}) {
  let contenu;
  for (let k = 0; contenu === undefined; k++) {
    try {
      const a = artefactDuPassage(passage, lancer);
      contenu = a ? ouvrir(a.id, lancer) : '{}';
    } catch (e) {
      if (k >= pauses.length) throw new Error(`durées de main impossibles à demander à GitHub (${String(e.message).split('\n')[0]}) : le lot s'arrête plutôt que de partager seul, à relancer`);
      await new Promise(r => setTimeout(r, pauses[k]));
    }
  }
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, contenu);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), option = n => args.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
  let passages = args.filter(a => /^\d+$/.test(a));
  if (args.some(a => !/^(\d+|--(vers|lire)=.+)$/.test(a))) { console.error('usage : node test/lots.mjs [numéro de passage…]'); process.exit(2); }
  if (option('lire')) await lireDuPassage(option('lire'), process.env.GITHUB_RUN_ID);
  else {
    if (!passages.length) {
      passages = json(`${R}/workflows/publication.yml/runs?branch=main&event=push&status=success&per_page=8`).workflow_runs.map(r => String(r.id));
      // sur main, le passage en cours compte aussi : ses lots sont finis et verts
      if (process.env.GITHUB_RUN_ID) passages.unshift(process.env.GITHUB_RUN_ID);
    }
    const { lus, durees } = releve(passages);
    if (!lus) { console.error('aucun passage lisible'); process.exit(1); }
    const n = ecrire(option('vers') ?? JSON_DUREES, durees);
    console.log(`${n} fichiers d'au moins 1 s sur ${Object.keys(durees).length}, médiane de ${lus} passages, ${Math.round(Object.values(durees).reduce((a, b) => a + b, 0))} s en tout`);
  }
}
