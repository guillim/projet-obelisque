// Vérification complète (CLAUDE.md §7) en une commande : `npm run check` (depuis client/).
// Chaque étape écrit sa sortie intégrale dans qa/.logs/<étape>.log ; seul un résumé compact est affiché.
// Options : --fast (tsc, vitest, build) · --only=a,b · --skip=a,b · --seq=nom[,nom] (anim) · --keep=glob[,glob] · --par (captures en parallèle)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // client/
process.chdir(root);
const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const list = v => (typeof v === 'string' ? v.split(',').filter(Boolean) : []);
const logDir = path.join(root, '..', 'qa', '.logs'); fs.mkdirSync(logDir, { recursive: true });

const node = f => ['node', [`test/${f}.mjs`]];
const STEPS = [
  { name: 'tsc', cmd: ['npx', ['tsc', '--noEmit']], fast: true },
  { name: 'vitest', cmd: ['npx', ['vitest', 'run']], fast: true },
  { name: 'build', cmd: ['npx', ['vite', 'build']], fast: true },
  { name: 'server', cmd: ['npm', ['run', 'build', '--prefix', '../server']] },
  { name: 'shots', cmd: node('shots'), cap: true },
  { name: 'cast', cmd: node('cast'), cap: true },
  { name: 'looks', cmd: node('looks'), cap: true },
  { name: 'env', cmd: node('env'), cap: true },
  { name: 'cars', cmd: node('cars'), cap: true },
  { name: 'anim', cmd: node('anim'), env: opt.seq ? { SEQ: String(opt.seq) } : {} },
  { name: 'visages', cmd: node('visages') },
  { name: 'punch', cmd: node('punch') },
  { name: 'kick', cmd: node('kick') },
  { name: 'takedown', cmd: node('takedown') },
  { name: 'npc', cmd: node('npc') },
  { name: 'emote', cmd: node('emote') },
  { name: 'voitures', cmd: node('voitures') },
  { name: 'ballon', cmd: node('ballon') },
  { name: 'ami', cmd: node('ami') },
  { name: 'calin', cmd: node('calin') },
  { name: 't5', cmd: node('t5') },   // poses du câlin, des chutes, du sol, du relevé et de la prise (planches qa/t5/)
  { name: 'crepes', cmd: node('crepes') },
  { name: 'but', cmd: node('but') },
  { name: 't43', cmd: node('t43') },
  { name: 'concert', cmd: node('concert') },
  { name: 'densite', cmd: node('densite') },
  { name: 'sol', cmd: node('sol') },
  { name: 'mobilier', cmd: node('mobilier') },
  { name: 'ouvertures', cmd: node('ouvertures') },
  { name: 'dorures', cmd: node('dorures') },
  { name: 'saison', cmd: node('saison') },
  { name: 'contact', cmd: node('contact') },
  { name: 'mouvement', cmd: node('mouvement') },   // T49 : champ selon la vitesse, fumée et poussière, vent, secousse
  { name: 'lointain', cmd: node('lointain') },
  { name: 'reflets', cmd: node('reflets') },
  { name: 'ressemblance', cmd: node('ressemblance') },   // T42 : vues des photos du propriétaire, granit gris, vasques de bronze
  { name: 't48', cmd: node('t48') },   // T48 : relief des façades proches (bascule à 45 m, budgets des vues, pierre crème)
  { name: 'hd', cmd: node('hd') },   // T52 : paquet de textures photo (sert la page en http : port HD_PORT, défaut 2671)
  { name: 't47', cmd: node('t47'), cap: true },   // voiture détaillée : planches qa/t47/ et 8 contrôles
  { name: 't44', cmd: node('t44'), cap: true },   // coups variés : expressions, planches qa/t44/jeu-*.jpg
  { name: 'accueil', cmd: node('accueil') },
  { name: 'hud', cmd: node('hud') },
  { name: 'demarrage', cmd: node('demarrage') },   // T34 : rien de neuf au GPU après le départ, indicateur de chargement
  { name: 'perf', cmd: node('perf') },
  { name: 'charge', cmd: node('charge') },
  { name: 'multi', cmd: node('multi') },
  { name: 'regression', cmd: node('regression') },   // T58 : vues fixes contre la référence (planche qa/regression/planche.jpg)
  { name: 'docs', cmd: node('docs'), fast: true },   // T58 : PLAN « Next », carte du §5, commentaires avaleurs, noms interdits
];
let steps = STEPS;
if (opt.fast) steps = steps.filter(s => s.fast);
if (opt.only) steps = steps.filter(s => list(opt.only).includes(s.name));
if (opt.skip) steps = steps.filter(s => !list(opt.skip).includes(s.name));
const unknown = [...list(opt.only), ...list(opt.skip)].filter(n => !STEPS.some(s => s.name === n));
if (unknown.length) { console.error('étape inconnue :', unknown.join(', '), '— étapes :', STEPS.map(s => s.name).join(', ')); process.exit(2); }

const run = step => new Promise(resolve => {
  const logPath = path.join(logDir, step.name + '.log'), out = fs.createWriteStream(logPath), t0 = Date.now();
  const child = spawn(step.cmd[0], step.cmd[1], { cwd: root, env: { ...process.env, ...step.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  child.stdout.pipe(out, { end: false }); child.stderr.pipe(out, { end: false });
  const kill = setTimeout(() => { out.write('\n[check] délai dépassé (20 min), arrêt\n'); child.kill('SIGKILL'); }, 20 * 60e3);
  const done = code => { clearTimeout(kill); out.end(() => resolve({ step, code, ms: Date.now() - t0, logPath })); };
  child.on('error', e => { out.write(String(e)); done(127); });
  child.on('close', done);
});

// Lecture du journal : chiffres clés et verdict
const range = a => a.length ? (Math.min(...a) === Math.max(...a) ? `${a[0]}` : `${Math.min(...a)}-${Math.max(...a)}`) : '?';
function analyse(r) {
  const text = fs.readFileSync(r.logPath, 'utf8'), lines = text.split('\n'), n = r.step.name;
  let ok = r.code === 0, info = [];
  if (n === 'vitest') {
    const m = text.match(/Tests\s+(?:(\d+) failed \| )?(\d+) passed(?: \| \d+ \w+)? \((\d+)\)/);
    info.push(m ? `${m[2]}/${m[3]} tests` : 'tests ?'); if (m?.[1]) ok = false;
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
  for (const l of lines) {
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
  const key = L.filter(l => /error|erreur|fail|échec|Error:/i.test(l) && !/^(console|errs|erreurs page)\s*:?\s*\[\]\s*$/.test(l));
  return (key.length ? key : L).slice(-15).map(l => '    ' + l.slice(0, 200));
}

const T0 = Date.now(), results = [];
const group = opt.par ? steps.filter(s => s.cap) : [];
for (let i = 0; i < steps.length; i++) {
  const s = steps[i];
  if (opt.par && s.cap) {
    if (s !== group[0]) continue;   // le groupe part d'un seul coup avec sa première étape
    results.push(...await Promise.all(group.map(run)));
  } else results.push(await run(s));
  const last = results[results.length - 1];
  if (!opt.keepGoing && s.fast && last.code !== 0 && s.name !== 'vitest') { /* une compilation cassée rend la suite inutile */ if (s.name === 'tsc' || s.name === 'build') { for (const t of steps.slice(i + 1)) results.push({ step: t, skipped: true }); break; } }
}
let failed = 0; const out = [];
for (const r of results) {
  if (r.skipped) { out.push(`SKIP  ${r.step.name.padEnd(7)} (étape précédente en échec)`); continue; }
  const a = analyse(r); if (!a.ok) failed++;
  out.push(`${a.ok ? 'ok   ' : 'FAIL '} ${r.step.name.padEnd(7)} ${fmt(r.ms).padStart(6)}  ${a.info}`);
  if (!a.ok) { out.push(...tail(r.logPath)); out.push(`    journal : ${path.relative(process.cwd(), r.logPath)}`); }
}
// --keep : ne garder des captures suivies par git que celles qui correspondent aux motifs
if (opt.keep) {
  const pats = list(opt.keep).map(g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$'));
  const tracked = execFileSync('git', ['ls-files', '../qa'], { cwd: root, encoding: 'utf8' }).split('\n').filter(f => /\.jpg$/.test(f));
  const drop = tracked.filter(f => !pats.some(p => p.test(path.basename(f)) || p.test(f)));
  if (drop.length) execFileSync('git', ['checkout', '--', ...drop], { cwd: root });
  out.push(`keep : ${tracked.length - drop.length} capture(s) gardée(s), ${drop.length} restaurée(s)`);
}
out.push(`${failed ? 'ÉCHEC' : 'OK'} : ${results.length} étape(s), ${fmt(Date.now() - T0)}${failed ? `, ${failed} en échec` : ''}`);
console.log(out.join('\n'));
process.exit(failed ? 1 : 0);
