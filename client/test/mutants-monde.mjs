// T62b : chaque contrôle porté sans navigateur (vitest) doit échouer quand sa fonction est cassée. Ce script casse le code une
// mutation à la fois (remplacement exact, présent une seule fois), lance le seul test visé, vérifie qu'il échoue, puis remet le
// fichier tel quel. node test/mutants-monde.mjs [filtre] — une ligne par mutation ; code de sortie non nul si une mutation survit.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { reserver } from './verrou-dist.mjs';
const R = path.resolve(import.meta.dirname, '../..');
// [ancien contrôle (script : libellé abrégé), fichier, avant, après, fichier de test, motif -t]
const M = [
  // densite.mjs → densite-vie.test.ts
  ['densite : six volées, aucune à moins de 4,7 m', 'shared/pigeons.ts', 'f.vu = true; if (near && near(q[0], q[1], CALME))', 'f.vu = true; if (false)', 'densite-vie', 'six volées'],
  ['densite : promeneur à 8 m / 2 m, reposée loin', 'shared/pigeons.ts', '|| (near && near(q[0], q[1], FLEE_P, true))', '|| false', 'densite-vie', 'un promeneur à 8 m'],
  ['densite : autre appui occupé', 'shared/pigeons.ts', '(near && near(x, y, CALME, true)) || ', '', 'densite-vie', 'autre point'],
  ['densite : au pas non, en courant oui', 'shared/pigeons.ts', 'return Math.min(6, Math.max(0, (v - 1.8) * 1.5));', 'return 0 * v;', 'densite-vie', 'le joueur au pas'],
  ['densite : posés à 9 m, envolés à 2,5 m', 'shared/pigeons.ts', 'FLEE_R = 4.2,', 'FLEE_R = 2.0,', 'densite-vie', 'posés à 9 m'],
  ['densite : au volant à 15 m', 'shared/pigeons.ts', 'CAR_T = 1;', 'CAR_T = 0;', 'densite-vie', 'au volant'],
  ['densite : marcheur 2,3 m en 2 s', 'shared/ambiance.ts', 'export const AMB_V = 1.15,', 'export const AMB_V = 1.0,', 'densite-vie', 'un marcheur avance'],
  ['densite : voiture garée solide à pied', 'shared/world.ts', "for (const c of PARKED) for (const o of [-PARKED_OFF, 0, PARKED_OFF]) STATICS.push(", "for (const c of PARKED.slice(0, 0)) for (const o of [-PARKED_OFF, 0, PARKED_OFF]) STATICS.push(", 'densite-vie', 'voiture garée'],
  ['densite : marcheur contourne le joueur', 'shared/ambiance.ts', 'if (ah < -R - 0.6 || ah > LOOK + b.r ||', 'if (true || ah > LOOK + b.r ||', 'densite.test', 'contourné sans contact'],
  // t43.mjs → selfie.test.ts
  ['t43 : seul, immobile, dos au lieu', 'shared/comportements/selfie.ts', 'cap: (g, i) => g.fx[i],', 'cap: (g, i) => g.fx[i] + Math.PI,', 'selfie', 'seul'],
  ['t43 : deux photos puis repart', 'shared/comportements/selfie.ts', 'if (g.sn[i] > 1) {', 'if (g.sn[i] > 9) {', 'selfie', 'deux photos'],
  ['t43 : voisins serrés, tournés, penchés', 'shared/comportements/selfie.ts', 'HUDDLE = 0.62,', 'HUDDLE = 1.2,', 'selfie', 'groupe'],
  ['t43 : bousculé, la pose cesse', 'shared/comportements/selfie.ts', 'PUSHED = 0.4;', 'PUSHED = 0.9;', 'selfie', 'bousculé'],
  // but.mjs → but.test.ts (déjà là, T51)
  ['but : le groupe bavarde, tourné vers le meneur', 'shared/comportements/groupe.ts', 'SUIT.fh = Math.atan2(L.st.y - s.y, L.st.x - s.x);', 'SUIT.fh = NaN;', 'but.test', 'un groupe s'],
  ['but : il attend au bord', 'shared/comportements/traverser.ts', 'SEE_V * m.v)) return false;', 'SEE_V * m.v)) continue;', 'but.test', 'il attend au bord'],
  ['but : voie libre, il traverse en pressant le pas', 'shared/comportements/etat.ts', 'V_HURRY = 1.9;', 'V_HURRY = 1.15;', 'but.test', 'en pressant le pas'],
  ['but : il regarde un lieu puis repart', 'shared/comportements/regarder.ts', 'kind: K_LOOK, quand: () => true,', 'kind: K_LOOK, quand: () => false,', 'but.test', 'regarde un lieu'],
  // crepes.mjs → crepes.test.ts (déjà là, T26)
  ['crepes : la file se forme, au plus 4', 'shared/comportements/file-crepes.ts', 'export const Q_MAX = 4,', 'export const Q_MAX = 6,', 'crepes.test', 'au plus 4'],
  ['crepes : un promeneur repart crêpe en main', 'shared/comportements/file-crepes.ts', 'export const HOLD_T = 90;', 'export const HOLD_T = 0;', 'crepes.test', 'repart avec sa crêpe'],
  ['crepes : le joueur fait la queue, servi', 'shared/comportements/file-crepes.ts', 'ME_JOIN = 1.0,', 'ME_JOIN = -1,', 'crepes.test', 'le joueur fait la queue'],
  ['crepes : vendeur frappé / câliné reste dans le camion', 'shared/comportements/file-crepes.ts', 'if (calmPed(v) && !go[VENDOR]) {', 'if (false) {', 'crepes.test', 'poussé dehors'],
  // ballon.mjs → balloon.test.ts (déjà là, T25)
  ['ballon : à 10 m, montée lisible', 'shared/balloon.ts', 'export const BAL_TOP = 10;', 'export const BAL_TOP = 12;', 'balloon.test', 'monte doucement'],
  ['ballon : dérive au joystick', 'shared/balloon.ts', 'export const BAL_DRIFT = 1.5;', 'export const BAL_DRIFT = 0.5;', 'balloon.test', 'dérive au joystick'],
  ['ballon : redescend seul à 1 m/s, posé', 'shared/balloon.ts', 'export const BAL_DESC = 1.0;', 'export const BAL_DESC = 2.0;', 'balloon.test', 'reste en l'],
  ['ballon : poteau vide puis ballon revenu', 'shared/balloon.ts', 'export const BAL_RESPAWN = 60;', 'export const BAL_RESPAWN = 5;', 'balloon.test', 'reparaissent'],
  ['ballon : un promeneur s\'envole', 'shared/balloon.ts', 'BAL_PED_P = 0.35;', 'BAL_PED_P = 0;', 'balloon.test', 'un promeneur en prend'],
  ['ballon : descente au-dessus d\'un objet, glisse hors de l\'aplomb', 'shared/balloon.ts', 'export const BAL_CLEAR = 3;', 'export const BAL_CLEAR = 0;', 'balloon.test', 'descente'],
  // voitures.mjs → voitures.test.ts (déjà là, T21)
  ['voitures : elle freine et s\'arrête pour un marcheur', 'shared/traffic.ts', 'const PERSON_DECEL = 4, LOOK = 26,', 'const PERSON_DECEL = 4, LOOK = 0,', 'voitures.test', 'personne'],
  ['voitures : une remplaçante revient', 'shared/traffic.ts', 'export const replaceDelay = (i: number, gen: number) => 30 +', 'export const replaceDelay = (i: number, gen: number) => 3000 +', 'voitures.test', 'remplaçante'],
  ['voitures : voiture libre contre un potelet', 'shared/car.ts', 'const q = props[i]; if (q.down ||', 'const q = props[i]; if (true ||', 'voitures.test', 'potelet'],
  // ouvertures.mjs → ouvertures.test.ts (déjà là, T33a)
  ['ouvertures : voiture à 16 m/s et marcheur arrêtés', 'shared/world.ts', 'for (const [x, y, hw, hh, tag] of CLOSURE_BOXES) STATICS.push(', 'for (const [x, y, hw, hh, tag] of CLOSURE_BOXES.slice(0, 0)) STATICS.push(', 'ouvertures.test', '16 m/s'],
  ['ouvertures : lisse levée pour une voiture automatique, retombe', 'shared/world.ts', 'setGate(arm, Math.max(Math.min(gateTarget(arm, cars), GATE_LIFT[arm] + dt / GATE.lever), GATE_LIFT[arm] - dt / GATE.drop));', 'setGate(arm, 0);', 'ouvertures.test', 'ne se lève que'],
  // concert.mjs → concert.test.ts (déjà là, T24)
  ['concert : la foule s\'écarte sans traverser, se referme', 'shared/concert.ts', 'export const SPEC_N = 150, SPEC_R = 0.24;', 'export const SPEC_N = 150, SPEC_R = 0.12;', 'concert.test', 'traverse la foule'],
  // multi.mjs → relais.test.ts (serveur réel)
  ['multi : pseudos nettoyés, pseudo non valable remplacé', 'server/index.ts', 'p.name = nameOr(msg.name, p.id);', 'p.name = String(msg.name);', 'relais', 'pseudo'],
  ['multi : chat désigné, rôle passé', 'server/index.ts', '< (it.m === 0 && o.m === 0 ? 1.4 : 3.4)', '< 0', 'relais', 'chat'],
  ['multi : saut isolé ignoré', 'server/index.ts', '&& ++p.jumps < 5) {', '&& ++p.jumps < 0) {', 'relais', 'saut isolé'],
  ['multi : voiture prise, vue, refusée, reprise', 'server/index.ts', 'c.owner === -1 && (msg.re', '(msg.re', 'relais', 'voiture : Alice'],
  ['multi : câlin, léthargie, refus, délai', 'server/index.ts', '!lulled(to, now) && now / 1000 >= to.safe', 'now / 1000 >= to.safe', 'relais', 'câlin'],
  ['multi : coup varié relayé, chute au 3e', 'server/index.ts', 'const d = Math.hypot(to.x - p.x, to.y - p.y) || 1, k = countPunch(to.pc, now / 1000);', 'const d = Math.hypot(to.x - p.x, to.y - p.y) || 1, k = 1;', 'relais', 'coup varié'],
  ['multi : coup de pied pendant le titubement', 'server/index.ts', 'k = countKick(to.pc, now / 1000 < to.stagT, now / 1000);', 'k = countKick(to.pc, false, now / 1000);', 'relais', 'coup de pied'],
  ['multi : plaquage relayé, immunité au relevé', 'server/index.ts', 'to.safe = t + duoFreeAt(-1) + TAKE_RISE + TAKE_IMMUNE;', 'to.safe = 0;', 'relais', 'plaquage'],
  ['multi : promeneur vu au même endroit', 'server/index.ts', 'for (const q of room.players.values()) if (q !== p) send(q, o);', '', 'relais', 'un promeneur agit'],
  ['multi : défenses de l\'ami', 'server/index.ts', 'if (!f || !hb || hb.prov ||', 'if (!f || !hb ||', 'relais', 'ami'],
  ['multi : ballon tenu par le serveur', 'server/index.ts', 'const ok = now >= room.bal[i] && (', 'const ok = (', 'relais', 'ballon'],
  ['multi : voiture de la circulation prise', 'server/index.ts', 'a.v < AI_TAKE_V + 0.6', 'a.v < -1', 'relais', 'circulation'],
];
// Survivants connus : aucun depuis la reprise des tests tautologiques (T62b, 21 déc.) ; un nouveau survivant fait échouer le script.
const CONNUS = new Set([]);
const only = process.argv[2];
let survived = 0;
const base = new Map();
// B132 : relais construit server/dist avec le code muté. Seul dessus, et le serveur intact est reconstruit à la fin.
let rendre;
try { rendre = reserver(); } catch (e) { console.log('REFUS', e.message); process.exit(1); }
process.env.SERVEUR_RESERVE = String(process.pid);
try {
for (const [label, file, from, to, test, pat] of M) {
  if (only && !label.includes(only) && !test.includes(only)) continue;
  const f = path.join(R, file), src = fs.readFileSync(f, 'utf8'), n = src.split(from).length - 1;
  if (n !== 1) { console.log(`INTROUVABLE (${n})`, label, '—', file); survived++; continue; }
  // le même filtre doit passer sur le code intact, sinon la « mise à mort » ne prouve rien (relais : fichier entier, ses tests s'enchaînent)
  const args = test === 'relais' ? ['vitest', 'run', `test/${test}`] : ['vitest', 'run', `test/${test}`, '-t', pat], key = args.join(' ');
  if (!base.has(key)) { const b = spawnSync('npx', args, { cwd: path.join(R, 'client'), encoding: 'utf8', timeout: 180000 }); base.set(key, b.status === 0 && /Tests\s+\d+ passed/.test((b.stdout ?? '') + (b.stderr ?? ''))); }
  if (!base.get(key)) { console.log('BASE ROUGE', label, '—', key); survived++; continue; }
  fs.writeFileSync(f, src.replace(from, to));
  let r;
  try { r = spawnSync('npx', args, { cwd: path.join(R, 'client'), encoding: 'utf8', timeout: 180000 }); }
  finally { fs.writeFileSync(f, src); }
  const out = (r.stdout ?? '') + (r.stderr ?? ''), failed = /Tests\s+\d+ failed/.test(out), ran = /Tests\s+.*\d+ (passed|failed)/.test(out);
  const ok = r.status !== 0 && failed;
  if (!ok && !CONNUS.has(label)) survived++;
  console.log(ok ? 'TUÉE  ' : CONNUS.has(label) ? 'CONNU ' : ran ? 'SURVIT' : 'ERREUR', label, `(${file})`, ok ? '' : (out.match(/Tests .*/) ?? [''])[0]);
}
} finally {
  const b = spawnSync('npm', ['run', 'build'], { cwd: path.join(R, 'server'), encoding: 'utf8' });
  rendre();
  if (b.status !== 0) { console.log('ÉCHEC server/dist non reconstruit : lancer npm run build dans server/', b.stderr); survived++; }
}
console.log(survived ? `${survived} mutation(s) sans effet ou introuvable(s)` : 'toutes les mutations font échouer leur test');
process.exit(survived ? 1 : 0);
