// T993 : notredame a 80 000 triangles, seul (propriétaire, 30 déc.) ; aux coins de l'Hôtel-Dieu, un mur n'est dessiné que par un des deux lieux ;
// derrière les barrières et les potelets, un vrai sol.
import { describe, expect, it } from 'vitest';
import { charger, controler, EXCEPTIONS, juger, preparer, ZONES } from './lieu/index.mjs';

const N = await charger('notredame'), O = await charger('orfevres');

/** Triangles d'un paquet en mètres du jeu, copies instanciées à part, sauf `masses` (l'Hôtel-Dieu et la préfecture, posés une fois). */
function* triangles({ paquet }, garde) {
  for (const m of paquet.mailles) {
    const M = m.nom === 'masses';
    if ((m.modele && !M) || !garde(m.nom)) continue;
    const [x, h, z, r, e] = M ? paquet.inst.find(i => i.modele === 'masses').poses : [0, 0, 0, 0, 1], c = Math.cos(r) * e, s = Math.sin(r) * e;
    const p = m.att.position.a, P = i => { const a = p[i * 3], b = -p[i * 3 + 2]; return [x + a * c - b * s, -z + a * s + b * c, h + p[i * 3 + 1] * e]; };
    for (let i = 0; i < m.idx.length; i += 3) {
      const a = P(m.idx[i]), b = P(m.idx[i + 1]), c = P(m.idx[i + 2]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
      if (l > 0.02) yield { a, u, w, n: n.map(v => v / l), l, nom: m.nom };
    }
  }
}

describe('budget', () => {
  it('80 000 triangles pour notredame, 60 000 pour tout autre lieu', () => {
    const jugee = (nom, k, tri) => { const m = k.paquet.mailles.find(q => !q.modele && !q.annexe && !q.portee), reste = tri - controler(k, ['budget-triangles'])['budget-triangles'].valeur;
      const paquet = { ...k.paquet, mailles: [...k.paquet.mailles, { ...m, tri: reste }] };
      return juger(nom, controler({ ...k, paquet }, ['budget-triangles']), EXCEPTIONS)['budget-triangles'].ok; };
    const n = preparer(N.cat, N.paquet), o = preparer(O.cat, O.paquet);
    expect(jugee('notredame', n, 80_000)).toBe(true); expect(jugee('notredame', n, 80_001)).toBe(false);
    expect(jugee('orfevres', o, 60_000)).toBe(true); expect(jugee('orfevres', o, 60_001)).toBe(false);
    // les seuls autres accords : etoile et champs, donnés plus tôt ; aucun n'atteint 80 000, et aucune autre règle de budget ne bouge ici
    expect(EXCEPTIONS.filter(e => e.regle === 'budget-triangles' && e.max >= 70_000).map(e => e.zone)).toEqual(['notredame']);
    expect(EXCEPTIONS.filter(e => e.zone === 'notredame' && /^budget/.test(e.regle)).map(e => e.regle)).toEqual(['budget-triangles']);
    for (const z of ZONES) if (!EXCEPTIONS.some(e => e.zone === z.nom && e.regle === 'budget-triangles')) expect(juger(z.nom, { 'budget-triangles': { ok: false, valeur: 60_001, mesure: '' } }, EXCEPTIONS)['budget-triangles'].ok, z.nom).toBe(false);
  });
});

describe('raccord avec orfevres', () => {
  /** Points tous les 35 cm des murs (au-dessus de 50 cm : les bordures du quai se recouvrent ; sans les vues de remplacement ni la barrière, cachées quand le voisin est ouvert) entre la rue de la Cité et le quai, avec leur part de surface. */
  function points(z, garde) {
    const R = [];
    for (const { a, u, w, n, l } of triangles(z, garde)) {
      if (Math.abs(n[2]) > 0.5 || a[0] < 2215 || a[0] > 2315 || a[1] < -375 || a[1] > -85) continue;
      const k = Math.min(60, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...w)) / 0.35));
      for (let s = 0; s < k; s++) for (let t = 0; t < k - s; t++) { const e = (s + 0.33) / k, f = (t + 0.33) / k, q = a.map((v, i) => v + u[i] * e + w[i] * f); if (q[0] > 2230 && q[0] < 2300 && q[1] > -362 && q[1] < -100 && q[2] > 0.5) R.push([...q, n[0], n[1], l / (k * (k + 1))]); }
    }
    return R;
  }
  it('aucun mur dessiné deux fois au même plan : ni scintillement, ni deux façades l\'une dans l\'autre', () => {
    const g = new Map(), C = v => Math.floor(v / 0.6), cle = (x, y, z) => `${x},${y},${z}`; let commun = 0, plan = 0; const ou = [];
    for (const r of points(N, n => !/^repli|^porte/.test(n))) { const c = cle(C(r[0]), C(r[1]), C(r[2])); (g.get(c) ?? g.set(c, []).get(c)).push(r); }
    for (const r of points(O, n => !/^repli|^porte|^loin-notredame/.test(n))) {
      let vu = false, ras = false;
      for (let i = -1; i < 2 && !ras; i++) for (let j = -1; j < 2 && !ras; j++) for (let h = -1; h < 2 && !ras; h++)
        for (const s of g.get(cle(C(r[0]) + i, C(r[1]) + j, C(r[2]) + h)) ?? []) if (s[3] * r[3] + s[4] * r[4] > 0.9 && Math.hypot(s[0] - r[0], s[1] - r[1], s[2] - r[2]) < 0.6) {
          const e = Math.abs((s[0] - r[0]) * r[3] + (s[1] - r[1]) * r[4]); if (e < 0.35) vu = true; if (e < 0.03) ras = true;
        }
      if (ras) plan += r[5];
      if (vu) { commun += r[5]; if (ou.length < 5) ou.push(r.slice(0, 3).map(Math.round)); }
    }
    expect(plan, JSON.stringify(ou)).toBeLessThan(0.001);
    // le bout de corniche et la joue de la dernière arcade de la caserne (0,26 m²) s'arrêtent à 20 cm du pavillon : ce n'est pas le même mur ; avant T993, 115 m²
    expect(commun, JSON.stringify(ou)).toBeLessThan(0.3);
  }, 200_000);
  it('la longue façade nord de la caserne reste pleine jusqu\'au pavillon : derrière chaque arcade, une vitre ou un mur', () => {
    const T = [...triangles(O, n => !/^repli|^porte|^loin/.test(n))].filter(t => t.a[0] > 2220 && t.a[0] < 2290 && t.a[1] < -335 && t.a[1] > -360), troue = [];
    // un regard droit depuis le quai, à 2 et 3 m de haut, tous les 20 cm
    const touche = (x, z) => T.some(({ a, u, w }) => { const d = u[0] * w[2] - u[2] * w[0]; if (Math.abs(d) < 1e-6) return false; const p = x - a[0], q = z - a[2], s = (p * w[2] - q * w[0]) / d, t = (u[0] * q - u[2] * p) / d; return s >= 0 && t >= 0 && s + t <= 1; });
    for (let x = 2230; x < 2267; x += 0.2) for (const z of [2, 3]) if (!touche(x, z)) troue.push([+x.toFixed(1), z]);
    expect(troue).toEqual([]);
  });
  it('au ressaut entre la caserne et le pavillon d\'angle, le retour du pavillon est plein, du trottoir à son égout', () => {
    const T = [...triangles(N, n => n === 'masses'), ...triangles(O, n => !/^repli|^porte|^loin/.test(n))].filter(t => t.a[0] > 2235 && t.a[0] < 2290 && t.a[1] < -335 && t.a[1] > -365), troue = [];
    // de l'œil au retour, une face tournée vers lui doit arrêter le regard au plus tard à 10 cm derrière le mur (x 2267,4)
    const arrete = (o, q) => { const v = q.map((c, i) => c - o[i]), L = Math.hypot(...v); return T.some(({ a, u, w, n }) => {
      const k = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; if (k > -1e-6) return false;
      const e = (n[0] * (a[0] - o[0]) + n[1] * (a[1] - o[1]) + n[2] * (a[2] - o[2])) / k; if (e < 0 || e > 1 + 0.1 / L) return false;
      const p = v.map((c, i) => o[i] + c * e - a[i]), uu = u[0] ** 2 + u[1] ** 2 + u[2] ** 2, uw = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], ww = w[0] ** 2 + w[1] ** 2 + w[2] ** 2, pu = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], pw = p[0] * w[0] + p[1] * w[1] + p[2] * w[2], d = uu * ww - uw * uw;
      const s = (ww * pu - uw * pw) / d, t = (uu * pw - uw * pu) / d; return s >= -1e-3 && t >= -1e-3 && s + t <= 1.001; }); };
    for (const o of [[2240, -362, 2.6], [2251, -362, 2.6], [2258, -364, 2.6], [2262, -358, 1.6]]) for (let y = -352.7; y < -351.65; y += 0.1) for (let z = 0.5; z < 29.5; z += 1) if (!arrete(o, [2267.4, y, z])) troue.push([o[0], +y.toFixed(1), z]);
    expect(troue).toEqual([]);
  });
});

describe('sol', () => {
  it('derrière chaque barrière et chaque ligne de potelets, le sol du lieu continue sur 6 m au moins', () => {
    const T = [...triangles(N, n => !n.startsWith('repli'))].filter(t => t.n[2] > 0.99 && Math.abs(t.a[2]) < 0.2 && /sol/.test(t.nom));
    const sol = (x, y) => T.some(({ a, u, w }) => { const d = u[0] * w[1] - u[1] * w[0], p = x - a[0], q = y - a[1], s = (p * w[1] - q * w[0]) / d, t = (u[0] * q - u[1] * p) / d; return s >= 0 && t >= 0 && s + t <= 1; });
    const nus = [];
    // square et promenade (est), rue du Cloître (est), rue de la Cité et rue d'Arcole (nord)
    for (const y of [-388, -375, -360, -342, -330, -294]) for (const x of [2640.5, 2643, 2646, 2648]) if (!sol(x, y)) nus.push([x, y]);
    for (const x of [2277, 2282, 2289, 2421, 2428, 2436]) for (const y of [-227.5, -224, -221, -219]) if (!sol(x, y)) nus.push([x, y]);
    expect(nus).toEqual([]);
  });
});
