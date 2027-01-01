// Que faire ensuite ? Lit « Waiting on the owner » et « Next (ordered) » de PLAN.md et les PR ouvertes, et dit ce qui est en cours,
// ce qui attend le propriétaire, ce qui attend sa fusion, et ce qu'on peut prendre, dans l'ordre. Règles : docs/regles/boucle.md (§10).
//   node tools/docs/suivant.mjs               (depuis la racine ; les PR ouvertes par gh)
//   node tools/docs/suivant.mjs --hors-ligne  (sans gh : PLAN.md seul)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const STATUTS = ['todo', 'doing', 'review', 'blocked', 'done', 'dropped'];
const DEPOT = 'guillim/projet-obelisque';
const HEURE = 3600e3, JOUR = 24 * HEURE;
/** Une autre session tient une PR touchée il y a moins de 2 h ; celle d'un autre, immobile depuis 3 jours, reste à lui : on le signale. */
export const ACTIVE = 2 * HEURE, IMMOBILE = 3 * JOUR;
/** Moins de tâches à prendre que cela : remonter des lignes du backlog ou jouer et en écrire (boucle.md, « Not getting lost »). */
export const PEU = 3;
/** Autant de lignes `review` qui n'attendent qu'un avis sur iPhone : les regrouper en une seule demande au propriétaire. */
export const AVIS_GROUPES = 5;
// Une ligne que seul le propriétaire peut débloquer (mots de PLAN.md, en anglais et en français).
const PROPRIETAIRE = /owner decides|owner's choice|ask the owner|propriétaire décide|choix du propriétaire|demander au propriétaire/i;
const AVIS_IPHONE = /avis iPhone|iPhone (?:not|pas) (?:seen|vu|mesuré)/i;
const APRES = /\b(?:after|après)\s+(T\d+[a-z]?(?:\s*(?:,|et|and)\s*T\d+[a-z]?)*)/gi;
const ID = /\b[TB]\d+[a-z]?\b/g;

/** Les lignes du tableau qui suit le titre `## <titre>` (jusqu'au titre suivant), en cellules sans espaces autour. */
export function tableau(plan, titre) {
  const l = plan.split('\n'), d = l.findIndex(x => x.startsWith(`## ${titre}`));
  if (d < 0) return [];
  const f = l.findIndex((x, i) => i > d && x.startsWith('## '));
  return l.slice(d + 1, f < 0 ? l.length : f).filter(x => /^\|\s*\**[TB]\d/.test(x)).map(x => x.split('|').slice(1, -1).map(c => c.trim()));
}

/** Sorte de travail, d'après l'agent de la ligne : pour alterner (boucle.md, « Balance »). */
export function sorte(agent) {
  if (/builder-(visual|devanture|interieur)/.test(agent)) return 'visuel';
  if (/builder-gameplay/.test(agent)) return 'jeu';
  return agent ? 'autre' : '';
}

/** Tout ce que suivant.mjs affiche, sans rien afficher : testé par client/test/suivant.test.ts. */
export function analyser(plan, prs = [], maintenant = Date.now()) {
  const lignes = tableau(plan, 'Next').map(([id, tache, statut, agent, notes]) => ({
    id, tache: tache.replace(/\*\*/g, ''), statut: (statut ?? '').toLowerCase(), agent: agent ?? '', notes: notes ?? '',
    ids: id.match(ID) ?? [], sorte: sorte(agent ?? ''),
  }));
  const ouverts = new Set(lignes.filter(t => t.statut !== 'done' && t.statut !== 'dropped').flatMap(t => t.ids));
  for (const t of lignes) {
    const texte = `${t.tache} ${t.notes}`;
    t.pr = prs.filter(p => t.ids.some(i => new RegExp(`\\b${i}\\b`, 'i').test(`${p.title} ${p.headRefName}`)));
    t.avant = [...texte.matchAll(APRES)].flatMap(m => m[1].match(/T\d+[a-z]?/g)).filter(i => ouverts.has(i) && !t.ids.includes(i));
    t.proprietaire = PROPRIETAIRE.test(texte);
    t.avis = AVIS_IPHONE.test(texte);
  }
  const fautes = lignes.filter(t => !STATUTS.includes(t.statut)).map(t => `${t.id} : statut « ${t.statut} »`)
    .concat(lignes.filter(t => t.statut === 'doing' && !t.agent).map(t => `${t.id} : doing sans nom dans Owner`));
  const enCours = lignes.filter(t => t.statut === 'doing').map(t => {
    const vu = Math.max(0, ...t.pr.map(p => Date.parse(p.updatedAt) || 0));
    return { ...t, actif: vu > 0 && maintenant - vu < ACTIVE, immobile: vu > 0 && maintenant - vu > IMMOBILE };
  });
  const aFaire = lignes.filter(t => t.statut === 'todo');
  const prendre = aFaire.filter(t => t.pr.length === 0 && !t.proprietaire && t.avant.length === 0);
  return {
    fautes,
    attente: tableau(plan, 'Waiting on the owner').map(([id, quoi, depuis]) => ({ id, quoi, depuis })),
    enCours,
    relire: lignes.filter(t => t.statut === 'review'),
    prendre,
    plusTard: aFaire.filter(t => !prendre.includes(t)).map(t => ({ ...t, pourquoi: [
      ...t.pr.map(p => `PR #${p.number} ouverte`), ...(t.proprietaire ? ['au propriétaire'] : []), ...t.avant.map(i => `après ${i}`)] })),
    bloque: lignes.filter(t => t.statut === 'blocked'),
    peu: prendre.length < PEU,
    avis: lignes.filter(t => t.statut === 'review' && t.avis).length >= AVIS_GROUPES,
  };
}

function prsOuvertes() {
  const j = execFileSync('gh', ['pr', 'list', '--repo', DEPOT, '--state', 'open', '--limit', '200', '--json', 'number,title,headRefName,isDraft,updatedAt,author'], { encoding: 'utf8' });
  return JSON.parse(j);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const plan = fs.readFileSync(new URL('../../PLAN.md', import.meta.url), 'utf8');
  let prs = [];
  if (!process.argv.includes('--hors-ligne')) {
    try { prs = prsOuvertes(); } catch { console.log('(gh indisponible : PR ouvertes non lues ; une tâche qui a une PR est prise, regardez-les à la main)'); }
  }
  const r = analyser(plan, prs);
  const court = s => (s.length > 90 ? `${s.slice(0, 89)}…` : s);
  const montrer = (titre, l, f) => { if (l.length) console.log(`\n${titre}\n${l.map(t => `  ${t.id.padEnd(12)} ${(t.sorte ?? '').padEnd(7)} ${f(t)}`).join('\n')}`); };
  if (r.fautes.length) console.log(`Lignes de « Next » à corriger (PLAN.md, « How to use this file ») :\n  ${r.fautes.join('\n  ')}`);
  montrer('Attend le propriétaire', r.attente, t => `${court(t.quoi)} (depuis ${t.depuis})`);
  montrer('En cours', r.enCours, t => `${court(t.tache)} (${t.agent})${t.pr.map(p => ` PR #${p.number}`).join('')}${t.actif ? ' : une session y travaille, la laisser' : ''}${t.immobile ? ' : immobile depuis 3 jours, le dire' : ''}`);
  montrer('À relire ou à fusionner (accord du propriétaire, CI verte)', r.relire, t => `${court(t.tache)}${t.pr.map(p => ` PR #${p.number}`).join('')}`);
  montrer('À prendre, dans cet ordre', r.prendre, t => court(t.tache));
  montrer('Prêtes, mais plus tard', r.plusTard, t => `${court(t.tache)} : ${t.pourquoi.join(', ')}`);
  montrer('Bloquées', r.bloque, t => `${court(t.tache)} : ${court(t.notes)}`);
  if (r.avis) console.log(`\nAu moins ${AVIS_GROUPES} lignes attendent un avis sur iPhone : une seule demande au propriétaire, dans « Waiting on the owner » (boucle.md).`);
  if (r.peu) console.log(`\nMoins de ${PEU} tâches à prendre : remonter du backlog ce que le propriétaire a demandé, ou jouer et écrire des lignes de backlog ; sinon aider celles en cours (boucle.md).`);
}
