// T118 (B98, B228) : la scène du concert porte une ombre cuite au sol. Les contours viennent de shared/concert.ts ; ici on
// vérifie où ils tombent pour le soleil du jeu, et que la chanteuse, au soleil sur le plateau, n'y lit pas d'ombre.
import { describe, expect, it } from 'vitest';
import { ENCEINTE_H, ombresScene, PORTIQUE, SINGER, SPEAKERS, STAGE, type OmbreScene } from '@shared/concert';
import { SH } from '../src/soleil';
import { TOILE } from '../src/concert-fond';

const O = ombresScene(SH.dx, SH.dy, SH.k), ox = SH.dx * SH.k, oy = SH.dy * SH.k;
const dans = (pts: [number, number][], x: number, y: number) => { let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
  return c; };
const couvert = (x: number, y: number, liste: OmbreScene[] = O) => liste.reduce((m, o) => dans(o.pts, x, y) ? Math.max(m, o.couv) : m, 0);
const ty = STAGE.y - STAGE.hh + PORTIQUE.recul;

describe('ombre cuite de la scène du concert', () => {
  it('la toile porte une ombre pleine à l\'est de la scène, aussi longue que sa hauteur le veut', () => {
    // le point du sol que masque le milieu de la toile, à mi-hauteur
    const zm = STAGE.z + TOILE.h / 2, x = STAGE.x + ox * zm, y = ty + oy * zm;
    expect(couvert(x, y)).toBe(1);
    // sans la toile, ce point est au soleil : c'est bien elle qui le couvre
    expect(couvert(x, y, O.filter(o => o.nom !== 'toile'))).toBe(0);
    // juste sous son bord haut : couvert par elle seule ; au-delà du sommet du portique : au soleil
    const zh = STAGE.z + TOILE.h, zp = STAGE.z + PORTIQUE.h + 0.4;
    expect(couvert(STAGE.x + ox * (zh - 0.1), ty + oy * (zh - 0.1))).toBe(1);
    expect(couvert(STAGE.x + ox * (zh - 0.1), ty + oy * (zh - 0.1), O.filter(o => o.nom !== 'toile'))).toBe(0);
    expect(couvert(STAGE.x + ox * zp, ty + oy * zp)).toBe(0);
  });
  it('tours et poutre en treillis couvrent à moitié, jusqu\'au sommet du portique', () => {
    const haut = STAGE.z + PORTIQUE.h, xt = STAGE.x + STAGE.hw - 0.3;
    for (const z of [STAGE.z + 0.5, haut - 0.5]) expect(couvert(xt + ox * z, ty + oy * z, O.filter(o => o.nom === 'tour'))).toBe(0.5);
    expect(couvert(xt + ox * (haut + 0.4), ty + oy * (haut + 0.4))).toBe(0);
    expect(couvert(STAGE.x + 2.3 + ox * (haut - 0.15), ty + oy * (haut - 0.15), O.filter(o => o.nom === 'poutre'))).toBe(0.5);
    expect(O.filter(o => o.nom === 'projecteur').length).toBe(6);
  });
  it('chaque enceinte porte une ombre de sa hauteur', () => {
    for (const [sx, sy] of SPEAKERS) {
      expect(couvert(sx + ox * (ENCEINTE_H - 0.1), sy + oy * (ENCEINTE_H - 0.1))).toBe(1);
      expect(couvert(sx + ox * (ENCEINTE_H + 0.6), sy + oy * (ENCEINTE_H + 0.6), O.filter(o => o.nom === 'enceinte'))).toBe(0);
    }
  });
  it('la chanteuse et le milieu du public restent au soleil', () => {
    // la carte d'ombre des personnes est lue au point du sol que vise le rayon du soleil passant par chaque sommet du corps
    for (let z = STAGE.z; z <= STAGE.z + 1.8; z += 0.1) expect(couvert(SINGER.x + ox * z, SINGER.y + oy * z)).toBe(0);
    for (let z = 0; z <= 1.8; z += 0.3) expect(couvert(STAGE.x + ox * z, STAGE.y + STAGE.hh + 5 + oy * z)).toBe(0);
  });
});
