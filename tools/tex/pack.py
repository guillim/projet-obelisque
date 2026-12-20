#!/usr/bin/env python3
"""T52 : paquet de textures photo, ASTC pré-encodé dans des fichiers KTX2 avec mipmaps.

Sources CC0, à télécharger dans tools/tex/raw/ (ignoré par git, jamais commité ; adresses dans PROGRESS.md, section T52) :
  dalles : Poly Haven « Granite Tile 04 »   https://polyhaven.com/a/granite_tile_04   (diff, nor_gl, rough, 1k jpg)
  paves  : ambientCG « PavingStones051 »    https://ambientcg.com/a/PavingStones051   (1K-JPG)
  pierre : ambientCG « Tiles143 »           https://ambientcg.com/a/Tiles143          (1K-JPG)
  calcaire : Poly Haven « Beige Wall 002 »  https://polyhaven.com/a/beige_wall_002    (diff, nor_gl, ao, 1k jpg)

Par matériau, deux cartes de 1024 px (le calcaire n'a que c, ses pores y sont cuits : occlusion et relief éclairé d'en haut) :
  c : couleur « à plat » = photo linéaire / sa basse fréquence (la teinte d'ensemble et les grandes taches partent : elles
      restent celles de nos couches peintes, et rien de gros ne se répète), rangée 0,5·√rapport (0,5 = neutre) ;
  n : normale X, Y (convention GL) dans R, V ; rugosité recentrée sur 0,5 dans B.
Sorties : tools/tex/out/<version>-<mat>-<c|n>.ktx2 (ASTC), .rgba.ktx2 (le même ASTC décodé : chemin de test seulement,
Chrome de bureau n'a pas l'ASTC), et copie des ASTC dans client/public/tex/ (servis à côté de la page).

  pip install astc-encoder-py pillow numpy
  python3 tools/tex/pack.py [--mesure]      # --mesure : tableau PSNR/poids par taille de bloc, sans rien écrire
  python3 tools/tex/pack.py --publier-seul [--bin]   # recopie tools/tex/out/ vers client/public/tex/ sans réencoder
Par défaut le paquet publié (et commité) est en base64 : chaque KTX2 en texte ASCII sur une ligne, <nom>.ktx2.txt ; l'hébergeur
d'artefacts ne sert que des types connus, GitHub Pages le sert aussi. --bin : les .ktx2 binaires, à construire avec
VITE_HD_EXT=.ktx2 (hébergement ordinaire, un tiers de moins sans compression en transit).
"""
import os, struct, sys, shutil
import numpy as np
from PIL import Image
import astc_encoder as astc

ICI = os.path.dirname(os.path.abspath(__file__))
RAW, OUT, PUB = os.path.join(ICI, 'raw'), os.path.join(ICI, 'out'), os.path.join(ICI, '..', '..', 'client', 'public', 'tex')
VERSION = 'v2'
N = 1024
# bloc ASTC par matériau (choisi sur mesure, --mesure, voir PROGRESS.md) : le sol garde 6×6 (36 à 37 dB en couleur ; 8×8 tombe
# à 31–32 dB), la pierre de façade, plus lisse, tient 40 dB en 8×8
BLOC = {'dalles': 6, 'paves': 6, 'pierre': 8, 'calcaire': 8}
MATS = {
    'dalles': ('granite_tile_04/granite_tile_04_diff_1k.jpg', 'granite_tile_04/granite_tile_04_nor_gl_1k.jpg', 'granite_tile_04/granite_tile_04_rough_1k.jpg'),
    'paves': ('PavingStones051/PavingStones051_1K-JPG_Color.jpg', 'PavingStones051/PavingStones051_1K-JPG_NormalGL.jpg', 'PavingStones051/PavingStones051_1K-JPG_Roughness.jpg'),
    'pierre': ('Tiles143/Tiles143_1K-JPG_Color.jpg', 'Tiles143/Tiles143_1K-JPG_NormalGL.jpg', 'Tiles143/Tiles143_1K-JPG_Roughness.jpg'),
    # couleur seule : (couleur, normale, occlusion) cuits ensemble
    'calcaire': ('beige_wall_002/beige_wall_002_diff_1k.jpg', 'beige_wall_002/beige_wall_002_nor_gl_1k.jpg', 'beige_wall_002/beige_wall_002_ao_1k.jpg'),
}
SEULE_COULEUR = {'calcaire'}
VK_ASTC = {4: 157, 5: 161, 6: 165, 8: 171}   # VK_FORMAT_ASTC_nxn_UNORM_BLOCK
VK_RGBA8 = 37                                # VK_FORMAT_R8G8B8A8_UNORM


def charge(rel, mode):
    im = Image.open(os.path.join(RAW, rel)).convert(mode)
    if im.size != (N, N): im = im.resize((N, N), Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255.0


def flou_periodique(a, sigma):
    """Flou gaussien périodique (la texture se répète) par FFT."""
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None, :]
    g = np.exp(-2.0 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))
    return np.real(np.fft.ifft2(np.fft.fft2(a, axes=(0, 1)) * (g[:, :, None] if a.ndim == 3 else g), axes=(0, 1)))


def carte_couleur(rel, cuit=None):
    s = charge(rel, 'RGB')
    lin = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
    if cuit is not None: lin = lin * cuit[:, :, None]
    r = lin / np.maximum(flou_periodique(lin, N / 6.0), 1e-4)
    return r / r.mean(axis=(0, 1), keepdims=True)   # rapport linéaire, moyenne 1 ; rangé 0,5·√ niveau par niveau (mips)


def relief_cuit(rel_n, rel_ao):
    """Pores du calcaire sans carte normale dans la page : occlusion × relief éclairé d'en haut. La ligne 0 de l'image est en
    v = 0, en bas du mur dans la page : « haut » de la photo = bas du monde, d'où le signe (G > 0,5 regarde vers le sol)."""
    g, ao = charge(rel_n, 'RGB')[:, :, 1], charge(rel_ao, 'L')
    return np.clip(1.0 - 0.7 * (g - g.mean()), 0.4, 1.6) * ao ** 0.8


def carte_normale(rel_n, rel_r):
    n, r = charge(rel_n, 'RGB'), charge(rel_r, 'L')
    return np.dstack([n[:, :, 0], n[:, :, 1], np.clip(r - r.mean() + 0.5, 0.0, 1.0)])


def mips(a, couleur):
    """Chaîne complète par moyenne 2×2, jusqu'à 1 px ; alpha opaque. La couleur est moyennée en rapport linéaire puis rangée
    0,5·√ à chaque niveau : moyenner les valeurs rangées assombrirait le matériau avec la distance."""
    out = []
    while True:
        h, w = a.shape[:2]
        v = np.clip(0.5 * np.sqrt(a), 0.0, 1.0) if couleur else a
        out.append(np.dstack([np.clip(np.rint(v * 255.0), 0, 255).astype(np.uint8), np.full((h, w), 255, np.uint8)]))
        if h == 1 and w == 1: return out
        a = a.reshape(h // 2, 2, w // 2, 2, 3).mean(axis=(1, 3))


def contexte(bloc):
    cfg = astc.ASTCConfig(astc.ASTCProfile.LDR, bloc, bloc, 1, 98.0)   # qualité « thorough »
    return astc.ASTCContext(cfg)


SW = astc.ASTCSwizzle.from_str('RGBA')


def encode(ctx, rgba):
    h, w = rgba.shape[:2]
    return ctx.compress(astc.ASTCImage(astc.ASTCType.U8, w, h, 1, rgba.tobytes()), SW)


def decode(ctx, data, w, h):
    im = astc.ASTCImage(astc.ASTCType.U8, w, h, 1)
    ctx.decompress(data, im, SW)
    return np.frombuffer(im.data, np.uint8).reshape(h, w, 4)


def psnr(a, b):
    e = np.mean((a[:, :, :3].astype(np.float64) - b[:, :, :3].astype(np.float64)) ** 2)
    return 99.0 if e == 0 else 10.0 * np.log10(255.0 ** 2 / e)


def dfd(vk, bloc):
    """Descripteur de format (bloc « basic ») : exigé par la spécification KTX2, ignoré par notre lecteur."""
    if vk == VK_RGBA8:
        ech = b''.join(struct.pack('<HBB4BII', 8 * i, 7, (15 | 0x10) if i == 3 else i, 0, 0, 0, 0, 0, 255) for i in range(4))
        corps = struct.pack('<IHH4B4B8B', 0, 2, 24 + 16 * 4, 1, 1, 1, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0) + ech
    else:
        ech = struct.pack('<HBB4BII', 0, 127, 0, 0, 0, 0, 0, 0, 0xFFFFFFFF)
        corps = struct.pack('<IHH4B4B8B', 0, 2, 24 + 16, 162, 1, 1, 0, bloc - 1, bloc - 1, 0, 0, 16, 0, 0, 0, 0, 0, 0, 0) + ech
    return struct.pack('<I', 4 + len(corps)) + corps


def ktx2(chemin, vk, bloc, w, h, niveaux):
    """Écrit un KTX2 sans supercompression : en-tête, index des niveaux, DFD, puis les niveaux du plus petit au plus grand."""
    d = dfd(vk, bloc)
    align = 16 if vk != VK_RGBA8 else 4
    debut = 80 + 24 * len(niveaux)
    pos = debut + len(d)
    index, blocs = [None] * len(niveaux), []
    for i in range(len(niveaux) - 1, -1, -1):
        pad = (-pos) % align
        blocs.append(b'\0' * pad + niveaux[i]); pos += pad
        index[i] = (pos, len(niveaux[i])); pos += len(niveaux[i])
    with open(chemin, 'wb') as f:
        f.write(bytes([0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32, 0x30, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A]))
        f.write(struct.pack('<9I', vk, 1, w, h, 0, 0, 1, len(niveaux), 0))
        f.write(struct.pack('<4I2Q', debut, len(d), 0, 0, 0, 0))
        for o, n in index: f.write(struct.pack('<3Q', o, n, n))
        f.write(d)
        for b in blocs: f.write(b)
    return pos


def publier(txt):
    """Copie le paquet de tools/tex/out/ dans client/public/tex/ : .ktx2 binaires, ou leur base64 en .ktx2.txt."""
    import base64
    os.makedirs(PUB, exist_ok=True)
    for f in os.listdir(PUB):
        if f.endswith('.ktx2') or f.endswith('.ktx2.txt'): os.remove(os.path.join(PUB, f))   # anciennes versions, autre variante
    total = 0
    for f in sorted(os.listdir(OUT)):
        if not f.startswith(VERSION + '-') or not f.endswith('.ktx2') or f.endswith('.rgba.ktx2'): continue
        if txt:
            with open(os.path.join(OUT, f), 'rb') as src, open(os.path.join(PUB, f + '.txt'), 'wb') as dst: dst.write(base64.b64encode(src.read()) + b'\n')
            total += os.path.getsize(os.path.join(PUB, f + '.txt'))
        else:
            shutil.copyfile(os.path.join(OUT, f), os.path.join(PUB, f)); total += os.path.getsize(os.path.join(PUB, f))
    print(f'publié dans client/public/tex/ ({"base64 .ktx2.txt" if txt else ".ktx2"}) : {total} octets')


def main():
    mesure = '--mesure' in sys.argv
    if '--publier-seul' in sys.argv: return publier('--bin' not in sys.argv)
    cartes = {}
    for m, (c, n, r) in MATS.items():
        if m in SEULE_COULEUR: cartes[m, 'c'] = carte_couleur(c, relief_cuit(n, r)); continue
        cartes[m, 'c'], cartes[m, 'n'] = carte_couleur(c), carte_normale(n, r)
    if mesure:
        for b in (5, 6, 8):
            ctx = contexte(b)
            for (m, k), a in cartes.items():
                src = mips(a, k == 'c')[0]; data = encode(ctx, src)
                print(f'bloc {b}x{b} {m}-{k} : PSNR {psnr(src, decode(ctx, data, N, N)):.1f} dB, niveau 0 {len(data) / 1024:.0f} Ko')
        return
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for (m, k), a in cartes.items():
        b = BLOC[m]; ctx = contexte(b); niv = mips(a, k == 'c')
        comp = [encode(ctx, x) for x in niv]
        dec = [decode(ctx, d, x.shape[1], x.shape[0]).tobytes() for d, x in zip(comp, niv)]
        nom = f'{VERSION}-{m}-{k}'
        t = ktx2(os.path.join(OUT, nom + '.ktx2'), VK_ASTC[b], b, N, N, comp)
        ktx2(os.path.join(OUT, nom + '.rgba.ktx2'), VK_RGBA8, 1, N, N, dec)
        total += t
        print(f'{nom}.ktx2 : {t} octets, ASTC {b}x{b}, {len(niv)} niveaux, PSNR niveau 0 {psnr(niv[0], decode(ctx, comp[0], N, N)):.1f} dB')
    print(f'total {total} octets ({total / 1048576:.2f} Mo)')
    publier('--bin' not in sys.argv)


if __name__ == '__main__':
    main()
