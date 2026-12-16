import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 2 })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.addStyleTag({ content: '#hud,#gear,#map,#joyhint,#joyzone,.pedal,#vig{display:none!important}' });
const shot = async (name, fn, arg) => { const r = await p.evaluate(fn, arg); await p.screenshot({ path: `../qa/${name}.jpg`, type: 'jpeg', quality: 88 }); console.log(name, JSON.stringify(r ?? null)); };
// Casting : les dix profils alignés, de face, sur le terre-plein
const line = (phaseStep, speed) => { const g = window.__game; g.setWalker({ x: -150, y: 80 }); g.step(1);
  for (let i = 0; i < 36; i++) { const pd = g.peds[i]; if (i < 10) { g.people.look(i, i, [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a][i]); pd.st.x = 100 - 6.3 + i * 1.4; pd.st.y = -20; pd.st.h = -Math.PI / 2; pd.phase = i * phaseStep; pd.amp = speed; pd.tilt = 0; pd.z = 0; } else { pd.st.x = 150; pd.st.y = 100; } }
  g.render(); };
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); const g = window.__game; g.shot(100, 1.45, 20 + 8.5, 100, 1.0, 20, 30); }, [0, 0]).catch(async () => {});
await p.evaluate(src => { window.__line = src; }, line.toString());
await shot('p-casting', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); window.__game.shot(100, 1.5, 20 + 9.5, 100, 0.95, 20, 30); }, [0, 0]);
await shot('p-visages-1', () => { window.__game.shot(96.5, 1.68, 20 + 2.6, 96.5, 1.62, 20, 32); });
await shot('p-visages-2', () => { window.__game.shot(103.5, 1.68, 20 + 2.6, 103.5, 1.62, 20, 32); });
await shot('p-marche', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); const g = window.__game; for (let i = 0; i < 10; i++) g.peds[i].st.h = 0; g.render(); g.shot(100, 1.3, 20 + 10, 100, 0.95, 20, 30); }, [0.63, 1.4]);
await shot('p-course', ([ps, sp]) => { eval('(' + window.__line + ')')(ps, sp); const g = window.__game; for (let i = 0; i < 10; i++) g.peds[i].st.h = 0; g.render(); g.shot(100, 1.3, 20 + 10, 100, 0.95, 20, 30); }, [0.63, 6]);
await shot('p-dos', () => { const g = window.__game; g.shot(100, 1.5, 20 - 9.5, 100, 0.95, 20, 30); });
console.log('errs', JSON.stringify(errs).slice(0, 600)); await b.close();
