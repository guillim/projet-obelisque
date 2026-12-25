# Écorce des troncs (T302) : une tuile de relief d'écorce tirée d'une photo CC0, embarquée dans la page.
#
#   python3 tools/arbres/ecorce.py <dossier hors dépôt> [--fetch]   → client/src/decor/ecorce-data.ts
#
# Source : Poly Haven, « Bark Brown 02 » (https://polyhaven.com/a/bark_brown_02), auteur Rob Tuytel, licence CC0 1.0
# (https://polyhaven.com/license : « Our assets are all licensed as CC0 »), publiée le 21 décembre 2018, relevée le
# 25 décembre 2026. Fichiers lus : bark_brown_02_diff_1k.jpg et bark_brown_02_disp_1k.jpg (1 m × 1 m, raccordables).
# Les téléchargements bruts ne sont jamais versés au dépôt (CLAUDE.md §3) : ils restent dans le dossier donné.
#
# Ce que la tuile contient : ni couleur ni lumière de la photo, seulement l'écart de clarté autour de la moyenne locale
# (sillons sombres, crêtes claires), que le shader du bois multiplie à la couleur par sommet du tronc. Valeur 128 = neutre.
# 256 × 128 texels pour 1 m × 1 m : les sillons sont verticaux, la finesse est mise en largeur. Pas de 8 sur la valeur :
# la page y gagne la moitié du poids, et un pas vaut 3 % de clarté à l'écran.
import os, sys, zlib, urllib.request
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import blob

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', '..', 'client', 'src', 'decor', 'ecorce-data.ts')
BASE = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/'
FICHIERS = ('bark_brown_02_diff_1k.jpg', 'bark_brown_02_disp_1k.jpg')
L, H = 256, 128            # texels de la tuile
METRES = 1.0               # côté de la photo
FLOU_M = 0.10              # au-delà de 10 cm, la clarté appartient au tronc (couleurs par sommet), pas à l'écorce
ECART = 0.21               # écart type visé, en part de la pleine échelle : les sillons profonds touchent le noir
PAS = 8


def flou_torique(a, sigma):
    """Flou gaussien qui se referme sur lui-même (la photo se raccorde bord à bord) : produit dans le domaine de Fourier."""
    fy = np.fft.fftfreq(a.shape[0])[:, None]; fx = np.fft.fftfreq(a.shape[1])[None, :]
    return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))))


def tuile(dossier):
    """Octets de la tuile (H rangées de L, rangée 0 en haut de la photo)."""
    diff = np.asarray(Image.open(os.path.join(dossier, FICHIERS[0])).convert('L'), np.float64) / 255
    disp = np.asarray(Image.open(os.path.join(dossier, FICHIERS[1])).convert('L'), np.float64) / 255
    sigma = FLOU_M / METRES * diff.shape[1]
    passe = lambda a: (lambda d: d / d.std())(a - flou_torique(a, sigma))
    # la clarté de la photo dit le grain, la hauteur dit le sillon : la hauteur pèse plus, elle ne porte pas la lumière du jour de la prise
    d = 0.45 * passe(diff) + 0.55 * passe(disp)
    # réduction par moyenne de blocs entiers : le raccord est gardé
    by, bx = d.shape[0] // H, d.shape[1] // L
    d = d[:H * by, :L * bx].reshape(H, by, L, bx).mean(axis=(1, 3))
    d = (d - d.mean()) / d.std() * ECART
    v = np.clip(np.round((0.5 + d) * 255 / PAS) * PAS, 0, 255)
    # moyenne ramenée à 128 au pas près : la tuile ne change pas la clarté moyenne d'un tronc
    v = np.clip(v + PAS * np.round((128 - v.mean()) / PAS), 0, 255)
    return v.astype(np.uint8).tobytes()


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args: sys.exit(__doc__ or 'usage : ecorce.py <dossier hors dépôt> [--fetch]')
    dossier = args[0]
    if '--fetch' in sys.argv:
        os.makedirs(dossier, exist_ok=True)
        for f in FICHIERS:
            req = urllib.request.Request(BASE + f, headers={'User-Agent': 'Mozilla/5.0 (compatible; generic-client)'})
            open(os.path.join(dossier, f), 'wb').write(urllib.request.urlopen(req, timeout=60).read())
    octets = tuile(dossier)
    b64, segs, taille, crc = blob.pack(octets, [(0, L * H, 8, 1, -1)])
    a = np.frombuffer(octets, np.uint8)
    with open(SORTIE, 'w', encoding='utf8') as s:
        s.write('// Engendré par tools/arbres/ecorce.py : ne pas modifier à la main.\n')
        s.write('// Relief d\'écorce tiré de « Bark Brown 02 », Rob Tuytel, Poly Haven, CC0 1.0 (https://polyhaven.com/a/bark_brown_02).\n')
        s.write('// 128 = neutre ; rangées de haut en bas ; la tuile se raccorde bord à bord dans les deux sens.\n')
        s.write(f'export const ECORCE = {{ l: {L}, h: {H}, metres: {METRES}, segs: {segs}, taille: {taille}, crc: {crc} }};\n')
        s.write(f"export const ECORCE_BIN = '{b64}';\n")
    print(f'{SORTIE} : {L} × {H}, {len(b64)} caractères, moyenne {a.mean():.1f}, écart type {a.std():.1f}, '
          f'à 0 : {np.mean(a == 0) * 100:.1f} %, à 255 : {np.mean(a >= 248) * 100:.1f} %, déflaté {len(zlib.compress(octets, 9))}')


if __name__ == '__main__':
    main()
