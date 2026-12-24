// Coup de pied et coup de poing vers le bas sur une personne au sol : geste, contact, relevé à l'heure ; relais du serveur entre joueurs.
// Usage : node test/ausol.mjs (page et serveur construits) → ../qa/ausol/*.jpg ; port : AUSOL_PORT, défaut MULTI_PORT + 11000, sinon 2596. Dure environ 30 s.
import { lancer } from './navigateur.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { portEssai, portLibre, surveiller } from './port.mjs';
const PORT = String(portEssai('AUSOL_PORT', 2596));
await portLibre(+PORT);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const b = await lancer();
const p = await (await b.newContext({ viewport: { width: 600, height: 400 } })).newPage(); fs.mkdirSync('../qa/ausol', { recursive: true });
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('file://' + process.cwd() + '/dist/index.html#test'); await p.waitForFunction(() => window.__game);
await p.evaluate(() => { const g = window.__game; g.npcCalm(true); let T = 1e6; g.clock(T); g.renderer.setPixelRatio(0.1); window.__fr = n => { for (let i = 0; i < n; i++) { T += 1000 / 60; g.clock(T); g.step(1); if (i > n - 4 || i % 6 === 0) g.render(true); } }; });
for (const [geste, acte] of [['kick', 20], ['punch', 21]]) for (const cote of [0, 1]) {
  const r = await p.evaluate(([geste, cote]) => { const g = window.__game, q = g.peds[5]; g.renderer.setPixelRatio(0.1); g.holdPed(5, -68.8, 40, Math.PI); window.__fr(120); g.holdPed(5, -68.8, 40, Math.PI); g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }); window.__fr(3); g.punch(0); window.__fr(20); g.kick(0); window.__fr(75);
    g.setWalker(cote ? { x: q.st.x, y: q.st.y - 1.3, vx: 0, vy: 0, h: 1.57 } : { x: q.st.x - 1.6, y: q.st.y, vx: 0, vy: 0, h: 0 }); window.__fr(2); const d0 = q.down, x = q.st.x, y = q.st.y; g[geste](); const acte = g.myAct();
    window.__fr(17); const avant = Math.hypot(q.st.x - x, q.st.y - y); window.__fr(3); const out = { acte, d0, avant, h: g.walker.h }; g.renderer.setPixelRatio(1); const w = g.walker, c = Math.cos(w.h), s = Math.sin(w.h); window.__fr(1); g.shot(w.x + c * 0.4 + s * 2.8, 1.2, -(w.y + s * 0.4 - c * 2.8), w.x + c * 0.4, 0.7, -(w.y + s * 0.4), 40);
    window.__q = { x, y }; return out; }, [geste, cote]);
  await p.screenshot({ path: `../qa/ausol/${geste}-${cote}.jpg`, type: 'jpeg', quality: 80 });
  const f = await p.evaluate(() => { const g = window.__game, q = g.peds[5]; g.renderer.setPixelRatio(0.1); window.__fr(21); const d = q.down, dx = Math.hypot(q.st.x - window.__q.x, q.st.y - window.__q.y); window.__fr(260); return { d, dx, fin: q.down, tilt: q.tilt }; });
  ok(`${geste} ${cote ? 'de côté' : 'de face'} : vers le bas, porte au contact, elle se relève à l'heure`, r.acte === acte && r.avant < 0.02 && f.dx > 0.01 && f.dx < 0.6 && Math.abs(r.d0 - f.d - 42 / 60) < 0.02 && f.fin <= 0 && f.tilt < 0.05, { ...r, ...f });
}
const debout = await p.evaluate(() => { const g = window.__game; g.holdPed(5, -68.8, 40, Math.PI); g.setWalker({ x: -70, y: 40, vx: 0, vy: 0, h: 0 }); window.__fr(80); g.kick(); return g.myAct(); }); ok('sur une personne debout : le coup habituel', debout !== 20 && errs.length === 0, [debout, errs]);
await b.close();
// Entre joueurs
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = surveiller(spawn('node', ['../server/dist/server.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' })); await sleep(700);
try {
  const joueur = async name => { const j = { l: [], ws: new WebSocket(`ws://localhost:${PORT}/ws`) }; j.tx = o => j.ws.send(JSON.stringify(o)); j.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'welcome') j.id = m.id; if (m.t === 'kick' || m.t === 'punch') j.l.push(m); }; await new Promise(r => { j.ws.onopen = r; }); j.tx({ t: 'hello', v: 1, name, color: 0 }); await sleep(100); return j; };
  const A = await joueur('Ana'), B = await joueur('Bea'), pos = async tl => { for (let i = 0; i < 6; i++) { A.tx({ t: 'st', m: 0, x: 30, y: 0, h: 0 }); B.tx({ t: 'st', m: 0, x: 31, y: 0, h: 0, tl }); await sleep(40); } };
  await pos(1.57); A.tx({ t: 'kick', to: B.id, c: 3 }); A.tx({ t: 'punch', to: B.id, c: 5 }); await sleep(80); ok('joueur au sol : relayé à tous, sans compter dans une série', B.l.length === 2 && B.l.every(m => m.k === 3 && m.to === B.id && m.dx === 1), B.l);
  await pos(0); await sleep(1200); B.l.length = 0; A.tx({ t: 'kick', to: B.id, c: 3 }); await sleep(80); ok('il s\'est relevé entre-temps : dans le vide', B.l.length === 1 && B.l[0].k === 0 && B.l[0].to === -1, B.l);
  A.ws.close(); B.ws.close();
} finally { srv.kill(); }
process.exit(bad ? 1 : 0);
