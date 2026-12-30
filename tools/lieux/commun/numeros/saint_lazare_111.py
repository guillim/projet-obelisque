"""111, rue Saint-Lazare (lieu `havre`, T971) : la brasserie Garnier, petit indépendant, sous son vrai nom.
Vu, regardé seulement, sur Panoramax : 18 mai 2018 (la seule date). Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Garnier (`garnier`)
  police : capitales bâton géométriques, fines et très espacées, gris clair, au milieu d'un bandeau sombre ; petites capitales gris foncé sur les lambrequins blancs
  couleurs : bandeau anthracite, stores à fines rayures brun prune et blanc, toile crème, piles crème, salle sombre aux lampes chaudes
  forme en gros : bandeau haut, deux niveaux de stores avancés et inclinés au bord festonné ; en bas à gauche la toile crème de l'angle, plus avancée
  enseigne sur la rue : « GARNIER » sur un court panneau blanc au milieu du store du bas, « SERVICE CONTINU - BRASSERIE » au lambrequin de la toile crème
  signes distinctifs : les rayures serrées sur deux niveaux, la carte affichée, la haie taillée dans son bac devant les vitres"""
from devantures_outils import Panneau, aplat, creux
from enseignes_rue import ecrire, large

LIEU = 'havre'
NOM = 'GARNIER'
SERVICE = 'SERVICE CONTINU - BRASSERIE'
FOND, CREME, BLANC, PRUNE = (40, 42, 46), (232, 224, 204), (218, 226, 230), (36, 34, 32)      # le brun prune de la photo, assombri : le soleil du jeu le tire au rose
GRIS, FONCE, NOIR, HAIE = (206, 204, 196), (58, 54, 54), (22, 18, 18), (46, 62, 36)
LN, HN = 3.4, 0.74                                                                  # le nom, sur toute la hauteur du bandeau
LS, HS = 2.9, 0.22                                                                  # le lambrequin de la toile crème
LC, HC = 2.4, 0.32                                                                  # le panneau blanc du store du bas
LR, PAS, HF = 10.3, 10.3 / 44, 0.16                                                 # les rayures (quarante-quatre paires) et leur feston
LV, VB, VH = 10.3, 0.3, 2.0                                                         # le fond de la salle, de `VB` à `VH`
PROF, LM = 0.6, 1.0                                                                 # sa distance à la glace ; la carte affichée, peinte au bout de la même plaque


def mot(texte, l, h, px, fond, c, cap, e, esp, zc=None):
    """`texte` au bâton, centré (ou à la hauteur `zc`), serré à la plaque sans changer sa hauteur de capitales `cap`."""
    from PIL import Image, ImageDraw
    p = Panneau(l, h, px, fond); hk = cap * p.k; n = large(texte, esp, e) + e; zc = h / 2 if zc is None else zc
    im = Image.new('L', (round(n * hk) + 4, p.im.size[1]), 0); ecrire(ImageDraw.Draw(im), e * hk / 2 + 2, (h - zc + cap / 2) * p.k, hk, texte, 255, e, esp)
    lw = min(im.width, round((l - 0.08) * p.k)); im = im.resize((lw, im.height), Image.LANCZOS); p.im.paste(c, ((p.im.width - lw) // 2, 0), im)
    return p.fini()


def rayures(h, px, feston=False):
    p = Panneau(LR, h, px, NOIR if feston else BLANC)
    for k in range(44):
        x = PAS * k
        if not feston: p.rect(x, 0, x + PAS * 0.55, h, PRUNE); continue
        for dessin, y1 in ((p.d.rectangle, h * 0.6), (p.d.ellipse, h)):               # le bord : une dent ronde par rayure
            y0 = 0 if dessin == p.d.rectangle else h * 0.2
            dessin([round(x * p.k) + 1, round(y0 * p.k), round((x + PAS) * p.k) - 1, round(y1 * p.k) - 1], fill=BLANC)
        p.rect(x, 0, x + PAS * 0.52, h * 0.65, PRUNE)
    return p.fini()


def vitrine():
    """Le fond de la salle : sombre, lampes chaudes, tables ; au bout, à part, la carte dans son cadre (elle est contre la glace, pas au fond)."""
    p = Panneau(LV + LM, VH - VB, 8, (30, 23, 22)); R = lambda x0, z0, x1, z1, c: p.rect(x0, VH - z1, x1, VH - z0, c)
    for k in range(5): x = 0.6 + 2.1 * k; R(x, 0.95, x + 0.75, 1.55, (74, 50, 32) if k % 3 else (96, 66, 38))   # le fond de salle éclairé
    for k in range(6): x = 0.6 + 1.7 * k; R(x, 0.85, x + 0.5, 0.93, (150, 122, 92)); R(x + 0.2, 0.5, x + 0.28, 0.85, (70, 52, 40)); R(x + 0.55, 0.6, x + 0.66, 1.2, (12, 10, 10))
    for k in range(5): x = 0.9 + 2.15 * k; R(x - 0.14, 1.42, x + 0.14, 1.68, (176, 120, 56)); R(x - 0.07, 1.47, x + 0.07, 1.63, (255, 224, 150))
    R(LV, VB, LV + LM, VH, (16, 14, 14)); R(LV + 0.13, 0.55, LV + 0.87, 1.75, (238, 236, 228))
    for z in (1.45, 1.2, 0.95): R(LV + 0.25, z, LV + 0.75, z + 0.08, (110, 104, 98))
    return p.fini()


def images():
    teinte = Panneau(0.1, 0.1, 40, CREME).fini()                                     # quatre texels de côté : la feuille est pleine
    return {'111-nom': mot(NOM, LN, HN, 32, FOND, GRIS, 0.28, 0.11, 0.55, 0.47), '111-service': mot(SERVICE, LS, HS, 32, CREME, FONCE, 0.13, 0.15, 0.3),
            '111-cartouche': mot(NOM, LC, HC, 30, BLANC, (44, 40, 40), 0.23, 0.23, 0.35), '111-raies': rayures(0.36, 20), '111-feston': rayures(HF, 24, True),
            '111-salle': vitrine(), '111-creme': teinte}


def pente(F, a, b, d0, z0, d1, z1, nom, u=(0, 1)):
    """Un pan de store, de (`d0`, `z0`) au mur à (`d1`, `z1`) devant."""
    u0, u1, v0, v1 = F.R.uv(nom, *u, *((0, 1) if nom == '111-raies' else (0.3, 0.7)))
    F.E._verser(F.E.rasant, [F.q(a, d1, z1), F.q(b, d1, z1), F.q(b, d0, z0), F.q(a, d0, z0)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def joue_store(F, s, g, z0, d, z1, h, c):
    F.E.rel([F.q(s, 0.08, z0), F.q(s, d, z1), F.q(s, d, z1 - h)], (F.t[0] * g, F.t[1] * g, 0), c)


def facade(F, s0, s1, H):
    """Bandeau anthracite, deux niveaux de stores festonnés, toile crème de l'angle, vitrine allumée, haie."""
    L = s1 - s0; X = lambda m: s0 + m * L / 11.0
    zb0 = H - 0.74                                                                   # le bas du bandeau
    a, b = X(0.35), X(10.65); m = (a + b) / 2
    for x, y in ((0.0, 0.35), (10.65, 11.0)): aplat(F, X(x), X(y), 0.0, H, 0.1, '111-creme')
    # le bandeau : la plaque du nom au milieu, son bord étiré de part et d'autre (une seule teinte, sans cartouche)
    for x, y in ((a, m - LN / 2), (m + LN / 2, b)): F.mur(x, y, zb0, H, 0.06, '111-nom', (0.0, 0.04))
    F.mur(m - LN / 2, m + LN / 2, zb0, H, 0.06, '111-nom')
    # la salle, à 60 cm de la glace : son fond peint, son sol, ses joues, trois tables entre les deux ; montants et carte contre la glace
    creux(F, a, b, VB, VH, PROF, NOIR, NOIR); F.mur(a, b, VB, VH, 0.01 - PROF, '111-salle', (0.0, LV / (LV + LM))); F.plat(a, b, -PROF, 0.0, VB, (70, 52, 40))
    F.pan(a, b, VH, zb0, -0.06, NOIR); F.pan(a, b, 0.0, VB, 0.02, NOIR); F.verre(a, b, VB, VH, 0.0, False)
    for k in (1.0, 4.5, 6.6): F.bloc(X(k), X(k + 0.8), -0.42, -0.16, 0.92, 0.98, (214, 196, 166), 'fh'); F.pan(X(k + 0.34), X(k + 0.46), VB, 0.92, -0.3, (24, 20, 20))
    for k in range(1, 6): F.pan(a + (b - a) / 6 * k - 0.05, a + (b - a) / 6 * k + 0.05, VB, VH, 0.02, NOIR)
    F.mur(X(7.65), X(8.4), 0.75, 1.55, 0.02, '111-salle', (LV / (LV + LM) + 0.005, 0.995))
    # le store du haut
    zh, d1 = zb0 - 0.31, 0.65
    pente(F, a, b, 0.08, zb0 + 0.04, d1, zh, '111-raies'); F.mur(a, b, zh - HF, zh, d1, '111-feston')
    for s, g in ((a, -1), (b, 1)): joue_store(F, s, g, zb0 + 0.04, d1, zh, 0.02, PRUNE)
    # en bas : le store rayé sur toute la largeur utile, le panneau blanc en son milieu
    c = X(3.7); zt, z2, h, e = zb0 - 0.47, zb0 - 0.85, 0.3, 0.95                                     # pas plus : la caméra longe le mur à 1 m, 2,4 m de haut, et le store cachait le joueur (t425)
    pente(F, c, b, 0.08, zt, e, z2, '111-raies', (0.34, 1.0)); F.mur(c, b, z2 - h + HF, z2, e, '111-raies', (0.34, 1.0)); F.mur(c, b, z2 - h, z2 - h + HF, e, '111-feston', (0.34, 1.0))
    F.mur(m - LC / 2, m + LC / 2, z2 - HC + 0.01, z2 + 0.01, e + 0.012, '111-cartouche')
    joue_store(F, b, 1, zt, e, z2, h, CREME)
    # à gauche, la toile crème de l'angle, plus avancée
    d = 1.15
    pente(F, a, c, 0.08, zt, d, z2, '111-creme', (0.3, 0.7))
    for x in (a, c - 0.23): F.mur(x, x + 0.23, z2 - h, z2, d, '111-feston', (0, PAS / LR))
    aplat(F, a + 0.23, c - 0.23, z2 - h, z2, d, '111-creme'); x0 = (a + c - LS) / 2; F.mur(x0, x0 + LS, z2 - h + 0.04, z2 - h + 0.04 + HS, d + 0.012, '111-service')
    for s, g in ((a, -1), (c, 1)): joue_store(F, s, g, zt, d, z2, h, CREME)
    F.E.couverts.append([F.q(*v, 0)[:2] for v in ((a, 0), (a, d), (c, d), (c, e), (b, e), (b, 0))])
    # la haie taillée dans son bac
    F.pan(a, b, 0.0, 0.34, 0.38, NOIR); F.pan(a, b, 0.34, 0.72, 0.36, HAIE); F.plat(a, b, 0.0, 0.36, 0.72, HAIE)


LIGNES = {'garnier': dict(place=[[-39.5, 133.2], 11], metier='brasserie', rang='T')}
FACADES = {'garnier': facade}
LOIN = {'garnier': ()}
