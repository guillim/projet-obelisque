#!/usr/bin/env python3
"""Corps des foules (T78) : les 200 personnes d'ambiance et les 150 spectateurs du concert prennent la silhouette, les proportions,
les cheveux, la peau et les vêtements des modèles du paquet des personnes proches (Microsoft Rocketbox, licence MIT,
proches/LICENCE-Rocketbox-MIT.md). On repart des fichiers livrés du paquet (client/public/tex/p<V>-<nom>-geo.txt et ses atlas),
donc ni Blender ni les fichiers d'origine ne sont nécessaires ici : ce script décode la géométrie et les atlas, relève par
triangle la couleur et la classe (haut, bas, cheveux, peau, reste), transmet les UV des atlas (T96), puis foule.mjs simplifie et écrit client/src/crowd-data.ts.

Usage (depuis la racine du dépôt ; pip install astc-encoder-py numpy ; npm ci dans client/) :
  python3 tools/humans/foule.py [--version p1]
"""
import sys, os, json, base64, zlib, struct, subprocess, tempfile, argparse
import numpy as np
import astc_encoder as astc
from scipy.spatial import ConvexHull
from scipy.ndimage import uniform_filter

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(os.path.dirname(ICI))
# Quatre silhouettes (autant de maillages instanciés par niveau qu'avant, donc autant d'appels de dessin) : deux hommes, deux femmes ;
# repli : profil d'aujourd'hui que prend une personne tirée de la foule quand le paquet manque (même sexe, peau et cheveux proches)
FOULE = [('h1', 0), ('f1', 6), ('h3', 5), ('f2', 9)]
# Coiffure toute en mèches découpées (afro) : sans transparence dans la foule, les mèches simplifiées donnaient des éclats ; on les
# remplace par l'enveloppe convexe de leurs sommets opaques du dessus et de l'arrière du crâne, un volume fermé simplifié avec la tête.
# T97 : le carré de f2, tout en mèches lui aussi, prend la même coque (ses 14 triangles de mèches ne donnaient ni son volume ni sa nuque)
COQUE = ['h3', 'f2']
TETE = 5   # rang de l'os de la tête
AUTRE, HAUT, BAS, CHEVEUX, PEAU = 0, 1, 2, 3, 4

def lin(a): return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)

def atlas(chemin, srgb):
    """Fichier KTX2 ASTC 8×8 en base64 -> niveau 0 décodé, (h, w, 4) en 0–1."""
    k = base64.b64decode(open(chemin, 'rb').read())
    w, h = struct.unpack_from('<II', k, 20); debut, taille = struct.unpack_from('<QQ', k, 80)
    ctx = astc.ASTCContext(astc.ASTCConfig(astc.ASTCProfile.LDR_SRGB if srgb else astc.ASTCProfile.LDR, 8, 8, 1, 60))
    im = astc.ASTCImage(astc.ASTCType.U8, w, h, 1)
    ctx.decompress(k[debut:debut + taille], im, astc.ASTCSwizzle.from_str('RGBA'))
    return np.frombuffer(im.data, dtype=np.uint8).reshape(h, w, 4).astype(np.float32) / 255

def geo(chemin):
    """Géométrie livrée (format de proches/geo.mjs, lu aussi par client/src/personnages/proches.ts)."""
    b = zlib.decompress(base64.b64decode(open(chemin, 'rb').read()), -15); nj = struct.unpack_from('<I', b, 0)[0]
    t = json.loads(b[4:4 + nj]); o = 4 + nj; nV = t['sommets']
    def prendre(dt, n):
        nonlocal o
        o += (4 - o % 4) % 4; a = np.frombuffer(b, dtype=dt, count=n, offset=o); o += a.nbytes; return a
    qp = prendre('<u2', nV * 3).reshape(nV, 3); qu = prendre('<u2', nV * 2).reshape(nV, 2); prendre('i1', nV * 4)
    qb = prendre('u1', nV * 4).reshape(nV, 4); qw = prendre('u1', nV * 4).reshape(nV, 4)
    pos = np.array(t['p0']) + qp * np.array(t['ps']); uv = qu / 65535
    listes = [(l['coupe'], [prendre('<u2', n).astype(np.uint32) for n in l['n']][0].reshape(-1, 3)) for l in t['listes']]
    return t, pos.astype(np.float32), uv, qb, (qw / 255).astype(np.float32), listes

def lire(im, uv):
    h, w = im.shape[:2]
    return im[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]

def plus_grand_rect(M, aspect):
    """Plus grand rectangle plein d'un masque (méthode de l'histogramme), côtés d'au moins 24, rogné à l'aspect donné : (aire, x, y, l, h)."""
    h, w = M.shape; haut = np.zeros(w, int); best = (0, 0, 0, 0, 0)
    for y in range(h):
        haut = np.where(M[y], haut + 1, 0); pile = []
        for x in range(w + 1):
            c = haut[x] if x < w else 0; x0 = x
            while pile and pile[-1][1] >= c:
                x0, hh = pile.pop(); l = x - x0; l2, h2 = min(l, int(aspect * hh)), min(hh, int(aspect * l))
                if min(l2, h2) >= 24 and l2 * h2 > best[0]: best = (l2 * h2, x0 + (l - l2) // 2, y - hh + 1 + (hh - h2) // 2, l2, h2)
            pile.append((x0, c))
    return best

def zone_cheveux(nom, C, R, uv, listes):
    """T97, modèles à coque : rectangle de l'atlas qui ne contient que des cheveux, que foule.mjs enroule autour de la tête (coque et
    triangles de classe cheveux du crâne). D'abord dans le quart des mèches (texels opaques : une frange
    large, mèches côte à côte) ; s'il n'y a pas de mèches ou seulement des rubans étroits (afro), dans les cheveux peints sur le
    crâne : texels couverts par la tête, du masque des cheveux ou, sans masque (h3), de la couleur des mèches. Rend [u0, v0, du, dv]
    et l'axe de l'atlas qui fait le tour de la tête (celui qui traverse les mèches)."""
    H, W = C.shape[:2]; y0 = H * 2 // 3; lum = (lin(C[..., :3]) * [0.2126, 0.7152, 0.0722]).sum(axis=2); a = l = h = 0
    meches = (C[y0:, W // 2:, 3] > 0.9) & any(coupe and len(idx) for coupe, idx in listes); ou = 'mèches'
    if meches.any(): a, x, y, l, h = plus_grand_rect(meches, 99); x += W // 2; cible = float(lum[y0:, W // 2:][meches].mean())
    if max(l, h) < 96:
        # couverture de l'atlas par les triangles opaques de la tête (premier niveau)
        couv = np.zeros((H, W), bool); masque = np.repeat(np.repeat(R[..., 0] > 0.5, 2, axis=0), 2, axis=1)[y0:, :W // 2]
        for coupe, idx in listes:
            if coupe: continue
            for t in idx:
                P = uv[t] * [W, H]
                if P[:, 1].min() < y0: continue
                xa, xb, ya, yb = int(P[:, 0].min()), int(np.ceil(P[:, 0].max())), int(P[:, 1].min()), int(np.ceil(P[:, 1].max()))
                gx, gy = np.meshgrid(np.arange(xa, xb + 1) + 0.5, np.arange(ya, yb + 1) + 0.5); d = (P[1, 1] - P[2, 1]) * (P[0, 0] - P[2, 0]) + (P[2, 0] - P[1, 0]) * (P[0, 1] - P[2, 1])
                if abs(d) < 1e-9: continue
                b0 = ((P[1, 1] - P[2, 1]) * (gx - P[2, 0]) + (P[2, 0] - P[1, 0]) * (gy - P[2, 1])) / d; b1 = ((P[2, 1] - P[0, 1]) * (gx - P[2, 0]) + (P[0, 0] - P[2, 0]) * (gy - P[2, 1])) / d
                couv[ya:yb + 1, xa:xb + 1][:H - ya, :W - xa] |= ((b0 >= 0) & (b1 >= 0) & (b0 + b1 <= 1))[:H - ya, :W - xa]
        if masque.sum() > 1000: peint = couv[y0:, :W // 2] & masque
        else:
            moy = C[y0:, W // 2:, :3][meches].mean(axis=0); lisse = np.stack([uniform_filter(C[..., k], 9) for k in range(3)], axis=2)
            peint = couv[y0:, :W // 2] & (np.abs(lisse[y0:, :W // 2] - moy).max(axis=2) < 0.07)
        a, x, y, l, h = plus_grand_rect(peint, 2.5); ou = 'cheveux peints'
        if not meches.any(): cible = float(lum[y0:, :W // 2][peint].mean())
    if not a: raise SystemExit(f'foule : aucune zone de cheveux purs dans l’atlas de {nom}')
    y += y0; r = lum[y:y + h, x:x + l]; gx, gy = np.abs(np.diff(r, axis=1)).mean(), np.abs(np.diff(r, axis=0)).mean()
    axe = 0 if gx > 1.3 * gy else 1 if gy > 1.3 * gx else (0 if l >= h else 1)
    # marge de 4 texels : les niveaux réduits de l'atlas ne débordent pas sur les voisins
    x, y, l, h = x + 4, y + 4, l - 8, h - 8
    # le long des mèches, on ne garde que les lignes dont la luminance est celle des mèches en moyenne (0,8 à 1,35 fois) : la racine
    # d'une frange est presque noire, et enroulée sur le crâne elle noircissait tout le dessus de la tête (premier essai)
    lignes = lum[y:y + h, x:x + l].mean(axis=1 if axe == 0 else 0); bon = (lignes > 0.8 * cible) & (lignes < 1.35 * cible); deb, n, q = 0, 0, 0
    for i, b in enumerate(list(bon) + [False]):
        if b: q += 1
        else:
            if q > n: deb, n = i - q, q
            q = 0
    if n >= 6: x, y, l, h = (x, y + deb, l, n) if axe == 0 else (x + deb, y, n, h)
    print('  ', nom, 'zone de cheveux purs (' + ou + ') :', tuple(int(q) for q in (x, y, l, h)), 'axe du tour de tête', 'u' if axe == 0 else 'v', 'luminance', round(float(lum[y:y + h, x:x + l].mean()), 4), 'pour', round(cible, 4), 'en moyenne,', 'pentes', round(float(gx), 5), round(float(gy), 5))
    return {'rect': [x / W, y / H, l / W, h / H], 'axe': axe}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--version', default='p1'); o = ap.parse_args()
    tex = os.path.join(RACINE, 'client', 'public', 'tex'); modeles = json.load(open(os.path.join(ICI, 'proches', 'modeles.json')))
    sortie = []
    for nom, repli in FOULE:
        rang = [m['nom'] for m in modeles].index(nom); base = os.path.join(tex, f'{o.version}-{nom}')
        t, pos, uv, bi, bw, listes = geo(base + '-geo.txt'); C = atlas(base + '-c.ktx2.txt', True); R = atlas(base + '-r.ktx2.txt', False)
        tri, cls, rgb, carte, atex = [], [], [], [], []
        for coupe, idx in listes:
            # quatre points par triangle : le centre et un point vers chaque sommet (les UV sont continus dans un triangle)
            pts = [uv[idx].mean(axis=1)] + [0.6 * uv[idx[:, k]] + 0.2 * uv[idx[:, (k + 1) % 3]] + 0.2 * uv[idx[:, (k + 2) % 3]] for k in range(3)]
            c = np.mean([lire(C, p) for p in pts], axis=0); r = np.mean([lire(R, p) for p in pts], axis=0); tete = pts[0][:, 1] >= 2 / 3
            if coupe and nom in COQUE:
                a = lire(C, uv)[:, 3]; hj = np.array(t['joints'][TETE]); v = np.unique(idx[(c[:, 3] > 0.3)].ravel()); v = v[a[v] > 0.3]
                v = v[(pos[v, 1] > hj[1] + 0.10) | (pos[v, 0] < hj[0] - 0.02)]; H = ConvexHull(pos[v]); f = H.simplices.copy()
                # faces tournées vers l'extérieur (équations de l'enveloppe : normale sortante)
                n = np.cross(H.points[f[:, 1]] - H.points[f[:, 0]], H.points[f[:, 2]] - H.points[f[:, 0]]); f[(n * H.equations[:, :3]).sum(axis=1) < 0] = f[(n * H.equations[:, :3]).sum(axis=1) < 0][:, ::-1]
                n0 = len(pos); pos = np.concatenate([pos, pos[v]]); bi = np.concatenate([bi, np.tile(np.array([[TETE, 0, 0, 0]], dtype=bi.dtype), (len(v), 1))]); bw = np.concatenate([bw, np.tile(np.array([[1, 0, 0, 0]], dtype=bw.dtype), (len(v), 1))]); uv = np.concatenate([uv, np.zeros((len(v), 2))])
                op = c[:, 3] > 0.45; teinte = lin(c[op, :3]).mean(axis=0)
                tri.append((f + n0).astype(np.uint32)); cls.append(np.full(len(f), CHEVEUX, dtype=np.int8)); rgb.append(np.tile(teinte, (len(f), 1))); carte.append(np.zeros(len(f), dtype=int)); atex.append(np.zeros(len(f), dtype=int))
                print('  ', nom, 'coque de cheveux :', len(v), 'sommets,', len(f), 'faces'); continue
            if coupe: k = np.where(c[:, 3] > 0.45, CHEVEUX, -1)
            else: k = np.where(tete, np.where(r[:, 0] > 0.5, CHEVEUX, np.where(r[:, 2] > 0.5, PEAU, AUTRE)), np.where(r[:, 0] > 0.5, HAUT, np.where(r[:, 3] > 0.5, BAS, np.where(r[:, 2] > 0.5, PEAU, AUTRE))))
            tri.append(idx); cls.append(k.astype(np.int8)); rgb.append(lin(c[:, :3])); carte.append(np.full(len(idx), 1 if coupe else 0)); atex.append(np.full(len(idx), 0 if coupe else 1))
        tri, cls, rgb, carte, atex = np.concatenate(tri), np.concatenate(cls), np.concatenate(rgb), np.concatenate(carte), np.concatenate(atex)
        b64 = lambda a, dt: base64.b64encode(np.ascontiguousarray(a, dtype=dt).tobytes()).decode()
        sortie.append({'nom': nom, 'rang': rang, 'repli': repli, 'joints': t['joints'], 'hauteur': t['hauteur'], 'lum': [t['lum'], t['lumBas'], t['lumChev']], 'peau': t['peau'],
                       'variantes': modeles[rang]['cheveux'], 'cheveux': zone_cheveux(nom, C, R, uv, listes) if nom in COQUE else None, 'pos': b64(pos, '<f4'), 'bi': b64(bi, 'u1'), 'bw': b64(bw, '<f4'), 'tri': b64(tri, '<u4'), 'cls': b64(cls, 'i1'), 'carte': b64(carte, 'u1'), 'rgb': b64(rgb, '<f4'), 'uv': b64(uv, '<f4'), 'tex': b64(atex, 'u1')})
        print(nom, 'sommets', len(pos), 'triangles', len(tri), 'par classe [reste, haut, bas, cheveux, peau]', [int((cls == k).sum()) for k in range(5)], 'mèches écartées', int((cls < 0).sum()))
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f: json.dump(sortie, f)
    try: subprocess.run(['node', os.path.join(ICI, 'foule.mjs'), f.name] + sys.argv[1:], check=True, cwd=os.path.join(RACINE, 'client'))
    finally: os.remove(f.name)

if __name__ == '__main__': main()
