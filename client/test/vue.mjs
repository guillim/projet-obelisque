// Outil de mise au point : node test/vue.mjs sortie.jpg profil x y z cx cy cz [fov] [couleur du haut] — un profil seul posé sur le terre-plein (repère : pieds en 70,0,45, face vers +z)
import { chromium } from 'playwright';
const [out, pf, ...v] = process.argv.slice(2); const n = v.map(Number);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 })).newPage();
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
await p.evaluate(([pf, n]) => { const g = window.__game, P = g.people;
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; pd.st.x = -70; pd.st.y = 112; }
  g.setWalker({ x: -70, y: 50 }); g.step(1); g.render();
  P.look(0, pf, n[7] || 0x2b3a55); P.debug(0, 0); P.pose(0, { x: 70, y: -45, h: -Math.PI / 2, phase: 0, speed: 0 }, 3); P.commit(70, 46);
  g.shot(n[0], n[1], n[2], n[3], n[4], n[5], n[6] || 30); }, [Number(pf), n]);
await p.screenshot({ path: out, type: 'jpeg', quality: 90 }); await b.close();
