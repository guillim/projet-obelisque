// La batte n'est jamais en main pendant une action avec une personne, portée ou reçue (décision du propriétaire, 23 déc.) : relevé à chaque
// image dessinée, en solo puis avec un autre joueur joué par un client brut. Usage : node test/batte-personnes.mjs (page et serveur
// construits) → ../qa/batte-personnes/*.jpg ; port : PERSONNES_PORT, défaut MULTI_PORT + 10000, sinon 2595. Dure environ 40 s.
import { lancer } from './navigateur.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { portEssai, portLibre, surveiller } from './port.mjs';
const PORT = String(portEssai('PERSONNES_PORT', 2595)), sleep = ms => new Promise(r => setTimeout(r, ms));
await portLibre(+PORT);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const errs = [];
fs.mkdirSync('../qa/batte-personnes', { recursive: true });
const b = await lancer();
const ouvrir = async url => {
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage();
  p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(url); await p.waitForFunction(() => window.__game);
  await p.evaluate(() => {
    const g = window.__game; g.npcCalm(true); let T = 1e6; g.clock(T); g.renderer.setPixelRatio(0.25);
    window.__tenues = () => { let n = -1; g.scene.traverse(o => { if (o.name === 'battes') n = o.count; }); return n; };
    // chaque image est dessinée ; rend le nombre de battes en main à chacune
    window.__fr = n => { const v = []; for (let i = 0; i < n; i++) { T += 1000 / 60; g.clock(T); g.sync(); g.step(1); g.render(true); v.push(window.__tenues()); } return v; };
    window.__loin = () => g.ai.forEach((a, i) => { a.gone = 1e9; a.v = 0; a.st.x = 5000 + i * 40; a.st.y = 5000; a.st.vx = a.st.vy = 0; });
    window.__devant = () => g.setWalker({ x: -40.2, y: -58, vx: 0, vy: 0, h: -1.57 });
  });
  return p;
};

try {
  // 1. En solo : la voiture au sud, un promeneur tenu au nord
  const p = await ouvrir('file://' + process.cwd() + '/dist/index.html#test');
  await p.evaluate(() => {
    const g = window.__game; window.__loin();
    // remise en place : tout le monde debout, délais passés, puis un coup de batte sur la voiture ; rend vrai si elle est en main
    window.__arme = () => {
      g.lacheBatte(); window.__fr(420); g.boomRaz(); window.__loin(); g.setCar(0, { x: -40, y: -60, h: 0, vx: 0, vy: 0, vf: 0, slip: 0, steer: 0, hit: 0 });
      g.holdPed(5, -40.2, -56.85, -1.57); window.__devant(); window.__fr(3); g.batte(); return window.__fr(45).at(-1);
    };
    // le promeneur est replacé juste avant le geste (il a pu s'écarter pendant le coup de batte)
    window.__lui = () => g.holdPed(5, -40.2, -56.85, -1.57);
    window.__versLui = () => { window.__lui(); g.setWalker({ x: -40.2, y: -58, vx: 0, vy: 0, h: 1.57 }); };
  });
  const temoin = await p.evaluate(() => { const g = window.__game, a = window.__arme(); g.setWalker({ x: -40.2, y: -58, vx: 0, vy: 0, h: 0 }); return [a, window.__fr(60)]; });
  ok('témoin : sans action avec une personne, la batte reste en main', temoin[0] === 1 && temoin[1].every(n => n === 1), [temoin[0], Math.min(...temoin[1])]);
  // pour chaque action : le geste, et la preuve qu'elle a bien eu lieu avec la personne
  const porte = 'q.stag > 0 || q.down > 0', recu = 'g.meBody.stag > 0 || g.meBody.down > 0';
  const cas = {
    'je donne un coup de poing': ['window.__versLui(); g.punch(1)', porte],
    'je donne un coup de pied': ['window.__versLui(); g.kick(0)', porte],
    'je plaque': ['window.__versLui(); g.takedown()', 'g.duo() !== null'],
    'je câline': ['window.__versLui(); window.__fr(1); g.hug()', 'q.lull > 0'],
    // reçu : la batte tombe dès que le coup part, élan compris
    'je reçois un coup de poing': ["window.__lui(); g.pedDo(5, 'punch')", recu],
    'je reçois un coup de pied': ["window.__lui(); g.pedDo(5, 'kick')", recu],
    'un promeneur vient de lui-même me frapper': ["g.holdPed(5, -40.2, -55, -1.57); g.npcAct(5, 1, -2)", recu, 'approche'],
    // loin de la voiture : il faut la place d'aller au sol
    'je suis plaqué': ["g.setWalker({ x: -40.2, y: -52, h: -1.57 }); g.holdPed(5, -40.2, -50.85, -1.57); g.pedDo(5, 'take')", 'g.duo() !== null'],
    'on me câline': ['g.onHug(-1005, g.netId())', 'g.lulled()'],
  };
  for (const [nom, [geste, preuve, approche]] of Object.entries(cas)) {
    // tant que le promeneur ne fait que venir (aucun geste parti), la batte reste en main : les images comptent à partir du départ du coup
    const r = await p.evaluate(`(() => { const g = window.__game, avant = window.__arme(), q = g.peds[5]; ${geste}; let images = 0, eu = false, parti = ${!approche}, premiere;
      for (let i = 0; i < 90; i++) { const n = window.__fr(1)[0]; parti ||= q.pcd > 0; if (parti) { premiere ??= n; if (n !== 0) images++; } eu ||= ${preuve}; } return { avant, images, premiere, eu }; })()`);
    ok(`${nom} : plus de batte en main, dès la première image`, r.avant === 1 && r.eu && r.images === 0, r);
  }
  // Coup au sol : la personne est mise à terre d'abord, puis la batte est sortie
  const sol = await p.evaluate(() => { const g = window.__game, q = g.peds[5]; window.__arme(); window.__versLui(); g.punch(0); window.__fr(20); g.kick(0); window.__fr(30); const aTerre = q.down > 0;
    window.__devant(); window.__fr(50); g.batte(); const avant = window.__fr(30).at(-1); g.setWalker({ x: q.st.x - 1.5, y: q.st.y, vx: 0, vy: 0, h: 0 }); window.__fr(1); const reste = q.down; g.kick(0); const acte = g.myAct(); const v = window.__fr(60); return { aTerre, avant, reste, acte, images: v.filter(n => n !== 0).length }; });
  ok('je frappe quelqu\'un au sol : plus de batte en main', sol.aTerre && sol.avant === 1 && sol.reste > 0 && sol.acte === 20 && sol.images === 0, sol);
  // Interrompu en plein élan : la voiture n'est pas touchée
  const coupe = await p.evaluate(() => { const g = window.__game; g.lacheBatte(); window.__fr(420); g.boomRaz(); window.__devant(); window.__fr(3); g.batte(); window.__fr(3); g.onHug(-1005, g.netId()); const v = window.__fr(60); return { images: v.filter(n => n !== 0).length, degats: g.boom().degats }; });
  ok('câliné pendant l\'élan : batte lâchée, coup abandonné', coupe.images === 0 && coupe.degats.every(d => !d[1]), coupe);
  // Pendant un geste, le bouton ne sort pas la batte
  const pendant = await p.evaluate(() => { const g = window.__game; g.lacheBatte(); window.__fr(420); window.__devant(); g.setWalker({ h: 0 }); window.__fr(2); g.punch(0); window.__fr(3); window.__devant(); window.__fr(1); g.batte(); return window.__fr(20).filter(n => n !== 0).length; });
  ok('pendant mon coup de poing, la batte ne sort pas', pendant === 0, pendant);
  const elan = await p.evaluate(() => { const g = window.__game; g.lacheBatte(); window.__fr(420); g.boomRaz(); window.__devant(); g.holdPed(5, -40.2, -56.85, -1.57); window.__fr(3); const parti = g.pedDo(5, 'kick'); window.__fr(2); g.batte(); const v = window.__fr(60); return { parti, images: v.filter(n => n !== 0).length, degats: g.boom().degats }; });
  ok('pendant l\'élan de l\'attaquant, la batte ne sort pas et la voiture reste intacte', elan.parti && elan.images === 0 && elan.degats.every(d => !d[1]), elan);
  await p.screenshot({ path: '../qa/batte-personnes/solo.jpg', type: 'jpeg', quality: 80 });
  await p.close();

  // 2. Un autre joueur, tel que dessiné sur ce téléphone
  const srv = surveiller(spawn('node', ['../server/dist/server.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' })); await sleep(700);
  try {
    const q = await ouvrir(`http://localhost:${PORT}/#test`);
    await q.evaluate(() => { const g = window.__game; window.__loin(); g.setWalker({ x: -40.2, y: -54, vx: 0, vy: 0, h: -1.57 }); g.begin('Ana'); });
    await q.waitForFunction(() => window.__game.netId() >= 0);
    const j = { ws: new WebSocket(`ws://localhost:${PORT}/ws`) }; j.tx = o => j.ws.send(JSON.stringify(o));
    j.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'welcome') j.id = m.id; };
    await new Promise(r => { j.ws.onopen = r; }); j.tx({ t: 'hello', v: 1, name: 'Bea', color: 0 });
    let yBea = -58;
    const bea = setInterval(() => j.tx({ t: 'st', m: 0, x: -40.2, y: yBea, h: 1.57 }), 66);
    const images = async (ms = 0) => { const v = []; for (let k = 0; k <= ms / 60; k++) { await sleep(60); v.push(...await q.evaluate(() => window.__fr(2))); } return v; };
    // Bea sort la batte : attend qu'elle soit dessinée
    const arme = async () => { await sleep(1300); j.tx({ t: 'batte', i: 0, h: 0 }); let n = 0; for (let k = 0; k < 20 && n !== 1; k++) n = (await images()).at(-1); return n; };
    // l'autre joueur doit être dessiné avant de sortir sa batte
    await images(600);
    let a = await arme(), v = await images(600);
    ok('témoin : l\'autre joueur garde sa batte', a === 1 && v.every(n => n === 1), [a, Math.min(...v)]);
    for (const [nom, agir] of [
      ['il donne un coup de poing', () => j.tx({ t: 'punch', to: -1, c: 1 })],
      ['il donne un coup de pied', () => j.tx({ t: 'kick', to: -1, c: 0 })],
      ['il reçoit mon coup de poing', () => q.evaluate(() => { const g = window.__game; g.setWalker({ x: -40.2, y: -56.9, vx: 0, vy: 0, h: -1.57 }); window.__fr(12); g.punch(0); })],
      ['il me câline', () => j.tx({ t: 'hug', to: null })],
    ]) {
      await q.evaluate(() => { window.__game.setWalker({ x: -40.2, y: -56.5, vx: 0, vy: 0, h: -1.57 }); window.__fr(200); });
      a = await arme();
      if (nom === 'il me câline') j.tx({ t: 'hug', to: await q.evaluate(() => window.__game.netId()) }); else await agir();
      await sleep(250); v = await q.evaluate(() => window.__fr(2)); v.push(...await images(400));
      ok(`autre joueur, ${nom} : plus de batte dans sa main`, a === 1 && v.every(n => n === 0), [a, v.filter(n => n !== 0).length, v.length]);
    }
    // l'élan de mon coup : le serveur n'a pas encore pu répondre (rien n'arrive pendant un même appel)
    for (const geste of ['punch', 'kick']) {
      await q.evaluate(() => { window.__game.setWalker({ x: -40.2, y: -56.9, vx: 0, vy: 0, h: -1.57 }); window.__fr(400); });
      a = await arme(); v = await q.evaluate(geste => { window.__game[geste](0); return window.__fr(8); }, geste);
      ok(`autre joueur, élan de mon ${geste === 'punch' ? 'coup de poing' : 'coup de pied'} : plus de batte dès la première image`, a === 1 && v.every(n => n === 0), [a, v]);
    }
    // ma prise, loin de la voiture : il faut la place d'aller au sol
    yBea = -50;
    await q.evaluate(() => { window.__game.setWalker({ x: -40.2, y: -48.9, vx: 0, vy: 0, h: -1.57 }); window.__fr(200); });
    await images(600); a = await arme();
    const prise = await q.evaluate(() => { const g = window.__game; g.takedown(); const v = window.__fr(2); return { duo: g.duo() !== null, v }; });
    v = [...prise.v, ...await images(1500)];
    ok('autre joueur, je le plaque : plus de batte dans sa main', a === 1 && prise.duo && v.every(n => n === 0), [a, prise.duo, v.filter(n => n !== 0).length, v.length]);
    await q.screenshot({ path: '../qa/batte-personnes/autre.jpg', type: 'jpeg', quality: 80 });
    clearInterval(bea); j.ws.close();
  } finally { srv.kill(); }
  ok('aucune erreur de page', errs.length === 0, errs);
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
