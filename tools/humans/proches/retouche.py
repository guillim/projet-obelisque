#!/usr/bin/env python3
"""Retouche des masques d'un modèle DÉJÀ LIVRÉ (T398), quand les sources Rocketbox ne sont pas sous la main : décode l'atlas `-r`
(R haut ou cheveux, G rugosité, B peau, A bas), corrige les masques, le recode, et livre le modèle sous un nouveau préfixe (couleur, normales
et géométrie sont copiées telles quelles : aucun octet de plus dans Git ni dans le téléchargement).

  h4  le cou et le contour de la barbe étaient dans le masque des cheveux (brûlures blanches : la peau y prenait la teinte des cheveux) ;
      deux trous du gilet, au bas du devant, gardaient la couleur d'origine (triangles beiges).
  f3  un îlot de l'arrière de la chevelure, hors du masque, gardait sa couleur (rectangles sombres dans des cheveux teintés).
  h3  aucun masque de cheveux : le nuanceur des mèches (client/src/personnages/meches.ts) en a besoin. Sa teinte reste celle d'origine.

Usage : python3 tools/humans/proches/retouche.py <dossier du paquet p3> (celui de Git avant T398) ; écrit dans client/public/tex.
Après : le `version` des modèles dans modeles.json, VERSION de pack.py, PROCHES_VERSION, et les empreintes (EMPREINTES=1 npx vitest run test/paquet-empreintes.test.ts).
"""
import sys, os, json, gzip, shutil
import numpy as np
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(os.path.dirname(os.path.dirname(ICI)))
sys.path.insert(0, os.path.dirname(ICI))
import foule
# trois fichiers s'appellent pack.py (tex, humans, proches) : celui de ce dossier est chargé par son chemin
import importlib.util
_s = importlib.util.spec_from_file_location('proches_pack', os.path.join(ICI, 'pack.py')); pack = importlib.util.module_from_spec(_s); _s.loader.exec_module(pack)
VERSION = 'p4'

def retoucher(nom, C, R):
    """C, R : atlas décodés, R à la taille L × 3L/2 ; la tête occupe le tiers bas, à gauche. Rend R corrigé."""
    R = R.copy(); H, L = R.shape[:2]; y0 = H * 2 // 3; n = L // 2
    c = np.asarray(Image.fromarray((C * 255).astype(np.uint8)[..., :3]).resize((L, H), Image.BOX), dtype=np.float32) / 255
    lum = c @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32); T = R[y0:y0 + n, :n]; lt = lum[y0:y0 + n, :n]; ct = c[y0:y0 + n, :n]
    yy, xx = np.mgrid[0:n, 0:n] / n
    if nom == 'h4':
        # sous les oreilles et dans l'ovale du visage : barbe et cou, jamais des cheveux teintés
        bas = pack.sstep(0.40, 0.43, yy) * (yy < 0.80)
        milieu = pack.sstep(0.335, 0.32, np.abs(xx - 0.5)) * pack.sstep(0.26, 0.40, yy) * (yy < 0.80); bas = np.maximum(bas * pack.sstep(0.36, 0.30, np.abs(xx - 0.5)), milieu * bas)
        cou = pack.sstep(0.56, 0.60, yy) * (yy < 0.80); patte = pack.sstep(0.20, 0.31, yy) * (np.abs(xx - 0.5) < 0.205) * (yy < 0.80); otee = T[..., 0] * np.maximum(np.maximum(bas, cou), patte)
        T[..., 0] -= otee
        # ce qui sort du masque est de la peau là où la couleur est celle d'une peau (rouge nettement au-dessus du bleu, pas un poil gris)
        rouge = pack.sstep(1.18, 1.4, ct[..., 0] / np.maximum(ct[..., 2], 0.02)); T[..., 2] = np.maximum(T[..., 2], pack.flou(otee * rouge, 1))
        # gilet : les trous du bas du devant (atlas du corps, en fractions de sa largeur et de sa hauteur)
        G = R[:y0]; ym, xm = np.mgrid[0:y0, 0:L]; ym = ym / y0; xm = xm / L
        trou = (xm > 0.30) & (xm < 0.72) & (ym > 0.60) & (ym < 0.745) & (G[..., 0] < 0.5) & (G[..., 3] < 0.5)
        G[..., 0] = np.maximum(G[..., 0], trou); G[..., 2] = np.where(trou, 0, G[..., 2])
    elif nom == 'f3':
        # tout ce qui est brun sous le buste, hors de l'œil et de la bouche : chevelure
        zone = (yy > 0.62) & ((xx > 0.2) | (xx > 0.135) & (yy < 0.80)) & ~((xx < 0.36) & (yy > 0.85)) & (T[..., 2] < 0.5) & (lt > 0.02)
        T[..., 0] = np.maximum(T[..., 0], zone)
    elif nom == 'h3':
        ovale = (np.abs(xx - 0.5) < 0.22 - 0.1 * pack.sstep(0.24, 0.16, yy)) & (yy > 0.17)
        m = (T[..., 2] < 0.5) & ~ovale & (yy < 0.56) & (lt > 0.01) & (lt < 0.36) & ~((np.abs(xx - 0.5) < 0.30) & (yy > 0.40))
        T[..., 0] = np.where(yy < 0.6, pack.flou(m.astype(np.float32), 0.7), T[..., 0]); R[y0:, n:, 0] = 1
    return R

def main():
    src = sys.argv[1]; tex = os.path.join(RACINE, 'client', 'public', 'tex'); fj = os.path.join(ICI, 'modeles.json')
    man = json.load(open(os.path.join(src, 'p3-manifeste.txt')))
    for m in man['modeles']:
        nom, v = m['nom'], m['v']
        if nom not in ('h3', 'h4', 'f3'): continue
        C = foule.atlas(os.path.join(src, f'{v}-{nom}-c.ktx2.txt'), True); R = foule.atlas(os.path.join(src, f'{v}-{nom}-r.ktx2.txt'), False)
        N = retoucher(nom, C, R)
        for f in ('c.ktx2.txt', 'n.ktx2.txt', 'geo.txt'): shutil.copyfile(os.path.join(src, f'{v}-{nom}-{f}'), os.path.join(tex, f'{VERSION}-{nom}-{f}'))
        m['fichiers']['r'] = pack.ktx(os.path.join(tex, f'{VERSION}-{nom}-r.ktx2'), N, False); m['v'] = VERSION
        for f in ('c.ktx2.txt', 'n.ktx2.txt', 'geo.txt', 'r.ktx2.txt'):
            a = os.path.join(tex, f'{v}-{nom}-{f}')
            if os.path.exists(a): os.remove(a)
        print(nom, 'changé', int((np.abs(N - R).max(axis=2) > 0.2).sum()), 'pixels sur', N.shape[0] * N.shape[1])
    man['version'] = VERSION; a = os.path.join(tex, 'p3-manifeste.txt')
    if os.path.exists(a): os.remove(a)
    open(os.path.join(tex, f'{VERSION}-manifeste.txt'), 'w').write(json.dumps(man, separators=(',', ':')))
    F = [f for m in man['modeles'] for f in m['fichiers'].values()]; print('paquet', VERSION, sum(f['octets'] for f in F), 'octets,', sum(f['gzip'] for f in F), 'compressés en transit')

if __name__ == '__main__': main()
