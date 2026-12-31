"""Façade récente (T651, B949) : immeuble de bureaux vitré à trame de métal. Tout est en volume sur le relief du mobilier (`vcFlat`) :
ni texture, ni matière, ni appel de plus. De bas en haut : hall vitré en retrait entre des piles, auvent sur l'entrée, bandeau ; par
étage une allège en panneaux de métal, une glace par trame (chacune sa clarté et sa part de ciel, quelques stores baissés), un bandeau
en saillie ; des lames verticales à chaque trame ; acrotère, terrasse et attique vitré en retrait.
Clefs de la fiche : `style.recents` [[x, y]] (un point dans l'emprise de chaque immeuble, repère du dessin) et `style.recente`
{trame, etage, rdc, verre, metal, panneau, bande, attique, stores, piece, reflet} (mètres, teintes sRVB, part des stores ; `piece` :
une pièce sobre derrière chaque glace du rez-de-chaussée, `vitre_sobre.py` ; `reflet` (B961) : les glaces d'étage reflètent ensemble la
rue d'en face et le ciel au-dessus de ses toits, `reflets`)."""
import numpy as np

import vitre_sobre as VS

DEFAUT = {'trame': 1.35, 'etage': 3.3, 'rdc': 4.5, 'verre': (118, 132, 148), 'metal': (46, 48, 52), 'panneau': (104, 108, 112), 'bande': (190, 186, 176), 'attique': 3.0, 'stores': 0.14}
CIEL, STORE, HALL, TERRASSE = (150, 174, 204), (206, 202, 192), (128, 116, 96), (150, 150, 146)
PIERRE_VUE, TOIT_VU, BAIE_VUE = (150, 138, 118), (92, 98, 108), (62, 66, 74)       # B961 : la rue d'en face dans la glace
FAITE = 8.2                                                                     # hauteur, sur la glace, où s'arrêtent les toits d'en face vus du trottoir


def reflets(F, rect, a, b, za, zb, pr, h, r):
    """Une glace d'étage (B961) : la pierre d'en face et ses fenêtres sous `FAITE`, un toit, puis le ciel, plus clair vers le bas. Les maisons
    d'en face ne dépendent que de l'abscisse : le reflet se suit d'une glace à l'autre, chacune à peine décalée (`r`)."""
    mele = lambda c, d, k: tuple(int(u + (v - u) * k) for u, v in zip(c, d)); s = (a + b) / 2; k = 0.95 + 0.1 * r
    def fondu(z0, z1, c0, c1, av):
        n0 = F.n(); rect(a, b, z0, z1, av, (200, 200, 200), k); C, N = F.a['color'], F.n() - n0; l0, l1 = ([(v / 200) ** 2.2 for v in c] for c in (c0, c1))
        for j in range(N): C[(n0 + j) * 3:(n0 + j) * 3 + 3] = [v * w for v, w in zip(C[(n0 + j) * 3:(n0 + j) * 3 + 3], l0 if F.a['position'][(n0 + j) * 3 + 1] < (z0 + z1) / 2 else l1)]
    ciel = lambda z: mele((176, 192, 208), (92, 122, 164), max(0.0, min(1.0, (z - FAITE) / max(4.0, h - FAITE))))
    maison = int(s // 6.1); toit = FAITE + (0.0, 0.9, -0.7, 0.4, -0.2)[maison % 5] + 0.12 * (r - 0.5)
    if za >= toit: fondu(za, zb, ciel(za), ciel(zb), pr); return
    fondu(za, min(zb, toit), mele(PIERRE_VUE, BAIE_VUE, 0.42), mele(PIERRE_VUE, BAIE_VUE, 0.22), pr)
    c = (s % 2.3) - 1.15; g = max(a, s - c - 0.3); d = min(b, s - c + 0.3)
    if d - g > 0.12: rect(g, d, za + 0.1, min(zb, toit - 0.9), pr + 0.008, BAIE_VUE, k)
    if zb > toit: fondu(toit, zb, ciel(toit), ciel(zb), pr)
    if zb > toit - 0.7: rect(a, b, max(za, toit - 0.7), min(zb, toit), pr + 0.012, TOIT_VU, k)


def dessiner(F, p, N, T, sa, sb, h, toit, graine, spec=None, pignons=(False, False)):
    """`F` : relief (`plan`) ; `p(s, avancée, z)` : point du front ; `N`, `T` : normale et tangente ; de `sa` à `sb`, corniche à `h`,
    profondeur `toit`. Rend le nombre de trames."""
    q = dict(DEFAUT, **(spec or {})); r = np.random.RandomState(graine); G, D = T, (-T[0], -T[1], 0); l = sb - sa
    nb = max(1, round(l / q['trame'])); w = l / nb; rdc = min(q['rdc'], h - 3.0); ne = max(1, round((h - rdc - 0.5) / q['etage'])); e = (h - rdc - 0.5) / ne
    verre, metal, panneau, bande = (tuple(q[k]) for k in ('verre', 'metal', 'panneau', 'bande'))
    ton = lambda c, k: tuple(max(0, min(255, int(v * k))) for v in c); mele = lambda c, d, k: tuple(int(a + (b - a) * k) for a, b in zip(c, d))
    rect = lambda a, b, z0, z1, pr, c, k=1.0: F.plan([p(a, pr, z0), p(b, pr, z0), p(b, pr, z1), p(a, pr, z1)], c, N, k)
    def saillie(a, b, z0, z1, pr, c, joues=False):
        rect(a, b, z0, z1, pr, c); F.plan([p(a, 0, z0), p(b, 0, z0), p(b, pr, z0), p(a, pr, z0)], c, (0, 0, -1), 0.7); F.plan([p(a, 0, z1), p(b, 0, z1), p(b, pr, z1), p(a, pr, z1)], c, (0, 0, 1))
        for s, v, k in ((a, D, 1.0), (b, G, 0.72)) if joues else (): F.plan([p(s, 0, z0), p(s, pr, z0), p(s, pr, z1), p(s, 0, z1)], c, v, k)
    def lame(s, z0, z1, ep, pr, c, fond=0.0):
        rect(s - ep / 2, s + ep / 2, z0, z1, pr, c)
        for x, v, k in ((s - ep / 2, D, 1.0), (s + ep / 2, G, 0.72)): F.plan([p(x, fond, z0), p(x, pr, z0), p(x, pr, z1), p(x, fond, z1)], c, v, k)
    # --- rez-de-chaussée : hall vitré 30 cm en retrait, une pile toutes les deux trames, l'entrée au milieu sous son auvent
    haut = rdc - 0.6; nh = max(1, nb // 2); wh = l / nh; entree = nh // 2; gr = np.random.RandomState(graine + 5003)
    rect(sa, sb, 0.0, 0.3, 0.02, ton(metal, 0.9))
    for j in range(nh):
        a, b = sa + j * wh, sa + (j + 1) * wh
        if q.get('piece') and j != entree: VS.piece(rect, a, b, 0.3, haut, -0.3, ton(metal, 0.8), gr, 1); continue
        rect(a, b, 0.3, haut, -0.3, HALL if j == entree else ton(verre, 0.42 + 0.16 * r.rand()), 0.8 if j == entree else 1.0); rect(a, b, 2.5, 2.57, -0.27, ton(metal, 1.5))
        if j == entree: [lame(s, 0.3, 2.5, 0.06, -0.24, ton(metal, 1.5), -0.3) for s in ((a + b) / 2 - 0.9, (a + b) / 2, (a + b) / 2 + 0.9)]; saillie(a + 0.2, b - 0.2, 3.0, 3.14, 1.2, metal, True)
    for j in range(nh + 1): lame(min(sb - 0.21, max(sa + 0.21, sa + j * wh)), 0.3, haut, 0.42, 0.0, bande, -0.3)
    saillie(sa, sb, haut, rdc, 0.12, bande)
    # --- étages : allège de métal, glaces, bandeau
    for k in range(ne):
        z0 = rdc + k * e; za, zb = z0 + 0.8, z0 + e - 0.28
        rect(sa, sb, z0, za, 0.0, ton(panneau, 0.94 + 0.08 * (k % 2)))
        for j in range(nb):
            a, b = sa + j * w, sa + (j + 1) * w; c = mele(ton(verre, 0.8 + 0.35 * r.rand()), CIEL, 0.15 + 0.3 * k / ne + 0.12 * r.rand())
            if not q.get('reflet'): rect(a, b, za, zb, -0.06, c)
            else:
                reflets(F, rect, a, b, za, zb, -0.06, h, (r2 := np.random.RandomState(graine * 977 + k * 61 + j)).rand())
                if r2.rand() < q['stores']: rect(a + 0.04, b - 0.04, zb - (0.18 + 0.3 * r2.rand()) * (zb - za), zb, -0.04, mele(STORE, verre, 0.45))
                continue
            if r.rand() < q['stores']: rect(a + 0.04, b - 0.04, zb - (0.3 + 0.6 * r.rand()) * (zb - za), zb, -0.05, ton(STORE, 0.9 + 0.1 * r.rand()))
        if k + 1 < ne: saillie(sa, sb, zb, z0 + e, 0.1, bande)
        else: rect(sa, sb, zb, z0 + e, 0.0, bande)
    saillie(sa, sb, h - 0.5, h, 0.14, bande)
    for j in range(nb + 1): bout = j in (0, nb); lame(min(sb - 0.12, max(sa + 0.12, sa + j * w)) if bout else sa + j * w, rdc, h - 0.5, 0.24 if bout else 0.07, 0.2, metal)
    # --- terrasse, attique en retrait, pignons
    rec, ha = 2.0, q['attique']; f = h + ha
    F.plan([p(sa, 0, h), p(sb, 0, h), p(sb, -(rec if ha else toit), h), p(sa, -(rec if ha else toit), h)], TERRASSE, (0, 0, 1))
    if ha:
        for j in range(nh): a, b = sa + j * wh, sa + (j + 1) * wh; rect(a, b, h, f - 0.35, -rec, mele(ton(verre, 0.85 + 0.3 * r.rand()), CIEL, 0.3)); lame(a, h, f - 0.35, 0.08, -rec + 0.1, metal, -rec)
        rect(sa, sb, f - 0.35, f, -rec + 0.12, panneau); F.plan([p(sa, -rec, f - 0.35), p(sb, -rec, f - 0.35), p(sb, -rec + 0.12, f - 0.35), p(sa, -rec + 0.12, f - 0.35)], panneau, (0, 0, -1), 0.7)
        F.plan([p(sa, -rec + 0.12, f), p(sb, -rec + 0.12, f), p(sb, -toit, f), p(sa, -toit, f)], ton(TERRASSE, 0.92), (0, 0, 1))
        for s, v in ((sa, D), (sb, G)): F.plan([p(s, -rec, h), p(s, -toit, h), p(s, -toit, f), p(s, -rec, f)], panneau, v, 0.9)
    for s, v, oui in ((sa, D, pignons[0]), (sb, G, pignons[1])):
        if oui: F.plan([p(s, 0, 12.0), p(s, -toit, 12.0), p(s, -toit, h), p(s, 0, h)], bande, v, 0.94)
    return nb
