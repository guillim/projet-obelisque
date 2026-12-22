// Étreinte image par image (T76), appelée par calin.mjs : deux personnes posées directement par le rendu (people.pose), l'une
// s'approche de l'autre comme dans le jeu (0,3 s, 70 % du chemin), câlin tenu jusqu'à 0,9 s, puis relâché ; ou coupé à 0,25 s,
// l'autre projeté à 1,1 m. Chaque image est mesurée sur les os des deux (people.probe) contre le tronc de l'autre, reconstruit ici
// à partir de ses os posés et des sections de son maillage (people.gabarit) : la mesure ne lit rien du calcul de la pose.
// Toutes les paires ordonnées des modèles affichés : les 5 du paquet s'il est chargé (avec-paquet.mjs), sinon les 10 profils.

/** Joue une paire dans la page. `hz` images par seconde, horloge décalée de ±2 ms une image sur deux ; `lie` : chacun connaît l'autre
 *  (Pose.avec) ; `coupe` : instant (s) où le câlin est coupé, 0 = geste entier. Retourne les mesures de chaque paire. */
export function jouer(p, { hz, lie = true, coupe = 0, paires = null }) {
  return p.evaluate(({ hz, lie, coupe, paires }) => {
    const g = window.__game, P = g.people, NB = 22, J = P.probe(0), out = [];
    for (let i = 0; i < 10; i++) P.look(i, i, 0x808080);
    const paquet = P.gabarit(0).pf >= 10, liste = paquet ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const rot = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v, cx = y * c - z * b, cy = z * a - x * c, cz = x * b - y * a;
      return [a + 2 * (w * cx + y * cz - z * cy), b + 2 * (w * cy + z * cx - x * cz), c + 2 * (w * cz + x * cy - y * cx)]; };
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const lerp = (a, b, t) => a + (b - a) * t;
    // Une personne : son gabarit, puis à chaque image ses os (repère du corps) et sa place
    const personne = slot => { const G = P.gabarit(slot), R = []; for (let b = 0; b < NB; b++) R.push(G.R.slice(b * 3, b * 3 + 3)); return { slot, G: G.g, R, pos: new Float32Array(NB * 3), q: new Float32Array(NB * 4), x: 0, y: 0, h: 0 }; };
    const pose = (X, o, t) => { P.probe(X.slot); P.pose(X.slot, { phase: 0, ...o }, t); X.pos.set(J.subarray(0, NB * 3)); X.q.set(J.subarray(NB * 3 + 1, NB * 7 + 1)); X.x = o.x; X.y = o.y; X.h = o.h; };
    const os = (X, b) => [X.pos[b * 3], X.pos[b * 3 + 1], X.pos[b * 3 + 2]], qo = (X, b) => [X.q[b * 4], X.q[b * 4 + 1], X.q[b * 4 + 2], X.q[b * 4 + 3]];
    const monde = (X, v) => { const c = Math.cos(X.h), s = Math.sin(X.h); return [v[0] * c + v[2] * s + X.x, v[1], -v[0] * s + v[2] * c - X.y]; };
    const corps = (X, w) => { const c = Math.cos(X.h), s = Math.sin(X.h), dx = w[0] - X.x, dz = w[2] + X.y; return [dx * c - dz * s, w[1], dx * s + dz * c]; };
    // Distance d'un point du monde à la surface du tronc de Y (m, négative dedans), sa place devant (+) ou derrière (−) l'axe du tronc, sa hauteur de repos ; null hors du tronc
    const tronc = (Y, w) => {
      const v = corps(Y, w), [h0, xc0, a0, w0, h1, xc1, a1, w1, yT] = Y.G; let best = null;
      for (let k = 0; k < 4; k++) { const A = os(Y, k), Bv = os(Y, k + 1), ab = sub(Bv, A), t = Math.max(0, Math.min(1, dot(sub(v, A), ab) / dot(ab, ab))), c = add(A, ab, t), d = len(sub(v, c)); if (!best || d < best.d) best = { d, k, t, c, u: nrm(ab) }; }
      const { k, t, c, u } = best, h = lerp(Y.R[k][1], Y.R[k + 1][1], t), along = dot(sub(v, c), u);
      if (h + along < h0 - 0.06 || h + along > yT) return null;
      let z = sub(os(Y, 7), os(Y, 11)); if (Y.R[7][2] < Y.R[11][2]) z = sub([0, 0, 0], z); z = nrm(add(z, u, -dot(z, u))); const f = cross(u, z);
      const X = dot(sub(v, c), f) + lerp(Y.R[k][0], Y.R[k + 1][0], t), Z = dot(sub(v, c), z), s = Math.max(0, Math.min(1.2, (h + along - h0) / (h1 - h0)));
      const xc = lerp(xc0, xc1, s), a = lerp(a0, a1, s), wd = lerp(w0, w1, s), e = Math.sqrt(((X - xc) / a) ** 2 + (Z / wd) ** 2), r = Math.hypot(X - xc, Z);
      return { d: e > 1e-6 ? r * (1 - 1 / e) : -Math.min(a, wd), x: X - xc, h: h + along };
    };
    const tete = X => monde(X, add(os(X, 5), rot(qo(X, 5), X.G.slice(11, 14))));
    const paume = (X, e) => { const lo = e ? 12 : 8, ha = e ? 13 : 9; return monde(X, add(os(X, ha), rot(qo(X, ha), nrm(sub(X.R[ha], X.R[lo]))), X.G[14 + e])); };
    const poitrine = X => monde(X, add(os(X, 3), rot(qo(X, 3), sub([X.G[9], (X.R[7][1] + X.R[11][1]) / 2 - 0.12, 0], X.R[3]))));
    let T0 = 100;
    for (const [ma, mb] of paires ?? liste.flatMap(a => liste.map(b => [a, b]))) {
      if (paquet) { for (let i = 0; i < 10; i++) P.hide(i); } else { P.look(0, ma, 0x808080); P.look(1, mb, 0x808080); P.hide(0); P.hide(1); }
      const A = personne(paquet ? ma : 0), Bp = personne(paquet ? 5 + mb : 1), D0 = 1.2, F = 0.45, m = { a: ma, b: mb, main: -9, mainMin: 9, poignet: -9, derriere: true, dedans: 9, teteBras: 9, tetes: 9, teteTronc: 9, poitrines: -9, poitrinesMin: 9, pieds: 0, sautMain: 0, sautPied: 0, quand: 0, mains: [9, -9, 9, -9, 9, -9, 9, -9] };
      let t = T0; T0 += 10; const dt = 1 / hz, fin = coupe || 0.9, prev = [null, null], sol = [null, null], ph = [0, 0];
      for (let n = -Math.round(1.5 * hz), k = 0; n <= Math.round(1.9 * hz); n++, k++) {
        const s = n * dt, u = Math.max(0, Math.min(1, s / 0.3)), hug = s >= 0 && s < fin, av = u > 0 && u < 1 ? 1 : 0;
        // coupé : l'autre est projeté à 1,1 m en 0,3 s
        const jet = coupe && s > coupe ? 1.1 * Math.min(1, (s - coupe) / 0.3) : 0;
        t += dt + (n > -Math.round(1.5 * hz) ? (k % 2 ? 0.002 : -0.002) : 0);
        // le cycle de pas avance avec le chemin parcouru, comme dans le jeu (calins.ts)
        const va = av * 0.7 * (D0 - F) / 0.3, vb = av * 0.3 * (D0 - F) / 0.3 + (jet > 0 && jet < 1.1 ? 3.6 : 0); ph[0] += va * dt * 4.4; ph[1] += vb * dt * 4.4;
        pose(A, { x: 0.7 * (D0 - F) * u, y: 0, h: 0, phase: ph[0], speed: va, hug, avec: lie ? Bp.slot : undefined }, t);
        pose(Bp, { x: D0 - 0.3 * (D0 - F) * u + jet, y: 0, h: Math.PI, phase: ph[1], speed: vb, hug, avec: lie ? A.slot : undefined }, t);
        [A, Bp].forEach((X, e) => {
          // sauts : mains et pieds par rapport au bassin, d'une image à la suivante (tout le geste, entrée, sortie, coupure)
          const now = [9, 13, 16, 20].map(b => sub(os(X, b), os(X, 0)));
          if (prev[e] && s > -0.5) now.forEach((v, i) => { const d = len(sub(v, prev[e][i])); if (i < 2) { if (d > m.sautMain) { m.sautMain = d; m.quand = +s.toFixed(3); } } else m.sautPied = Math.max(m.sautPied, d); });
          prev[e] = now; if (n === -3) sol[e] = [X.pos[16 * 3 + 1], X.pos[20 * 3 + 1]];
          if (coupe || s < 0.5 || s > 0.88) return;
          // étreinte tenue : mains sur le dos de l'autre, rien dedans, têtes côte à côte, pieds au sol
          const Y = X === A ? Bp : A, hy = tete(Y), hx = tete(X);
          for (const c of [0, 1]) {
            const lo = c ? 12 : 8, ha = c ? 13 : 9, pc = tronc(Y, paume(X, c)), pw = tronc(Y, monde(X, os(X, ha)));
            if (!pc) { m.main = 9; m.derriere = false; } else { m.main = Math.max(m.main, pc.d); m.mainMin = Math.min(m.mainMin, pc.d); if (pw) m.poignet = Math.max(m.poignet, pw.d); if (pc.x > 0) m.derriere = false; const o = e * 4 + c * 2; m.mains[o] = Math.min(m.mains[o], +pc.d.toFixed(3)); m.mains[o + 1] = Math.max(m.mains[o + 1], +pc.d.toFixed(3)); }
            for (const f of [0, 0.25, 0.5, 0.75, 1]) { const w = monde(X, add(os(X, lo), sub(os(X, ha), os(X, lo)), f)), d = tronc(Y, w); if (d) m.dedans = Math.min(m.dedans, d.d); m.teteBras = Math.min(m.teteBras, len(sub(w, hy)) - Y.G[10]); }
            m.dedans = Math.min(m.dedans, pc ? pc.d : 9);
          }
          m.tetes = Math.min(m.tetes, len(sub(hx, hy)) - X.G[10] - Y.G[10]);
          const ht = tronc(Y, hx); if (ht) m.teteTronc = Math.min(m.teteTronc, ht.d - X.G[10]);
          // poitrine de l'un contre le tronc de l'autre, à la même hauteur (celle du plus petit quand l'autre le dépasse)
          const pt = tronc(Y, poitrine(X)); if (pt) { m.poitrines = Math.max(m.poitrines, pt.d); m.poitrinesMin = Math.min(m.poitrinesMin, pt.d); }
          [16, 20].forEach((b, c) => { m.pieds = Math.max(m.pieds, Math.abs(X.pos[b * 3 + 1] - sol[e][c])); });
        });
      }
      for (const k in m) if (typeof m[k] === 'number') m[k] = +m[k].toFixed(4);
      out.push(m);
    }
    for (let i = 0; i < 10; i++) P.hide(i); P.probe(-1);
    return { paquet, out };
  }, { hz, lie, coupe, paires });
}

const pire = (rows, k, f) => rows.reduce((a, r) => f(r[k], a[k]) ? r : a);
const cm = v => (v * 100).toFixed(1) + ' cm';

/** Les contrôles. Bornes de etreinte-seuils.json : chacune entre la mesure de cette version et celle du témoin sans partenaire connu
 *  (Pose.avec absent : les bras ne visent personne, comme avant T76). Sauts et pieds : contre le même témoin, rejoué aux mêmes instants. */
export async function etreinte(p, check, S) {
  if (!(await p.evaluate(() => typeof window.__game.people.gabarit === 'function'))) { check('étreinte : la page mesure le corps affiché (people.gabarit)', false, 'page d\'avant T76'); return; }
  const max = (rows, k) => pire(rows, k, (x, y) => x > y), min = (rows, k) => pire(rows, k, (x, y) => x < y), qui = r => `${r.a}→${r.b}`;
  for (const hz of [60, 120]) {
    const { paquet, out } = await jouer(p, { hz }), nom = `étreinte ${hz} Hz, ${out.length} paires ${paquet ? 'du paquet' : 'de profils'}`, tem = (await jouer(p, { hz, lie: false })).out;
    const a = max(out, 'main'), b = min(out, 'mainMin'), c = min(out, 'dedans'), d = min(out, 'tetes'), e = min(out, 'teteTronc'), f = max(out, 'poitrines'), g = min(out, 'poitrinesMin'), i = min(out, 'teteBras'), w = max(out, 'poignet');
    check(`${nom} : paumes sur le dos de l'autre, de ${cm(b.mainMin)} (${qui(b)}) à ${cm(a.main)} (${qui(a)}) de sa surface (bornes ${cm(S.mainMin)} et ${cm(S.main)}), derrière lui, poignet à ${cm(w.poignet)} au plus (${cm(S.poignet)})`,
      out.every(r => r.main <= S.main && r.mainMin >= S.mainMin && r.derriere && r.poignet <= S.poignet));
    check(`${nom} : ni main ni avant-bras dans le tronc de l'autre (au plus profond ${cm(c.dedans)}, ${qui(c)}, borne ${cm(S.dedans)}) ni dans sa tête (${cm(i.teteBras)}, ${qui(i)}, borne ${cm(S.teteBras)})`, out.every(r => r.dedans >= S.dedans && r.teteBras >= S.teteBras));
    check(`${nom} : têtes côte à côte (au plus près ${cm(d.tetes)} entre les crânes, ${qui(d)}, borne ${cm(S.tetes)}), aucune dans le buste de l'autre (${cm(e.teteTronc)}, ${qui(e)}, borne ${cm(S.teteTronc)})`, out.every(r => r.tetes >= S.tetes && r.teteTronc >= S.teteTronc));
    const pt = max(tem, 'pieds').pieds + 0.005, pp = max(out, 'pieds');
    check(`${nom} : poitrines proches (de ${cm(g.poitrinesMin)}, ${qui(g)}, à ${cm(f.poitrines)}, ${qui(f)}, du tronc de l'autre ; bornes ${cm(S.poitrinesMin)} et ${cm(S.poitrines)}), pieds au sol comme sans câlin (${cm(pp.pieds)}, borne ${cm(pt)})`,
      out.every(r => r.poitrines <= S.poitrines && r.poitrinesMin >= S.poitrinesMin && r.pieds <= pt));
    for (const [cas, rows, t0] of [['geste entier', out, tem], ['coupé à 0,25 s, l\'autre projeté', (await jouer(p, { hz, coupe: 0.25 })).out, (await jouer(p, { hz, coupe: 0.25, lie: false })).out]]) {
      const lm = max(t0, 'sautMain').sautMain * S.saut, lp = max(t0, 'sautPied').sautPied * S.saut, h = max(rows, 'sautMain'), k = max(rows, 'sautPied');
      check(`${nom}, ${cas} : aucun saut, mains ${cm(h.sautMain)} par image au plus (${qui(h)} à ${h.quand} s ; borne ${cm(lm)}, ${S.saut} fois le même geste sans bras), pieds ${cm(k.sautPied)} (borne ${cm(lp)})`, rows.every(r => r.sautMain <= lm && r.sautPied <= lp));
    }
    if (hz === 60) check(`étreinte, témoin sans partenaire connu : la mesure le voit (paume la plus proche à ${cm(min(tem, 'main').main)} du dos, borne ${cm(S.main)})`, tem.every(r => r.main > S.main));
  }
}
