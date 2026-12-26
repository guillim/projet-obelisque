// Obstacles et batte vus du serveur : il compte les dégâts avec le même calcul que les téléphones, les envoie à tous, relaie le geste
// et refuse ce qui n'est pas permis. Usage : node test/casse-serveur.mjs (serveur construit) ; port : CASSE_PORT, défaut MULTI_PORT + 13000, sinon 2598. Dure environ 10 s.
import { spawn } from 'node:child_process';
import { portEssai, portLibre, surveiller } from './port.mjs';
const PORT = String(portEssai('CASSE_PORT', 2598)), sleep = ms => new Promise(r => setTimeout(r, ms));
await portLibre(+PORT);
const srv = surveiller(spawn('node', ['../server/dist/server.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' })); await sleep(700);
let bad = 0; const ok = (nom, c, d) => { console.log(c ? 'OK ' : 'ÉCHEC', nom, d === undefined ? '' : JSON.stringify(d)); if (!c) bad++; };
const joueur = async name => { const j = { deg: new Map(), gestes: [], roule: [], ws: new WebSocket(`ws://localhost:${PORT}/ws`) }; j.tx = o => j.ws.send(JSON.stringify(o));
  j.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 's') j.s = m; if (m.t === 'welcome') j.id = m.id; if (m.t === 'batte') j.gestes.push(m); if (m.t === 'roule') j.roule.push(m); if (m.t === 'deg') for (const [i, n, c] of m.l) j.deg.set(i, [n, c]); };
  await new Promise(r => { j.ws.onopen = r; }); j.tx({ t: 'hello', v: 1, name, color: 0 }); await sleep(100); return j; };
try {
  const A = await joueur('Ana'), B = await joueur('Bea');
  const pied = async (j, x, y) => { for (let i = 0; i < 6; i++) { j.tx({ t: 'st', m: 0, x, y, h: 0 }); await sleep(40); } };
  await pied(A, 28.5, -44); await pied(B, 28.5, -44);
  // Batte : la voiture 0 est garée en (19,5 ; −40), cap nord : A se tient sur son flanc droit
  A.tx({ t: 'batte', i: 0, h: 0 }); await sleep(80); ok('le geste est relayé aux autres seulement', B.gestes.length === 1 && A.gestes.length === 0 && B.gestes[0].i === 0, B.gestes);
  A.tx({ t: 'coup', i: 0, x: 0, y: -0.92 }); await sleep(80); ok('un coup : compté, vitre droite brisée, chez tous', A.deg.get(0)?.[0] === 0.125 && (A.deg.get(0)[1] >> 16 & 3) === 2 && JSON.stringify(A.deg.get(0)) === JSON.stringify(B.deg.get(0)), A.deg.get(0));
  A.tx({ t: 'coup', i: 0, x: 0, y: -0.92 }); await sleep(80); ok('second coup trop tôt : refusé', A.deg.get(0)[0] === 0.125);
  await pied(A, 32.5, -44); await sleep(400); A.tx({ t: 'coup', i: 0, x: 0, y: -0.92 }); await sleep(80); ok('trop loin : refusé', A.deg.get(0)[0] === 0.125);
  for (const x of [NaN, 'a', null, 1e9]) { A.tx({ t: 'coup', i: x, x, y: x }); A.tx({ t: 'obst', i: x, g: x, lx: x, ly: x, v: x }); } await sleep(80); ok('messages absurdes ignorés', A.deg.get(0)[0] === 0.125 && A.ws.readyState === 1);
  A.tx({ t: 'obst', i: 0, g: 1, lx: 1, ly: 0, v: 20 }); await sleep(80); ok('obstacle annoncé par qui ne conduit pas : refusé', A.deg.get(0)[0] === 0.125);
  await pied(A, 28.5, -44);
  // Obstacles
  A.tx({ t: 'claim', i: 0 }); await sleep(80); A.tx({ t: 'st', m: 1, x: 27, y: -44, h: 1.57 }); await sleep(80);
  B.tx({ t: 'obst', i: 0, g: 1, lx: 1, ly: 0, v: 20 }); await sleep(80); ok('obstacle sur la voiture d\'un autre : refusé', A.deg.get(0)[0] === 0.125);
  A.tx({ t: 'obst', i: 0, g: 1, lx: 0.9, ly: 0.44, v: 12 }); await sleep(80); const o = A.deg.get(0); ok('obstacle fixe à 12 m/s : un choc, un pneu ou la direction', o[0] === 1.125 && (o[1] >> 22) !== 0 && B.deg.get(0)[1] === o[1], o);
  A.tx({ t: 'obst', i: 0, g: 1, lx: 0.9, ly: 0.44, v: 12 }); await sleep(80); ok('toujours contre l\'obstacle : pas compté deux fois', A.deg.get(0)[0] === 1.125);
  const C = await joueur('Cleo'); ok('un nouveau venu reçoit ce qui est cassé', C.deg.get(0)?.[1] === o[1], C.deg.get(0));
  await sleep(600); A.tx({ t: 'obst', i: 0, g: 3, lx: 0, ly: -1, v: 40 }); await sleep(80);
  ok('tonneau à 40 m/s : un choc de plus, pas une épave, et le mouvement relayé aux autres seulement', A.deg.get(0)[0] === 2.125 && A.roule.length === 0 && B.roule.length === 1 && B.roule[0].i === 0 && B.roule[0].s === -1, [A.deg.get(0), B.roule]);
  await sleep(600); A.tx({ t: 'obst', i: 0, g: 1, lx: 1, ly: 0, v: 40 }); await sleep(150); ok('mur à pleine vitesse : épave, plus personne au volant', A.deg.get(0)[0] === 3 && A.s.c[0][3] === -1, A.s.c[0]);
  // Looping : hauteur et cabré de la voiture conduite, relayés, bornés, jamais à pied
  const vu = () => { const p = B.s.p.find(q => q[0] === A.id); return p?.slice(13); };
  await pied(A, -21.2, 34); A.tx({ t: 'claim', i: 1 }); await sleep(80);
  const haut = async o => { for (let k = 0; k < 4; k++) { A.tx({ t: 'st', x: -19.5, y: 34, h: 1.57, ...o }); await sleep(40); } await sleep(80); return vu(); };
  ok('à pied : pas de hauteur de voiture', !(await haut({ m: 0, cz: 9, cp: 2 }))?.length);
  ok('dans la boucle : hauteur et cabré relayés', JSON.stringify(await haut({ m: 1, cz: 15.98, cp: 3.1 })) === '[15.98,3.1]', vu());
  ok('moto sur la roue avant : angle relayé, au sol', JSON.stringify(await haut({ m: 1, cz: 0, cp: -0.5 })) === '[0,-0.5]', vu());
  const f = await haut({ m: 1, cz: 1e9, cp: 'a' }); ok('valeurs absurdes : bornées', !f?.length || (f[0] <= 17 && f[1] === 0), f); ok('au sol : rien de plus dans l\'instantané', !(await haut({ m: 1 }))?.length);
  // Batte jusqu'à l'épave, sur une voiture garée (fixe) ou de réserve : la voiture 2, en (19,5 ; 30)
  await pied(B, 21, 30); for (let k = 0; k < 24; k++) { B.tx({ t: 'coup', i: 2, x: 0.8, y: -0.92 }); await sleep(600); if (k === 22) ok('vingt-trois coups : pas encore', B.deg.get(2)[0] === 2.875, B.deg.get(2)); }
  ok('vingt-quatre coups : épave', B.deg.get(2)[0] === 3, B.deg.get(2));
  for (const j of [A, B, C]) j.ws.close();
} finally { srv.kill(); }
process.exit(bad ? 1 : 0);
