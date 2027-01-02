// T1470 : quatre images fixes avant et après (« ?corps=1 »), sur un passant du modèle h1, bras plié devant le torse, même pose et même horloge.
// Ouvre le jeu une fois par état : ne se lance qu'avec l'accord du propriétaire (docs/regles/verifications.md).
// Usage, depuis client/, après npm run build : node --import ./test/avec-paquet.mjs test/t1470-vues.mjs <dossier> [vues] [états avant,apres]
import { lancer } from './navigateur.mjs';
import { mkdirSync } from 'node:fs';
const [dossier, vues = 'soleil-2m,soleil-8m,ombre-2m,ombre-8m', etats = 'avant,apres'] = process.argv.slice(2);
if (!dossier) throw new Error('usage : t1470-vues.mjs <dossier> [vues] [états]');
mkdirSync(dossier, { recursive: true });
const b = await lancer();
for (const etat of etats.split(',')) {
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 })).newPage();
  await p.goto('file://' + process.cwd() + '/dist/index.html' + (etat === 'apres' ? '?corps=1' : '') + '#test'); await p.waitForFunction(() => window.__game);
  await p.addStyleTag({ content: '#hud,#emote,#plan,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
  for (const vue of vues.split(',')) {
    const [cote, loin] = vue.split('-'), d = parseFloat(loin);
    await p.evaluate(([cote, d]) => { const g = window.__game, P = g.people, X = 40, Y = -5;
      for (let i = 0; i < 36; i++) { const q = g.peds[i]; q.st.x = -70; q.st.y = 112; }
      g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
      // le soleil vient de (-0,92 ; -0,39) dans le plan du jeu (soleil.ts, SH) ; côté ombre, le corps lui tourne le dos
      const soleil = Math.atan2(-0.39, -0.92), h = (cote === 'soleil' ? soleil + 0.5 : soleil + Math.PI - 0.5), c = h + (cote === 'soleil' ? -0.35 : 0.35);
      // un passant de modèle h1 : la place de chacun choisit son modèle, rangé dans l'ordre d'arrivée
      const h1 = g.proches.etat().modeles.indexOf('h1');
// celui aux habits les plus clairs (rangs de HAUTS et BAS, tenues.ts) : une ombre se juge mal sur du bleu nuit
      const clairs = [0, 13, 11, 1, 8, 4, 5, 14, 9, 10, 12, 6], rang = (t, v) => { const r = t.indexOf(+v); return r < 0 ? 99 : r; };
      const note = k => { const [m, haut, bas] = P.proches(k).tenue.split('/'); return +m === h1 ? rang(clairs, haut) * 10 + rang([3, 0, 2, 6, 4], bas) : 1e9; };
      const i = [...Array(36).keys()].reduce((a, k) => note(k) < note(a) ? k : a, 0); if (note(i) === 1e9) throw new Error('aucun passant h1');
      for (let k = 0; k < 90; k++) P.pose(i, { x: X, y: Y, h, phase: 0, speed: 0, hold: true }, 100 + k / 30);
      const cx = X + Math.cos(c) * d, cz = -(Y + Math.sin(c) * d); P.commit(cx, cz);
      g.shot(cx, 1.6, cz, X, d > 4 ? 1 : 1.25, -Y, d > 4 ? 60 : 45); }, [cote, d]);
    await p.screenshot({ path: `${dossier}/${etat}-${vue}.jpg`, type: 'jpeg', quality: 92 });
  }
  await p.close();
}
await b.close();
