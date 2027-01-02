// Grenades, charge et douilles (T1434). Même repère que les armes : l'objet se tient dans la paume, origine en haut de la prise.
import type { GrenadeId } from '@shared/assaut/types';
import type { Mailleur } from './mailleur';

const ACIER = { rug: 0.34, metal: 0.95 }, POLY = { rug: 0.58, metal: 0 }, PEINT = { rug: 0.6, metal: 0.15, taches: 0.25 };

/** Bouchon allumeur, cuillère et anneau au-dessus d'un corps de hauteur `y`. */
function allumeur(m: Mailleur, y: number, r: number): void {
  m.dans([0, y, 0], [-Math.PI / 2, 0, 0], () => m.encre('#7d8186', ACIER).tour([[-0.004, 0.013], [0.008, 0.013], [0.012, 0.01], [0.022, 0.0095], [0.024, 0.006], [0.024, 0]], 14));
  m.encre('#8f9498', ACIER).tube([[0, y + 0.021, -0.004], [0, y + 0.021, 0.012], [0, y + 0.008, r + 0.006], [0, y - 0.03, r + 0.009], [0, y - 0.066, r + 0.005]], [0, 1, 2, 3, 4].map(() => [0.0075, 0.0012] as const), 6);
  if (m.fin) m.encre('#c3c6c9', ACIER).tube(Array.from({ length: 13 }, (_, k) => { const t = k / 12 * Math.PI * 2; return [-0.019 - 0.011 * Math.cos(t) * 0.2, y + 0.006 + 0.012 * Math.sin(t), -0.004 + 0.012 * Math.cos(t)] as const; }), Array.from({ length: 13 }, () => 0.0011), 6, [1, 0, 0], false);
}
export function dessinerGrenades(m: Mailleur, genre: GrenadeId): void {
  m.dans([0, -0.045, 0], [0, 0, 0], () => {
    if (genre === 'explosive') {
      m.encre('#59613d', PEINT).dans([0, 0, 0], [-Math.PI / 2, 0, 0], () => { const k = (z: number) => 0.032 * Math.sqrt(Math.max(0, 1 - (z / 0.041) ** 2)); m.tour([[-0.041, 0], ...[-0.036, -0.026, -0.0245, -0.01, -0.0085, 0.0075, 0.009, 0.0235, 0.025, 0.034].map((z, i) => [z, k(z) * (i === 2 || i === 4 || i === 6 || i === 8 ? 0.95 : 1)] as const), [0.039, 0.012]], 20); });
      m.encre('#d8b13c', POLY, 0.9).dans([0, 0, 0], [-Math.PI / 2, 0, 0], () => m.tour([[0.0265, 0.0255], [0.0315, 0.0212]], 20));
    } else {
      const fum = genre === 'fumigene', r = fum ? 0.027 : 0.025;
      m.encre(fum ? '#7c868c' : '#2e3338', fum ? PEINT : { rug: 0.4, metal: 0.7 }).dans([0, 0, 0], [-Math.PI / 2, 0, 0], () => { m.tour([[-0.056, 0], [-0.056, r - 0.003], [-0.053, r], [-0.048, r], [-0.046, r - 0.002], [0.04, r - 0.002], [0.042, r], [0.047, r], [0.05, r - 0.003], [0.05, 0]], fum ? 20 : 6);
        m.encre(fum ? '#e9e4d4' : '#a9c7d8', POLY).tour([[-0.02, r - 0.0012], [0.012, r - 0.0012]], fum ? 20 : 6); });
      if (!fum && m.fin) { m.encre('#08090a', POLY, 0.3); for (let k = 0; k < 6; k++) for (const y of [-0.036, 0.026]) { const a = (k + 0.5) / 6 * Math.PI * 2; m.dans([Math.cos(a) * r * 0.845, y, Math.sin(a) * r * 0.845], [0, Math.PI / 2 - a, 0], () => m.tour([[0.0005, 0.0055], [0.0006, 0]], 10)); } }
    }
    allumeur(m, genre === 'explosive' ? 0.041 : 0.052, 0.026);
  });
}
/** La charge : mallette blindée ouverte, quatre pains, fils, clavier et voyant (pièce 1, qui clignote). Posée à plat, origine dessous au centre. */
export function dessinerCharge(m: Mailleur): void {
  m.encre('#4a4f48', { rug: 0.5, metal: 0.5, taches: 0.3 }).pave(0, 0.045, 0, 0.36, 0.09, 0.24, 0.008, 0.012);
  m.encre('#2c2f33', { rug: 0.5, metal: 0.5 }); for (const s of [-1, 1]) { m.pave(s * 0.165, 0.05, 0, 0.022, 0.104, 0.252, 0.004); m.pave(s * 0.07, 0.05, -0.122, 0.03, 0.03, 0.012, 0.003); } m.tube([[-0.06, 0.05, -0.122], [-0.055, 0.05, -0.15], [0.055, 0.05, -0.15], [0.06, 0.05, -0.122]], [0.007, 0.008, 0.008, 0.007], 8);
  for (let k = 0; k < 4; k++) m.encre('#b06a34', { rug: 0.72, metal: 0, plis: 0.4, taches: 0.2 }).pave(-0.11 + k * 0.045, 0.102, 0.03, 0.04, 0.036, 0.155, 0.006).encre('#26292c', POLY).pave(-0.11 + k * 0.045, 0.104, -0.012, 0.0415, 0.037, 0.018, 0.001).pave(-0.11 + k * 0.045, 0.104, 0.075, 0.0415, 0.037, 0.018, 0.001);
  m.encre('#23272b', POLY).pave(0.1, 0.11, 0.02, 0.1, 0.045, 0.15, 0.005).encre('#16211a', { rug: 0.12, metal: 0.3 }).pave(0.1, 0.1335, -0.028, 0.074, 0.003, 0.034, 0.001); m.encre('#9aa0a2', POLY); if (m.fin) for (let k = 0; k < 9; k++) m.pave(0.076 + (k % 3) * 0.024, 0.134, 0.012 + Math.floor(k / 3) * 0.022, 0.017, 0.006, 0.015, 0.002);
  if (m.fin) for (const [c, x, z] of [['#b3261e', -0.1, -0.06], ['#d9b02c', -0.055, -0.07], ['#2c5f9e', -0.01, -0.062]] as const) m.encre(c, POLY).tube([[x, 0.115, -0.045], [x + 0.01, 0.135, z - 0.02], [x + 0.06, 0.138, z - 0.03], [0.05, 0.13, z + 0.04], [0.06, 0.12, z + 0.05]], [0.0028, 0.0028, 0.0028, 0.0028, 0.0028], 6);
  m.piece(1).encre('#ff3520', { rug: 0.2, metal: 0 }); m.dans([0.135, 0.132, 0.078], [-Math.PI / 2, 0, 0], () => m.tour([[0, 0.008], [0.006, 0.008], [0.011, 0.005], [0.012, 0]], 12)); m.piece(0);
}
/** Douille de laiton, longueur 1 le long de z (mise à l'échelle par l'instance). */
export function dessinerDouille(m: Mailleur): void { m.encre('#d2a548', { rug: 0.25, metal: 1 }).tour([[-0.5, 0], [-0.5, 0.17], [-0.42, 0.17], [-0.4, 0.14], [-0.36, 0.165], [0.32, 0.15], [0.5, 0.11], [0.45, 0.05]], 10); }
