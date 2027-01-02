// Décor de l'Assaut (T1433) : la cour d'honneur. Deux étages d'arcades, combles d'ardoise à lucarnes, portail de l'église, galeries voûtées.
// Une travée va de l'axe d'un pilier à l'autre (3,85 m) ; les piliers font 0,8 m, comme les boîtes de shared/assaut/carte.ts.
import { BANDEAU, CORNICHE, Mur, colonne, releve } from './murs.mjs';
import { ORNE } from './matieres.mjs';

export const PAS = 3.85, PIL = 0.4, NAIS = 2.66, CLE = 4.05, ETAGE = 4.6, EGOUT = 9, FAITE = 12.3, RECUL = 2.9;
const MI = PAS / 2;

/** Étage noble, corniche et comble d'une longueur de façade, de u0 à u1, avec des arcs aux axes donnés. */
function etage(M, u0, u1, axes, o = {}) {
  const m = M.m;
  m.mat('pale'); M.moulure(u0, u1, releve(BANDEAU, 4.3));
  m.mat('taille');
  const baies = axes.map(u => ({ u, l: 1.12, z0: 5.5, z1: 6.95, f: 1.12, prof: 0.55, nez: 0.07 }));
  M.panneau(u0, u1, ETAGE, 8.36, baies, 0, { pans: 6 });
  m.mat('pale');
  for (const b of baies) {
    M.cadre(b, 0.17, 0.07, 0, 6.95, 6, true);
    for (const s of [-1, 1]) M.boite(b.u + s * 1.27 - 0.19, 6.8, b.u + s * 1.27 + 0.19, 6.97, 0, 0.1, 'fb');
    M.boite(b.u - 0.13, 8.02, b.u + 0.13, 8.36, 0, 0.15, 'fgd');
  }
  m.mat('ornement'); for (const b of baies) M.image(b.u - 1.12, 4.62, b.u + 1.12, 5.52, -0.16, ORNE.balustres);
  // galerie haute : mur du fond et plafond, vus d'en bas par les arcs
  m.mat('fond'); M.rect(u0, 4.6, u1, 8.6, -2.6, { f: 0.5 });
  m.mat('voute'); m.quad(M.p(u0, -2.6, 8.55), M.p(u1, -2.6, 8.55), M.p(u1, -0.55, 8.55), M.p(u0, -0.55, 8.55), { f: 0.5 }); M.rect(u0, 8.1, u1, 8.6, -0.551, { f: 0.01 });
  m.mat('pale'); M.moulure(u0, u1, releve(CORNICHE, 8.34, 0.95)); m.mat('ornement'); M.frise(u0, u1, 8.5, 8.68, 0.101, 'denticules', 0.96);
  if (!o.sansToit) toit(M, u0, u1);
}
/** Comble : chéneau, brisis d'ardoise, faîtage de plomb. */
export function toit(M, u0, u1, z = EGOUT, faite = FAITE, recul = RECUL) {
  const m = M.m; m.mat('plomb'); m.quad(M.p(u0, 0.42, z), M.p(u1, 0.42, z), M.p(u1, 0.05, z + 0.12), M.p(u0, 0.05, z + 0.12));
  m.mat('ardoise'); m.quad(M.p(u0, 0.05, z + 0.12), M.p(u1, 0.05, z + 0.12), M.p(u1, -recul + 0.3, faite - 0.15), M.p(u0, -recul + 0.3, faite - 0.15), { f: 0.7 });
  m.mat('plomb'); M.moulure(u0, u1, [[-recul + 0.32, faite - 0.2], [-recul + 0.38, faite - 0.05], [-recul + 0.1, faite + 0.05], [-recul - 0.3, faite + 0.05]], { f: 0.5 });
}

/** Travée courante, centrée en u = 0, façade sur la cour au plan y = 0 vers −y (repère local : u vers +x). */
export function travee(S, nom, o = {}) {
  const m = S.modele(nom), M = new Mur(m, [0, 0], [1, 0]), l = MI - PIL, f = CLE - NAIS, b = { u: 0, l, z0: 0, z1: NAIS, f, prof: 0 };
  m.mat('taille');
  const A = Mur.arc(0, l, NAIS, f, 8), ecoincon = (d, face) => {
    const L = face > 0 ? A : [...A].reverse();
    (face > 0 ? m : m.fin('fond')).grille([L.map(([x, z]) => M.p(x, d, z)), L.map(([x]) => M.p(x, d, 4.3))], { dur: true, ...M._uvplan(L, 4.3, {}) });
  };
  // arc : face cour, dessous, face galerie
  ecoincon(0, 1); M.rect(-MI, NAIS, -l, 4.3); M.rect(l, NAIS, MI, 4.3);
  // le dessous va jusqu'au nez de l'encadrement, qui n'a donc pas besoin de tranche intérieure
  m.mat('pale'); m.grille([A.map(([x, z]) => M.p(x, -0.8, z)), A.map(([x, z]) => M.p(x, 0.07, z))], { rot: true });
  // dos de l'arc : de la cour, la voûte le cache
  m.fin('fond'); ecoincon(-0.8, -1);
  m.quad(M.p(MI, -0.8, NAIS), M.p(l, -0.8, NAIS), M.p(l, -0.8, 4.3), M.p(MI, -0.8, 4.3)); m.quad(M.p(-l, -0.8, NAIS), M.p(-MI, -0.8, NAIS), M.p(-MI, -0.8, 4.3), M.p(-l, -0.8, 4.3));
  m.mat('pale'); M.cadre(b, 0.2, 0.07, 0, NAIS, 8, true); M.boite(-0.16, CLE - 0.06, 0.16, 4.3, 0, 0.17, 'fgd');
  etage(M, -MI, MI, [0]);
  return m;
}
/** Pilier : 0,8 × 0,8 m, socle et imposte à peine saillants. Repère local : centre du pilier. */
export function pilier(S) {
  const m = S.modele('pilier'), e = PIL;
  m.mat('taille'); m.boite(-e, -e, 0.42, e, e, NAIS - 0.16, 'oesn');
  m.mat('socle'); m.boite(-e - 0.035, -e - 0.035, 0, e + 0.035, e + 0.035, 0.42, 'oesnh', {});
  m.mat('pale'); m.boite(-e - 0.07, -e - 0.07, NAIS - 0.16, e + 0.07, e + 0.07, NAIS, 'oesnb', { biseau: 0 }); m.quad([-e - 0.07, -e - 0.07, NAIS], [e + 0.07, -e - 0.07, NAIS], [e + 0.07, e + 0.07, NAIS], [-e - 0.07, e + 0.07, NAIS]);
  return m;
}
/** Voûte d'arêtes d'une travée de galerie : centre (0, 0), `a` × `b` m, naissance et clé. */
export function voute(S, nom, a, b, n = 4) {
  const m = S.modele(nom, 0.55); m.mat('voute');
  const h = (x, y) => { const c = t => Math.sqrt(Math.max(1 - t * t, 0)); return NAIS + 0.06 + (4.18 - NAIS - 0.06) * Math.max(c(2 * x / a), c(2 * y / b)); };
  // quatre voûtains, pour que les arêtes restent vives
  for (let q = 0; q < 4; q++) {
    const P = [];
    for (const r of n > 5 ? [0, 0.4, 0.75, 1] : [0, 0.72, 1]) { const L = []; for (let i = 0; i <= n; i++) { const t = (2 * i / n - 1) * r; const [x, y] = q === 0 ? [t, r] : q === 1 ? [r, -t] : q === 2 ? [-t, -r] : [-r, t]; L.push([x * a / 2, y * b / 2, h(x * a / 2, y * b / 2)]); } P.push(L); }
    m.grille(P.reverse());
  }
  return m;
}
/** Lanterne de galerie pendue à la voûte ; sa flamme éclaire la cuisson. */
export function lanterne(S) {
  const m = S.modele('lanterne', 0.5); m.mat('fer'); m.tube([0, 0, 3.55], [0, 0, 4.16], 0.012, 3);
  m.tour(0, 0, [[0.02, 3.56], [0.16, 3.46], [0.16, 3.43]], 6, { dur: true }); m.tour(0, 0, [[0.0, 3.0], [0.1, 3.03], [0.12, 3.07]], 6, { dur: true });
  m.mat('lampe'); m.tour(0, 0, [[0.1, 3.07], [0.145, 3.43]], 6, { dur: true });
  return m;
}
/** Lucarne de pierre : œil-de-bœuf dans un cartouche à volutes, fronton courbe, petit toit de plomb. Posée à l'égout, u = 0 au centre. */
export function lucarne(S) {
  const m = S.modele('lucarne'), M = new Mur(m, [0, 0], [1, 0]), d = 0.12, h = 2.55;
  // contour du cartouche, de gauche à droite en passant par le haut
  const G = [[-0.98, 0], [-1.06, 0.3], [-0.86, 0.62], [-0.8, 1.2], [-0.93, 1.55], [-0.78, 1.92], [-0.46, 2.1], [-0.2, 2.42], [0, h]], C = [...G, ...G.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
  m.mat('ornement'); const k = ORNE.lucarne, uv = ([x, z]) => [k[0] + (x / 2.12 + 0.5) * (k[2] - k[0]), k[1] + z / h * (k[3] - k[1])];
  const c = [0, 1.1]; for (let i = 0; i + 1 < C.length; i++) { const a = C[i], b = C[i + 1]; if (a[0] === -0.98 && i) continue; m.poly([M.p(c[0], d, c[1]), M.p(b[0], d, b[1]), M.p(a[0], d, a[1])], { uvs: [uv(c), uv(b), uv(a)], f: 0.8 }); }
  m.poly([M.p(0, d, 1.1), M.p(-0.98, d, 0), M.p(0.98, d, 0)], { uvs: [uv(c), uv(G[0]), uv([0.98, 0])] });
  // tranche
  m.mat('pale'); m.grille([C.map(([x, z]) => M.p(x, -0.25, z)), C.map(([x, z]) => M.p(x, d, z))].map(r => [...r].reverse()).reverse(), { dur: true, f: 0.6 });
  m.mat('plomb'); const D = [[-0.72, 0], [-0.72, 1.5], [-0.5, 1.95], [0, 2.15], [0.5, 1.95], [0.72, 1.5], [0.72, 0]];
  m.grille([D.map(([x, z]) => M.p(x, -0.25, z)), D.map(([x, z]) => M.p(x, -2.2, z))].reverse().map(r => r), { dur: true, f: 0.5 });
  return m;
}
/** Pot à feu de pierre, entre deux lucarnes. */
export function potafeu(S) { const m = S.modele('potafeu', 0.7); m.mat('pale'); m.boite(-0.22, -0.22, 0, 0.22, 0.22, 0.4, 'oesnh'); m.tour(0, 0, [[0.09, 0.4], [0.25, 0.72], [0.26, 0.95], [0.15, 1.05], [0.2, 1.15], [0.0, 1.62]], 6); return m; }
/** Souche de cheminée. */
export function cheminee(S) { const m = S.modele('cheminee', 0.6); m.mat('brique'); m.boite(-0.75, -0.35, 0, 0.75, 0.35, 2.6, 'oesn'); m.mat('pale'); m.boite(-0.85, -0.45, 2.6, 0.85, 0.45, 2.85, 'oesnhb'); m.boite(-0.8, -0.4, 0.9, 0.8, 0.4, 1.02, 'oesnhb'); m.mat('rouille'); for (const x of [-0.45, 0, 0.45]) m.tour(x, 0, [[0.14, 2.85], [0.11, 3.25]], 6); return m; }

/** Grande baie surbaissée de `nb` travées, sans pilier au milieu : trois côté porche, deux devant l'église, comme les boîtes de la carte. */
export function grandeBaie(S, nom, nb = 2) {
  const m = S.modele(nom), M = new Mur(m, [0, 0], [1, 0]), D = nb * MI, l = D - PIL, z = 2.9, f = 1.15, A = Mur.arc(0, l, z, f, 16), b = { u: 0, l, z0: 0, z1: z, f };
  for (const [mat, d, s] of [['taille', 0, 1], ['fond', -0.8, -1]]) {
    m.mat(mat); const L = s > 0 ? A : [...A].reverse(); m.grille([L.map(([x, h]) => M.p(x, d, h)), L.map(([x]) => M.p(x, d, 4.3))], { dur: true, ...M._uvplan(L, 4.3, {}) });
    for (const c of [-1, 1]) { const a = c < 0 ? [-D, -l] : [l, D], q = s > 0 ? a : [a[1], a[0]]; m.quad(M.p(q[0], d, NAIS), M.p(q[1], d, NAIS), M.p(q[1], d, 4.3), M.p(q[0], d, 4.3)); }
  }
  m.mat('pale'); m.grille([A.map(([x, h]) => M.p(x, -0.8, h)), A.map(([x, h]) => M.p(x, 0, h))], { rot: true }); M.cadre(b, 0.24, 0.08, 0, z, 16); M.boite(-0.2, 3.98, 0.2, 4.32, 0, 0.2, 'fgdb');
  // du haut du pilier (2,66) à la naissance de l'arc : un sommier en encorbellement, hors d'atteinte
  for (const c of [-1, 1]) { const u = c * l; for (const [d0, d1, s] of [[-0.8, 0, 1]]) m.quad(M.p(u, c < 0 ? d1 : d0, NAIS), M.p(u, c < 0 ? d0 : d1, NAIS), M.p(u, c < 0 ? d0 : d1, z), M.p(u, c < 0 ? d1 : d0, z)); }
  // la voûte de la galerie suit l'arc : un berceau, et deux retombées sur les piliers voisins
  const v = S.modele('voute-' + nom, 0.55), W = new Mur(v, [0, 0], [1, 0]), dos = h => A.map(([x, z]) => W.p(x, h, z)); v.mat('voute'); v.grille([dos(-5), dos(-0.8)], { rot: true });
  // tympan du côté du porche : sa voûte est plus haute, le ciel passait entre les deux
  if (nb === 3) v.grille([dos(-5), A.map(([x]) => W.p(x, -5, 5.5))].reverse(), { dur: true });
  for (const c of [-1, 1]) { const a = c < 0 ? -D : l, q = c < 0 ? -l : D; v.quad(W.p(a, -5, z), W.p(q, -5, z), W.p(q, -0.8, z), W.p(a, -0.8, z)); const P = [W.p(c * D, -0.8, z), W.p(c * D, -5, z), W.p(c * D, -5, 4.25), W.p(c * D, -0.8, 4.25)]; v.poly(c > 0 ? P : P.reverse()); }
  m.voute = v;
  etage(M, -D, D, Array.from({ length: nb }, (_, i) => (i - (nb - 1) / 2) * PAS));
  return m;
}
/** Angle de la cour : la carte n'y a pas de pilier ; les deux façades s'y rejoignent sur un cul-de-lampe, au-dessus des têtes. `L` : longueurs. */
export function angle(S, nom, lx, ly) {
  // repère local : l'angle en (0, 0), la cour du côté x < 0, y < 0 ; façades le long de y = 0 (x de −lx à 0) et de x = 0 (y de −ly à 0)
  const m = S.modele(nom);
  for (const [M, L] of [[new Mur(m, [-lx, 0], [1, 0]), lx], [new Mur(m, [0, 0], [0, -1]), ly]]) {
    const pente = [[0, NAIS], [PIL, NAIS], ...Array.from({ length: 8 }, (_, i) => { const t = i / 7; return [PIL + (L - PIL) * t, 2.95 + 1.05 * Math.sin(Math.PI * (0.03 + 0.9 * t)) * Math.min(1, L / 2)]; })];
    const A = M.t[0] ? pente : pente.map(([u, z]) => [L - u, z]).reverse();
    m.mat('taille'); m.grille([A.map(([u, z]) => M.p(u, 0, z)), A.map(([u]) => M.p(u, 0, 4.3))], { dur: true, ...M._uvplan(A, 4.3, {}) });
    const R = [...A].reverse(); m.mat('fond'); m.grille([R.map(([u, z]) => M.p(u, -0.8, z)), R.map(([u]) => M.p(u, -0.8, 4.3))], { dur: true, ...M._uvplan(R, 4.3, {}) });
    m.mat('pale'); m.grille([A.map(([u, z]) => M.p(u, -0.8, z)), A.map(([u, z]) => M.p(u, 0, z))], { rot: true });
    etage(M, 0, L, L > 2 ? [L / 2] : [], { sansToit: true });
    // le fond de la galerie haute se referme derrière l'angle
    const g = M.t[0] ? L : -2.6; m.mat('fond'); M.rect(g, 4.6, g + 2.6, 8.6, -2.6, { f: 0.5 }); if (M.t[0]) { m.mat('voute'); m.quad([0, 2.6, 8.55], [2.6, 2.6, 8.55], [2.6, 0, 8.55], [0, 0, 8.55], { f: 0.5 }); }
  }
  m.mat('pale'); m.tour(0.4, 0.4, [[0.02, 2.5], [0.2, 2.62], [0.24, 2.72], [0.42, 2.86], [0.56, 2.95], [0.56, 3.05]], 10);
  // combles : la noue entre les deux pentes
  const E = (x, y, z) => [x, y, z], r = RECUL - 0.3, z0 = EGOUT + 0.12, z1 = FAITE - 0.15;
  m.mat('ardoise'); m.poly([E(-lx, -0.05, z0), E(-0.05, -0.05, z0), E(r, r, z1), E(-lx, r, z1)]); m.poly([E(-0.05, -0.05, z0), E(-0.05, -ly, z0), E(r, -ly, z1), E(r, r, z1)]);
  m.mat('plomb'); m.quad(E(-lx, -0.42, EGOUT), E(-0.42, -0.42, EGOUT), E(-0.05, -0.05, z0), E(-lx, -0.05, z0)); m.quad(E(-0.42, -0.42, EGOUT), E(-0.42, -ly, EGOUT), E(-0.05, -ly, z0), E(-0.05, -0.05, z0));
  m.boite(-lx, r, z1 - 0.05, r + 0.3, r + 0.35, z1 + 0.2, 'sh'); m.boite(r, -ly, z1 - 0.05, r + 0.35, r + 0.3, z1 + 0.2, 'oh');
  return m;
}
/** Avant-corps du portail de l'église, au-dessus des arcades : colonnes jumelées, niche, horloge, fronton. Façade vers −y au plan y = 0. */
export function portail(S, statue) {
  const m = S.modele('portail', 1.15), M = new Mur(m, [0, 0], [1, 0]), L = 5.6, e = 0.5;
  m.mat('pale'); M.boite(-L, 4.3, L, 4.85, 0, e + 0.55, 'fgdhb'); M.moulure(-L, L, releve(BANDEAU, 4.3, 0.9).map(([d, z]) => [d + e + 0.55, z]), { onglet0: 1, onglet1: 1 });
  m.mat('taille'); const niche = { u: 0, l: 1.35, z0: 5.1, z1: 8.2, f: 1.35, prof: 0.9, fond: (W, b, d) => { m.mat('fond'); W.rect(-1.5, 5, 1.5, 9.6, d); m.mat('taille'); } };
  const cotes = [-3.3, 3.3].map(u => ({ u, l: 0.62, z0: 5.6, z1: 7.7, f: 0, prof: 0.16, fond: (W, b, d) => { m.mat('vitre'); W.image(u - 0.62, 5.6, u + 0.62, 7.7, d, ORNE.fenetre); m.mat('taille'); } }));
  M.panneau(-L, L, 4.85, 9.9, [niche, ...cotes], e); M.boite(-L, 4.85, L, 9.9, 0, e, 'gd');
  m.mat('pale'); M.cadre(niche, 0.22, 0.12, e); for (const b of cotes) { M.cadre(b, 0.16, 0.09, e); m.mat('ornement'); M.image(b.u - 0.75, 8.1, b.u + 0.75, 9.5, e + 0.02, ORNE.armes); m.mat('pale'); }
  for (const u of [-5.05, -4.35, -2.25, -1.85, 1.85, 2.25, 4.35, 5.05]) if (Math.abs(u) > 2 && Math.abs(u) !== 2.25 || Math.abs(u) === 2.25) { const p = M.p(u, e + 0.28, 0); colonne(m, p[0], p[1], 4.85, 9.9, 0.25, 8); }
  m.mat('pale'); const C = CORNICHE.map(([d, z]) => [d * 1.25 + e + 0.55, 9.9 + z * 1.3]); M.moulure(-L + 0.1, L - 0.1, C, { onglet0: 1, onglet1: 1 });
  for (const s of [-1, 1]) m.grille(C.map(([d, z]) => s < 0 ? [M.p(-L + 0.1 - d + 0, 0, z), M.p(-L + 0.1 - d, d, z)] : [M.p(L - 0.1 + d, d, z), M.p(L - 0.1 + d, 0, z)]), { dur: true });
  m.mat('ornement'); M.frise(-5.4, 5.4, 9.98, 10.36, e + 0.68, 'rinceaux', 1.2);
  // fronton triangulaire : tympan aux armes, rampants
  const zf = 10.82, h = 2.35, w = 5.9; m.mat('taille'); m.poly([M.p(-w, e + 0.5, zf), M.p(w, e + 0.5, zf), M.p(0, e + 0.5, zf + h)]);
  m.mat('ornement'); M.image(-0.95, zf + 0.12, 0.95, zf + 1.85, e + 0.56, ORNE.horloge); for (const s of [-1, 1]) M.image(s * 2.1 - 0.6, zf + 0.1, s * 2.1 + 0.6, zf + 1.1, e + 0.55, ORNE.armes);
  m.mat('pale'); for (const s of [-1, 1]) { const a = M.p(s * (w + 0.5), 0, zf - 0.02), b = M.p(0, 0, zf + h + 0.18), pr = [[e + 0.5, -0.12], [e + 0.78, -0.05], [e + 0.78, 0.12], [e + 1.15, 0.18], [e + 1.15, 0.36], [-0.4, 0.42]];
    m.grille(pr.map(([d, z]) => { const P = [a, b].map(q => [q[0], q[1] - d, q[2] + z]); return s < 0 ? P : P.reverse(); }), { dur: true }); }
  m.mat('ardoise'); for (const s of [-1, 1]) { const P = [[s * (w + 0.5), 0.4, zf + 0.35], [0, 0.4, zf + h + 0.6], [0, 4.5, zf + h + 0.6], [s * (w + 0.5), 4.5, zf + 0.35]]; m.poly(s < 0 ? P.reverse().map(p => p) : P); }
  m.mat('or'); m.tour(0, -0.3, [[0.05, zf + h + 0.4], [0.2, zf + h + 0.65], [0.06, zf + h + 0.95], [0.05, zf + h + 1.2]], 8); m.boite(-0.05, -0.35, zf + h + 1.1, 0.05, -0.25, zf + h + 2.1, 'oesnh'); m.boite(-0.34, -0.34, zf + h + 1.55, 0.34, -0.26, zf + h + 1.65, 'oesnhb');
  m.mat('pale'); M.boite(-0.75, 5.1, 0.75, 5.75, -0.6, e + 0.25, 'fgdh');
  if (statue) { m.mat('marbre'); statue(m, 0, -0.05, 5.75, -Math.PI / 2, 3.0); }
  return m;
}
