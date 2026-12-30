// T826, étape 4 : l'Hôtel-Dieu a de vraies arcades creuses sur le parvis, chaque commerce du relevé a sa devanture et son store à sa place,
// et une vraie devanture prend la place d'une ordinaire par sa clef.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const racine = path.resolve(import.meta.dirname, '../..'), { paquet } = await charger('notredame'), lire = f => readFileSync(path.join(racine, f), 'utf8');
const style = JSON.parse(lire('tools/lieux/notredame/fiche.json')).paquet.style, [ox, oy] = style.repere;
const pose = paquet.inst.find(i => i.modele === 'cathedrale').poses;
/** Sommet `o` d'un maillage, dans le repère du jeu ; la pierre des masses est dans le modèle de la cathédrale, posé une fois. */
const sommet = (p, o, modele) => { if (!modele) return [p[o], -p[o + 2], p[o + 1]]; const [x, y, z, h, e] = pose, c = Math.cos(h) * e, s = Math.sin(h) * e; return [x + p[o] * c + p[o + 2] * s, -(z - p[o] * s + p[o + 2] * c), y + p[o + 1] * e]; };
/** Les triangles des murs et du relief au nord de y -290, et la couleur de leur premier sommet. */
const TRI = paquet.mailles.filter(m => m.nom === 'cathedrale' || /-(murs|murs-dos|murs-ombre|pierre|volumes\d*)$/.test(m.nom)).flatMap(m => {
  const p = m.att.position.a, c = m.att.color?.a, r = [];
  for (let k = 0; k < m.idx.length; k += 3) r.push({ s: [0, 1, 2].map(e => sommet(p, m.idx[k + e] * 3, m.nom === 'cathedrale')), c: c && [...c.slice(m.idx[k] * 3, m.idx[k] * 3 + 3)] });
  return r;
}).filter(q => q.s.some(v => v[1] > -290));
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], fois = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Premier triangle touché depuis `o` dans la direction `d` : {t, c}, ou rien. */
function rayon(o, d, max, L = TRI) {
  let r = null;
  for (const { s: [a, b, e], c } of L) {
    const u = moins(b, a), v = moins(e, a), h = fois(d, v), q = dot(u, h); if (Math.abs(q) < 1e-9) continue;
    const s = moins(o, a), i = dot(s, h) / q; if (i < 0 || i > 1) continue;
    const w = fois(s, u), j = dot(d, w) / q; if (j < 0 || i + j > 1) continue;
    const t = dot(v, w) / q; if (t > 0 && t < max && t < (r?.t ?? max)) r = { t, c };
  }
  return r;
}
/** Profondeurs lues tous les `pas` mètres le long de `a`-`b`, depuis 4 m devant la façade, à la hauteur `z`. */
function profil(a, b, n, z, pas = 0.1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = [];
  for (let s = pas / 2; s < L; s += pas) r.push(rayon([a[0] + (b[0] - a[0]) * s / L + n[0] * 4, a[1] + (b[1] - a[1]) * s / L + n[1] * 4, z], [-n[0], -n[1], 0], 7)?.t ?? NaN);
  return r;
}
/** Nombre de baies d'un profil : suites de points 0,28 à 0,45 m plus loin que la pile la plus proche (à 2,5 m près : les murs sont un peu de biais). */
function baies(P, pas = 0.1) {
  const k = Math.round(2.5 / pas); let n = 0, large = 0;
  P.forEach((t, i) => { const f = t - Math.min(...P.slice(Math.max(0, i - k), i + k + 1).filter(v => v === v)); if (f > 0.28 && f < 0.45) { if (++large === 8) n++; } else large = 0; });
  return n;
}
const hd = style.volumes.find(v => v.parvis), SUD = [0, -1];
const AILES = [[2297, 2329.5, -287], [2332, 2343.5, -287], [2346, 2368.5, -284.4], [2371, 2382.5, -287], [2385, 2417, -286.4]];
const BOUTIQUES = style.commerces.map(([[a, b], l, cle]) => ({ x: ox + b, y: oy - a, l, cle, n: ox + b < 2440 ? [-1, 0] : [0, -1] }));

/** Les clefs des vraies devantures : celles que dessinent les numéros du lieu. */
const NUMEROS = 'tools/lieux/commun/numeros', VRAIES = readdirSync(path.join(racine, NUMEROS)).filter(f => f.endsWith('.py')).map(f => lire(`${NUMEROS}/${f}`))
  .filter(t => t.includes("\nLIEU = 'notredame'")).flatMap(t => [...t.match(/\nFACADES = \{(.*)\}/)[1].matchAll(/'([^']+)':/g)].map(m => m[1]));

/** Un module Python du lieu, sans numpy ni Pillow : ce qu'imprime `code`, ou rien là où python3 manque. */
function python(code) {
  if (spawnSync('python3', ['-V']).status !== 0) return null;
  const r = spawnSync('python3', ['-c', `import json, sys\nsys.path.insert(0, 'tools/lieux/commun')\nimport boutiques_notredame as B\n${code}`], { cwd: racine, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  expect(r.stderr).toBe(''); return JSON.parse(r.stdout);
}

describe('façades du parvis et des rues (T826, étape 4)', () => {
  it('Hôtel-Dieu : à 3 m de haut, ailes, tours et entrée ont chacune leurs arcades, 0,28 à 0,45 m derrière les piles', () => {
    expect(AILES.map(([x0, x1, y]) => baies(profil([x0, y], [x1, y], SUD, 3)))).toEqual([10, 4, 7, 4, 10]);
  });

  const face = ({ x, y, l, n }) => {
    const t = [-n[1], n[0]], P = profil([x - t[0] * l / 2, y - t[1] * l / 2], [x + t[0] * l / 2, y + t[1] * l / 2], n, 1.9), mur = 4 - Math.min(...P.filter(v => v === v)), S = [];
    for (let s = -l / 2 + 0.6; s < l / 2 - 0.5; s += 0.4) S.push(rayon([x + t[0] * s + n[0] * (mur + 0.6), y + t[1] * s + n[1] * (mur + 0.6), 3.9], [0, 0, -1], 2.2)?.c);
    return { vitrines: baies(P), store: S };
  };
  it('chaque commerce ordinaire a une vitrine en retrait et un store sur toute sa largeur, de sa teinte ; un mur sans commerce n\'en a pas', () => {
    expect(BOUTIQUES).toHaveLength(16);
    const teintes = python("print(json.dumps({q[3]: q[8]['store'] for q in B.LISTE}))");
    for (const b of BOUTIQUES.filter(b => !VRAIES.includes(b.cle))) {
      const { vitrines, store } = face(b); expect(vitrines, b.cle).toBeGreaterThan(0); expect(store.every(Boolean), b.cle).toBe(true);
      if (teintes) for (const c of store) expect(c[teintes[b.cle].indexOf(Math.max(...teintes[b.cle]))], b.cle).toBeGreaterThan(0.9 * Math.max(...c));
    }
    // témoin : la grande porte, entre la crêperie et La Rosace
    expect(face({ x: 2515.5, y: -286.4, l: 4, n: SUD }).store.filter(Boolean)).toHaveLength(0);
  });
  it('vraies devantures : de face comme de biais, le regard s\'arrête à moins de 0,4 m derrière le devant, sans jour entre une glace et son poteau', () => {
    expect(VRAIES.length).toBeGreaterThan(3); expect(BOUTIQUES.map(b => b.cle)).toEqual(expect.arrayContaining(VRAIES));
    const L = [...TRI, ...paquet.mailles.filter(m => m.nom === 'notredame-boutiques-ombre').flatMap(m => Array.from({ length: m.idx.length / 3 }, (_, k) => ({ s: [0, 1, 2].map(e => sommet(m.att.position.a, m.idx[k * 3 + e] * 3)) })))];
    for (const { x, y, l, cle, n } of BOUTIQUES.filter(b => VRAIES.includes(b.cle))) {
      const t = [-n[1], n[0]], pres = L.filter(q => q.s.some(v => Math.hypot(v[0] - x, v[1] - y) < 40)), jours = [];
      const vers = (s, k) => { const o = [x + t[0] * (s - k * 4) + n[0] * 4, y + t[1] * (s - k * 4) + n[1] * 4, 1.9], q = rayon(o, [t[0] * k - n[0], t[1] * k - n[1], 0], 12, pres); return q ? q.t : 12; };
      const devant = Math.min(...Array.from({ length: Math.floor(l / 0.1) }, (_, i) => vers(-l / 2 + 0.05 + i * 0.1, 0)));
      for (const k of [-1.2, 0, 1.2]) for (let s = -l / 2 + 0.2; s < l / 2 - 0.2; s += 0.03) if (vers(s, k) - devant > 0.4) jours.push([k, +s.toFixed(2), +(vers(s, k) - devant).toFixed(2)]);
      expect(jours, cle).toEqual([]);
    }
  });
  it('les clefs de la fiche sont celles de la liste, chacune à moins de 6 m de sa ligne du relevé et du même métier', () => {
    const L = python("print(json.dumps([[q[3], q[5]] for q in B.LISTE]))"); if (!L) return;
    expect(style.commerces.map(q => q[2])).toEqual(L.map(q => q[0]));
    const table = lire('docs/lieux/commerces.md').split('\n## notredame')[1].split('\n## ')[0], R = [...table.matchAll(/\| rue [^(|]*\((\d+) ; (-\d+)\)[^|]*\| ([^|]+) \|/g)].map(m => ({ x: +m[1], y: +m[2], metier: m[3].trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '') }));
    expect(R).toHaveLength(16);
    R.forEach((r, i) => { const b = BOUTIQUES[i]; expect(Math.hypot(r.x - b.x, r.y - b.y), b.cle).toBeLessThan(6); expect(L[i][1], b.cle).toBe(r.metier); });
  });
  it('une vraie devanture prend sa clef, les autres restent ordinaires ; sans numéro, rien ne s\'ajoute au paquet', () => {
    const r = python(`st = json.load(open('tools/lieux/notredame/fiche.json'))['paquet']['style']
class NU:
    facades = {}
    appliquer = staticmethod(lambda l, a: (l, []))
B.numeros.charger = lambda lieu: {'notredame': NU}[lieu]
class E(B.Boutiques):
    def __init__(self, *a): super().__init__(*a); self.vu = []
    def vraie(self, g, s0, s1, h, cle, pierre): self.vu.append('vraie ' + cle)
    def ordinaire(self, F, s0, s1, h, q): self.vu.append('ordinaire ' + q[3])
B.Front = lambda *a: None
e = E(None, None, st['commerces']); NU.facades = {'rosace': print}
e.poser((0, 0, 9, 0, 0, 1), [(0, 3, 4, 'rosace'), (3, 6, 4, 'jongleur')], None)
print(json.dumps([e.vu, E(None, None, st['commerces']).rendre('x')]))`);
    if (r) expect(r).toEqual([['vraie rosace', 'ordinaire jongleur'], [[], [], []]]);
  });
});
