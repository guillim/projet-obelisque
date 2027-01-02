// Captures des acteurs de l'Assaut (T1462) : node test/assaut-acteurs/vues.mjs <dossier> [groupe…]. Une image par groupe, vues en mosaïque ; TAILLE=1688x780 : la finesse du téléphone. RACINE=<client> photographie une autre copie (l'avant).
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { lancer } from '../navigateur.mjs';

const P = Math.PI / 180, moi = (arme, plus = {}) => ({ camp: 'attaque', enMain: arme, x: 0, y: -14, yaw: 90 * P, ...plus });
// première personne : [nom, arme, état, réglages de la vue]
const fp = (arme, plus = {}, vue = {}) => ({ cam: [0, -14, 1.65, 90, 3], moi: 0, champ: plus.vise ? 44 : 58, qui: [moi(arme, plus)], ...vue });
const ARMES = ['assaut', 'carabine', 'pm', 'pompe', 'precision', 'pistolet', 'pistolet_lourd', 'couteau'], DUREE = { assaut: 2.5, carabine: 2.8, pm: 2.2, pompe: 3, precision: 3.4, pistolet: 2.2, pistolet_lourd: 2.2 };
const lui = (camp, x, y, cap, plus = {}) => ({ camp, x, y, yaw: cap * P, enMain: camp === 'attaque' ? 'assaut' : 'carabine', ...plus });
const face = (d, plus = {}, c = {}) => ({ cam: [0, -14, 1.65, 90, -3], champ: 58, qui: [lui('attaque', -0.28 * d, -14 + d, -60, plus), lui('defense', 0.28 * d, -14 + d, -120, plus)], ...c });
const duo = (x, y, e, cap = -90, plus = {}) => [lui('attaque', x - e, y, cap + 30, plus), lui('defense', x + e, y, cap - 30, plus)];
/** Lisibilité à 40 m : cour au soleil, cour à l'ombre, galerie (mesurées par `contraste` quand MESURE=1). */
const LISIBLE = [{ cam: [0, -54, 1.65, 90, 0], champ: 20, qui: duo(-0.9, -14, 0.9) }, { cam: [0, -54, 1.65, 95, 0], champ: 20, qui: duo(-4.9, -14, 0.6) }, { cam: [29, -12, 1.65, 90, 0], champ: 20, qui: duo(30, 28, 0.35) }, { cam: [-10, 20, 1.65, 0, 0], champ: 20, qui: [lui('attaque', 29, 20.2, 180), lui('defense', 29, 21.6, 180)] }, { cam: [0, -54, 1.65, 90, 0], champ: 20, qui: [lui('attaque', -0.9, -14, 90, { arme: 'precision' }), lui('defense', 0.9, -14, 0, { z: 0 })] }];
export const VUES = {
  lisible: LISIBLE,
  repos: ARMES.map(a => fp(a, a === 'carabine' || a === 'pistolet' ? { camp: 'defense' } : {})), vise: ARMES.slice(0, 7).map(a => fp(a, { vise: true })),
  tir: ARMES.slice(0, 7).map(a => fp(a, { tir: 0 })), recharge: ['assaut', 'carabine', 'pompe', 'pistolet'].flatMap(a => [0.78, 0.5].map(k => fp(a, { recharge: DUREE[a] * k }))),
  // ombre du porche, course, virage
  ambiance: [fp('assaut', {}, { cam: [0, 27, 1.65, 90, 3] }), fp('assaut', { vy: 5, vx: 0 }), fp('carabine', { camp: 'defense' }, { tourne: 200 }), fp('assaut', {}, { cam: [0, -14, 1.65, 270, 3] })],
  pres: [face(2, {}, { champ: 50 }), face(2, { vise: true, tir: 0 }, { champ: 50 }), { cam: [0, -14, 1.65, 90, -3], champ: 50, qui: [lui('attaque', -0.5, -12, 90), lui('defense', 0.5, -12, 90)] }, face(2, { accroupi: true }, { champ: 50 })],
  loin: [face(10), face(10, { vy: 5 }), ...[20, 58].map(champ => ({ cam: [0, -54, 1.65, 90, 0], champ, qui: [lui('attaque', -1.5, -14, -60), lui('defense', 1.5, -14, -120), lui('attaque', -4, -15, 20, { vx: 4.5 }), lui('defense', 4, -15, 160, { vx: -4.5 })] }))],
  mort: [0.1, 0.25, 0.4, 0.55, 0.7, 1.6].map(mort => face(4, { mort }, { cam: [0, -14, 1.65, 90, -12], duree: mort + 0.5 })),
  effets: [0.02, 0.1, 0.3, 0.8, 1.8].map(t => ({ cam: [0, -14, 1.65, 90, 1], qui: [lui('attaque', -3, -7, 90)], duree: t + 0.3, explosion: [1, -4, 0.05, t] })),
  souffle: [0.03, 0.08, 0.16, 0.3, 0.6, 1.2, 2.5].map(t => ({ cam: [0, -14, 1.65, 90, 1], champ: 50, qui: [], duree: t + 0.3, explosion: [0, -7, 0.05, t] })),
  impacts: [0.05, 0.12, 0.25, 0.6, 2.5].flatMap(t => [['pierre', 'sable'], ['bois', 'metal']].map(([a, c]) => ({ cam: a === 'pierre' ? [3, -22, 1.65, 0, -8] : [12.5, -25.3, 1.65, 0, -6], champ: 50, qui: [], duree: t + 0.3, impacts: a === 'pierre' ? [[7, -21.3, 1.5, -1, 0, 0, a, t], [7, -22.3, 1.9, -1, 0, 0, a, t], [5.4, -22.5, 0, 0, 0, 1, c, t]] : [[16, -24.9, 1.5, -1, 0, 0, a, t], [16, -25.7, 1.5, -1, 0, 0, c, t]] }))),
  // le pire cas : huit soldats tout près, neuf armes au sol, arme en main, tirs
  plein: [{}, { explosion: [-1, -6.5, 0.05, 0.3], fumee: [2.5, -6, 0, 1] }].map(plus => ({ cam: [0, -14, 1.65, 90, -3], moi: 0, champ: 58, qui: [moi('carabine', { camp: 'defense' }), ...[0, 1, 2, 3, 4, 5, 6].map(k => lui(k & 1 ? 'defense' : 'attaque', -3.6 + k * 1.2, -8 + k % 3, k & 1 ? -120 : -60, { tir: 0 }))], sol: ['assaut', 'carabine', 'pm', 'pompe', 'precision', 'assaut', 'carabine', 'precision', 'pistolet'].map((a, k) => [a, -2.4 + k * 0.6, -10.6]), ...plus })),
  ombre: [[0, 27], [30, 2], [29.3, -11]].map(([x, y]) => ({ cam: [x, y, 1.65, 90, -4], qui: [lui('attaque', x - 1, y + 4, -60), lui('defense', x + 1, y + 4, -120)], sol: [['assaut', x - 0.3, y + 2.5], ['carabine', x + 0.6, y + 2.6]] })),
};
if (process.argv[1]?.endsWith('vues.mjs') && process.argv[2]) {
  const [L0, H0] = (process.env.TAILLE ?? '900x416').split('x').map(Number), [dossier, ...noms] = process.argv.slice(2), dir = path.resolve(dossier), root = process.env.RACINE ?? path.join(import.meta.dirname, '..', '..'), port = Number(process.env.MULTI_PORT ?? 2600 + 1462); fs.mkdirSync(dir, { recursive: true });
  const s = await createServer({ root, logLevel: 'error', server: { port, strictPort: true, hmr: false } }); await s.listen(); const b = await lancer({ logiciel: true });
  try {
    const p = await b.newPage({ viewport: { width: L0, height: H0 } }); p.on('console', m => { if (m.type() === 'error' || /shader error|GL_INVALID/i.test(m.text())) console.log(m.text().slice(0, 900)); }); p.on('requestfailed', q => console.log('ÉCHEC', q.url())); p.on('pageerror', e => console.log('PAGE', e.message));
    await p.goto(`http://localhost:${port}/test/assaut-acteurs/page.html`); await p.waitForFunction('window.pret', null, { timeout: 90000 });
    for (const n of noms.length ? noms : Object.keys(VUES)) {
      const l = VUES[n], col = l.length > 4 ? (l.length > 6 ? 3 : 2) : 2, info = await p.evaluate(async ([l, col, L, H]) => {
        const c = document.createElement('canvas'); c.width = L * col; c.height = H * Math.ceil(l.length / col); const x = c.getContext('2d'), out = [];
        l.forEach((v, i) => { out.push(window.voir(v)); x.drawImage(document.querySelector('canvas'), i % col * L, Math.floor(i / col) * H, L, H); }); window.planche = c.toDataURL('image/jpeg', 0.9); return out;
      }, [l, col, L0, H0]);
      if (process.env.MESURE) for (const v of l) console.log('contraste', JSON.stringify(await p.evaluate(v => window.contraste(v), v)));
      fs.writeFileSync(path.join(dir, `${n}.jpg`), Buffer.from((await p.evaluate('window.planche')).split(',')[1], 'base64')); console.log(n, info.map(i => `${i.acteurs[0]}/${i.acteurs[1]} (${i.tout[0]}/${i.tout[1]})`).join(' · '), 'programmes', info[0].programmes);
    }
  } finally { await b.close(); await s.close(); }
}
