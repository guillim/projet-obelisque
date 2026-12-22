import { chromium } from 'playwright';
import fs from 'node:fs';
// Maintiens à l'arrêt (T73) : variété entre voisins, bras près du corps, passages image par image (départ, arrêt, coup, câlin, selfie,
// objet tenu, départ interrompu, horloge décalée), pieds en place pendant les bascules du poids. Captures : qa/postures/.
//   node test/postures.mjs [page] [--vues]     la page en argument sert à mesurer l'ancienne version (elle doit échouer)
const args = process.argv.slice(2), page = args.find(a => !a.startsWith('--')) ?? process.cwd() + '/dist/index.html', vues = args.includes('--vues');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1334, height: 594 }, deviceScaleFactor: 1 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + page + '#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
await p.evaluate(() => { const g = window.__game; g.clock(300000); g.step(2); g.render(); });

const r = await p.evaluate(() => {
  const g = window.__game, P = g.people, N = 36, J = P.probe(0), HAND = [9, 13], FOOT = [16, 20], SH = [7, 11];
  for (let i = 0; i < 60; i++) P.hide(i);
  for (let i = 0; i < N; i++) P.look(i, (i * 7 + 3) % 10, 0x808080);
  const pose = (i, o, t) => { P.probe(i); P.pose(i, { x: i * 2, y: 0, h: 0, phase: 0, speed: 0, ...o }, t); };
  const out = {};
  // 1. Variété : 36 personnes debout depuis longtemps, à cinq instants. Signature : mains par rapport au bassin, bassin par rapport aux pieds.
  const sig = () => [...HAND.flatMap(k => [J[k * 3] - J[0], J[k * 3 + 1] - J[1], J[k * 3 + 2] - J[2]]), 2 * (J[2] - (J[FOOT[0] * 3 + 2] + J[FOOT[1] * 3 + 2]) / 2)];
  const ecart = (a, c) => Math.max(...a.map((v, k) => Math.abs(v - c[k])));
  let paires = 0, pareils = 0, sortes = 1e9;
  for (const T of [1000, 1013.7, 1031.3, 1052.9, 1077.1]) {
    const S = [];
    for (let i = 0; i < N; i++) { P.hide(i); for (let k = 0; k <= 120; k++) pose(i, {}, T - 4 + k / 30); S.push(sig()); }
    for (let i = 0; i + 1 < N; i++) { paires++; if (ecart(S[i], S[i + 1]) < 0.03) pareils++; }
    const chefs = []; for (const s of S) if (!chefs.some(c => ecart(c, s) < 0.06)) chefs.push(s);
    sortes = Math.min(sortes, chefs.length);
  }
  out.voisinsPareils = +(pareils / paires).toFixed(3); out.sortes = sortes;
  // 2. Bras près du corps : dans le maintien simple (rang 10 : l'attente de base ; l'ancienne page ignore le rang et joue son attente),
  // le poignet pend sous l'épaule. Écart latéral poignet − épaule, le pire des 10 profils et des deux bras (m).
  let large = -1e9;
  for (let pf = 0; pf < 10; pf++) { P.hide(0); P.look(0, pf, 0x808080); for (let k = 0; k <= 60; k++) pose(0, { maintien: 10 }, 2000 + k / 30);
    for (const s of [0, 1]) large = Math.max(large, Math.abs(J[HAND[s] * 3 + 2]) - Math.abs(J[SH[s] * 3 + 2])); }
  out.poignetHorsEpaule = +large.toFixed(3); P.look(0, 3, 0x808080);
  // 3. Passages image par image, deux poses par pas de simulation (écrans 120 Hz), horloge décalée de quelques ms : plus grand saut par image
  // des mains et des pieds par rapport au bassin (m), par passage ; et plus grand déplacement d'une cheville posée, dans le monde, debout (m).
  const sauts = {}, ou = {}, note = (nom, v, i, k) => { if (v > (sauts[nom] ?? 0)) { sauts[nom] = v; ou[nom] = i + '@' + k; } };
  let glisse = 0;
  for (let i = 0; i < 12; i++) {
    P.hide(i); const s = { x: i * 2, y: 0, h: 0, v: 0 }; let t = 3000 + i * 7.3, prev = null, f = 0, a0 = null;
    const pas = (nom, n, o, cible = 0) => { for (let k = 0; k < n; k++, f++) {
      if (f % 2 === 0) s.v += Math.max(-4 / 60, Math.min(4 / 60, cible - s.v));
      s.x += s.v / 120;   // position interpolée entre deux pas, comme le rendu du jeu
      t += 1 / 120 + (f % 3 - 1) * 0.002; const oo = typeof o === 'function' ? o(k / 120) : o;
      P.probe(i); P.pose(i, { x: s.x, y: s.y, h: s.h, phase: 0, speed: s.v, ...oo }, t);
      const cur = [...HAND, ...FOOT].map(q => [J[q * 3] - J[0], J[q * 3 + 1] - J[1], J[q * 3 + 2] - J[2]]);
      if (prev) cur.forEach((c, q) => note(nom + (q < 2 ? ' mains' : ' pieds'), Math.hypot(c[0] - prev[q][0], c[1] - prev[q][1], c[2] - prev[q][2]), i, k));
      prev = cur;
      if (nom === 'debout') { const a = FOOT.map(q => [s.x + J[q * 3], J[q * 3 + 2]]); if (a0) a.forEach((c, q) => { glisse = Math.max(glisse, Math.hypot(c[0] - a0[q][0], c[1] - a0[q][1])); }); else a0 = a; }
    } };
    pas('debout', 2400, {});                                             // 20 s : bascules du poids et changements de maintien
    pas('depart', 240, {}, 1.4); pas('arret', 360, {}, 0);                // premier pas depuis le maintien, puis arrêt
    pas('attente', 840, {});                                             // 7 s : le maintien à bras revient
    pas('depart coupe', 18, {}, 1.4); pas('arret', 240, {}, 0); pas('attente', 600, {});   // départ interrompu au bout de 0,15 s
    pas('poing', 110, u => ({ act: 0, actT: u })); pas('apres poing', 200, {}); pas('attente', 600, {});
    pas('poing coupe', 14, u => ({ act: 0, actT: u })); pas('apres poing coupe', 200, {}, 1.4); pas('arret', 300, {}, 0); pas('attente', 600, {});
    pas('pied', 110, u => ({ act: 7, actT: u })); pas('apres pied', 200, {}); pas('attente', 600, {});
    pas('calin', 160, { hug: true }); pas('apres calin', 200, {}); pas('attente', 600, {});
    pas('selfie', 160, { selfie: 2 }); pas('apres selfie', 200, {}); pas('attente', 600, {});
    pas('objet', 160, { hold: true }); pas('apres objet', 200, {}); pas('attente', 400, {});
    pas('parle', 300, { parle: true }); pas('apres parle', 300, {});
  }
  for (const k in sauts) sauts[k] = +sauts[k].toFixed(4);
  out.sauts = sauts; out.ou = ou; out.glisseDebout = +glisse.toFixed(4);
  for (let i = 0; i < N; i++) P.hide(i); P.probe(-1);
  return out;
});
console.log(JSON.stringify({ ...r, ou: undefined }));

// Plafonds, placés entre deux mesures du 22 déc. de ce même scénario : l'ancienne page (b41d9df, « avant ») et celle-ci (PROGRESS.md, T73).
// L'ancienne échoue sur les voisins (0,097), les maintiens distincts (5), les bras (0,088), le départ (0,47 : les bras croisés tombaient en
// une image) et l'arrêt des mains (0,053). Les gestes ont leur propre vitesse (le direct : 0,12 m par image dans les deux pages).
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('ÉCHEC', m); } };
ok(r.voisinsPareils <= 0.06, `voisins dans le même maintien : ${r.voisinsPareils} > 0,06`);
ok(r.sortes >= 8, `maintiens distincts parmi 36 personnes : ${r.sortes} < 8`);
ok(r.poignetHorsEpaule <= 0.05, `poignet à ${r.poignetHorsEpaule} m hors de l'aplomb de l'épaule > 0,05`);
// « apres poing coupe » (un geste retiré en plein élan tombe en une image, 0,60 m ; 0,63 avant T73) n'a pas de plafond : B154.
// « arret pieds » : le pied qui finit son pas, 0,074 m (0,069 avant T73) : B155.
const GESTE = /^(poing|pied|calin|selfie|objet|apres selfie)/, plafond = k => k.startsWith('apres poing coupe') ? Infinity
  : k.endsWith('mains') ? (GESTE.test(k) ? 0.135 : k.startsWith('depart') ? 0.04 : 0.05) : (GESTE.test(k) ? 0.1 : k === 'arret pieds' ? 0.08 : 0.04);
for (const [k, v] of Object.entries(r.sauts)) ok(v <= plafond(k), `saut par image « ${k} » : ${v} m > ${plafond(k)} (personne@image ${r.ou[k]})`);
ok(r.glisseDebout <= 0.01, `cheville déplacée de ${r.glisseDebout} m debout > 0,01`);
ok(!errs.length, 'erreurs de page : ' + errs.join(' | '));

if (vues) {
  fs.mkdirSync('../qa/postures', { recursive: true });
  const rangee = async (nom, mt, cams) => { for (const [vue, v] of Object.entries(cams)) {
    await p.evaluate(({ v, mt }) => { const g = window.__game, P = g.people, n = mt ? mt.length : 7, cam = { x: 28.2, z: 41.2 }, ox = cam.x + 9, oy = -cam.z;
      const PF = [3, 0, 7, 4, 1, 8, 5, 2, 6, 9], COL = [0x3b6ea5, 0xc9c2b0, 0x7a3b3b, 0x2f2f33, 0x5c7a4a, 0xd9d2c5, 0x8a6a3a, 0x40506a, 0xa04a5a, 0x556b2f];
      for (let i = 0; i < 60; i++) P.hide(i);
      for (let k = 0; k <= 180; k++) for (let j = 0; j < n; j++) { const i = 40 + j; if (k === 0) P.look(i, PF[j % 10], COL[j % 10]);
        P.pose(i, { x: ox + (j % 2) * 0.5, y: oy + (j - (n - 1) / 2) * 0.95, h: Math.PI + (j - (n - 1) / 2) * 0.2, phase: 0, speed: 0, near: true, ...(mt ? { maintien: mt[j] } : {}) }, 300 + k / 60); }
      g.shot(ox + v[0], v[1], -(oy + v[2]), ox, v[3], -oy, v[4] || g.camEtat().fov);
    }, { v, mt });
    await p.screenshot({ path: `../qa/postures/${nom}-${vue}.jpg`, type: 'jpeg', quality: 88 }); } };
  // caméra du jeu (6 m derrière, 2,9 m de haut, champ du jeu) reculée de 3 m comme pour un groupe croisé, puis à 3 m, de face et de dos
  const CAMS = { jeu: [-6, 2.9, 0, 1.0, 0], trois: [-3, 1.45, 0, 1.0, 34], dos: [3.4, 1.45, 0.6, 1.0, 34] };
  await rangee('rangee', null, CAMS); await rangee('tous', [0, 1, 2, 5, 6, 7, 8, 10, 11], CAMS);
}
console.log(fail ? fail + ' contrôle(s) en échec' : 'postures : tous les contrôles passent');
await b.close(); if (fail) process.exit(1);
