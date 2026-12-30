// T995 (docs/lieux/devantures-hd.md, « Pose automatique ») : l'intérieur du métier posé tout seul derrière une devanture simple. Les faites à la main et les intérieurs à part
// ne bougent jamais, le lieu garde sa feuille et ses photos, et le paquet reste léger.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { aLaMain, autos, fichePres } from './pres-auto.mjs';

const texte = f => fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8');
const lire = async f => { const t = texte(f); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
const VERS = [-0.793, 0.507, 0.336], versSoleil = p => p.nx * VERS[0] - p.ny * VERS[2] > 0;
const LIEUX = ZONES.filter(z => autos(z.nom).size), CAS = LIEUX.flatMap(z => fichePres(z.nom).filter(p => p.auto).map(p => [`${z.nom} ${p.cle}`, z, p]));
const vers = (p, x, y) => [(y - p.y) * p.nx - (x - p.x) * p.ny, (x - p.x) * p.nx + (y - p.y) * p.ny];

describe('T995 : pose automatique des intérieurs', () => {
  it('au moins trois boutiques posées toutes seules, de deux métiers', () => { expect(CAS.length).toBeGreaterThanOrEqual(3); expect(new Set(CAS.map(c => c[2].metier)).size).toBeGreaterThanOrEqual(2); });
  it('aucune ne prend la place d\'une devanture faite à la main, ni ne se dit à part', () => {
    for (const [nom, z, p] of CAS) {
      expect(p.aPart, nom).toBeUndefined();
      for (const q of aLaMain(z)) { const [s, d] = vers(p, q.x, q.y); if (q.nx * p.nx + q.ny * p.ny > 0.9 && Math.abs(d) < 1.5) expect(Math.abs(s), `${nom} et ${q.cle}`).toBeGreaterThan(p.demi + q.demi - 0.3); }
    }
  });
  it.each(CAS)('%s : une pièce, un châssis, aucune texture ; le trottoir au soleil est retourné', async (_n, z, p) => {
    const q = await lire(paquetPres(z.nom, p)), m = await lire(paquetMetier(p.metier)); expect(q.tex).toHaveLength(0); expect(q.mats).toHaveLength(0); expect(q.mailles).toHaveLength(2);
    const tri = q.mailles.reduce((n, a) => n + a.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(a => a.nom === nom).idx.length / 3, 0);
    expect(tri).toBeLessThanOrEqual(6000); expect(tri).toBeGreaterThan(330 * 2 * p.demi); expect(texte(paquetPres(z.nom, p)).length).toBeLessThan(40000); expect(q.pieces.length).toBeGreaterThan(4);
    const au = versSoleil(p); expect(q.pieces.every(e => (e[5] ?? 1) === (au ? -1 : 1))).toBe(true);
    const n = q.mailles.find(a => a.mat !== 'vcFlat').att.normal.a; let faces = 0; for (let i = 0; i < n.length; i += 3) if (n[i] * VERS[0] + n[i + 1] * VERS[1] + n[i + 2] * VERS[2] > 0) faces++;
    expect(faces / (n.length / 3)).toBeLessThan(0.5);
  });
  it('le lieu cède la carte peinte et le châssis, garde l\'enseigne et la glace ; aucune photo n\'est prise ni posée pour elles', async () => {
    for (const z of LIEUX) {
      const paq = await lire(z), etat = JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${z.nom}/simple.json`, import.meta.url), 'utf8'));
      for (const p of fichePres(z.nom).filter(a => a.auto)) {
        expect(etat.hd[p.cle], p.cle).toBeUndefined(); expect([...etat.baies, ...etat.joues].some(b => b.cle === p.cle), p.cle).toBe(false); let cedes = 0, glace = 0;
        for (const m of paq.mailles) {
          let o = m.idx.length - 3 * (m.coupes ?? []).reduce((n, c) => n + c[1], 0); const place = i => [0, 1, 2].map(k => { const v = 3 * m.idx[i + k], P = m.att.position.a; return [...vers(p, P[v], -P[v + 2]), P[v + 1]]; });
          if (/verre/.test(m.nom)) for (let i = 0; i < o; i += 3) if (place(i).every(([s, d, h]) => Math.abs(s) < p.demi && Math.abs(d) < 0.05 && h < p.haut + 0.05)) glace++;
          for (const [cle, n] of m.coupes ?? []) { if (cle === `pres/${p.cle}`) for (let i = o; i < o + 3 * n; i += 3) if (!/-sol$/.test(m.nom)) { cedes++; for (const [, , h] of place(i)) expect(h, p.cle).toBeLessThan(/-boutiques-|-mobilier/.test(m.nom) ? p.haut + 0.01 : 2.97); } o += 3 * n; }
        }
        expect(cedes, p.cle).toBeGreaterThan(20); expect(glace, p.cle).toBeGreaterThanOrEqual(2);
      }
    }
  });
  it('B1477 : aucun mur caché, d\'ici ou d\'un voisin, ne traverse une pièce posée ; le voisin le reprend quand le lieu est fermé', async () => {
    // Des segments tirés dans la pièce, de la vitrine au fond et d'un bout à l'autre, contre tout ce que les lieux dessinent encore quand la boutique est montrée.
    const S = CAS.flatMap(([nom, z, p]) => { const L = 2 * p.demi, l = []; for (const e of [0.5, 1.4, 2.85, 2.93]) { for (let s = 0.35; s < L - 0.3; s += 0.4) l.push([[s, -0.35, e], [0, -2.35, 0], true]); for (const d of [-0.45, -1, -1.7, -2.4]) l.push([[0.35, d, e], [L - 0.7, 0, 0], false]); } return [{ nom, z, p, L, l }]; });
    const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], moins = (a, b) => a.map((x, i) => x - b[i]), gris = [], rendus = [];
    for (const z of ZONES) {
      if (!fs.existsSync(new URL(`../public/zones/${nomPaquet(z)}`, import.meta.url))) continue;
      const paq = await lire(z), sols = new Set(paq.mats.filter(m => m.base === 'sol').map(m => m.nom));
      for (const c of S) {
        const regle = z === c.z ? Object.values(JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${z.nom}/fiche.json`, import.meta.url), 'utf8')).paquet.pres_coupe).flat() : [];
        for (const m of paq.mailles) {
          if (m.modele || sols.has(m.mat) || regle.includes(m.nom) || !(m.att.position?.a.length >= 9)) continue;
          const P = m.att.position.a, cles = []; let o = m.idx.length / 3 - (m.coupes ?? []).reduce((k, b) => k + b[1], 0); for (const [k, q] of m.coupes ?? []) { cles.push([o, o + q, k]); o += q; }
          for (let i = 0; i < m.idx.length; i += 3) {
            const q = [0, 1, 2].map(k => { const v = 3 * m.idx[i + k], [s, d] = vers(c.p, P[v], -P[v + 2]); return [s + c.p.demi, d, P[v + 1]]; });
            if (q.every(x => x[0] < 0.3) || q.every(x => x[0] > c.L - 0.3) || q.every(x => x[1] > -0.35) || q.every(x => x[1] < -2.7)) continue;
            const e = moins(q[1], q[0]), f = moins(q[2], q[0]);
            const vu = c.l.some(([a, D, face]) => { const h = croix(D, f), k = point(e, h); if (face ? k > -1e-9 : Math.abs(k) < 1e-9) return false; const w = moins(a, q[0]), u = point(w, h) / k, g = croix(w, e), x = point(g, D) / k, y = point(f, g) / k; return u >= 0 && x >= 0 && u + x <= 1 && y > 0 && y < 1; });
            if (!vu) continue; const cle = cles.find(([a, b]) => i / 3 >= a && i / 3 < b)?.[2]; (cle === `pres/${c.p.cle}` || cle === `${c.z.nom}/voisin` && z !== c.z ? rendus : gris).push(`${c.nom} : ${m.nom}`);
          }
        }
      }
    }
    expect([...new Set(gris)]).toEqual([]); for (const c of ['celadon', 'marechal', 'christelle', 'marionnette', 'cafelin']) expect(rendus.some(r => r.startsWith(`tronchet ${c} `)), c).toBe(true);
  }, 60000);
  it('deux boutiques posées du même métier ne portent pas la même garniture', async () => {
    const vues = new Map(); for (const [nom, z, p] of CAS) { const q = await lire(paquetPres(z.nom, p)), g = `${p.metier} ${q.pieces.map(e => e[0]).sort()}`; expect(vues.get(g), nom).toBeUndefined(); vues.set(g, nom); }
  });
  const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0, DEPOT = fileURLToPath(new URL('../..', import.meta.url));
  it.skipIf(!python)('l\'outil refuse une boutique faite à la main, à part ou sans métier prêt, et n\'écrit rien', () => {
    const f = new URL('../../tools/lieux/tronchet/fiche.json', import.meta.url), avant = fs.readFileSync(f, 'utf8');
    const s = execFileSync('python3', ['-c', `
import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import pres_auto as PA, fiches
ecrits = []; fiches.ecrire = lambda f, t: ecrits.append(t)
def essai(cles):
    try: PA.poser('tronchet', cles); return 'pose'
    except SystemExit as e: return str(e)
r = {c: essai([c]) for c in ('temple', 'colonnade', 'filacier', 'bout-ferme2', 'nulle-part')}; r['ecrits'] = len(ecrits)
vrai = [p for p in fiches.fiches()['tronchet']['paquet']['pres'] if not p.get('auto')]
v = PA.releve('tronchet'); r['mains'] = sum(1 for c in v if PA.prise(v[c], vrai)); r['vraies'] = len(vrai)
PA.poser('tronchet'); apres = json.loads(ecrits[-1])['paquet']['pres']; r['gardees'] = [p for p in apres if not p.get('auto')] == vrai
r['ajoutees'] = [c for c in (p['cle'] for p in apres if p.get('auto')) if PA.prise(v[c], vrai)]
r['part'] = 'ok'
r['croise'] = {c: PA.croisee('mathurins', v[c]) for c in ('marionnette', 'pierrot')}; r['chez'] = [c for c in r['croise'] if PA.croisee('tronchet', v[c])]      # la même boutique d'angle, relevée depuis l'autre rue
PA.retirer('tronchet', 'cafelin'); r['ote'] = [p['cle'] for p in apres if p not in json.loads(ecrits[-1])['paquet']['pres']]
q = json.loads(ecrits[-1]); a = next(p for p in q['paquet']['pres'] if p.get('auto')); a['aPart'] = {'demande': 'essai', 'date': '2026-12-30'}
try: fiches.verifier_pres({'tronchet': q}); r['part'] = 'accepté'
except SystemExit: pass
print('\\n' + json.dumps(r))`], { cwd: DEPOT, encoding: 'utf8' }), r = JSON.parse(s.trim().split('\n').pop());
    expect(r.temple).toMatch(/faite à la main \(village\)/); expect(r.colonnade).toMatch(/faite à la main/); expect(r.filacier).toMatch(/aucun métier prêt/); expect(r['bout-ferme2']).toMatch(/rue voisine/); expect(r['nulle-part']).toMatch(/inconnue/);
    expect(r).toMatchObject({ ecrits: 0, gardees: true, ajoutees: [], part: 'ok', croise: { marionnette: 'marionnette, tronchet', pierrot: 'pierrot, tronchet' }, chez: [], ote: ['cafelin'] }); expect(r.mains).toBe(r.vraies); expect(fs.readFileSync(f, 'utf8')).toBe(avant);
  }, 60000);
});
