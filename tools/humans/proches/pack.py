#!/usr/bin/env python3
"""Paquet des personnes proches (T74) : modèles Microsoft Rocketbox (licence MIT, LICENCE-Rocketbox-MIT.md) -> fichiers livrés à
côté de la page, dans client/public/tex/ (même dossier et mêmes règles que le paquet photo, docs/domaines/textures-hd.md).

Par modèle de modeles.json :
  p<V>-<nom>-geo.txt       géométrie sur nos 22 os, trois niveaux de détail (geo.mjs : quantifiée, deflate, base64)
  p<V>-<nom>-c.ktx2.txt    couleur, un seul atlas : corps en haut, tête en bas à gauche, cheveux (alpha) en bas à droite
  p<V>-<nom>-n.ktx2.txt    normales, même disposition
  p<V>-<nom>-r.ktx2.txt    R = haut du vêtement (corps) ou cheveux (tête et mèches), G = rugosité, B = peau, A = bas du vêtement
                           (haut, bas et cheveux teintés par personne)
et p<V>-manifeste.txt (JSON : modèles, profils de joueur remplacés, variantes de cheveux et de peau, octets). ASTC 8×8, niveaux de réduction jusqu'à 4 px.

Les fichiers d'origine ne sont jamais commités : les télécharger du dépôt public microsoft/Microsoft-Rocketbox
(Assets/Avatars/Adults/<source>/Export/<source>.fbx et Textures/*.tga) dans <sources>/<source>/.

Usage (depuis la racine du dépôt ; pip install astc-encoder-py pillow numpy scipy ; un Python avec le module bpy pour l'extraction) :
  python3 tools/humans/proches/pack.py <sources> [--sortie client/public/tex] [--blender <python avec bpy>] [--couleur 1024]
      [--controle <dossier>] [--seuls h1,f1]
Changer VERSION ici et PROCHES_VERSION dans client/src/personnages/paquet.ts ensemble.
"""
import sys, os, json, base64, gzip, subprocess, tempfile, argparse
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.normpath(os.path.join(ICI, '..', '..', '..'))
sys.path.insert(0, os.path.join(RACINE, 'tools', 'tex'))
import pack as texpack   # écriture KTX2 (tools/tex/pack.py)
import astc_encoder as astc

VERSION = 'p4'
# Mèches de cheveux (T100) : part de la normale « boule » (0 : celle de la carte), hauteur du centre de la tête au-dessus de l'os
# de la tête (m), rugosité (0,5 avant : un reflet par carte)
BOULE, CENTRE_TETE, RUG_MECHES = 0.8, 0.11, 0.72
QUALITE = 60.0
OS = 'pelvis,spine_01,spine_02,spine_03,neck_01,head,clavicle_l,upperarm_l,lowerarm_l,hand_l,clavicle_r,upperarm_r,lowerarm_r,hand_r,thigh_l,calf_l,foot_l,ball_l,thigh_r,calf_r,foot_r,ball_r'.split(',')
# classe de chaque os pour le masque du haut : 1 haut (buste, bras), 2 bas (jambes), 3 pieds, 4 bassin (départagé par la couleur),
# 0 mains (jamais teintées : ongles et creux entre les doigts ne sont pas reconnus comme de la peau)
CLASSE = [4, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 2, 2, 3, 3, 2, 2, 3, 3]

def taille(x, w, h):
    """(h, w, canaux) en 0–1 ramené à w × h, canal par canal : Pillow multiplie une image RGBA par son alpha avant de la réduire, ce
    qui efface les canaux là où l'alpha est nul (masques de la carte r, couleur des cheveux sous la découpe)."""
    return np.dstack([np.asarray(Image.fromarray((np.clip(x[..., c], 0, 1) * 255 + 0.5).astype(np.uint8)).resize((w, h), Image.LANCZOS), dtype=np.float32) / 255 for c in range(x.shape[2])])
def flou(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lin(a): return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)

def image(dossier, pre, nom, retouches):
    """Texture source ; règle « ni marque ni imprimé » : dans les zones (x0, y0, x1, y1, dy[, dx]) de la source de 2048 px, le grain
    du même tissu pris dy pixels plus bas (et dx plus à droite) est recopié à bords fondus, en gardant l'éclairage (basses
    fréquences) d'origine."""
    im = Image.open(os.path.join(dossier, f'{pre}_{nom}.tga'))
    for x0, y0, x1, y1, dy, *reste in retouches.get(nom.split('_')[0], []) if nom.endswith('_color') else []:
        im = im.convert('RGB'); M = 24; dx = reste[0] if reste else 0
        d = np.asarray(im.crop((x0 - M, y0 - M, x1 + M, y1 + M)), dtype=np.float32) / 255; s_ = np.asarray(im.crop((x0 - M + dx, y0 - M + dy, x1 + M + dx, y1 + M + dy)), dtype=np.float32) / 255
        bas = lambda a: np.dstack([flou(a[..., c], 14) for c in range(3)])
        m = np.zeros(d.shape[:2], dtype=np.float32); m[M:-M, M:-M] = 1; m = flou(m, 4)[..., None]
        b = d * (1 - m) + np.clip(s_ - bas(s_) + bas(d), 0, 1) * m
        im = im.copy(); im.paste(Image.fromarray((b * 255 + 0.5).astype(np.uint8)), (x0 - M, y0 - M))
    # imprimé en aplat (« unis ») sur un tissu plus vert que rouge : dans la boîte, tout ce qui n'est pas neutre (le motif, plus
    # rouge que vert, son cartouche plus clair et le tissu lui-même ; pas la veste ni la fermeture, grises et sombres) prend la couleur médiane
    # du tissu, modulée par son seul grain fin
    for x0, y0, x1, y1 in retouches.get('unis', {}).get(nom.split('_')[0], []) if nom.endswith('_color') else []:
        im = im.convert('RGB'); d = np.asarray(im.crop((x0, y0, x1, y1)), dtype=np.float32) / 255; rg = d[..., 0] - d[..., 1]; froid = np.maximum(d[..., 1], d[..., 2]) - d[..., 0]
        fond = np.median(d[rg < -0.1], axis=0); lum = d @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
        m = flou(np.maximum(np.maximum(sstep(0.08, 0.16, rg), sstep(0.04, 0.09, froid)), sstep(0.42, 0.5, lum)), 1.5)[..., None]; relief = np.clip(flou(lum, 1) / np.maximum(flou(lum, 4), 0.02), 0.94, 1.06)[..., None]
        im = im.copy(); im.paste(Image.fromarray((np.clip(d * (1 - m) + fond * relief * m, 0, 1) * 255 + 0.5).astype(np.uint8)), (x0, y0))
    return im

def peau_de(a, ref, k):
    """Masque de peau d'une carte de couleur (0–1) : même teinte que la peau de référence (milieu du visage), assez claire, lisse."""
    lum = a @ np.array([0.3, 0.59, 0.11], dtype=np.float32); lr = float(ref @ np.array([0.3, 0.59, 0.11]))
    d = np.linalg.norm(a / np.maximum(lum, 0.02)[..., None] - ref / lr, axis=-1)
    p = (1 - sstep(0.11, 0.2, d)) * sstep(0.4, 0.6, lum / lr) * (1 - sstep(1.7, 2.1, lum / lr))
    contraste = np.sqrt(np.maximum(flou(lum * lum, 3 * k) - flou(lum, 3 * k) ** 2, 0))
    p *= 1 - sstep(0.035, 0.06, contraste / max(lr, 0.25) * 0.6)
    return sstep(0.35, 0.65, flou(p, 5 * k)), lum

# Oreilles : même place dans la carte de tête de tous les adultes Rocketbox (centre et demi-axes, en fractions de la carte)
OREILLE = (0.241, 0.352, 0.043, 0.078); OREILLE_NUE = 0.62; JOURNAL = []

def partage(a, ref, peau, visage, ch, libre, xx, yy, k):
    """Peau et cheveux de la carte de tête, repris après la règle « lisse et de la teinte du visage » (T100). Celle-ci donnait aux
    cheveux tout ce qu'elle ne reconnaissait pas : les oreilles (ombrées, donc pas lisses) étaient teintées comme des cheveux, des
    cheveux clairs ou flous restaient « peau » et gardaient leur couleur au milieu d'une chevelure teintée, et un visage sombre
    (h3) n'était de la peau qu'au milieu. Ici : 1. hors de l'ovale des yeux au menton, chaque pixel va à la classe, peau ou
    cheveux, dont sa couleur adoucie est la plus proche (deux gaussiennes apprises sur le partage d'avant, cheveux pris au-dessus
    des oreilles) ; un pixel de peau ne devient cheveux qu'au-dessus du bas des oreilles ou contre des cheveux (pas d'ombre du cou
    teintée) ; 2. une oreille nue (plus de OREILLE_NUE de sa zone dans la classe peau ; sinon des cheveux peints la couvrent) est
    de la peau, jamais des cheveux ; 3. dans l'ovale, la règle d'avant reste, sauf si elle y manque plus de la moitié de la peau :
    la classe la plus proche la remplace. JOURNAL reçoit la part de peau de chaque zone d'oreille."""
    n = a.shape[0]; L3 = np.array([0.3, 0.59, 0.11], dtype=np.float32); lum = a @ L3; lr = float(ref @ L3)
    # couleur adoucie sans le fond noir de la carte : au bord d'un îlot, la couleur de l'intérieur
    dans = (lum > 0.03).astype(np.float32); w = np.maximum(flou(dans, 2.5 * k), 1e-3); doux = np.dstack([flou(a[..., c] * dans, 2.5 * k) for c in range(3)]) / w[..., None]
    carte = flou(dans, 2.5 * k) > 0.08
    ld = np.maximum(doux @ L3, 0.01); F = np.stack([np.log(ld / lr), doux[..., 0] / ld - ref[0] / lr, doux[..., 2] / ld - ref[2] / lr], -1)
    ex, ey, rx, ry = OREILLE
    zo = [np.hypot((xx - cx) / rx, (yy - ey) / ry) for cx in (ex, 1 - ex)]; oreilles = np.zeros((n, n), dtype=np.float32)
    ovale = 1 - sstep(0.9, 1.1, np.hypot((xx - 0.5) / 0.16, (yy - 0.40) / 0.17))
    S = (peau > 0.5) & (visage > 0.5); H = (ch > 0.5) & (zo[0] > 1.2) & (zo[1] > 1.2) & (yy < ey) & carte
    if S.sum() < 200: raise SystemExit('peau du visage introuvable')
    if H.sum() > 0.004 * n * n:
        def vrais(M):
            x = F[M]; mu = x.mean(0); C = np.cov((x - mu).T) + np.diag([0.01, 0.0004, 0.0004]); Ci = np.linalg.inv(C); d = F - mu
            return -0.5 * (np.einsum('...i,ij,...j->...', d, Ci, d) + np.log(np.linalg.det(C)))
        brut = vrais(H) - vrais(S); pc = sstep(-1.5, 1.5, flou(np.clip(brut * 0.25 + 0.5, 0, 1), 1.5 * k) * 6 - 3)
    else: brut = np.full((n, n), -1.0); pc = np.zeros((n, n), dtype=np.float32)
    # un îlot de la classe peau perdu dans les cheveux (moins de 1 % de la carte, pas relié au visage : mèche plus claire ou floue)
    # est des cheveux ; une calvitie est plus grande
    lab, nb = ndimage.label((pc < 0.5) & carte); aire = np.bincount(lab.ravel(), minlength=nb + 1); aire[lab[int(0.3 * n), n // 2]] = n * n; aire[0] = n * n
    ilots = (aire < 0.01 * n * n)[lab]
    pc = np.maximum(pc, sstep(0.25, 0.6, flou(np.asarray(Image.fromarray((ilots * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)), dtype=np.float32) / 255, 1.5 * k)))
    for z in zo:
        # (mesurées le 23 déc. au cœur de la zone : 0,71 à 0,97 pour les huit oreilles nues, 0,03 et 0,53 pour f2, que ses cheveux couvrent)
        part = float((brut[z < 0.6] < 0).mean()); JOURNAL.append(round(part, 2))
        if part > OREILLE_NUE: oreilles = np.maximum(oreilles, 1 - sstep(0.9, 1.1, z))
    pres = np.asarray(Image.fromarray(((ch > 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(max(3, int(0.03 * n)) | 1)), dtype=np.float32) / 255
    permis = np.maximum(pres, (yy < ey + ry).astype(np.float32))
    hors = (1 - ovale) * libre * carte
    ch2 = hors * (1 - oreilles) * pc * np.maximum(permis, (ch > 0.5))
    peau2 = hors * np.maximum(oreilles, (1 - pc) * (1 - ch2))
    dedans = peau * visage
    if (dedans * ovale).sum() < 0.5 * ((1 - pc) * ovale * libre).sum(): dedans = (1 - pc) * libre * carte
    return np.clip(peau2 + dedans * ovale, 0, 1).astype(np.float32), np.clip(ch2, 0, 1).astype(np.float32)

def crane(a, peau, xx, yy, k):
    """Crâne dégarni (« crane » de modeles.json ; h2, T100) : la source peint la calvitie plus sombre et plus rouge que le front
    (peau sous des cheveux bruns clairsemés), et sous des cheveux teintés en gris ou en blanc elle se lisait, de dos et d'en haut,
    comme une plaque brune. Au-dessus des oreilles (elles exclues), hors de l'ovale du visage, la peau prend la couleur du front
    là où elle s'en écarte : ses basses fréquences (moyenne des seuls pixels de peau, sur 10 px à 1024) sont remplacées par la
    couleur médiane du front, le grain fin gardé à 60 % ; le front lui-même, déjà de cette couleur, ne change pas. Le poids est le
    masque de peau, donc le bord vers les cheveux est celui du partage, net : deux bords plus larges ont été essayés (part de
    cheveux progressive, masques adoucis sur 8 px) et laissaient un liseré, pâle ou brun, parce que le nuanceur mêle la couleur
    d'origine à la teinte : une demi-teinte montre toujours l'une ou l'autre."""
    n = a.shape[0]; ex, ey, rx, ry = OREILLE
    front = (peau > 0.9) & (np.abs(xx - 0.5) < 0.08) & (yy > 0.14) & (yy < 0.22)
    if front.sum() < 0.002 * n * n: raise SystemExit('crane : front introuvable')
    haut = sstep(ey - ry + 0.03, ey - ry - 0.01, yy) * (1 - (1 - sstep(0.9, 1.1, np.hypot((xx - 0.5) / 0.16, (yy - 0.40) / 0.17))) * (yy > 0.23))
    for cx in (ex, 1 - ex): haut = haut * sstep(1.1, 1.5, np.hypot((xx - cx) / rx, (yy - ey) / ry))
    cible = np.median(a[front], axis=0); w = np.maximum(flou(peau, 10 * k), 1e-3)
    bas = np.dstack([flou(a[..., c] * peau, 10 * k) for c in range(3)]) / w[..., None]
    zone = (peau * haut * sstep(0.08, 0.2, np.linalg.norm(bas - cible, axis=-1)))[..., None]
    return (a * (1 - zone) + np.clip(cible * np.clip(a / np.maximum(bas, 0.02), 0.5, 1.5) ** 0.6, 0, 1) * zone).astype(np.float32)

def cartes(dossier, pre, retouches, D, n):
    """Cartes du corps et de la tête à n px : couleur, normales, rugosité, peau ; et le masque du haut du vêtement (corps)."""
    out = {}
    tete = np.asarray(image(dossier, pre, 'head_color', retouches).convert('RGB').resize((n, n), Image.LANCZOS), dtype=np.float32) / 255
    ref = np.median(tete[int(0.26 * n):int(0.34 * n), int(0.46 * n):int(0.54 * n)].reshape(-1, 3), axis=0)
    for partie in ('body', 'head'):
        col = image(dossier, pre, f'{partie}_color', retouches).convert('RGB').resize((n, n), Image.LANCZOS)
        nrm = image(dossier, pre, f'{partie}_normal', retouches).convert('RGB').resize((n, n), Image.LANCZOS)
        spec = np.asarray(image(dossier, pre, f'{partie}_specular', retouches).convert('L').resize((n, n), Image.LANCZOS), dtype=np.float32) / 255
        a = np.asarray(col, dtype=np.float32) / 255; k = n / 1024
        peau, lum = peau_de(a, ref, k)
        if partie == 'head':
            # globe de l'œil (même disposition des UV pour tous les adultes Rocketbox) : lisse, pas de peau ; intérieur de la bouche : pas de peau
            yy, xx = np.mgrid[0:n, 0:n] / n
            oeil = 1 - sstep(0.055, 0.07, np.hypot(xx - 0.265, yy - 0.925)); bouche = ((xx < 0.2) & (yy > 0.58)).astype(np.float32)
            peau *= (1 - oeil) * (1 - bouche)
            # cheveux pris pour de la peau : on ne garde que la plage reliée au milieu du visage (érosion, remplissage depuis le nez, dilatation)
            e = max(3, int(7 * k)) | 1
            # (un collier coupait la plage au cou : le décolleté n'était plus de la peau ; on referme d'abord les traits fins)
            m = Image.fromarray(((peau > 0.5) * 255).astype(np.uint8))
            for f in [ImageFilter.MaxFilter(e)] * 3 + [ImageFilter.MinFilter(e)] * 5: m = m.filter(f)
            # départ du remplissage : le milieu du visage, ou la peau la plus proche quand il tombe sur un pli (T303, h4 : front ridé,
            # donc pas « lisse » ; le remplissage partait des cheveux et tout le partage s'inversait)
            gy, gx = int(0.3 * n), n // 2
            if np.asarray(m)[gy, gx] != 255:
                py, px = np.nonzero(np.asarray(m) == 255); q = int(np.argmin((py - gy) ** 2 + (px - gx) ** 2)); gy, gx = int(py[q]), int(px[q])
            ImageDraw.floodfill(m, (gx, gy), 128, thresh=0)
            m = Image.fromarray(((np.asarray(m) == 128) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(e)).filter(ImageFilter.MaxFilter(e)).filter(ImageFilter.MaxFilter(e))
            visage = flou(np.asarray(m, dtype=np.float32) / 255, 2 * k); peau = peau * visage
            # cheveux peints sur le crâne (teintés par personne) : ce qui n'est ni la plage de peau du visage et du cou, ni l'œil, ni
            # la bouche, hors de l'ovale des yeux au menton (sourcils, cils, lèvres et barbe gardent leur couleur)
            # ni le fond noir de la carte, hors des UV (au bord du décolleté, le filtrage l'aurait mêlé à la peau)
            ch_ = (1 - visage) * (1 - oeil) * (1 - bouche) * sstep(0.9, 1.1, np.hypot((xx - 0.5) / 0.16, (yy - 0.40) / 0.17)) * sstep(0.015, 0.03, flou(lum, 1.5 * k))
            peau, ch_ = partage(a, ref, peau, visage, ch_, (1 - oeil) * (1 - bouche), xx, yy, k)
            if retouches.get('crane'): a = crane(a, peau, xx, yy, k)
            rug = peau * (0.68 - 2.0 * spec) + (1 - peau) * (0.80 - 1.0 * spec); rug = rug * (1 - oeil) + 0.08 * oeil
            # ni les points isolés (barbe naissante, grains du cou)
            # ni ce que le modèle porte au cou dans la carte de tête (« sans_cheveux » de modeles.json, en fractions de la carte)
            for x0, y0, x1, y1 in retouches.get('sans_cheveux', []): ch_[int(y0 * n):int(y1 * n), int(x0 * n):int(x1 * n)] = 0
            lab, nb = ndimage.label(ch_ > 0.5); gros = np.concatenate([[False], np.bincount(lab.ravel(), minlength=nb + 1)[1:] > 0.003 * n * n])[lab]
            out['chev'] = ch_ * flou(gros.astype(np.float32), 2 * k)
            # garde-fou (T100) : une oreille nue ne porte pas de masque de cheveux et est de la peau
            for cx, part in zip((OREILLE[0], 1 - OREILLE[0]), JOURNAL[-2:]):
                z = np.hypot((xx - cx) / OREILLE[2], (yy - OREILLE[1]) / OREILLE[3]) < 0.8
                if part > OREILLE_NUE and (out['chev'][z].mean() > 0.02 or peau[z].mean() < 0.95): raise SystemExit(f'{pre} : oreille teintée ({out["chev"][z].mean():.3f}) ou sans peau ({peau[z].mean():.3f})')
        else:
            rug = None; spec_corps = spec
        out[partie] = [a, np.asarray(nrm, dtype=np.float32) / 255, rug, peau]
    # Haut du vêtement : chaque triangle du corps est peint dans l'espace des UV avec la classe de ses os ; le bassin (ourlet de la
    # chemise ou taille du pantalon) va au tissu dont la couleur moyenne est la plus proche.
    a, _, _, peau = out['body']; pos_uv, bi, bw, idx = D['corps_uv'], D['corps_bi'], D['corps_bw'], D['corps_idx'].reshape(-1, 3)
    poids = np.zeros((len(pos_uv), 5), dtype=np.float32)
    for c in range(4): np.add.at(poids, (np.arange(len(pos_uv)), np.array(CLASSE)[bi[:, c]]), bw[:, c])
    poids[:, 0] *= 1.0001   # à égalité, les mains l'emportent
    cls = Image.new('L', (n, n), 0); dr = ImageDraw.Draw(cls); occ = Image.new('L', (n, n), 0); do = ImageDraw.Draw(occ); cui = Image.new('L', (n, n), 0); dc = ImageDraw.Draw(cui)
    p_cuisse = (bw * np.isin(bi, [OS.index('thigh_l'), OS.index('thigh_r')])).sum(1)
    for t in idx:
        c = int(np.argmax(poids[t].sum(0))); pts = [(float(pos_uv[v, 0] % 1.0) * n, float(pos_uv[v, 1] % 1.0) * n) for v in t]
        dr.polygon(pts, fill=c, outline=c); do.polygon(pts, fill=255, outline=255)
        if p_cuisse[t].sum() > 0.75: dc.polygon(pts, fill=255, outline=255)
    cls = np.asarray(cls)
    # Îlots d'UV (relecture T74) : un îlot de jambes presque sans peau est un pantalon ou une jupe, tout entier du bas (plus de
    # stries là où un tissu beige passait pour de la peau, la taille du pantalon n'est plus prise pour le haut) ; un îlot du buste
    # sans jambes donne son bassin (ourlet) au haut ; seul un îlot mêlé garde la règle de couleur.
    iles, ni = ndimage.label(np.asarray(occ) > 0)
    cnt = lambda z: np.bincount(iles.ravel(), weights=z.ravel().astype(np.float64), minlength=ni + 1)
    tot = np.maximum(cnt(iles > 0), 1); tot[0] = 1e18; n1, n2 = cnt(cls == 1), cnt(cls == 2)
    part_peau = cnt(peau >= 0.5) / tot
    # îlot de jambes sans cuisse (tige d'une botte, chaussette) : ce n'est pas le bas du vêtement, il garde sa couleur
    botte = ((n2 > 0.3 * tot) & (cnt(np.asarray(cui) > 0) < 0.05 * tot))[iles]
    pantalon = ((n2 > 0.3 * tot) & (n1 < 0.05 * tot) & (part_peau < 0.3))[iles] & ~botte; buste = ((n1 > 0.3 * tot) & (n2 < 0.05 * tot))[iles]
    # îlot tout petit (boucle, bijou) ou en partie de peau (bras : bracelet) : ce qui n'y a pas la couleur du tissu est un accessoire
    nu = (part_peau > 0.6)[iles]; menu = (tot < 0.015 * n * n)[iles]; peau_ile = (part_peau > 0.3)[iles]
    peau = np.where(pantalon, 0, peau).astype(np.float32); out['body'][3] = peau
    out['body'][2] = np.clip(peau * (0.68 - 2.0 * spec_corps) + (1 - peau) * (0.90 - 2.0 * spec_corps), 0.06, 1); out['head'][2] = np.clip(out['head'][2], 0.06, 1)
    tissu = peau < 0.5
    haut = (cls == 1) & tissu; bas = (cls == 2) & tissu
    if haut.sum() < 100 or bas.sum() < 100: raise SystemExit(f'{pre} : haut ou bas introuvable ({haut.sum()}, {bas.sum()} px)')
    ch, cb = a[haut].mean(0), a[bas].mean(0)
    bassin = (cls == 4) & tissu & ~pantalon & (buste | (np.linalg.norm(a - ch, axis=-1) < np.linalg.norm(a - cb, axis=-1)))
    # ceinture, étiquette de cuir, boucle : au bassin, ce qui n'a ni la couleur ni la teinte d'aucun des deux tissus garde la sienne
    lum_a = np.maximum(a @ np.array([0.3, 0.59, 0.11], dtype=np.float32), 0.05)[..., None]
    loin_de = lambda c, s=0.15: (np.linalg.norm(a - c, axis=-1) > 0.22) & (np.linalg.norm(a / lum_a - c / max(float(c @ np.array([0.3, 0.59, 0.11])), 0.05), axis=-1) > s)
    # (sur un îlot de peau, seulement une teinte franchement autre : un bracelet, pas le bord plus sombre d'une encolure)
    accessoire = (((cls == 4) | ((cls == 1) & menu)) & loin_de(ch) & loin_de(cb)) | ((cls == 1) & peau_ile & loin_de(ch, 0.45))
    # le bas : jambes et reste du bassin ; l'ourlet qui suit l'os du pied y entre s'il est sur l'îlot du pantalon et de sa couleur
    # (jamais les chaussures, qui ont leurs îlots)
    ourlet = (cls == 3) & tissu & pantalon & (np.linalg.norm(a - cb, axis=-1) < 0.09)
    masques, lums = [], []
    # jambes nues sous une jupe, là où la règle de couleur manque la peau (genoux) : n'est du bas que ce qui ressemble plus au tissu qu'à la peau
    etoffe = np.linalg.norm(a - cb, axis=-1) < np.linalg.norm(a - ref, axis=-1)
    zh, zb = (haut | bassin) & ~pantalon & ~accessoire, (((bas | ((cls == 4) & tissu & ~bassin)) & (etoffe | pantalon) & ~nu) | ourlet | (pantalon & (cls == 1))) & ~accessoire & ~botte
    # une petite plage d'un masque perdue au milieu de l'autre vêtement (braguette prise pour un pan de veste, ceinture) lui revient
    def rendre(z, autre):
        lab, k = ndimage.label(z)
        if not k: return z, autre
        aire = np.bincount(lab.ravel(), minlength=k + 1)[1:]; autour = ndimage.mean(ndimage.uniform_filter(autre.astype(np.float32), int(31 * n / 2048) | 1), lab, np.arange(1, k + 1))
        perdu = np.concatenate([[False], (aire < 0.003 * n * n) & (autour > 0.25)])[lab]
        return z & ~perdu, autre | perdu
    zh, zb = rendre(zh, zb); zb, zh = rendre(zb, zh)
    for zone in (zh, zb):
        m = Image.fromarray((zone * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
        m = flou(np.asarray(m, dtype=np.float32) / 255, 1.2 * n / 1024) * (1 - peau)
        masques.append(m); lums.append(float((lin(a) @ np.array([0.2126, 0.7152, 0.0722]) * m).sum() / m.sum()))
    masques[1] = np.minimum(masques[1], 1 - masques[0])
    return out, masques, lums, ref

def cheveux(dossier, pre, n):
    """Cartes de cheveux (alpha) à n px ; la couleur déborde sous la découpe (pas de liseré sombre au filtrage)."""
    im = Image.open(os.path.join(dossier, f'{pre}_opacity_color.tga')).convert('RGBA').resize((n, n), Image.LANCZOS)
    a = np.asarray(im, dtype=np.float32); al = a[..., 3:] / 255
    # un alpha faible (sous la découpe) porte dans la source des couleurs sans rapport (aplats rouges) : compté comme vide
    al = np.where(al < 0.12, 0, al); c = a[..., :3] * al; w = al.copy()
    for r in (2, 6, 16):
        cb = np.dstack([flou(c[..., k] / 255, r) for k in range(3)]) * 255; wb = flou(w[..., 0], r)[..., None]
        m = (w < 0.02) & (wb > 0.004); c = np.where(m, cb, c); w = np.where(m, wb, w)
    # loin de toute mèche, la source garde des couleurs sans rapport sous un alpha nul : la couleur moyenne des cheveux les remplace
    # (les niveaux de réduction moyennent aussi ces pixels)
    moy = (a[..., :3] * al).sum((0, 1)) / max(float(al.sum()), 1.0)
    rgb = np.where(w > 0.004, c / np.maximum(w, 1e-4), moy)
    return np.clip(rgb, 0, 255) / 255, a[..., 3] / 255

def lum_cheveux(tete, masque, ch):
    """Luminance moyenne (linéaire) des cheveux : ceux peints sur le crâne (masque) et les mèches (alpha)."""
    L = lambda x: lin(x) @ np.array([0.2126, 0.7152, 0.0722]); s, w = float((L(tete) * masque).sum()), float(masque.sum())
    if ch is not None: s += float((L(ch[0]) * ch[1]).sum()); w += float(ch[1].sum())
    return s / max(w, 1.0)

def atlas(corps, tete, chev, fond):
    """corps n × n en haut ; tête n/2 × n/2 en bas à gauche ; cheveux en bas à droite. Entrées (h, w, canaux) en 0–1 à la taille du corps."""
    n = corps.shape[0]; h = n // 2; c = corps.shape[2]
    A = np.empty((n + h, n, c), dtype=np.float32); A[:] = fond; A[:n] = corps
    demi = lambda x: taille(x, h, h)
    A[n:, :h] = demi(tete)
    if chev is not None: A[n:, h:] = demi(chev)
    return A
def reduit(a, n):
    """Atlas ramené à n px de large (rapport 2:3 gardé)."""
    if a.shape[1] == n: return a
    return taille(a, n, n * 3 // 2)

ctxs = {}
def ktx(chemin, a, srgb):
    """a (h, w, 4) en 0–1 -> KTX2 ASTC 8×8 en base64 ; niveaux moyennés en lumière linéaire pour la couleur, jusqu'à 4 px."""
    if srgb not in ctxs: ctxs[srgb] = astc.ASTCContext(astc.ASTCConfig(astc.ASTCProfile.LDR_SRGB if srgb else astc.ASTCProfile.LDR, 8, 8, 1, QUALITE))
    f = a.astype(np.float32).copy(); niv = []
    if srgb: f[..., :3] = lin(f[..., :3])
    while True:
        g = f.copy()
        if srgb: g[..., :3] = np.where(g[..., :3] <= 0.0031308, g[..., :3] * 12.92, 1.055 * np.maximum(g[..., :3], 1e-9) ** (1 / 2.4) - 0.055)
        m = np.clip(np.rint(g * 255), 0, 255).astype(np.uint8)
        niv.append(ctxs[srgb].compress(astc.ASTCImage(astc.ASTCType.U8, m.shape[1], m.shape[0], 1, m.tobytes()), astc.ASTCSwizzle.from_str('RGBA')))
        h, w = f.shape[:2]
        if w <= 4 or h % 2 or w % 2: break
        f = f.reshape(h // 2, 2, w // 2, 2, 4).mean(axis=(1, 3))
    texpack.ktx2(chemin, texpack.VK_ASTC[8], 8, a.shape[1], a.shape[0], niv)
    brut = open(chemin, 'rb').read(); os.remove(chemin); txt = base64.b64encode(brut); open(chemin + '.txt', 'wb').write(txt)
    return {'octets': len(txt), 'gzip': len(gzip.compress(txt, 6)), 'gpu': sum(len(x) for x in niv), 'cote': [a.shape[1], a.shape[0]]}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('sources'); ap.add_argument('--sortie', default=os.path.join(RACINE, 'client', 'public', 'tex'))
    ap.add_argument('--blender', default=sys.executable); ap.add_argument('--couleur', type=int, default=1024); ap.add_argument('--normales', type=int, default=512)
    ap.add_argument('--controle'); ap.add_argument('--seuls')
    o = ap.parse_args(); os.makedirs(o.sortie, exist_ok=True)
    modeles = json.load(open(os.path.join(ICI, 'modeles.json'))); tmp = tempfile.mkdtemp(prefix='proches-')
    manifeste = {'version': VERSION, 'licence': 'Microsoft Rocketbox, MIT, Copyright (c) 2020 Microsoft', 'modeles': []}
    for f in os.listdir(o.sortie):
        if f.startswith('p') and f.split('-')[0][1:].isdigit() and not o.seuls: os.remove(os.path.join(o.sortie, f))   # anciennes versions
    for m in modeles:
        if o.seuls and m['nom'] not in o.seuls.split(','): continue
        d = os.path.join(o.sources, m['source']); npz = os.path.join(d, 'extrait.npz'); pre = m['pre']; ret = m.get('retouches', {})
        if not os.path.exists(npz): subprocess.run([o.blender, '-I', os.path.join(ICI, 'extrait.py'), '--', os.path.join(d, m['source'] + '.fbx'), npz], check=True, stdout=subprocess.DEVNULL)
        D = np.load(npz); N = 2048 if o.couleur >= 1024 else 1024
        # Ni jupe ni robe (B162 : au sol, une jupe s'ouvre en coque et montre son envers) : refus d'un modèle dont le vêtement relie
        # les deux jambes sous le tiers haut de la cuisse (sommets pesés sur les deux jambes ; 67 pour l'ancienne jupe, 0 à 4 pour un pantalon)
        jambe = np.array([1 if x in ('thigh_l', 'calf_l') else 2 if x in ('thigh_r', 'calf_r') else 0 for x in OS])[D['corps_bi']]
        hy, ky = D['joints'][OS.index('thigh_l')][1], D['joints'][OS.index('calf_l')][1]
        pont = int((((D['corps_bw'] * (jambe == 1)).sum(1) > 0.15) & ((D['corps_bw'] * (jambe == 2)).sum(1) > 0.15) & (D['corps_pos'][:, 1] < hy - 0.35 * (hy - ky))).sum())
        if pont > 20 and not m.get('jupe'): raise SystemExit(f'{m["nom"]} ({m["source"]}) : jupe ou robe ({pont} sommets relient les deux jambes), modèle refusé')
        C, (masque, masque_bas), (lum, lum_bas), ref = cartes(d, pre, ret, D, N)
        a_chev = 'cheveux_pos' in D and os.path.exists(os.path.join(d, f'{pre}_opacity_color.tga'))
        ch = cheveux(d, pre, N) if a_chev else None
        un = lambda x: x[..., None]
        coul = atlas(np.dstack([C['body'][0], np.ones((N, N))]), np.dstack([C['head'][0], np.ones((N, N))]), np.dstack([ch[0], un(ch[1])]) if ch else None, (0.3, 0.3, 0.3, 1))
        norm = atlas(np.dstack([C['body'][1], np.ones((N, N))]), np.dstack([C['head'][1], np.ones((N, N))]), None, (0.5, 0.5, 1, 1))
        orm = atlas(np.dstack([un(masque), un(C['body'][2]), un(C['body'][3]), un(masque_bas)]), np.dstack([un(C['chev']), un(C['head'][2]), un(C['head'][3]), np.zeros((N, N))]),
                    np.dstack([np.ones((N, N)), np.full((N, N), RUG_MECHES), np.zeros((N, N)), np.zeros((N, N))]) if ch else None, (0, 0.5, 0, 0))
        lum_chev = lum_cheveux(C['head'][0], C['chev'], ch)
        # une seule variante, celle d'origine : pas de masque de cheveux (h3 : la règle de peau manque son visage, le masque serait faux)
        if all(v[0] is None for v in m['cheveux']): orm[N:, :, 0] = 0
        ver = m.get('version', VERSION); base = os.path.join(o.sortie, f'{ver}-{m["nom"]}')
        fichiers = {'c': ktx(base + '-c.ktx2', reduit(coul, o.couleur), True), 'n': ktx(base + '-n.ktx2', reduit(norm, o.normales), False), 'r': ktx(base + '-r.ktx2', reduit(orm, o.normales), False)}
        if o.controle:
            os.makedirs(o.controle, exist_ok=True)
            Image.fromarray((reduit(coul, 512)[..., :3] * 255).astype(np.uint8)).save(os.path.join(o.controle, m['nom'] + '-c.jpg'), quality=85)
            # l'atlas de couleur tel qu'il est livré, en taille réelle : à ouvrir pour la règle « ni marque ni texte »
            Image.fromarray((reduit(coul, o.couleur)[..., :3] * 255).astype(np.uint8)).save(os.path.join(o.controle, m['nom'] + '-c-plein.jpg'), quality=92)
            Image.fromarray((reduit(orm, 512)[..., :3] * 255).astype(np.uint8)).save(os.path.join(o.controle, m['nom'] + '-r.png'))
            # couleur avec le haut en rouge, le bas en bleu, la peau en vert : ce que la teinte touche et ne touche pas
            c5, r5 = reduit(coul, 512)[..., :3], reduit(orm, 512)
            vu = c5 * 0.45 + 0.55 * np.dstack([r5[..., 0], r5[..., 2], r5[..., 3]])
            Image.fromarray((np.clip(vu, 0, 1) * 255).astype(np.uint8)).save(os.path.join(o.controle, m['nom'] + '-masques.jpg'), quality=88)
        # géométrie : parties réunies sur un seul jeu de sommets, UV ramenés dans l'atlas
        P = {k: [] for k in ('pos', 'nrm', 'uv', 'bi', 'bw')}; listes = []; n0 = 0
        for nom, (su, sv, ou, ov) in (('corps', (1, 2 / 3, 0, 0)), ('tete', (0.5, 1 / 3, 0, 2 / 3)), ('cheveux', (0.5, 1 / 3, 0.5, 2 / 3))):
            if f'{nom}_pos' not in D or (nom == 'cheveux' and not a_chev): continue
            uv = D[f'{nom}_uv']; hors = float(np.mean((uv < -0.001) | (uv > 1.001)))
            if hors > 0.002: print(f'  {m["nom"]} {nom} : {hors:.1%} des UV hors de [0, 1], repliés')
            uv = np.clip(np.where((uv < 0) | (uv > 1), uv % 1.0, uv), 0, 1) * (su, sv) + (ou, ov)
            nrm = D[f'{nom}_nrm']
            if nom == 'cheveux':
                # mèches (T100) : chaque carte avait sa normale, donc sa lumière et son liseré de ciel à elle, et la chevelure se lisait
                # en éclats ; la normale est tirée vers celle d'une boule autour de la tête, pour une masse éclairée d'un seul tenant
                r = D['cheveux_pos'] - (D['joints'][OS.index('head')] + np.array([0, CENTRE_TETE, 0])); r = r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-6)
                nrm = nrm * (1 - BOULE) + r * BOULE; nrm = (nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-6)).astype(np.float32)
            for k, v in (('pos', D[f'{nom}_pos']), ('nrm', nrm), ('uv', uv), ('bi', D[f'{nom}_bi']), ('bw', D[f'{nom}_bw'])): P[k].append(v)
            idx = D[f'{nom}_idx'].astype(np.uint32) + n0; n0 += len(uv)
            if nom == 'cheveux': listes.append({'coupe': True, 'idx': idx})
            elif listes: listes[0]['idx'] = np.concatenate([listes[0]['idx'], idx])
            else: listes.append({'coupe': False, 'idx': idx})
        b64 = lambda a, t: base64.b64encode(np.ascontiguousarray(a, dtype=t).tobytes()).decode()
        pos = np.concatenate(P['pos'])
        entree = {'joints': D['joints'].astype(float).round(5).tolist(), 'hauteur': round(float(pos[:, 1].max()), 4), 'niveaux': m.get('niveaux', [0.40, 0.20]), 'lum': round(lum, 4), 'lumBas': round(lum_bas, 4), 'lumChev': round(lum_chev, 4),
                  'peau': [round(float(x), 3) for x in ref], 'pos': b64(pos, np.float32), 'nrm': b64(np.concatenate(P['nrm']), np.float32),
                  'uv': b64(np.concatenate(P['uv']), np.float32), 'bi': b64(np.concatenate(P['bi']), np.uint8), 'bw': b64(np.concatenate(P['bw']), np.float32),
                  'listes': [{'coupe': l['coupe'], 'idx': b64(l['idx'], np.uint32)} for l in listes]}
        je = os.path.join(tmp, m['nom'] + '.json'); json.dump(entree, open(je, 'w'))
        r = subprocess.run(['node', os.path.join(ICI, 'geo.mjs'), je, base + '-geo.txt'], cwd=os.path.join(RACINE, 'client'), check=True, capture_output=True, text=True)
        geo = json.loads(r.stdout.strip().splitlines()[-1]); txt = open(base + '-geo.txt', 'rb').read()
        fichiers['geo'] = {'octets': len(txt), 'gzip': len(gzip.compress(txt, 6)), 'taille': geo['taille']}
        manifeste['modeles'].append({'nom': m['nom'], 'v': ver, 'joueurs': m['joueurs'], 'cheveux': m['cheveux'], 'triangles': geo['triangles'], 'sommets': geo['sommets'], 'fichiers': fichiers})
        tot = sum(f['octets'] for f in fichiers.values()); totz = sum(f['gzip'] for f in fichiers.values())
        print(f'{m["nom"]} ({m["source"]}) : {geo["sommets"]} sommets, triangles {geo["triangles"]}, {tot} octets ({totz} compressés en transit), GPU {sum(f.get("gpu", 0) for f in fichiers.values())}, luminance du haut {lum:.3f}, du bas {lum_bas:.3f}, des cheveux {lum_chev:.3f}')
    if o.seuls:
        # T303 : quelques modèles refaits ou ajoutés ; les autres gardent leurs fichiers et leur entrée du manifeste déjà livré
        anciens = [f for f in os.listdir(o.sortie) if f.endswith('-manifeste.txt') and f[0] == 'p']
        if len(anciens) != 1: raise SystemExit(f'--seuls : un manifeste attendu dans {o.sortie}, trouvé {anciens}')
        vieux = json.load(open(os.path.join(o.sortie, anciens[0]))); faits = {x['nom']: x for x in manifeste['modeles']}
        garde = {x['nom']: {'v': vieux['version'], **x} for x in vieux['modeles']}
        manifeste['modeles'] = [faits.get(m['nom']) or garde[m['nom']] for m in modeles if m['nom'] in faits or m['nom'] in garde]
        if anciens[0] != f'{VERSION}-manifeste.txt': os.remove(os.path.join(o.sortie, anciens[0]))
    if True:
        # 'v' : préfixe des fichiers du modèle (un modèle inchangé garde ses noms, donc la copie qu'un téléphone en a déjà)
        open(os.path.join(o.sortie, f'{VERSION}-manifeste.txt'), 'w').write(json.dumps(manifeste, separators=(',', ':')))
        F = [f for m in manifeste['modeles'] for f in m['fichiers'].values()]
        print(f'paquet {VERSION} : {len(F) + 1} fichiers, {sum(f["octets"] for f in F)} octets, {sum(f["gzip"] for f in F)} compressés en transit, {sum(f.get("gpu", 0) for f in F)} octets de textures sur le GPU')

if __name__ == '__main__': main()
