// Décor de l'Assaut (T1433) : le chantier. L'atelier, le dépôt, la statue en caisse, l'échafaudage, la brèche ; puis chaque boîte isolée de la carte.
import { Mur } from './murs.mjs';
import { hasard } from './fabrique.mjs';
import { bache, caisses, canon, faces, muret, pile, pochoir, sacs } from './objets.mjs';

export function chantier(S, BOITES, statue) {
  const de = g => BOITES.filter(b => b.genre === g), D = S.unique('divers', 1);
  atelier(S, de('cabane')); depot(S, BOITES.filter(b => b.nom === 'depot')); grandeStatue(S, BOITES.find(b => b.nom === 'statue'), statue);
  plateaux(S, de('plateau'), de('poteau'), de('echafaudage'), de('marche')); breche(S, BOITES.filter(b => b.nom === 'breche'));
  de('caisse').filter(b => b.nom !== 'statue').forEach((b, i) => { if (b.x0 === -12 && b.y0 === -7) etabli(D, b); else caisses(D, b, { graine: i }); });
  de('bloc').filter(b => b.nom !== 'depot').forEach((b, i) => pile(D, b, { numeros: i % 2 + 1, assise: b.z1 < 1.5 ? 1.2 : 0.88 }));
  // trois piles basses ou en vue portent une bâche courte
  for (const [x0, y0, x1, y1, z, mat] of [[16, 4, 18.4, 5.6, 2.6, 'bache'], [-20, 49, -17.6, 50.6, 2.6, 'bachev'], [13.5, 31, 15.9, 32.6, 2.6, 'bachev']]) bache(D, x0, y0, x1, y1, z - 0.02, { chute: 0.55, mat, graine: x0 * 7 + 99, pas: 0.5 });
  for (const b of de('muret')) muret(D, b); for (const b of de('sacs')) sacs(S, D, b); for (const b of de('canon')) canon(D, b);
}
/** L'établi de l'atelier : plateau épais, caisson plein dessous, outils. */
function etabli(m, b) {
  m.mat('vieux'); m.boite(b.x0 + 0.06, b.y0 + 0.06, 0, b.x1 - 0.06, b.y1 - 0.06, 0.9, 'oesn'); m.mat('bois'); m.boite(b.x0, b.y0, 0.9, b.x1, b.y1, 1, 'oesnhb', { biseau: 0.02 });
  const z = 1; m.mat('bloc'); m.boite(b.x0 + 0.9, b.y0 + 0.35, z, b.x0 + 1.45, b.y0 + 0.8, z + 0.34, 'oesnh', { biseau: 0.03 }); m.mat('fer'); for (let i = 0; i < 4; i++) m.tube([b.x0 + 0.2 + i * 0.13, b.y0 + 0.2, z + 0.02], [b.x0 + 0.24 + i * 0.13, b.y0 + 0.5, z + 0.02], 0.014, 4);
  m.mat('boisclair'); m.tube([b.x1 - 0.5, b.y0 + 0.3, z + 0.03], [b.x1 - 0.2, b.y0 + 0.5, z + 0.03], 0.02, 5); m.mat('fer'); m.boite(b.x1 - 0.58, b.y0 + 0.2, z, b.x1 - 0.44, b.y0 + 0.4, z + 0.09, 'oesnh', { f: 0.5 });
  m.mat('tole'); m.tour(b.x0 + 1.7, b.y1 - 0.25, [[0.1, z], [0.13, z + 0.24], [0.12, z + 0.24], [0.09, z + 0.03]], 9, { cassures: [1, 2] });
}
/** Mur de planches de 0,3 m : bardage dehors et dedans, montants et traverses à fleur. */
function atelier(S, B) {
  const m = S.unique('atelier', 1.05), e = 0.03;
  for (const b of B) {
    const long = b.x1 - b.x0 > b.y1 - b.y0 ? 0 : 1, h = hasard(Math.round(b.x0 * 7 + b.y0 * 3 + b.z0) + 77);
    faces(m, b.x0, b.y0, b.x1, b.y1).forEach(([W, l], k) => {
      const grand = (k % 2) === long, dehors = (k === 0 && b.y0 === -22) || (k === 2 && b.y1 === -2) || (k === 1 && b.x1 === -7) || (k === 3 && b.x0 === -15);
      if (!grand) { m.mat('boisclair'); W.rect(0, b.z0, l, b.z1, 0, { rot: true }); return; }
      m.mat(dehors ? 'vieux' : 'bois'); W.rect(0, b.z0, l, b.z1, -e, { rot: true, dec: [h(), h()] });
      m.mat(dehors ? 'bois' : 'boisclair'); const H = b.z1 - b.z0, n = Math.max(1, Math.round(l / 1.9)), o = { rot: true, f: 0.8 };
      for (let i = 0; i <= n; i++) { const u = Math.min(l - 0.12, Math.max(0, l * i / n - 0.06)); W.boite(u, b.z0, u + 0.12, b.z1, -e, 0, 'fgd', o); }
      for (const z of H > 2 ? [b.z0, b.z0 + H * 0.45, b.z1 - 0.14] : [b.z0, b.z1 - 0.12]) W.boite(0.12, z, l - 0.12, z + 0.12, -e, -0.004, 'fhb', { f: 0.8 });
    });
    m.mat('boisclair'); if (b.z0) m.quad([b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y0, b.z0], [b.x0, b.y0, b.z0]); if (b.z1 < 2) m.boite(b.x0 - 0.05, b.y0, b.z1 - 0.05, b.x1 + 0.05, b.y1, b.z1 + 0.005, 'oesnhb');
  }
  // toiture à deux pentes sur fermes : débord de 0,5 m ; la sous-face se voit du dedans
  const f = S.unique('atelier-toit', 0.9), z0 = 3.95, z1 = 5.5, X = [-15.55, -11, -6.45], Y = [-22.5, -1.5];
  f.mat('vieux'); for (const [a, b] of [[0, 1], [1, 2]]) { const q = [[X[a], Y[0], a ? z1 : z0], [X[b], Y[0], a ? z0 : z1], [X[b], Y[1], a ? z0 : z1], [X[a], Y[1], a ? z1 : z0]]; f.mat('ardoise'); f.poly(q.map(p => [p[0], p[1], p[2] + 0.14])); f.mat('boisclair'); f.poly([...q].reverse()); }
  f.mat('bois'); for (const y of Y) for (const s of [-1, 1]) { const a = [-11, y, z1 + 0.05], b = [-11 + s * 4.55, y, z0 + 0.05]; f.barre(a, b, 0.06, 0.2); }
  for (const x of [X[0], X[2]]) f.barre([x, Y[0], z0 + 0.05], [x, Y[1], z0 + 0.05], 0.06, 0.18); f.mat('plomb'); f.barre([-11, Y[0], z1 + 0.16], [-11, Y[1], z1 + 0.16], 0.4, 0.05);
  // pignons
  for (const [y, s] of [[-22, -1], [-2, 1]]) for (const d of [0, 1]) { const t = y - s * (d ? 0.14 : 0), P = [[-15, t, 4], [-7, t, 4], [-7, t, 4.13], [-11, t, z1], [-15, t, 4.13]]; f.mat(d ? 'bois' : 'vieux'); f.poly((s < 0) !== !!d ? P : P.reverse(), { rot: true }); }
  // fermes : entrait, arbalétriers, poinçon
  f.mat('vieux'); for (const y of [-18.5, -15, -12, -8.8, -5.5]) { f.barre([-14.8, y, 4.1], [-7.2, y, 4.1], 0.16, 0.18); for (const s of [-1, 1]) f.barre([-11 + s * 3.9, y, 4.13], [-11, y, z1 - 0.12], 0.12, 0.14, { bouts: false }); f.barre([-11, y, 4.15], [-11, y, z1 - 0.15], 0.12, 0.12, { bouts: false }); }
  for (const s of [-1, 1]) f.barre([-11 + s * 2, -21.9, 4.8], [-11 + s * 2, -2.1, 4.8], 0.1, 0.12, { bouts: false });
  // suspensions : trois lampes d'atelier
  for (const y of [-18.5, -12, -5.5]) { f.mat('noir'); f.tube([-11, y, 3.3], [-11, y, 4.05], 0.01, 3); f.mat('tole'); f.tour(-11, y, [[0.05, 3.34], [0.3, 3.12]], 10); f.tour(-11, y, [[0.295, 3.12], [0.045, 3.33]], 10, {}); f.mat('lampe'); f.tour(-11, y, [[0, 3.05], [0.075, 3.1], [0.06, 3.2]], 7); S.lampes.push({ p: [-11, y, 2.98], e: 6, c: [1, 0.72, 0.4] }); }
  // rangement : panneaux d'outils plats et étagères hautes, hors de portée d'un abri
  const o = S.unique('atelier-outils', 0.8), P = new Mur(o, [-14.7, -21.7], [0, 1]);
  for (const u0 of [1.2, 12.4]) { o.mat('boisclair'); P.boite(u0, 1.1, u0 + 2.6, 2.3, -0.04, 0.02, 'fgdhb'); for (let i = 0; i < 7; i++) { const u = u0 + 0.22 + i * 0.36, l = 0.45 + (i * 37 % 5) * 0.08; o.mat(i % 3 ? 'bois' : 'vieux'); P.boite(u - 0.017, 2.15 - l, u + 0.017, 2.15, 0.02, 0.05, 'fgd', { f: 0.4 }); o.mat('fer'); P.boite(u - (i % 2 ? 0.1 : 0.05), 2.15 - l - 0.1, u + (i % 2 ? 0.1 : 0.05), 2.15 - l, 0.02, 0.07, 'fgdhb', { f: 0.4 }); } }
  for (const u0 of [1, 12.2]) { o.mat('bois'); P.boite(u0, 2.52, u0 + 3, 2.57, 0, 0.34, 'fgdhb'); for (let i = 0; i < 6; i++) { const u = u0 + 0.3 + i * 0.47, k = i * 29 % 7; if (k < 3) { o.mat(['tole', 'rouille', 'bleu'][k]); const p = P.p(u, 0.17, 0); o.tour(p[0], p[1], [[0.11, 2.57], [0.13, 2.85], [0, 2.86]], 8, { cassures: [1] }); } else { o.mat('bloc'); P.boite(u - 0.14, 2.57, u + 0.14, 2.74 + k * 0.03, 0.06, 0.28, 'fgdh'); } } }
  const q = new Mur(o, [-7, -14], [0, 1]); pochoir(q, 'atelier', 6.9, 2.9, 2.6, 0.83, -0.02, 'peintureB');
}
/** Le dépôt : pierres empilées, palissade de chantier sur une partie, grandes bâches dessus. */
function depot(S, B) {
  B.forEach((b, k) => {
    const m = S.unique('depot-' + k, 0.95); pile(m, { ...b, z1: b.z1 - 0.06 }, { sansDessus: true, assise: 0.9 });
    bache(m, b.x0, b.y0, b.x1, b.y1, b.z1 - 0.06, { chute: 0.95, mat: k ? 'bache' : 'bachev', graine: 40 + k, pas: 0.78 });
  });
  // palissade : planches et poteaux à fleur des boîtes, une face sur deux
  const m = S.unique('palissade', 1), pal = (W, u0, u1, h, txt) => {
    m.mat('vieux'); W.rect(u0, 0, u1, h, 0.012, { rot: true }); m.quad(W.p(u0, 0.012, h), W.p(u1, 0.012, h), W.p(u1, -0.05, h), W.p(u0, -0.05, h), { f: 0.4 }); m.mat('bois');
    for (const z of [0.25, h - 0.42]) W.boite(u0, z, u1, z + 0.13, 0.012, 0.045, 'fhbgd', { f: 0.8 }); const n = Math.round((u1 - u0) / 1.7); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0 - 0.1) * i / n; W.boite(u, 0, u + 0.1, h + 0.06, 0.012, 0.055, 'fgdh', { rot: true, f: 0.8 }); }
    for (const [t, u, l, mat] of txt) { const r = { A: 1, B: 1, haut: 1, fleche: 2, lot: 2, pierres: 4.2, fragile: 3.1, depot: 2 }[t]; pochoir(W, t, u, h * 0.56, l, l / r, 0.0135, mat ?? 'peintureB'); }
  };
  const [a, b] = B, O = (q, u0, u1, h, t) => pal(new Mur(m, [q.x0, q.y1], [0, -1]), u0, u1, h, t), E = (q, u0, u1, h, t) => pal(new Mur(m, [q.x1, q.y0], [0, 1]), u0, u1, h, t);
  O(a, 3.4, 10.5, 2.35, [['pierres', 5.1, 2.9], ['A', 7.82, 1.15, 'peintureR']]); O(b, 0, 5.2, 2.35, [['depot', 2.6, 1.45]]); E(b, 5.2, 10.5, 2.35, [['A', 7.85, 1.2, 'peintureR'], ['fleche', 9.58, 1.3, 'peintureR']]); E(a, 0, 5.2, 2.35, [['pierres', 2.6, 2.9]]);
}
/** La grande statue : caisse à claire-voie de 4 m, sangles et câbles ; le marbre dépasse du couvercle ouvert. */
function grandeStatue(S, b, statue) {
  const m = S.unique('statue', 1.05), H = b.z1, h = hasard(8), e = 0.06;
  m.mat('caisse'); m.boite(b.x0 + e, b.y0 + e, 0, b.x1 - e, b.y1 - e, H - 0.1, 'oesn', { dec: [0.3, 0.2] }); m.mat('boisclair'); m.quad([b.x0, b.y0, H - 0.1], [b.x1, b.y0, H - 0.1], [b.x1, b.y1, H - 0.1], [b.x0, b.y1, H - 0.1]);
  faces(m, b.x0, b.y0, b.x1, b.y1).forEach(([W, L], k) => {
    const n = k % 2 ? 3 : 4, o = { rot: true, dec: [h(), h()] }; m.mat('latte');
    for (let i = 0; i <= n; i++) { const u = (L - 0.2) * i / n; W.boite(u, 0, u + 0.2, H, -e, 0, 'fgdh', o); }
    for (const z of [0, 1.3, 2.6, H - 0.2]) W.boite(0.2, z, L - 0.2, z + 0.2, -e, -0.012, 'fhb', { dec: [h(), h()] });
    // écharpes des travées
    m.mat('bois'); for (let i = 0; i < n; i++) for (const [z0, z1] of [[0.2, 1.3], [1.5, 2.6]]) { const u0 = (L - 0.2) * i / n + 0.2, u1 = (L - 0.2) * (i + 1) / n, g = (i + k + (z0 > 1 ? 1 : 0)) % 2, l = 0.13, d = -0.03, A = g ? [[u0, z0], [u0 + l, z0], [u1, z1 - l], [u1, z1], [u1 - l, z1], [u0, z0 + l]] : [[u1 - l, z0], [u1, z0], [u1, z0 + l], [u0 + l, z1], [u0, z1], [u0, z1 - l]]; m.poly(A.map(([u, z]) => W.p(u, d, z)), { dec: [h(), h()], f: 0.8 }); }
    // sangles de câble et tendeurs
    m.mat('noir'); for (const t of [0.3, 0.7]) W.boite(L * t - 0.05, 0, L * t + 0.05, H + 0.012, 0, 0.012, 'fgd', { f: 0.4 }); m.mat('jaune'); for (const t of [0.3, 0.7]) W.boite(L * t - 0.09, 1.9, L * t + 0.09, 2.16, 0.005, 0.03, 'fgdhb', { f: 0.5 });
    pochoir(W, 'fragile', L * 0.5, 3.2, 1.9, 0.6, -0.055); pochoir(W, 'haut', L * (k % 2 ? 0.16 : 0.13), 3.2, 0.55, 0.55, -0.055); pochoir(W, 'haut', L * (k % 2 ? 0.86 : 0.88), 3.2, 0.55, 0.55, -0.055); pochoir(W, 'lot', L * 0.5, 0.74, 1.1, 0.55, -0.055);
  });
  m.mat('noir'); for (const t of [0.3, 0.7]) { const x = b.x0 + (b.x1 - b.x0) * t, y = b.y0 + (b.y1 - b.y0) * t; m.boite(x - 0.05, b.y0, H - 0.1, x + 0.05, b.y1, H - 0.085, 'h', { f: 0.4 }); m.boite(b.x0, y - 0.05, H - 0.1, b.x1, y + 0.05, H - 0.084, 'h', { f: 0.4 }); }
  // le marbre : hors de portée, il signale le milieu de loin
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; m.mat('marbre'); m.boite(cx - 0.75, cy - 0.7, H - 0.1, cx + 0.75, cy + 0.7, H + 0.35, 'oesnh', { biseau: 0.05 }); if (statue) statue(m, cx, cy, H + 0.35, -Math.PI / 2, 3.3);
  m.mat('corde'); for (const [x, y] of [[b.x0 + 0.1, b.y0 + 0.1], [b.x1 - 0.1, b.y0 + 0.1], [b.x1 - 0.1, b.y1 - 0.1], [b.x0 + 0.1, b.y1 - 0.1]]) m.fil([x, y, H], [cx + (x < cx ? -0.35 : 0.35), cy + (y < cy ? -0.25 : 0.25), H + 2.35], 0.12, 0.016, 4);
}
/** Plateaux d'échafaudage : poteaux jumelés, longrines, platelage, toiles, escaliers pleins. */
function plateaux(S, P, Q, T, M) {
  const m = S.unique('echafaud', 1), t = (a, b, r = 0.03) => m.tube(a, b, r, r < 0.03 ? 4 : 6);
  for (const b of Q) {
    const [x0, y0, x1, y1] = [b.x0 + 0.03, b.y0 + 0.03, b.x1 - 0.03, b.y1 - 0.03]; m.mat('tube'); for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) t([x, y, 0.04], [x, y, 2.8]);
    for (let z = 0.3; z < 2.7; z += 0.6) { t([x0, y0, z], [x1, y1, z], 0.02); t([x1, y0, z + 0.3], [x0, y1, z + 0.3], 0.02); } m.mat('jaune'); m.boite(b.x0, b.y0, 1.5, b.x1, b.y1, 1.72, 'oesnhb', { f: 0.5 }); m.mat('fer'); m.boite(b.x0, b.y0, 0, b.x1, b.y1, 0.05, 'oesnh', { f: 0.5 });
  }
  for (const b of P) {
    const h = hasard(Math.round(b.x0) + 200), L = b.x1 - b.x0, l = b.y1 - b.y0; m.mat('bois'); const n = Math.round(L / 0.42);
    for (let i = 0; i < n; i++) { const a = b.x0 + L * i / n + 0.008, c = b.x0 + L * (i + 1) / n - 0.008, k = b.y0 + l * (0.35 + 0.3 * h()); m.mat(h() < 0.3 ? 'boisclair' : h() < 0.3 ? 'vieux' : 'bois'); for (const [p, q] of [[b.y0, k - 0.005], [k + 0.005, b.y1]]) m.boite(a, p, 2.94, c, q, 3, 'snhoe', { rot: true, dec: [h(), h()], f: 0.9 }); }
    m.mat('vieux'); m.quad([b.x0, b.y1, 2.935], [b.x1, b.y1, 2.935], [b.x1, b.y0, 2.935], [b.x0, b.y0, 2.935], { rot: true }); m.mat('tube');
    for (let y = b.y0 + 0.05; y < b.y1; y += (l - 0.1) / Math.round(l / 1.3)) t([b.x0, y, 2.87], [b.x1, y, 2.87], 0.035); for (const x of [b.x0 + 0.04, b.x1 - 0.04]) t([x, b.y0, 2.84], [x, b.y1, 2.84], 0.035);
  }
  for (const b of T) {
    const x = (b.x0 + b.x1) / 2, h = hasard(Math.round(b.y0) + 11); m.mat('tube'); for (const y of [b.y0 + 0.03, (b.y0 + b.y1) / 2, b.y1 - 0.03]) t([x, y, 3], [x, y, 4.12]); for (const z of [3.5, 4.08]) t([x, b.y0, z], [x, b.y1, z]);
    m.mat('filet'); for (const s of [-1, 1]) { const Y = Array.from({ length: 10 }, (_, i) => s > 0 ? b.y0 + (b.y1 - b.y0) * i / 9 : b.y1 - (b.y1 - b.y0) * i / 9); m.grille([3.02, 3.4, 3.75, 4.1].map((z, j) => Y.map(y => [x + s * 0.045 + 0.018 * Math.sin(y * 7 + j + h()), y, z])), { w: (i, j) => j && j < 3 ? 26 : 0 }); }
  }
  // marches : giron de planche débordant d'un rien, contremarche et joue pleines
  for (const b of M) { m.mat('boisclair'); m.boite(b.x0, b.y0, b.z1 - 0.05, b.x1, b.y1, b.z1, 'oesnh', { f: 0.9 }); m.mat('vieux'); m.boite(b.x0 + 0.02, b.y0 + 0.02, 0, b.x1 - 0.02, b.y1 - 0.02, b.z1 - 0.05, 'oesn', { rot: true, f: 0.7 }); }
}
/** La brèche : mur ruiné de 1,2 m d'épaisseur, parement en place, crête et tableaux arrachés, étais à fleur. */
function breche(S, B) {
  const m = S.unique('breche', 1.1), h = hasard(61);
  for (const b of B) {
    const L = b.y1 - b.y0, n = Math.round(L / 0.5), crete = Array.from({ length: n + 1 }, (_, i) => 3.42 - 0.16 * ((i * 7919) % 5 > 2 ? 1 : 0) - 0.06 * h());
    for (const [x, t] of [[b.x0, [0, -1]], [b.x1, [0, 1]]]) { const W = new Mur(m, [x, t[1] > 0 ? b.y0 : b.y1], t), C = t[1] > 0 ? crete : [...crete].reverse(); m.mat('taille'); for (let i = 0; i < n; i++) { const a = L * i / n, c = L * (i + 1) / n, z = C[i]; W.rect(a, 0.5, c, z, 0); if (i + 1 < n && Math.abs(C[i + 1] - z) > 0.01) { const z2 = C[i + 1]; m.quad(W.p(c, z > z2 ? 0 : 0, Math.min(z, z2)), W.p(c, -0.5, Math.min(z, z2)), W.p(c, -0.5, Math.max(z, z2)), W.p(c, 0, Math.max(z, z2)), { f: 0.4 }); } m.mat('pierre'); m.quad(W.p(a, 0, z), W.p(c, 0, z), W.p(c, -0.61, z + 0.06 * (i % 3 - 1)), W.p(a, -0.61, z + 0.06 * ((i + 2) % 3 - 1)), { f: 0.6 }); m.mat('taille'); } m.mat('socle'); W.boite(0, 0, L, 0.5, -0.05, 0, 'fh'); m.mat('pale'); W.moulure(0, L, [[0, 2.72], [0.05, 2.76], [0.05, 2.9], [0, 2.95]]); }
    // tableaux : pierres d'arrachement en saillie inégale, dans la boîte
    for (const [y, s] of [[b.y0, -1], [b.y1, 1]]) { const W = new Mur(m, s < 0 ? [b.x0, y] : [b.x1, y], [-s, 0]); m.mat('brique'); W.rect(0, 0, 1.2, 3.3, -0.12); for (let k = 0; k < 8; k++) { const z0 = k * 0.42, z1 = Math.min(3.34, z0 + 0.41), c = 0.4 + 0.4 * h(); m.mat(h() < 0.4 ? 'bloc' : 'taille'); W.boite(0, z0, c, z1, -0.12, -0.05 * h(), 'fgdhb', { f: 0.8 }); if (h() < 0.8) W.boite(c + 0.02, z0, 1.2, z1, -0.12, -0.09 * h(), 'fgdhb', { f: 0.8 }); } }
  }
  const W = new Mur(m, [7, 18], [0, -1]), V = new Mur(m, [7, 34], [0, -1]), X = new Mur(m, [8.2, 7], [0, 1]), Y = new Mur(m, [8.2, 22], [0, 1]);
  for (const [w, c, u, l, r] of [[W, 'fleche', 1.35, 1.6, 2], [W, 'A', 3.4, 1.9, 1], [V, 'A', 8.5, 1.9, 1], [V, 'fleche', 10.6, 1.6, 2], [X, 'A', 8.4, 1.7, 1], [Y, 'A', 4, 1.7, 1]]) pochoir(w, c, u, 1.65, l, l / r, 0.004, 'peintureR', c === 'fleche' && w === W);
}
