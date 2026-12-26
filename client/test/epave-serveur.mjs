// Dégâts des voitures tenus par le serveur (T66) : comptés une fois par choc, conducteur éjecté, épave refusée, voiture neuve ensuite.
// Usage : node test/epave-serveur.mjs (serveur construit) ; port : EPAVE_PORT, défaut MULTI_PORT + 12000, sinon 2597. Dure environ 25 s.
import { spawn } from 'node:child_process';
import { portEssai, portLibre, surveiller } from './port.mjs';
const PORT = String(portEssai('EPAVE_PORT', 2597)), sleep = ms => new Promise(r => setTimeout(r, ms));
await portLibre(+PORT);
const srv = surveiller(spawn('node', ['../server/dist/server.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' })); await sleep(700);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const joueur = async name => { const j = { deg: new Map(), s: null, claimed: [], boom: 0, tout: 0, ws: new WebSocket(`ws://localhost:${PORT}/ws`) }; j.tx = o => j.ws.send(JSON.stringify(o));
  j.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 's') j.s = m; if (m.t === 'claimed') j.claimed.push(m.ok); if (m.t === 'boom') { j.boom++; j.dernier = m; } if (m.t === 'deg') { if (m.tout) { j.tout++; j.deg.clear(); } for (const [i, n] of m.l) j.deg.set(i, n); } if (m.t === 'welcome') j.id = m.id; };
  await new Promise(r => { j.ws.onopen = r; }); j.tx({ t: 'hello', v: 1, name, color: 0 }); await sleep(100); return j; };
try {
  const A = await joueur('Ana'), B = await joueur('Bea');
  A.tx({ t: 'st', m: 0, x: 29.5, y: -44, h: 0 }); B.tx({ t: 'st', m: 0, x: 22, y: 30, h: 0 }); await sleep(80);
  A.tx({ t: 'claim', i: 0 }); B.tx({ t: 'claim', i: 2 }); await sleep(80); ok('chacun sa voiture', A.claimed[0] && B.claimed[0]);
  const va = (j, x, y, m = 1) => j.tx({ t: 'st', m, x, y, h: 0 });
  // B rejoint A par bonds (le serveur refuse les sauts isolés, puis accepte)
  for (let i = 0; i < 6; i++) { va(A, 19.5, -20); va(B, 19.5, -16); await sleep(40); }
  const choc = async v => { for (const j of [A, B]) j.tx({ t: 'boom', a: j === A ? 0 : 2, b: j === A ? 2 : 0, x: 19.5, y: -18, v }); await sleep(150); };
  // T67 : un contact sous 3 m/s n'est pas un choc ; le relais porte la vitesse (bornée par le serveur) et les épaves qu'il a décidées
  await choc(2.9); ok('contact à 2,9 m/s : ni relais ni dégât', A.boom + B.boom === 0 && !A.deg.get(0) && !B.deg.get(2), [...A.deg]);
  await sleep(300);
  await choc(8); ok('choc frontal annoncé par les deux : compté une fois', A.deg.get(0) === 1 && B.deg.get(2) === 1 && A.boom + B.boom === 1, [...A.deg]);
  const r1 = A.dernier ?? B.dernier; ok('le relais porte la vitesse du choc, sans épave', r1.v === 8 && r1.e === 0, r1);
  await sleep(2600); await choc(8); ok('deux chocs : toujours au volant', A.deg.get(0) === 2 && A.s.c[0][3] === A.id, [...A.deg]);
  await sleep(2600); const t0 = Date.now(); A.dernier = B.dernier = undefined; await choc(500); const r3 = A.dernier ?? B.dernier; ok('troisième choc : le relais annonce les deux épaves, vitesse bornée à 120 m/s', r3.e === 3 && r3.v === 120, r3);
  ok('troisième : épaves, plus personne au volant', A.deg.get(0) === 3 && B.deg.get(2) === 3 && A.s.c[0][3] === -1 && A.s.c[2][3] === -1, A.s.c[0]);
  va(A, 19.5, -20, 0); await sleep(60); A.tx({ t: 'claim', i: 0 }); await sleep(80); ok('épave refusée, reprise après coupure comprise', A.claimed.at(-1) === false);
  A.tx({ t: 'claim', i: 0, re: true }); await sleep(80); ok('reprise refusée', A.claimed.at(-1) === false);
  const C = await joueur('Cleo'); ok('un nouveau venu reçoit les épaves', C.tout === 1 && C.deg.get(0) === 3 && C.deg.get(2) === 3, [...C.deg]);
  await sleep(20600 - (Date.now() - t0)); ok('20 s après : neuves, à leur place de départ', A.deg.get(0) === 0 && A.s.c[0][0] === 27 && A.s.c[0][1] === -44 && A.s.c[2][1] === 30, [A.s.c[0], A.s.c[2]]);
  for (let i = 0; i < 6; i++) { va(A, 29.5, -44, 0); await sleep(40); } A.tx({ t: 'claim', i: 0 }); await sleep(80); ok('la neuve se conduit', A.claimed.at(-1) === true);
  for (const j of [A, B, C]) j.ws.close();
} finally { srv.kill(); }
process.exit(bad ? 1 : 0);
