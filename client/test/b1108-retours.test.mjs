// B1108 (docs/lieux/devantures-hd.md) : les deux bouts de chaque devanture proche entrent dans la pierre d'à côté. Rue d'Amsterdam, la pierre est 6 à 7 cm derrière la façade : arrêtés à 3 cm comme ailleurs, les retours laissaient voir le ciel sur toute la hauteur.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet, paquetPres, ZONES } from '@shared/zones';
import { autos } from './pres-auto.mjs';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
/** Triangles d'un maillage dans le repère d'une devanture : le long (0 au milieu), devant (> 0 : la rue), hauteur. */
const locaux = (m, p, idx = m.idx) => { const P = m.att.position.a, r = []; for (let i = 0; i < idx.length; i += 3) r.push([0, 1, 2].map(k => { const v = 3 * idx[i + k], x = P[v] - p.x, y = -P[v + 2] - p.y; return [y * p.nx - x * p.ny, x * p.nx + y * p.ny, P[v + 1]]; })); return r; };
/** Ce qui reste d'un maillage quand la HD de `cle` se montre. Les coupes se suivent à la fin des indices, boutique par boutique : la sienne est à son rang, pas la dernière (T1064). */
const sans = (m, cle) => { let o = m.idx.length - 3 * (m.coupes ?? []).reduce((n, c) => n + c[1], 0); const r = [...m.idx.slice(0, o)]; for (const [nom, n] of m.coupes ?? []) { if (nom !== cle) for (let i = o; i < o + 3 * n; i++) r.push(m.idx[i]); o += 3 * n; } return r; };
/** Poids du point (a, b) dans un triangle vu selon les axes i et j ; rien s'il est dehors. */
const poids = (T, i, j, a, b) => { const [A, B, C] = T, D = (B[i] - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (B[j] - A[j]); if (Math.abs(D) < 1e-9) return null; const v = ((a - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (b - A[j])) / D, w = ((B[i] - A[i]) * (b - A[j]) - (a - A[i]) * (B[j] - A[j])) / D; return v >= -1e-4 && w >= -1e-4 && v + w <= 1.0001 ? [1 - v - w, v, w] : null; };

/** Son soubassement avance de 6 cm, son encadrement de 2,3 cm : ce n'est pas un trou, le mur continue derrière lui et le retour le touche. */
// Les quatre hôtels de la rue des Mathurins (T1063) : leur façade de pierre est à 2 cm du mur, le socle des maisons d'à côté à 6.  T1064 : elle ne vaut que pour ce socle voisin, jamais pour le pied des glaces, vu par l'essai du dessous.
// T1230b (accord du propriétaire, 31 déc.) : deux façades de pierre de la rue d'Amsterdam, `amestuaire` et `ampoucinet`, ont le même voisin aux deux bouts : socle haut de 0,50 m, 6 cm devant un mur à fleur.
// L'exception vise ce socle, pas la boutique : sous 0,60 m seulement, et seulement si la pierre y dépasse le mur relevé juste au-dessus (0,70 m). Le retour doit alors toucher ce mur, à la profondeur de ce mur.
const SOUBASSEMENTS = new Set(['christelle', 'mtophelie', 'mtophelie2', 'mttrinitaires', 'mtcanberra', 'amestuaire', 'ampoucinet']);

describe('B1108 : les bouts des devantures proches entrent dans la pierre', () => {
  for (const z of ZONES) for (const p of z.pres ?? []) it(`${z.nom}, ${p.cle}`, async () => {
    const lieu = await lire(z), dehors = locaux((await lire(paquetPres(z.nom, p))).mailles[0], p), trous = []; let vus = 0;
    const pris = mailles => mailles.flatMap(m => locaux(m, p, sans(m, `pres/${p.cle}`)))
      .filter(T => T.some(q => Math.abs(q[0]) < p.demi + 1) && T.some(q => Math.abs(q[1]) < 0.3));
    const proches = pris(lieu.mailles.filter(m => !/loin|repli|verre/.test(m.nom)));
    // T995 : posée toute seule, elle garde les retours de la devanture simple, qui restent avec elle. Eux seuls comptent, pas le mur d'à côté : il se toucherait lui-même (T1053).
    if (autos(z.nom).has(p.cle)) dehors.push(...pris(lieu.mailles.filter(m => /-boutiques-(ombre|soleil|relief)|-mobilier/.test(m.nom))));
    /** Les profondeurs où passe la pierre d'à côté, 3 cm après le bout de la boutique. */
    const devant = (cote, h) => proches.flatMap(T => { const w = poids(T, 0, 2, cote * (p.demi + 0.03), h); return w ? [w.reduce((s, k, i) => s + k * T[i][1], 0)] : []; }).filter(d => d < 0.08);
    for (const cote of [-1, 1]) {
      const mur = Math.max(-Infinity, ...devant(cote, 0.7)), bout = dehors.filter(T => T.every(q => Math.abs(q[0] - cote * p.demi) < 0.03));    // 3 cm : les bossages de Théma sont en retrait de 1 cm ; leurs joints, hauts de 2 cm, ne comptent pas pour un trou
      for (let h = 0.3; h < 3.2; h += 0.1) {
        const plans = devant(cote, h), pierre = Math.max(-Infinity, ...plans);
        if (pierre < -0.3) continue;                                   // une porte, un passage : pas de pierre à toucher
        const touche = SOUBASSEMENTS.has(p.cle) && h < 0.6 && pierre > mur + 0.03 ? plans.filter(d => Math.abs(d - mur) < 0.03) : [pierre];
        vus++; if (![h, h + 0.03].some(k => touche.some(d => bout.some(T => poids(T, 1, 2, d + 0.002, k))))) trous.push(`${cote < 0 ? 'début' : 'fin'} à ${h.toFixed(1)} m, pierre à ${pierre.toFixed(3)}`);
      }
    }
    expect(vus).toBeGreaterThan(20); expect(trous).toEqual([]);
  });

  // T1064 : le bas des glaces avance de 5 à 10 cm ; devant une façade de pierre, qui n'avance que de 2, ses bouts étaient ouverts et le sol de la salle s'y voyait de biais.
  for (const z of ZONES) for (const p of (z.pres ?? []).filter(q => autos(z.nom).has(q.cle))) it(`${z.nom}, ${p.cle} : le bas de ses glaces est fermé à chaque bout`, async () => {
    const { baies, zs } = JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${z.nom}/devantures.json`, import.meta.url), 'utf8'))[p.cle], trous = []; let vus = 0;
    const chassis = locaux((await lire(paquetPres(z.nom, p))).mailles[0], p), simple = (await lire(z)).mailles.filter(m => /-boutiques-(ombre|soleil|relief)|-mobilier/.test(m.nom)).flatMap(m => locaux(m, p, sans(m, `pres/${p.cle}`))).filter(T => T.every(q => q[1] < 0.3));
    const devant = (l, s, h) => { let d = -1; for (const T of l) { const w = poids(T, 0, 2, s, h); if (w) d = Math.max(d, w.reduce((t, k, i) => t + k * T[i][1], 0)); } return d; };
    for (const baie of baies) for (const [k, vers] of [[0, -1], [1, 1]]) {
      const s = baie[k] - p.demi, bout = chassis.filter(T => { const [A, B, C] = T; return T.every(q => Math.abs(q[0] - s) < 0.03) && vers * ((B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1])) < 0; });      // tournée vers le dehors de la baie (repère indirect : le signe est retourné)
      for (let h = 0.04; h < zs + 0.05; h += 0.01) {
        const d = devant(chassis, s - vers * 0.02, h), a = Math.max(devant([...chassis, ...simple], s + vers * 0.04, h), 0); vus++;
        if (d - a < 0.035) continue;                                    // fermé par sa pile ; l'appui des autres boutiques la dépasse de 3 cm, sur 3 cm de haut
        for (let x = a + 0.005; x < d - 0.004; x += 0.01) if (!bout.some(T => poids(T, 1, 2, x, h))) { trous.push(`baie à ${baie[k]} m, à ${h.toFixed(2)} m du sol, ouverte de ${a.toFixed(3)} à ${d.toFixed(3)}`); break; }
      }
    }
    expect(vus).toBeGreaterThan(20); expect(trous).toEqual([]);
  });
});
