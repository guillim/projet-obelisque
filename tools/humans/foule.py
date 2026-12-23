#!/usr/bin/env python3
"""Corps des foules (T78) : les 200 personnes d'ambiance et les 150 spectateurs du concert prennent la silhouette, les proportions,
les cheveux, la peau et les vêtements des modèles du paquet des personnes proches (Microsoft Rocketbox, licence MIT,
proches/LICENCE-Rocketbox-MIT.md). On repart des fichiers livrés du paquet (client/public/tex/p<V>-<nom>-geo.txt et ses atlas),
donc ni Blender ni les fichiers d'origine ne sont nécessaires ici : ce script décode la géométrie et les atlas, relève par
triangle la couleur et la classe (haut, bas, cheveux, peau, reste), transmet les UV des atlas (T91), puis foule.mjs simplifie et écrit client/src/crowd-data.ts.

Usage (depuis la racine du dépôt ; pip install astc-encoder-py numpy ; npm ci dans client/) :
  python3 tools/humans/foule.py [--version p1]
"""
import sys, os, json, base64, zlib, struct, subprocess, tempfile, argparse
import numpy as np
import astc_encoder as astc
from scipy.spatial import ConvexHull

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(os.path.dirname(ICI))
# Quatre silhouettes (autant de maillages instanciés par niveau qu'avant, donc autant d'appels de dessin) : deux hommes, deux femmes ;
# repli : profil d'aujourd'hui que prend une personne tirée de la foule quand le paquet manque (même sexe, peau et cheveux proches)
FOULE = [('h1', 0), ('f1', 6), ('h3', 5), ('f2', 9)]
# Coiffure toute en mèches découpées (afro) : sans transparence dans la foule, les mèches simplifiées donnaient des éclats ; on les
# remplace par l'enveloppe convexe de leurs sommets opaques du dessus et de l'arrière du crâne, un volume fermé simplifié avec la tête
COQUE = ['h3']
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

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--version', default='p1'); o = ap.parse_args()
    tex = os.path.join(RACINE, 'client', 'public', 'tex'); modeles = json.load(open(os.path.join(ICI, 'proches', 'modeles.json')))
    sortie, masques = [], {}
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
        # masque des cheveux de l'atlas (R du masque, tiers de la tête) : foule.mjs laisse en couleur par sommet un triangle de classe
        # cheveux qui lirait ailleurs (le cuir chevelu, peint en peau sous les mèches du personnage complet), et le test vitest le relit
        chev = R[:, :, 0] > 0.5; chev[:(chev.shape[0] * 2 + 2) // 3] = False
        masques[nom] = {'w': chev.shape[1], 'h': chev.shape[0], 'b': base64.b64encode(zlib.compress(np.packbits(chev).tobytes(), 9, wbits=-15)).decode()}
        b64 = lambda a, dt: base64.b64encode(np.ascontiguousarray(a, dtype=dt).tobytes()).decode()
        sortie.append({'nom': nom, 'rang': rang, 'repli': repli, 'joints': t['joints'], 'hauteur': t['hauteur'], 'lum': [t['lum'], t['lumBas'], t['lumChev']], 'peau': t['peau'],
                       'variantes': modeles[rang]['cheveux'], 'pos': b64(pos, '<f4'), 'bi': b64(bi, 'u1'), 'bw': b64(bw, '<f4'), 'tri': b64(tri, '<u4'), 'cls': b64(cls, 'i1'), 'carte': b64(carte, 'u1'), 'rgb': b64(rgb, '<f4'), 'uv': b64(uv, '<f4'), 'tex': b64(atex, 'u1'), 'chev': b64(chev, 'u1'), 'chevW': chev.shape[1], 'chevH': chev.shape[0]})
        print(nom, 'sommets', len(pos), 'triangles', len(tri), 'par classe [reste, haut, bas, cheveux, peau]', [int((cls == k).sum()) for k in range(5)], 'mèches écartées', int((cls < 0).sum()))
    with open(os.path.join(RACINE, 'client', 'test', 'foule-cheveux.json'), 'w') as f: json.dump(masques, f, indent=0); f.write('\n')
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f: json.dump(sortie, f)
    try: subprocess.run(['node', os.path.join(ICI, 'foule.mjs'), f.name] + sys.argv[1:], check=True, cwd=os.path.join(RACINE, 'client'))
    finally: os.remove(f.name)

if __name__ == '__main__': main()
