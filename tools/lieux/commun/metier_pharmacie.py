"""T844 (docs/lieux/devantures-hd.md, « La pharmacie ») : le dedans des pharmacies, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Deux décors dans un seul atlas : `moderne` (officine blanche et verte, rayons éclairés, postes de vente séparés) et
`ancien` (boiseries, pots de faïence, bocaux, tiroirs étiquetés). Le mur est fait de travées choisies par leur nom, chacune une image de 1,06 m sur 1,6 m ; meubles
bas, montants, bandeaux et comptoirs sont en volume. Rien de réel : les étuis ne portent que des filets, les pots des noms de plantes. La croix est dehors."""
import math, random

import numpy as np

import etalages_pres as E
import metier_beaute as BE
from devanture_pres import Atelier, Palette, Peinture, bruit, flou, lin
from etalages_pres import SOL, teinte

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'pharmacie', 8.4, 3.0, 2.95, 0.58, (1.05, 1.0, 0.9)      # la boutique modèle
LAMPES = [(s, -1.15, 2.6, 1.05) for s in (0.9, 2.5, 4.1, 5.7, 7.3)] + [(s, -2.0, 2.7, 0.8) for s in (1.6, 4.2, 6.8)] + [(s, -0.3, 2.55, 0.6) for s in (0.9, 2.7, 4.5, 6.3, 7.7)]
TRAVEE, RAYONS = 1.06, (0.85, 2.45)                                                 # largeur d'une travée (m), étirée de 10 % au plus pour finir juste ; hauteurs peintes, depuis le sol de la salle
VITRINE, COMPTOIR, GONDOLE = 0.42, SOL + 0.98, SOL + 1.12                            # dessus du podium de vitrine, d'un comptoir, d'une gondole (`z` de la façade)

# un intérieur à part les reprend dans son propre atlas (`{**MATIERES, …}`, `{**COULEURS, …}`, `**ATLAS`, puis `peindre(A)`)
MATIERES = {
    'laiton': ((204, 158, 92), 'brosse', 0.12, 0.34, 0.65, 3), 'noyer': ((104, 62, 38), 'bois', 0.3, 0.6, 0.0, 4), 'laque': ((236, 238, 234), 'peint', 0.02, 0.6, 0.0, 5), 'chene': ((196, 158, 114), 'bois', 0.2, 0.75, 0.0, 6),
    'vert': ((30, 132, 84), 'peint', 0.04, 0.6, 0.0, 7), 'cuivre': ((206, 116, 74), 'brosse', 0.1, 0.34, 0.7, 8), 'dalle': ((190, 188, 180), 'pierre', 0.09, 0.7, 0.0, 9)}
COULEURS = {'lumiere': (252, 252, 244), 'c-noir': (32, 34, 36, 0.55), 'c-blanc': (244, 244, 240), 'c-gris': (150, 156, 160), 'c-vert': (22, 140, 82), 'c-menthe': (176, 218, 194), 'c-bleu': (40, 98, 170), 'c-ciel': (164, 204, 232),
            'c-rose': (238, 168, 176), 'c-peche': (246, 206, 176), 'c-jaune': (246, 200, 60), 'c-orange': (236, 126, 42), 'c-rouge': (196, 44, 48), 'c-feuille': (78, 122, 62), 'c-ambre': (150, 76, 26, 0.45), 'c-verre': (208, 222, 220, 0.4),
            'c-ivoire': (236, 226, 200), 'c-cobalt': (42, 66, 140), 'c-paille': (184, 160, 96), 'c-lavande': (142, 126, 178), 'c-terre': (176, 102, 70), 'c-sable': (226, 202, 156), 'c-prune': (120, 56, 88), 'c-aloes': (112, 158, 120), 'c-bronze': (120, 86, 48, 0.45)}
ATLAS = dict(taille=(704, 672), y0=352, libres=((0, 0, 704, 352), (512, 352, 704, 672), (0, 640, 512, 672)))
VERT, OR, BRUN = (22, 140, 82), (222, 172, 92), (92, 54, 34)
# les étuis en volume : carton, couleur imprimée, dessin, matière des côtés
ETUIS = (((250, 250, 246), VERT, 0, 'c-blanc'), ((250, 250, 246), (40, 98, 170), 1, 'c-blanc'), ((246, 206, 176), (196, 88, 66), 2, 'c-peche'), ((250, 250, 246), (236, 126, 42), 3, 'c-orange'), ((164, 204, 232), (40, 80, 150), 0, 'c-ciel'),
         ((250, 250, 246), (196, 44, 48), 1, 'c-blanc'), ((246, 200, 60), (196, 88, 30), 2, 'c-jaune'), ((250, 250, 246), (120, 80, 160), 3, 'c-lavande'), ((176, 218, 194), (20, 104, 66), 2, 'c-menthe'), ((250, 248, 240), (238, 140, 156), 0, 'c-blanc'))


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A


# ---------------------------------------------------------------- la peinture
def imprime(u, v, c, b, genre):
    """Le devant d'un étui de carton, `u` et `v` de 0 à 1 : une forme de couleur, un nom et des lignes figurés par des filets."""
    C, B, K = lin(c), lin(b), lin((62, 72, 78)); k = np.ones(u.shape + (3,)) * C
    def met(m, x): k[m] = x
    if genre == 0: met(v < 0.3, B); met((v > 0.3) & (v < 0.34), B * 0.4 + C * 0.6); nom, y = B, 0.68
    elif genre == 1: met(v > 0.62 + 0.34 * (u - 0.5), B); met(np.abs(v - 0.57 - 0.34 * (u - 0.5)) < 0.02, B * 0.5 + C * 0.5); nom, y = B, 0.36
    elif genre == 2: met((u - 0.5) ** 2 + ((v - 0.34) * 1.3) ** 2 < 0.075, B); met((u - 0.5) ** 2 + ((v - 0.34) * 1.3) ** 2 < 0.03, B * 0.4 + C * 0.6); nom, y = B, 0.78
    else: met((u < 0.26), B); met((u > 0.42) & (u < 0.86) & (v > 0.12) & (v < 0.3), B * 0.55 + C * 0.45); nom, y = K, 0.7
    x0 = 0.34 if genre == 3 else 0.14
    met((np.abs(v - y) < 0.055) & (u > x0) & (u < 0.86), nom); met((np.abs(v - y + 0.12) < 0.02) & (u > x0) & (u < 0.72), K); met((np.abs(v - y + 0.18) < 0.016) & (u > x0) & (u < 0.6), K * 1.6 + 0.1)
    return k
def etui(p, x, y, l, h, c, b, genre, jour=1.15):
    """Un étui debout ou couché sur son rayon, bord gauche en `x` : arête claire, côté droit dans l'ombre."""
    z, X, Y = p._zone(x, x + l, y, y + h)
    if X is None: return
    u, v = np.clip((X - x) / l, 0, 1), np.clip((Y - y) / h, 0, 1); k = imprime(u, v, c, b, genre) * (jour * (0.82 + 0.26 * v))[..., None]; e = 0.6 / p.px / l * 2
    k = np.where((u > 1 - e)[..., None], k * 0.45, k); k = np.where((v > 1 - 0.8 / p.py / h)[..., None], k * 0.3 + 0.75 * jour, k); p._poser(z, (X >= x) & (X <= x + l) & (Y <= y + h), np.full(X.shape, 0.05), np.clip(k, 0, 2.5), 1.0001)
def pompe(p, x, y, l, h, c, b, jour=1.15, bec=(244, 244, 242)):
    """Un flacon à pompe : corps de couleur, étiquette, bec tourné vers la gauche."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + h)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / h; a = np.abs(u); r = np.where(v < 0.64, 0.94, np.where(v < 0.74, 0.94 - 5.6 * (v - 0.64), np.where(v < 0.84, 0.3, 0.1))); m = (a < r) & (v < 0.95) | (v >= 0.9) & (v < 1) & (u > -0.75) & (u < 0.28)
    g = jour * (0.55 + 0.5 * (1 - np.clip(u / 0.94, -1, 1) ** 2) + 0.4 * np.exp(-((u + 0.5) / 0.13) ** 2)); k = np.where((v > 0.74)[..., None], lin(bec), lin(c)) * g[..., None]
    q = (a < 0.68) & (v > 0.12) & (v < 0.56) & (v < 0.74); k = np.where(q[..., None], (lin((250, 250, 246)) if np.mean(c) < 225 else lin(b) * 0.25 + 0.7) * (g * 0.95)[..., None], k); k = np.where((q & (np.abs(v - 0.44) < 0.045) & (a < 0.5))[..., None], lin(b), k); k = np.where((q & (v < 0.24))[..., None], lin(b) * 1.1, k); k = np.where((q & (np.abs(v - 0.33) < 0.016) & (a < 0.4))[..., None], lin((80, 84, 90)), k)
    p._poser(z, m, np.full(X.shape, 0.05), np.clip(k, 0, 2.5), 1.0001)
def decor(t, v, genre):
    """La faïence déroulée, `t` de -1 à 1, `v` de 0 à 1 : filets, rinceaux et cartouche d'un vieux pot de pharmacie."""
    E0 = lin((242, 240, 228)); B = lin(((38, 66, 148), (44, 112, 78), (38, 66, 148))[genre]); J = lin((224, 164, 60)) if genre else B; k = np.ones(t.shape + (3,)) * E0
    for y, q, c in ((0.07, 0.022, B), (0.13, 0.009, J), (0.9, 0.022, B), (0.84, 0.009, J)): k[np.abs(v - y) < q] = c
    s = 0.2 + 0.05 * np.sin(t * 11); k[np.abs(v - s) < 0.014] = B; s = 0.76 + 0.045 * np.sin(t * 11 + 1); k[np.abs(v - s) < 0.014] = B
    for i in range(9):
        x = -0.92 + 0.23 * i
        for y, c in ((0.235 - 0.03 * (i % 2), B), (0.735 + 0.035 * (i % 2), J if i % 2 else B)): k[((t - x) / 0.055) ** 2 + ((v - y) / 0.026) ** 2 < 1] = c
    m = (np.abs(v - 0.485 - 0.03 * t * t) < 0.145) & (np.abs(t) < 0.8); k[m] = B; k[(np.abs(v - 0.485 - 0.03 * t * t) < 0.122) & (np.abs(t) < 0.76)] = lin((250, 246, 230)); return k
def faience(p, x, y, l, h, genre, forme, jour=1.1):
    """Un pot peint sur son rayon : `forme` 0, albarello cintré ; 1, chevrette ventrue ; 2, vase couvert."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + h)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / h; c = 0.8 if forme != 2 else 0.74; w = np.clip(v / c, 0, 1)
    r = [np.where(w < 0.08, 0.84, np.where(w > 0.93, 0.8, 0.9 - 0.16 * np.sin(np.pi * np.clip(w, 0, 1)) ** 2)), np.where(w < 0.14, 0.46 + 0.1 * (w < 0.07), 0.98 * np.sqrt(np.clip(1 - ((w - 0.56) / 0.56) ** 2, 0.16, 1))), np.where(w < 0.1, 0.5, 0.62 + 0.34 * np.sin(np.clip(w * 1.15, 0, 1) * 2.5))][forme]
    q = (v - c) / (1 - c); r = np.where(v > c, np.where(q < 0.22, 0.86 if forme != 1 else 0.52, np.where(q < 0.7, (0.8 if forme != 1 else 0.46) * np.sqrt(np.clip(1 - ((q - 0.2) / 0.6) ** 2, 0, 1)), 0.15)), r)
    t = np.clip(u / r, -1, 1); g = jour * (0.42 + 0.62 * np.sqrt(1 - t * t) + 0.75 * np.exp(-((t + 0.48) / 0.12) ** 2) * (np.abs(w - 0.6) < 0.32)); k = decor(t, w, genre); n = (np.abs(w - 0.485) < 0.035) & (np.abs(t) < 0.52); k[n] = lin((66, 46, 44)); k = np.where((v > c)[..., None], lin((242, 240, 228)), k); k = np.where(((q > 0.0) & (q < 0.2) | (q > 0.72))[..., None], lin(((38, 66, 148), (44, 112, 78), (38, 66, 148))[genre]), k)
    p._poser(z, np.abs(u) < r, np.full(X.shape, 0.06), np.clip(k * g[..., None], 0, 2.5), 1.0001)
HERBES = ((150, 146, 78), (196, 150, 70), (132, 92, 58), (168, 84, 66), (120, 134, 84), (176, 160, 190), (214, 188, 120))
def bocal(p, x, y, l, h, c, R, jour=1.1, plein=0.74):
    """Un bocal de verre rempli d'herbes, étiquette dorée, bouchon à bouton."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + h)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / h; w = v / 0.8; r = np.maximum(0.01, np.where(v < 0.8, np.where(w > 0.88, 0.95 - 1.6 * (w - 0.88), 0.95), np.where(v < 0.86, 0.86, np.where(v < 0.92, 0.3, 0.42 * np.sqrt(np.clip(1 - ((v - 0.95) / 0.05) ** 2, 0, 1)))))); t = np.clip(u / r, -1, 1); rnd = np.random.default_rng(R.randint(0, 9999)); G = rnd.normal(size=X.shape); G = (G + np.roll(G, 1, 0) + np.roll(G, 1, 1)) / 1.7
    f = w < plein + 0.03 * np.sin(u * 7); k = np.where((f & (v < 0.8))[..., None], lin(c) * np.clip(1 + 0.42 * G, 0.3, 2)[..., None], lin((206, 220, 214)) * 0.55); g = jour * (0.6 + 0.5 * np.sqrt(1 - t * t)); k = k * g[..., None]; k = np.where(((np.abs(t) > 0.86) & (v < 0.8))[..., None], k * 0.45 + 0.05, k); k = np.where((v >= 0.8)[..., None], lin((206, 220, 214)) * g[..., None] * 0.9, k); k = np.where((np.abs(v - 0.8) < 0.012)[..., None], k * 0.4, k)
    q = (np.abs(t) < 0.62) & (np.abs(w - 0.4) < 0.15); k = np.where(q[..., None], lin((240, 228, 192)) * g[..., None], k); k = np.where((q & ((np.abs(t) > 0.54) | (np.abs(w - 0.4) > 0.125)))[..., None], lin(OR) * 1.1, k); k = np.where((q & (np.abs(w - 0.42) < 0.025) & (np.abs(t) < 0.4))[..., None], lin((60, 42, 36)), k)
    k = k + (1.1 * np.exp(-((t + 0.62) / 0.07) ** 2) * (w > 0.1) * (w < 0.9) + 0.5 * np.exp(-((t - 0.68) / 0.06) ** 2) * (w > 0.15) * (w < 0.85))[..., None] * 0.8; p._poser(z, np.abs(u) < r, np.full(X.shape, 0.05), np.clip(k, 0, 2.5), 1.0001)


ETAGES = (0.03, 0.42, 0.81, 1.2, 1.6)
def _rayon(genre, graine):
    """Une travée claire : quatre rayons éclairés, serrés de produits rangés par famille, le liseré vert des prix sur chaque tablette."""
    p = Peinture(TRAVEE, 1.6, (116, 176), (238, 240, 236)); R = random.Random(graine); fond = {'visage': (246, 240, 234), 'corps': (232, 242, 246), 'bebe': (252, 240, 224), 'solaire': (255, 236, 196), 'sante': (242, 246, 234), 'ordonnance': (238, 242, 242)}[genre]
    for i, (y, y1) in enumerate(zip(ETAGES, ETAGES[1:])):
        h = y1 - y - 0.03; x0, x1 = 0.0, TRAVEE; BE.lueur(p, x0, x1, y, y + h, fond, 1.5, 0.85, 0.8); x = 0.035 + R.uniform(0, 0.02); fin = TRAVEE - 0.035; n = i + graine
        def pile(l, q, c, b, g, etages, jour=1.12):
            for k in range(etages): etui(p, x + R.uniform(-0.002, 0.002), y + q * k, l, q * 0.97, c, b, g, jour * R.uniform(0.94, 1.04))
        while x < fin - 0.05:
            s = x
            if genre == 'ordonnance':                                              # des boîtes couchées, empilées serré, blanches à filet de couleur
                l = R.uniform(0.09, 0.15); q = R.choice((0.036, 0.045, 0.055)); b = R.choice((VERT, (40, 98, 170), (196, 44, 48), (236, 126, 42), (120, 80, 160), (30, 140, 160), (70, 78, 90))); l = min(l, fin - x); pile(l, q, (250, 250, 248) if R.random() < 0.85 else (226, 236, 244), b, R.choice((0, 3, 1)), R.randint(3, int((h - 0.03) / q))); x += l + 0.006
            elif genre == 'sante':
                if R.random() < 0.72:
                    c, b = R.choice((((250, 250, 246), VERT), ((246, 200, 60), (190, 70, 30)), ((250, 250, 246), (236, 126, 42)), ((176, 218, 194), (20, 104, 66)), ((250, 250, 246), (196, 44, 48)), ((214, 200, 236), (92, 56, 140)), ((250, 250, 246), (40, 98, 170)))); l, q, g = R.uniform(0.065, 0.1), R.uniform(0.095, 0.15), R.randint(0, 3)
                    for _ in range(R.randint(2, 3)):
                        if x + l > fin: break
                        pile(l, q, c, b, g, max(1, int((h - 0.03) / q) - (R.random() < 0.3))); x += l + 0.005
                else:
                    c = R.choice(((176, 96, 34), (250, 250, 246), (30, 120, 80)))
                    for _ in range(3):
                        if x + 0.075 > fin: break
                        BE.pot(p, x + 0.037, y, 0.07, 0.13, c, 'blanc', 1.1); BE.pot(p, x + 0.037, y + 0.13, 0.07, 0.13, c, 'blanc', 1.1); x += 0.078
            elif genre == 'bebe':
                g = (i + R.randint(0, 1)) % 3
                if i == 0:                                                         # les gros paquets de couches
                    l = min(0.27, fin - x); etui(p, x, y, l, 0.27, *R.choice((((164, 204, 232), (250, 250, 246)), ((246, 206, 176), (250, 250, 246)), ((176, 218, 194), (250, 250, 246)))), 2, 1.1); x += l + 0.01
                elif g == 0:
                    c = R.choice(((164, 204, 232), (238, 168, 176), (246, 214, 110)))
                    for _ in range(3):
                        if x + 0.075 > fin: break
                        BE.verre(p, x + 0.036, y, 0.066, 0.22, (240, 240, 232), 'cube', 'blanc', c, 0.68, 0.7, 1.15); x += 0.078
                elif g == 1:
                    c, b, q = R.choice((((250, 248, 240), (238, 140, 156), 0), ((250, 246, 226), (236, 170, 60), 2), ((226, 240, 248), (60, 120, 190), 0))); l = 0.12
                    for _ in range(2):
                        if x + l > fin: break
                        pile(l, 0.17, c, b, q, 2); x += l + 0.008
                else:
                    c = R.choice(((246, 214, 110), (238, 168, 176), (176, 218, 194)))
                    for _ in range(3):
                        if x + 0.07 > fin: break
                        pompe(p, x + 0.035, y, 0.066, 0.23, c, (90, 110, 130)); x += 0.074
            elif genre == 'solaire':
                g = (i + R.randint(0, 2)) % 3; c, b = R.choice((((244, 150, 40), (150, 60, 20)), ((250, 206, 70), (200, 90, 20)), ((250, 250, 244), (236, 126, 42)), ((214, 100, 40), (120, 44, 20)), ((60, 150, 190), (250, 200, 60)))); l, H = (0.07, 0.24) if g == 0 else (0.075, 0.2) if g == 1 else (0.085, 0.17)
                for k in range(R.randint(3, 4)):
                    if x + l > fin: break
                    (pompe(p, x + l / 2, y, l, H, c, b) if g == 0 else BE.tube(p, x + l / 2, y, l, H, c, 'blanc', 1.2) if g == 1 else pile(l, H, c, b, 2, 2)); x += l + 0.006
            else:
                T = (((250, 248, 244), (206, 120, 110)), ((248, 226, 214), (186, 86, 80)), ((232, 240, 232), VERT), ((250, 250, 246), (90, 140, 180)), ((240, 230, 244), (130, 90, 150))) if genre == 'visage' else (((60, 130, 180), (30, 80, 140)), ((250, 250, 246), (30, 110, 170)), ((120, 180, 150), (20, 104, 66)), ((250, 250, 246), VERT), ((186, 214, 232), (30, 90, 150)))
                c, b = R.choice(T); g = (R.randint(0, 3) if genre == 'visage' else R.choice((1, 1, 2, 3))); l, H = {0: (0.065, 0.16), 1: (0.075, 0.24 if genre == 'visage' else 0.29), 2: (0.065, 0.2), 3: (0.1, 0.11)}[g]; H *= R.uniform(0.92, 1.08); q = R.randint(0, 3)
                for k in range(R.randint(3, 5)):
                    if x + l > fin: break
                    if g == 0: pile(l, H, c, b, q, 2)
                    elif g == 1: pompe(p, x + l / 2, y, l, H, c, b)
                    elif g == 2: BE.tube(p, x + l / 2, y, l, H, c, 'blanc' if genre == 'corps' else 'argent', 1.2)
                    else: [BE.pot(p, x + l / 2, y + 0.075 * j, l * 0.94, 0.074, c, 'blanc' if genre == 'corps' else 'or', 1.15) for j in range(3)]
                    x += l + 0.006
            BE.ombre(p, s, min(x, fin), y, 0.02); x += R.uniform(0.008, 0.024)
        p.boite(0, TRAVEE, y1 - 0.03, y1, 0.07, (250, 250, 248), 1.55)
        if i < 3: p.boite(0.02, TRAVEE - 0.02, y1 - 0.024, y1 - 0.006, 0.071, VERT if genre != 'solaire' else (236, 126, 42), 1.1); [p.boite(q, q + 0.05, y1 - 0.026, y1 - 0.004, 0.072, (252, 252, 250), 1.4) for q in np.arange(0.08 + 0.03 * (n % 3), TRAVEE - 0.1, 0.21)]
    p.boite(0, TRAVEE, 0, 0.03, 0.07, (232, 234, 230), 1.2); return p.finir(lambda X, Y: np.full(X.shape, 1.05))


def _boiserie(genre, graine):
    """Une travée de vieille officine : noyer, filets d'or, rayons éclairés chaud."""
    p = Peinture(TRAVEE, 1.6, (116, 176), (96, 56, 34)); R = random.Random(graine); p.c *= (1 + 0.25 * bruit(p.h, p.w, (90, 4), graine))[..., None]; x0, x1 = 0.02, TRAVEE - 0.02
    def rayon(y, h): BE.lueur(p, x0, x1, y, y + h, (222, 166, 108), 1.35, 0.6, 0.62)
    def tablette(y): p.boite(0, TRAVEE, y - 0.032, y, 0.1, (150, 94, 56)); p.boite(0, TRAVEE, y - 0.02, y - 0.012, 0.101, OR, 1.25)
    def tiroirs(y0, y1, n, m):
        w, q = (x1 - x0) / m, (y1 - y0) / n
        for i in range(n):
            for k in range(m):
                a, b = x0 + w * k, y0 + q * i; p.boite(a + 0.006, a + w - 0.006, b + 0.006, b + q - 0.006, 0.03, teinte(R, (140, 86, 52), 0.1)); p.boite(a + 0.016, a + w - 0.016, b + 0.016, b + q - 0.016, 0.018, teinte(R, (122, 72, 43), 0.08)); e = (q - 0.05) * 0.42
                p.boite(a + w * 0.17, a + w * 0.83, b + q - 0.026 - e, b + q - 0.026, 0.03, (240, 230, 200), 1.15); p.boite(a + w * 0.25, a + w * (0.62 + 0.13 * R.random()), b + q - 0.032 - e * 0.56, b + q - 0.032 - e * 0.32, 0.031, (70, 48, 40), 0.9); p.boule(a + w / 2, b + 0.036 + 0.1 * q, 0.017, 0.017, 0.03, (240, 188, 100), g=1.0)
    if genre == 'tiroirs': tiroirs(0.02, 1.58, 8, 4)
    elif genre in ('faience', 'chevrettes'):
        for i, y in enumerate((0.04, 0.57, 1.09)):
            h = (0.49, 0.48, 0.47)[i]; rayon(y, h); n = (4, 5, 4)[(i + graine) % 3]; w = (x1 - x0 - 0.04) / n; f = (0, 2, 0)[i] if genre == 'faience' else (1, 1, 2)[i]; c = (0, 0, 2)[i] if genre == 'faience' else (1, 0, 1)[i]
            for k in range(n): H = min(h - 0.06, w * (1.62 if f == 0 else 1.42 if f == 1 else 1.85)) * R.uniform(0.96, 1.03); faience(p, x0 + 0.02 + w * (k + 0.5), y, min(w * 0.88, H * (0.62 if f == 0 else 0.78 if f == 1 else 0.54)), H, c, f, 1.12 * R.uniform(0.94, 1.05))
            BE.ombre(p, x0, x1, y, 0.025); tablette(y)
    elif genre == 'bocaux':
        for i, y in enumerate((0.04, 0.44, 0.83, 1.21)):
            h = 0.36; rayon(y, h); n = (6, 7, 5, 6)[i]; w = (x1 - x0 - 0.04) / n
            for k in range(n): H = h * R.uniform(0.76, 0.9); bocal(p, x0 + 0.02 + w * (k + 0.5), y, min(w * 0.92, H * 0.6), H, teinte(R, HERBES[(k * 3 + i * 2 + graine) % 7], 0.1), R, 1.1, R.uniform(0.6, 0.86))
            BE.ombre(p, x0, x1, y, 0.025); tablette(y)
    elif genre == 'etuis':                                                          # ce qu'on vend aujourd'hui, dans le vieux meuble
        for i, y in enumerate((0.04, 0.44, 0.83, 1.21)):
            h = 0.36; rayon(y, h); x = x0 + 0.03
            while x < x1 - 0.08:
                c, b = R.choice((((250, 250, 246), VERT), ((250, 246, 232), (170, 90, 50)), ((232, 240, 232), (40, 100, 70)), ((250, 250, 246), (60, 110, 170)), ((246, 214, 190), (170, 70, 60)))); l, q, g = R.uniform(0.065, 0.1), R.uniform(0.12, 0.17), R.randint(0, 3); f = R.random()
                for _ in range(R.randint(2, 4)):
                    if x + l > x1 - 0.02: break
                    if f < 0.6: [etui(p, x, y + q * k, l, q * 0.97, c, b, g, 0.98) for k in range(2 if q < 0.15 else 1 + (R.random() < 0.6))]
                    elif f < 0.8: BE.verre(p, x + l / 2, y, l * 0.94, 0.24, (176, 96, 34), 'epaule', 'noir', (244, 238, 222), 0.76, 0.85, 1.25)
                    else: BE.pot(p, x + l / 2, y, l * 0.95, 0.09, (244, 240, 228), 'or', 1.0); BE.pot(p, x + l / 2, y + 0.09, l * 0.95, 0.09, (244, 240, 228), 'or', 1.0)
                    x += l + 0.006
                x += R.uniform(0.01, 0.03)
            BE.ombre(p, x0, x1, y, 0.025); tablette(y)
    else:                                                                          # la niche : un grand vase de montre sous un arc, deux rangs de tiroirs dessous
        tiroirs(0.02, 0.44, 2, 4); m = TRAVEE / 2; z, X, Y = p._zone(0.1, TRAVEE - 0.1, 0.5, 1.52); a = np.abs(X - m); arc = (a < 0.4) & (Y < 1.1 + np.sqrt(np.maximum(0.16 - a * a, 0))); o = (a < 0.43) & (Y < 1.1 + np.sqrt(np.maximum(0.185 - a * a, 0))); p.c[z] = np.where(o[..., None], lin(OR), p.c[z]); p.g[z] = np.where(o, 1.15, p.g[z])
        q = 0.45 + 0.95 * np.exp(-((X - m) ** 2 / 0.09 + (Y - 1.12) ** 2 / 0.14)); p.c[z] = np.where(arc[..., None], lin((70, 122, 98)) * q[..., None] * 1.3, p.c[z]); p.g[z] = np.where(arc, 1.0001, p.g[z]); faience(p, m, 0.5, 0.42, 0.78, 0, 2, 1.25); faience(p, m - 0.29, 0.5, 0.17, 0.27, 1, 0, 1.05); faience(p, m + 0.29, 0.5, 0.17, 0.27, 1, 0, 1.05); BE.ombre(p, 0.14, TRAVEE - 0.14, 0.5, 0.04); tablette(0.5)
    return p.finir(lambda X, Y: 1.0 + 0.3 * np.exp(-((Y - 1.4) / 0.5) ** 2)) * np.array((1.05, 1.0, 0.92))


CLAIRES = ('visage', 'corps', 'bebe', 'solaire', 'sante', 'ordonnance')
ANCIENNES = ('faience', 'bocaux', 'tiroirs', 'chevrettes', 'etuis', 'niche')
MOTS = {'visage': 'VISAGE', 'corps': 'CORPS', 'bebe': 'BÉBÉ', 'solaire': 'SOLAIRE', 'sante': 'SANTÉ', 'ordonnance': 'ORDONNANCES', 'faience': 'BAUMES', 'bocaux': 'PLANTES', 'chevrettes': 'SIROPS', 'niche': 'PHARMACIE'}


def peindre(A):
    """Les images du métier, dans une palette ou un atelier : douze travées, leurs mots, trois affiches, puis ce qui habille les objets en volume."""
    for i, n in enumerate(CLAIRES): A.tuile('t-' + n, _rayon(n, 3 + 7 * i), 0.8)
    for i, n in enumerate(ANCIENNES): A.tuile('t-' + n, _boiserie(n, 5 + 4 * i), 0.8)
    for n, m in MOTS.items():
        h = 0.5 if len(m) < 9 else 0.42; clair = n in CLAIRES
        A.tuile('m-' + n, E.feuille(96, 16, (16, 112, 66) if clair else (86, 50, 31), lambda d, l, q: E.mot(d, l / 2, q * 0.75, q * h, m, (255, 255, 252) if clair else (240, 190, 104), 0.15, 0.3)) * (1.5 if clair else 1.35), 0.7)
    # trois affiches : le soleil et son tube ; une feuille et sa goutte ; une planche de botanique
    def degrade(p, h, b): v = (p.Y / p.H)[:, None, None]; p.c[:] = lin(b) * (1 - v) + lin(h) * v; p.g[:] = 1.0001
    p = Peinture(0.6, 0.9, (64, 96)); degrade(p, (92, 178, 214), (252, 222, 150)); z, X, Y = p._zone(0, 0.6, 0, 0.9); r = np.hypot(X - 0.42, Y - 0.68); p.c[z] += (np.exp(-(r / 0.17) ** 2) * 0.9)[..., None] * lin((255, 220, 120)); p.c[z][r < 0.1] = lin((255, 236, 170)) * 1.5; p.c[z][Y < 0.2 + 0.025 * np.sin(X * 9)] = lin((240, 208, 150)) * 1.1; BE.tube(p, 0.21, 0.1, 0.2, 0.52, (240, 134, 40), 'blanc', 1.35)
    z, X, Y = p._zone(0.11, 0.31, 0.3, 0.5); m = np.hypot(X - 0.21, Y - 0.36) < 0.045; p.c[z] = np.where(m[..., None], lin((255, 226, 120)) * 1.4, p.c[z]); A.tuile('image-soleil', np.clip(p.finir() * 1.35, 0, 2.5), 0.6)
    p = Peinture(0.6, 0.9, (64, 96)); degrade(p, (196, 226, 206), (238, 244, 234)); R = random.Random(5)
    for k, (x, y, a, l) in enumerate(((0.12, 0.62, 0.9, 0.24), (0.46, 0.7, 2.2, 0.26), (0.3, 0.76, 1.55, 0.22), (0.1, 0.4, 0.3, 0.17), (0.5, 0.46, 2.75, 0.18))): p.boule(x, y, l, l * 0.33, 0.02 * k, teinte(R, ((60, 142, 84), (96, 170, 104), (44, 118, 70))[k % 3], 0.05), a, 0.35, 1.0); p.boule(x, y, l * 0.94, 0.004, 0.02 * k + 0.08, (196, 226, 180), a, 0.3, 1.0)
    p.g[:] = np.where(p.e > 0, 1.0, p.g); BE.verre(p, 0.3, 0.09, 0.2, 0.44, (176, 104, 40), 'epaule', 'noir', (250, 248, 238), 0.72, 0.85, 1.5, e=0.3); A.tuile('image-feuille', np.clip(p.finir() * 1.3, 0, 2.5), 0.6)
    p = Peinture(0.6, 0.9, (64, 96), (232, 216, 176)); p.c *= (1 + 0.1 * bruit(192, 128, (30, 30), 3))[..., None]; [p.boite(*q, 0.0, (150, 112, 66)) for q in ((0.03, 0.57, 0.03, 0.04), (0.03, 0.57, 0.86, 0.87), (0.03, 0.04, 0.03, 0.87), (0.56, 0.57, 0.03, 0.87))]; R = random.Random(2)      # la camomille : tiges, feuilles découpées, fleurs blanches à cœur jaune
    for x, y, q in ((0.3, 0.74, 0.0), (0.16, 0.6, -0.1), (0.45, 0.63, 0.11), (0.21, 0.42, -0.07)):
        for t in np.linspace(0, 1, 60): p.boule(0.3 + (x - 0.3) * t ** 1.6, 0.17 + (y - 0.17) * t, 0.006, 0.006, 0.0, (88, 112, 56))
        for t in (0.25, 0.4, 0.55, 0.7): [p.boule(0.3 + (x - 0.3) * t ** 1.6 + g * 0.035, 0.17 + (y - 0.17) * t + 0.02, 0.045, 0.009, 0.0, teinte(R, (100, 128, 66), 0.12), g * 0.6 if g > 0 else math.pi - 0.6, 0.3) for g in (-1, 1)]
        for k in range(12): a = 2 * math.pi * k / 12; p.boule(x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), 0.032, 0.012, 0.01, (250, 248, 238), a, 0.4)
        p.boule(x, y, 0.026, 0.026, 0.012, (230, 176, 50))
    p.boite(0.18, 0.42, 0.095, 0.103, 0.0, (110, 80, 60)); p.boite(0.23, 0.37, 0.07, 0.075, 0.0, (110, 80, 60)); A.tuile('image-plante', p.finir() * 1.2, 0.8)
    # les objets ronds : l'image va d'un bord à l'autre de ce qu'on voit (`BE.tourne`)
    def rond(l, h, f, jour=1.15): V, T = np.meshgrid(1 - (np.arange(h * 2) + 0.5) / (h * 2), (np.arange(l * 2) + 0.5) / l - 1, indexing='ij'); k = f(T, V) * (jour * (0.45 + 0.6 * np.sqrt(1 - T * T) + 0.5 * np.exp(-((T + 0.5) / 0.13) ** 2)))[..., None]; return np.clip(k, 0, 2.5).reshape(h, 2, l, 2, 3).mean((1, 3))
    def nom(im, m, y, h, c): q = E.feuille(im.shape[1], im.shape[0], (0, 0, 0), lambda d, l, H: E.mot(d, l / 2, H * (1 - y), H * h, m, (255, 255, 255), 0.17, 0.26))[..., :1]; return im * (1 - q) + lin(c) * q
    for i, m in enumerate(('MENTHA', 'SALVIA')): A.tuile('p-faience-%d' % i, nom(rond(48, 64, lambda t, v: decor(t, v, i)), m, 0.45, 0.085, (52, 34, 36)), 0.35)
    def tub(t, v): k = np.ones(t.shape + (3,)) * lin((250, 250, 246)); m = v < 0.36 + 0.07 * np.sin(t * 3); k[m] = lin(VERT); k[np.abs(v - 0.39 - 0.07 * np.sin(t * 3)) < 0.014] = lin((150, 210, 176)); k[(np.abs(v - 0.72) < 0.03) & (np.abs(t) < 0.6)] = lin(VERT); k[(np.abs(v - 0.64) < 0.012) & (np.abs(t) < 0.45)] = lin((80, 90, 90)); k[(np.abs(v - 0.6) < 0.01) & (np.abs(t) < 0.35)] = lin((120, 130, 130)); q = (t / 0.3) ** 2 + ((v - 0.2) / 0.1) ** 2; k[(q < 1) & (t * 0.3 + (v - 0.2) < 0.06)] = lin((176, 226, 196)); return k
    def fla(t, v): k = np.ones(t.shape + (3,)) * lin((70, 150, 200)); m = (np.abs(t) < 0.74) & (np.abs(v - 0.5) < 0.33); k[m] = lin((250, 250, 248)); k[m & (v < 0.34)] = lin((30, 90, 160)); k[m & (np.abs(v - 0.66) < 0.035) & (np.abs(t) < 0.55)] = lin((30, 90, 160)); k[m & (np.abs(v - 0.56) < 0.012) & (np.abs(t) < 0.42)] = lin((80, 90, 100)); k[m & (np.abs(v - 0.5) < 0.01) & (np.abs(t) < 0.32)] = lin((120, 130, 140)); k[m & (((t / 0.2) ** 2 + ((v - 0.42) / 0.05) ** 2) < 1)] = lin((120, 196, 226)); return k
    A.tuile('p-tube', rond(48, 64, tub, 1.25), 0.45); A.tuile('p-flacon', rond(48, 64, fla, 1.25), 0.4)
    for n, c in (('sol', (242, 146, 40)), ('ambre', (164, 88, 30)), ('lait', (244, 240, 230))):
        def f(t, v, c=c): k = np.ones(t.shape + (3,)) * lin(c); m = (np.abs(t) < 0.78) & (np.abs(v - 0.46) < 0.24); k[m] = lin((250, 246, 234)); k[m & (np.abs(v - 0.55) < 0.05) & (np.abs(t) < 0.55)] = lin((60, 66, 60)) if n != 'sol' else lin((214, 84, 24)); k[m & (np.abs(v - 0.42) < 0.025) & (np.abs(t) < 0.4)] = lin((120, 120, 112)); k[m & (v < 0.3)] = lin({'sol': (250, 200, 60), 'ambre': VERT, 'lait': (150, 196, 224)}[n]); return k
        A.tuile('p-' + n, rond(24, 32, f, 1.2), 0.45)
    for i, c in enumerate(((150, 146, 78), (214, 160, 72), (150, 120, 176))):
        g = np.random.default_rng(i).normal(size=(64, 48)); g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1)) / 1.7
        def f(t, v, c=c, g=g): k = lin(c) * np.clip(1 + 0.45 * g, 0.3, 2.2)[..., None]; k = np.where((v > 0.84 + 0.02 * np.sin(t * 6))[..., None], lin((196, 212, 206)) * 0.7, k); m = (np.abs(t) < 0.7) & (np.abs(v - 0.42) < 0.17); k[m] = lin(OR); k[(np.abs(t) < 0.62) & (np.abs(v - 0.42) < 0.14)] = lin((246, 236, 204)); k[(np.abs(t) < 0.45) & (np.abs(v - 0.45) < 0.035)] = lin((60, 42, 36)); k[(np.abs(t) < 0.3) & (np.abs(v - 0.35) < 0.018)] = lin((120, 90, 70)); k[np.abs(t) > 0.9] *= 0.45; return k
        A.tuile('p-herbes-%d' % i, rond(24, 32, f, 1.15), 0.35)
    for i, (c, b, g, _) in enumerate(ETUIS): V, U = np.meshgrid(1 - (np.arange(64) + 0.5) / 64, (np.arange(48) + 0.5) / 48, indexing='ij'); A.tuile('b-%d' % i, (imprime(U, V, c, b, g) * (0.95 + 0.25 * V)[..., None]).reshape(32, 2, 24, 2, 3).mean((1, 3)), 0.75)
    def ecr(d, l, h): d.rectangle([0, 0, l, h * 0.2], fill=VERT); [d.rectangle([l * 0.06, h * (0.3 + 0.13 * k), l * (0.5 + 0.1 * (k % 3)), h * (0.35 + 0.13 * k)], fill=(90, 100, 110)) for k in range(5)]; [d.rectangle([l * 0.78, h * (0.3 + 0.13 * k), l * 0.93, h * (0.35 + 0.13 * k)], fill=(60, 120, 170)) for k in range(5)]
    A.tuile('p-ecran', E.feuille(48, 32, (236, 242, 244), ecr) * 1.5, 0.4)
    def chiffres(d, l, h): d.rectangle([l * 0.05, h * 0.06, l * 0.95, h * 0.94], fill=(176, 196, 178)); E.mot(d, l * 0.56, h * 0.46, h * 0.32, '128', (28, 40, 34), 0.17, 0.3); E.mot(d, l * 0.62, h * 0.87, h * 0.28, '76', (28, 40, 34), 0.17, 0.3)
    A.tuile('p-tension', E.feuille(32, 24, (60, 66, 70), chiffres) * 1.3, 0.5)
    def page(d, l, h):
        d.line([l / 2, 0, l / 2, h], fill=(170, 140, 100), width=l // 40); [d.line([l * 0.56, h * (0.16 + 0.08 * k), l * (0.92 if k % 4 else 0.8), h * (0.16 + 0.08 * k)], fill=(120, 96, 78), width=3) for k in range(9)]; d.line([l * 0.25, h * 0.9, l * 0.25, h * 0.25], fill=(84, 110, 56), width=5)
        for k in range(5): y = h * (0.8 - 0.11 * k); [d.polygon([(l * 0.25, y), (l * (0.25 + g * 0.09), y - h * 0.09), (l * (0.25 + g * 0.17), y - h * 0.07), (l * (0.25 + g * 0.1), y)], fill=(104, 134, 70)) for g in (-1, 1)]
        d.ellipse([l * 0.19, h * 0.1, l * 0.31, h * 0.28], fill=(176, 80, 110))
    A.tuile('p-page', E.feuille(48, 32, (242, 230, 200), page) * 1.15, 0.85)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support ; peintes devant comme derrière
def boite(A, s, d, z, l, p, h, i, a=0.0):
    """Un étui de carton plein : imprimé devant et derrière, les côtés de sa couleur."""
    c, q = math.cos(a), math.sin(a); C = [(s + x * c - y * q, d + x * q + y * c) for x, y in ((-l / 2, p / 2), (l / 2, p / 2), (l / 2, -p / 2), (-l / 2, -p / 2))]; m = ETUIS[i][3]
    for k, n in enumerate(((-q, c), (c, q), (q, -c), (-c, -q))): u, w = C[k], C[(k + 1) % 4]; A.face([(*u, z), (*w, z), (*w, z + h), (*u, z + h)], ('b-%d' % i, (0, 0, 1, 1)) if k % 2 == 0 else m, (*n, 0))
    A.face([(*x, z + h) for x in C], m, (0, 0, 1))
def ovale(A, s, d, z, profil, v, n=16, k0=0.0, k1=1.0):
    """Une enveloppe [(rayon en s, rayon en d, hauteur)] habillée d'une image face à la rue, la même derrière."""
    H0, H = profil[0][2], profil[-1][2]
    for (a0, b0, h0), (a1, b1, h1) in zip(profil, profil[1:]):
        for i in range(n):
            x, y = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; g = 1 if math.sin((x + y) / 2) > 0 else -1; f = lambda t: 0.5 + 0.47 * g * math.cos(t); w = lambda h: k0 + (k1 - k0) * (h - H0) / (H - H0)
            A.face([(s + a * math.cos(t), d + b * math.sin(t), z + h) for t, a, b, h in ((x, a0, b0, h0), (y, a0, b0, h0), (y, a1, b1, h1), (x, a1, b1, h1))], (v, (f(x), w(h0), f(y), w(h1))), (math.cos((x + y) / 2), math.sin((x + y) / 2), 0.0))
def tube(A, s, d, z, l, h, v, capuchon='c-blanc', n=16, a=0.0):
    """Un tube de crème debout sur son capuchon, pincé en haut : ovale, puis plat, puis la pliure."""
    r = l / 2; A.tour(s, d, z, [(r * 0.62, 0), (r * 0.66, h * 0.16), (0, h * 0.16)], capuchon, n); ovale(A, s, d, z, [(r * 0.8, r * 0.72, h * 0.15), (r * 0.88, r * 0.6, h * 0.5), (r, r * 0.09, h * 0.94)], v, n); [A.face([(s - r, d + g * r * 0.09, z + h * 0.94), (s + r, d + g * r * 0.09, z + h * 0.94), (s + r, d + g * r * 0.03, z + h), (s - r, d + g * r * 0.03, z + h)], capuchon, (0, g, 0.1)) for g in (1, -1)]
def flacon(A, s, d, z, r, h, v, col='c-blanc', bec=True, n=12, g=1):
    """Un flacon rond étiqueté ; `bec` : la pompe, tournée vers la rue et la gauche."""
    BE.tourne(A, s, d, z, [(r, 0), (r, h * 0.6), *([(r * 0.8, h * 0.68)] if n > 12 else []), (r * 0.36, h * 0.72)], v, n); m = max(6, n // 2)
    if bec: A.tour(s, d, z + h * 0.72, [(r * 0.42, 0), (r * 0.4, h * 0.09), (r * 0.13, h * 0.1), (r * 0.13, h * 0.2)], col, m); A.tour(s, d, z + h * 0.92, [(r * 0.36, 0), (r * 0.36, h * 0.05), (0, h * 0.06)], col, m); A.fuseau((s, d, z + h * 0.945), (s - g * r * 0.85, d + r * 0.45, z + h * 0.925), r * 0.11, col, 4, 1, 1, 1)
    else: A.tour(s, d, z + h * 0.7, [(r * 0.5, 0), (r * 0.5, h * 0.28), (0, h * 0.3)], col, m)
def tube_geant(A): tube(A, 0, 0, 0, 0.24, 0.58, 'p-tube', 'c-vert', 20)
def flacon_geant(A): flacon(A, 0, 0, 0, 0.1, 0.6, 'p-flacon', 'c-blanc', True, 20)
def etuis(liste):
    """Une pile d'étuis : [(s, d, z, large, profond, haut, lequel, angle)]."""
    return lambda A: [boite(A, *q) for q in liste]
def pyramide(i, j, n=4):
    """Des étuis en pyramide ouverte, un rang sur deux d'une autre gamme, chacun un peu de travers."""
    R = random.Random(i); T = []
    for r in range(n): [T.append(((k - (n - 1 - r) / 2) * 0.118 + R.uniform(-0.004, 0.004), R.uniform(-0.006, 0.006), 0.146 * r, 0.1, 0.07, 0.145, (i, j)[r % 2], R.uniform(-0.09, 0.09))) for k in range(n - r)]
    return etuis(T)
def gamme(A):
    """Une gamme de soin sur trois marches blanches : étuis, flacons à pompe, tubes, pots."""
    R = random.Random(9)
    for k, d in enumerate((0.12, 0.0, -0.12)): A.bloc(-0.4, 0.4, d - 0.06 if k < 2 else d - 0.08, d + 0.06, 0, 0.05 + 0.08 * k, 'laque', 'fgdh'); A.pan(-0.4, 0.4, 0.035 + 0.08 * k, 0.045 + 0.08 * k, d + 0.0615, 'c-vert')
    A.pan(-0.4, 0.4, 0, 0.21, -0.2, 'laque', dos=True)
    for i, (x, t) in enumerate(((-0.32, 0), (-0.22, 0), (0.3, 8), (0.2, 8))): boite(A, x, -0.12, 0.21, 0.075, 0.05, R.uniform(0.15, 0.175), t, R.uniform(-0.08, 0.08))
    for x in (-0.08, 0.06): flacon(A, x, -0.12, 0.21, 0.034, 0.2, 'p-lait', 'c-blanc', True, 10)
    for x in (-0.3, -0.2, -0.1): tube(A, x + R.uniform(-0.008, 0.008), 0.0, 0.13, 0.062, 0.16, 'p-tube', 'c-vert', 8)
    for x, i in ((0.05, 4), (0.14, 4), (0.25, 0), (0.34, 0)): boite(A, x, 0.0, 0.13, 0.07, 0.05, 0.13, i, R.uniform(-0.1, 0.1))
    for x in (-0.27, -0.14, 0.04, 0.28): pot(A, x + R.uniform(-0.01, 0.01), 0.12, 0.05, 0.043)
def pot(A, s, d, z, r, c='c-blanc', b='c-menthe'): A.tour(s, d, z, [(r * 0.94, 0), (r, r * 0.75)], c, 10); A.tour(s, d, z + r * 0.75, [(r * 1.05, 0), (r * 1.02, r * 0.52), (0, r * 0.58)], b, 10)
def solaires(A):
    """L'été en vitrine : un parasol rayé planté dans un plateau de sable, les crèmes autour."""
    A.bloc(-0.36, 0.36, -0.16, 0.18, 0, 0.03, 'c-sable', 'fgdha'); A.tour(-0.13, -0.05, 0.03, [(0.008, 0), (0.008, 0.52)], 'c-blanc', 6); n = 12; z = 0.4
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; q = lambda t, r, h: (-0.13 + r * math.cos(t), -0.05 + r * math.sin(t), z + h); m = 'c-orange' if i % 2 else 'c-blanc'; v = (math.cos((a + b) / 2), math.sin((a + b) / 2), 1.2)
        A.face([q(a, 0.24, 0), q(b, 0.24, 0), q(b, 0.15, 0.1), q(a, 0.15, 0.1)], m, v); A.face([q(a, 0.15, 0.1), q(b, 0.15, 0.1), q(0, 0, 0.15)], m, v); A.face([q(a, 0.24, 0), q(b, 0.24, 0), q(0, 0, 0.14)], m, (0, 0, -1))
    for x, d, k in ((-0.24, 0.08, 0), (-0.12, 0.1, 1), (0.02, 0.07, 0)): tube(A, x, d, 0.03, 0.075, 0.2, 'p-sol', 'c-blanc', 10)
    for x, d, h in ((0.14, 0.05, 0.24), (0.24, -0.02, 0.27)): flacon(A, x, d, 0.03, 0.037, h, 'p-sol', 'c-jaune', True, 10)
    boite(A, 0.13, -0.09, 0.03, 0.085, 0.06, 0.17, 6, 0.1); boite(A, 0.31, 0.09, 0.03, 0.08, 0.05, 0.14, 3, -0.2)
def biberon(A, s, d, z, h, bague, n=10): r = h * 0.17; A.tour(s, d, z, [(r, 0), (r * 1.02, h * 0.28), (r * 0.88, h * 0.4), (r, h * 0.66)], 'c-blanc', n); A.tour(s, d, z + h * 0.66, [(r * 1.08, 0), (r * 1.08, h * 0.12), (r * 0.7, h * 0.13)], bague, n); A.tour(s, d, z + h * 0.79, [(r * 0.8, 0), (r * 0.3, h * 0.1), (r * 0.24, h * 0.18), (0, h * 0.2)], 'c-sable', 7); [A.pan(s - r * 0.35, s + r * 0.2 + 0.2 * r * (k % 2), z + h * (0.12 + 0.07 * k), z + h * (0.135 + 0.07 * k), d + r * 1.002, 'c-bleu') for k in range(3)]
def bebe(A):
    """Le coin des bébés : biberons, boîtes de lait, un ours assis entre eux."""
    for x, d, h, m in ((-0.27, 0.06, 0.2, 'c-ciel'), (-0.18, 0.1, 0.17, 'c-rose'), (-0.1, 0.02, 0.2, 'c-jaune')): biberon(A, x, d, 0, h, m)
    boite(A, -0.21, -0.09, 0, 0.13, 0.09, 0.2, 9, 0.06); boite(A, 0.3, -0.06, 0, 0.14, 0.1, 0.22, 4, -0.12); boite(A, 0.3, -0.06, 0.22, 0.12, 0.08, 0.11, 9, 0.1); o = 'c-sable'; x = 0.08
    A.tour(x, -0.03, 0, [(0.05, 0), (0.075, 0.035), (0.07, 0.09), (0.045, 0.14)], o, 10); A.tour(x, -0.025, 0.125, [(0.03, 0), (0.058, 0.03), (0.06, 0.06), (0.04, 0.095), (0, 0.108)], o, 12)
    for g in (-1, 1): A.fuseau((x + g * 0.042, -0.035, 0.205), (x + g * 0.066, -0.03, 0.235), 0.022, o, 6, 2, 0.6, 0.5); A.fuseau((x + g * 0.05, 0.0, 0.03), (x + g * 0.075, 0.085, 0.028), 0.028, o, 6, 3, 1, 0.6); A.fuseau((x + g * 0.05, -0.02, 0.115), (x + g * 0.09, 0.03, 0.06), 0.021, o, 6, 3, 1, 0.6); A.fuseau((x + g * 0.02, 0.031, 0.193), (x + g * 0.02, 0.0375, 0.193), 0.006, 'c-noir', 5, 1, 1, 1)
    A.fuseau((x, 0.02, 0.17), (x, 0.052, 0.168), 0.024, 'c-ivoire', 8, 2, 0.8, 0.7); A.fuseau((x, 0.045, 0.176), (x, 0.056, 0.176), 0.008, 'c-noir', 5, 1, 1, 1)
def tension(A):
    """Le tensiomètre et son brassard ouvert, sur son étui."""
    A.bloc(-0.09, 0.09, -0.06, 0.02, 0, 0.03, 'c-blanc', 'fgdha'); A.face([(-0.09, 0.02, 0.03), (0.09, 0.02, 0.03), (0.09, -0.05, 0.11), (-0.09, -0.05, 0.11)], 'c-blanc', (0, 1, 0.8)); [A.face([(g * 0.09, 0.02, 0.03), (g * 0.09, -0.06, 0.03), (g * 0.09, -0.06, 0.11), (g * 0.09, -0.05, 0.11)], 'c-blanc', (g, 0, 0)) for g in (1, -1)]; A.pan(-0.09, 0.09, 0.03, 0.11, -0.06, 'c-blanc', dos=True)
    f = lambda x, t: (x, 0.021 - 0.07 * t, 0.032 + 0.08 * t); A.face([f(-0.075, 0.12), f(0.035, 0.12), f(0.035, 0.9), f(-0.075, 0.9)], ('p-tension', (0, 0, 1, 1)), (0, 1, 0.8)); A.face([f(0.046, 0.3), f(0.08, 0.3), f(0.08, 0.75), f(0.046, 0.75)], 'c-vert', (0, 1, 0.8)); s0, s1 = 0.15, 0.3; n = 12
    for i in range(n):
        a, b = 0.3 + 5.6 * i / n, 0.3 + 5.6 * (i + 1) / n; p = lambda t, r: (-0.02 + r * math.cos(t), 0.062 + r * math.sin(t))
        for r, g in ((0.06, 1), (0.048, -1)): A.face([(s0, *p(a, r)), (s1, *p(a, r)), (s1, *p(b, r)), (s0, *p(b, r))], 'c-bleu' if g > 0 else 'c-gris', (0, g * math.cos((a + b) / 2), g * math.sin((a + b) / 2)))
        [A.face([(s, *p(a, 0.048)), (s, *p(b, 0.048)), (s, *p(b, 0.06)), (s, *p(a, 0.06))], 'c-bleu', (g, 0, 0)) for s, g in ((s0, -1), (s1, 1))]
    A.fuseau((0.085, -0.03, 0.02), (0.12, 0.03, 0.008), 0.005, 'c-noir', 5, 1, 1, 1); A.fuseau((0.12, 0.03, 0.008), (0.2, 0.034, 0.03), 0.005, 'c-noir', 5, 1, 1, 1)
def pese_bebe(A):
    """Le pèse-bébé : une coque blanche creuse sur son socle à cadran."""
    A.bloc(-0.17, 0.17, -0.12, 0.12, 0, 0.05, 'c-blanc', 'fgdha'); A.pan(-0.07, 0.07, 0.008, 0.042, 0.1215, 'c-noir'); A.pan(-0.045, 0.045, 0.014, 0.036, 0.1225, 'c-aloes'); A.tour(0, 0, 0.05, [(0.06, 0), (0.05, 0.03)], 'c-gris', 10)
    P = [(-0.17, 0.17), (-0.155, 0.12), (-0.11, 0.09), (0.0, 0.08), (0.11, 0.09), (0.155, 0.12), (0.17, 0.17)]
    for (d0, z0), (d1, z1) in zip(P, P[1:]):
        n = np.array((z0 - z1, d1 - d0)); n = n / np.linalg.norm(n); A.face([(-0.29, d0, z0), (0.29, d0, z0), (0.29, d1, z1), (-0.29, d1, z1)], 'c-menthe', (0, *n)); o = [(d - n[0] * 0.014, z - n[1] * 0.014) for d, z in ((d0, z0), (d1, z1))]; A.face([(-0.29, *o[0]), (0.29, *o[0]), (0.29, *o[1]), (-0.29, *o[1])], 'c-blanc', (0, *-n)); [A.face([(g * 0.29, d0, z0), (g * 0.29, d1, z1), (g * 0.29, *o[1]), (g * 0.29, *o[0])], 'c-blanc', (g, 0, 0)) for g in (-1, 1)]
    for d, g in ((-0.177, -1), (0.177, 1)): A.bloc(-0.29, 0.29, d - 0.008, d + 0.008, 0.163, 0.172, 'c-blanc', 'fagdh')
def cannes(A):
    """Trois cannes et une béquille dans leur porte-cannes."""
    A.tour(0, 0, 0, [(0.13, 0), (0.13, 0.02), (0.11, 0.025), (0.11, 0.3)], 'c-gris', 14); A.tour(0, 0, 0.02, [(0.11, 0.28), (0, 0.2)], 'c-noir', 14); R = random.Random(3)
    for k, (x, d, m, h) in enumerate(((-0.06, 0.02, 'noyer', 0.9), (0.0, -0.05, 'c-noir', 0.86), (0.06, 0.03, 'chene', 0.92))):
        t = (x * 1.5, d * 1.3, h); A.fuseau((x * 0.7, d * 0.7, 0.05), t, 0.0115, m, 6, 1, 1, 1); a = 0.3 + 0.9 * k; C, S_ = math.cos(a) * 0.045, math.sin(a) * 0.045; T = [math.pi * q / 4 for q in range(5)]; Q = [(t[0] + C * (1 - math.cos(q)), t[1] + S_ * (1 - math.cos(q)), t[2] + 0.05 * math.sin(q)) for q in T] + [(t[0] + 2 * C, t[1] + 2 * S_, t[2] - 0.04)]
        [A.fuseau(u, v, 0.013, m, 6, 1, 1, 1) for u, v in zip(Q, Q[1:])]
    A.fuseau((0.0, 0.05, 0.05), (0.02, 0.1, 0.98), 0.011, 'c-gris', 7, 1, 1, 1); A.fuseau((0.015, 0.093, 0.8), (0.02, 0.2, 0.82), 0.016, 'c-bleu', 7, 2, 1, 0.9); A.tour(0.02, 0.1, 0.97, [(0.045, 0), (0.05, 0.06)], 'c-bleu', 12); A.tour(0.02, 0.1, 0.97, [(0.05, 0.06), (0.044, 0)], 'c-noir', 12)
def aloes(A):
    """Un aloès dans son pot : trois couronnes de feuilles charnues qui montent en s'ouvrant."""
    A.tour(0, 0, 0, [(0.07, 0), (0.09, 0.12), (0.1, 0.12), (0.1, 0.15), (0.088, 0.15), (0.085, 0.13), (0, 0.13)], 'c-blanc', 14); R = random.Random(4)
    for e, (n, r, h) in enumerate(((7, 0.17, 0.12), (6, 0.12, 0.2), (4, 0.05, 0.27))):
        for k in range(n):
            t = 2 * math.pi * (k + 0.5 * (e % 2)) / n + R.uniform(-0.15, 0.15); c, q = math.cos(t), math.sin(t); r1, h1 = r * R.uniform(0.85, 1.12), h * R.uniform(0.9, 1.1); w = 0.024 - 0.002 * e; B = lambda x, y, z: (x * c - y * q, x * q + y * c, 0.13 + z); a, m, b = (0.012, 0.0), (r1 * 0.55, h1 * 0.72), (r1, h1)
            for g in (1, -1): A.face([B(a[0], g * w, a[1]), B(m[0], g * w * 0.8, m[1]), B(m[0] + 0.006, 0, m[1] - 0.016), B(a[0] + 0.006, 0, a[1])], 'c-feuille', (c * 0.6 - g * q, q * 0.6 + g * c, -0.2)); A.face([B(a[0], g * w, a[1]), B(m[0], g * w * 0.8, m[1]), B(m[0] - 0.003, 0, m[1] + 0.004), B(a[0] - 0.003, 0, a[1])], 'c-aloes', (-c * 0.6 + g * q * 0.4, -q * 0.6 - g * c * 0.4, 0.8))
            A.face([B(m[0], w * 0.8, m[1]), B(m[0], -w * 0.8, m[1]), B(*[b[0], 0, b[1]])], 'c-aloes', (-c * 0.4, -q * 0.4, 1)); A.face([B(m[0] + 0.006, w * 0.8, m[1] - 0.004), B(m[0] + 0.006, -w * 0.8, m[1] - 0.004), B(b[0], 0, b[1])], 'c-feuille', (c, q, -0.3))
def gondole(rayons, i, j, chant):
    """La gondole basse, 0,96 m : deux rayons garnis de chaque côté, un liseré des prix, des étuis debout sur le dessus."""
    def f(A):
        l, p, h = 0.48, 0.2, GONDOLE - SOL; A.bloc(-l, l, -p, p, 0, 0.12, 'laque', 'fgda'); A.bloc(-l + 0.02, l - 0.02, -p + 0.03, p - 0.03, 0.0, 0.001, 'c-noir', 'h')
        for g in (-1, 1): A.bloc(min(g * l, g * (l - 0.025)), max(g * l, g * (l - 0.025)), -p, p, 0.12, h, 'laque', 'fgdah'); A.joue(g * (l + 0.002), -p + 0.03, p - 0.03, 0.3, h - 0.12, chant, g)
        for k, (n, r) in enumerate(rayons):
            z = 0.12 + 0.44 * k; b, t = ETAGES[r] / 1.6, (ETAGES[r + 1] - 0.03) / 1.6
            for y, s in ((p - 0.07, False), (-p + 0.07, True)): A.pan(-l + 0.025, l - 0.025, z + 0.02, z + 0.405, y, ('t-' + n, (0.01, b, 0.99, t) if not s else (0.99, b, 0.01, t)), dos=s)
            A.plat(-l + 0.025, l - 0.025, p - 0.07, p, z + 0.02, 'laque'); A.plat(-l + 0.025, l - 0.025, -p, -p + 0.07, z + 0.02, 'laque'); A.pan(-l + 0.025, l - 0.025, z - 0.012, z + 0.022, p + 0.002, chant); A.pan(-l + 0.025, l - 0.025, z - 0.012, z + 0.022, -p - 0.002, chant, dos=True)
        A.bloc(-l, l, -p, p, h - 0.13, h, 'laque', 'fahb'); A.pan(-l, l, h - 0.1, h - 0.03, p + 0.002, chant); A.pan(-l, l, h - 0.1, h - 0.03, -p - 0.002, chant, dos=True); R = random.Random(i)
        for k, x in enumerate((-0.38, -0.27, -0.13, -0.03, 0.12, 0.23, 0.37)): q = R.uniform(0.13, 0.19); boite(A, x, R.uniform(-0.05, 0.05), h, 0.085, 0.06, q, (i, i, j, j, i, j, j)[k], R.uniform(-0.2, 0.2))
    return f
def ecran(A):
    """Le poste de vente : écran sur son pied, clavier, lecteur, un petit tiroir ; dos blanc vers le client."""
    A.bloc(-0.09, 0.09, -0.08, 0.06, 0, 0.012, 'c-gris', 'fgdha'); A.bloc(-0.014, 0.014, -0.02, 0.0, 0.012, 0.2, 'c-gris', 'fgda')
    P = [(-0.2, 0.012, 0.16), (0.2, 0.012, 0.16), (0.2, -0.03, 0.43), (-0.2, -0.03, 0.43)]; A.face(P, 'c-blanc', (0, 1, 0.15)); e = 0.03; Q = [(x, d - e, z) for x, d, z in P]; A.face(Q, 'c-noir', (0, -1, -0.15)); m = lambda x, t: (x, 0.012 - e - 0.002 - 0.042 * t, 0.16 + 0.27 * t); A.face([m(-0.185, 0.06), m(0.185, 0.06), m(0.185, 0.94), m(-0.185, 0.94)], ('p-ecran', (1, 0, 0, 1)), (0, -1, -0.15))
    for i in range(4): j = (i + 1) % 4; v = ((0, 0, -1), (1, 0, 0), (0, 0.1, 1), (-1, 0, 0))[i]; A.face([P[i], P[j], Q[j], Q[i]], 'c-gris', v)
    A.pan(-0.05, 0.05, 0.28, 0.3, -0.005, 'c-vert'); A.bloc(-0.17, 0.13, -0.25, -0.13, 0, 0.018, 'c-blanc', 'fgdha'); A.fuseau((0.27, 0.04, 0.0), (0.27, 0.02, 0.13), 0.014, 'c-noir', 6, 2, 1, 0.9); A.bloc(0.245, 0.295, -0.03, 0.06, 0.125, 0.16, 'c-noir', 'fgdha')
def pastilles(A):
    """Le présentoir de comptoir : trois marches de carton, des boîtes de pastilles de métal, un dosseret vert."""
    A.bloc(-0.15, 0.15, -0.09, 0.09, 0, 0.03, 'c-vert', 'fgdha'); [A.bloc(-0.15, 0.15, -0.09, 0.09 - 0.055 * k, 0.03 * k, 0.03 + 0.03 * k, 'c-vert', 'fgdh') for k in (1, 2)]; A.bloc(-0.15, 0.15, -0.1, -0.09, 0, 0.3, 'c-vert', 'fgdha'); A.pan(-0.11, 0.11, 0.21, 0.225, -0.088, 'c-blanc'); A.pan(-0.11, 0.05, 0.24, 0.27, -0.088, 'c-blanc')
    for k in range(3):
        for i in range(4): x, d, z = -0.108 + 0.072 * i, 0.062 - 0.055 * k, 0.03 + 0.03 * k; m = ('c-jaune', 'c-rouge', 'c-menthe')[k]; A.tour(x, d, z, [(0.024, 0), (0.024, 0.03)], 'c-blanc', 8); A.tour(x, d, z + 0.03, [(0.026, 0), (0.026, 0.013), (0, 0.015)], m, 8)
def gel(A):
    """La borne de gel pour les mains, à l'entrée."""
    A.tour(0, 0, 0, [(0.15, 0), (0.15, 0.012), (0.02, 0.02), (0.02, 0.9)], 'c-gris', 14); A.bloc(-0.1, 0.1, -0.03, 0.0, 0.85, 1.25, 'c-blanc', 'fgdha'); A.pan(-0.08, 0.08, 1.12, 1.2, 0.002, 'c-vert'); A.pan(-0.05, 0.05, 1.15, 1.17, 0.004, 'c-blanc'); flacon(A, 0, 0.05, 0.86, 0.04, 0.22, 'p-lait', 'c-gris', True, 10); A.bloc(-0.06, 0.06, 0.0, 0.1, 0.845, 0.86, 'c-gris', 'fgdhb')
def sac(A):
    """Le sac de papier blanc de l'officine, une feuille verte dessus."""
    E.sac(A, 0, 0, 0, 0.2, 0.24, 'c-blanc', 'c-vert', 0.1)
    for y in (0.053, -0.053): g = 1 if y > 0 else -1; q = y * 0.93; A.face([(-0.035, y, 0.07), (0.028, y, 0.09), (0.04, q, 0.16), (-0.022, q, 0.14)], 'c-vert', (0, g, 0)); A.pan(-0.05, 0.05, 0.045, 0.053, y + g * 0.002, 'c-gris', dos=g < 0)
def cube(l, h, mat, pied='c-gris'): return lambda A: (A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0.01, h, mat, 'fgdha'), A.bloc(-l / 2 + 0.01, l / 2 - 0.01, -l / 2 + 0.01, l / 2 - 0.01, 0, 0.01, pied, 'fgda'))
def disque(A):
    """Une suspension plate et ronde ; posée à z = 2,45, ses fils finissent au plafond de 2,95."""
    n = 20; A.tour(0, 0, 0, [(0.26, 0), (0.27, 0.045), (0, 0.055)], 'c-blanc', n); A.tour(0, 0, 0, [(0, 0), (0.26, 0)], 'lumiere', n, k=2.5); [A.fuseau((0.2 * math.cos(t), 0.2 * math.sin(t), 0.05), (0.02 * math.cos(t), 0.02 * math.sin(t), HAUT - 2.45), 0.002, 'c-gris', 3, 1, 1, 1) for t in (0.5, 2.6, 4.7)]
# ------ l'ancienne officine
def pied_couvercle(A, z, r, h, b, n=14): A.tour(0, 0, z, [(r, 0), (r * 0.82, h * 0.42), (r * 0.22, h * 0.62), (r * 0.18, h * 0.7)], 'c-ivoire', n); A.tour(0, 0, z + h * 0.68, [(r * 0.16, 0), (r * 0.27, h * 0.16), (0, h * 0.32)], b, 8)
def albarello(v, b):
    """Le pot droit à taille cintrée, son nom de plante au cartouche, son couvercle à bouton."""
    def f(A): BE.tourne(A, 0, 0, 0, [(0.086, 0), (0.074, 0.08), (0.074, 0.13), (0.086, 0.21), (0.066, 0.235)], v, 16); A.tour(0, 0, 0.232, [(0.07, 0), (0.07, 0.014)], b, 16); pied_couvercle(A, 0.246, 0.07, 0.08, b)
    return f
def chevrette(A):
    """La chevrette à sirop : ventre rond sur piédouche, bec devant, anse derrière."""
    A.tour(0, 0, 0, [(0.066, 0), (0.062, 0.014), (0.036, 0.055)], 'c-ivoire', 16); BE.tourne(A, 0, 0, 0.05, [(0.036, 0), (0.09, 0.05), (0.106, 0.105), (0.092, 0.16), (0.05, 0.195), (0.05, 0.225)], 'p-faience-1', 16); A.tour(0, 0, 0.27, [(0.05, 0), (0.06, 0.012), (0, 0.006)], 'c-vert', 16)
    A.fuseau((0.075, 0.02, 0.185), (0.155, 0.045, 0.245), 0.017, 'c-ivoire', 8, 2, 1, 0.85); T = [(-0.05, -0.0, 0.262), (-0.105, 0.0, 0.27), (-0.142, 0.0, 0.235), (-0.142, 0.0, 0.185), (-0.1, 0.0, 0.14)]; [A.fuseau(a, b, 0.011, 'c-vert', 7, 1, 1, 1) for a, b in zip(T, T[1:])]
def vase(A):
    """Le grand vase de montre, 62 cm, couvercle en dôme."""
    A.tour(0, 0, 0, [(0.095, 0), (0.1, 0.02), (0.06, 0.05), (0.05, 0.095)], 'c-ivoire', 18); BE.tourne(A, 0, 0, 0.09, [(0.055, 0), (0.11, 0.06), (0.142, 0.16), (0.146, 0.24), (0.12, 0.315), (0.085, 0.345)], 'p-faience-0', 20); A.tour(0, 0, 0.43, [(0.092, 0), (0.095, 0.022)], 'c-cobalt', 18); pied_couvercle(A, 0.45, 0.094, 0.17, 'c-cobalt', 18)
def bocal_(i, h, r):
    """Un bocal d'herboriste : l'herbe et l'étiquette dorée dans l'image, le col et le bouchon de verre au-dessus."""
    def f(A): BE.tourne(A, 0, 0, 0, [(r, 0), (r, h * 0.74), (r * 0.78, h * 0.82)], 'p-herbes-%d' % i, 16); A.tour(0, 0, h * 0.82, [(r * 0.8, 0), (r * 0.88, h * 0.045), (r * 0.26, h * 0.08)], 'c-verre', 16); A.tour(0, 0, h * 0.9, [(r * 0.2, 0), (r * 0.42, h * 0.045), (0, h * 0.1)], 'c-verre', 10)
    return f
def balance(A):
    """Le trébuchet de laiton : socle à tiroir, colonne, fléau un peu penché, deux plateaux pendus à leurs chaînettes, ses poids."""
    A.bloc(-0.22, 0.22, -0.09, 0.09, 0, 0.055, 'noyer', 'fgdha'); A.bloc(-0.225, 0.225, -0.095, 0.095, 0.045, 0.055, 'noyer', 'fgda'); A.pan(-0.08, 0.08, 0.01, 0.038, 0.0915, 'chene'); A.tour(0, 0.092, 0.018, [(0.007, 0), (0.007, 0.012), (0, 0.014)], 'laiton', 6)
    A.tour(0, 0, 0.055, [(0.045, 0), (0.045, 0.01), (0.012, 0.03), (0.01, 0.16), (0.017, 0.185), (0.009, 0.21), (0.009, 0.36), (0, 0.4)], 'laiton', 8); t = 0.06
    for g in (-1, 1):
        x, z = g * 0.17, 0.39 + g * 0.17 * t; A.fuseau((0, 0.012, 0.39), (x, 0.012, z), 0.0085, 'laiton', 6, 2, 1, 0.5); b = z - 0.225
        for k in range(3): a = 2 * math.pi * k / 3 + math.pi / 2; A.fuseau((x, 0.012, z), (x + 0.056 * math.cos(a), 0.012 + 0.056 * math.sin(a), b + 0.012), 0.0018, 'laiton', 3, 1, 1, 1)
        A.tour(x, 0.012, b, [(0, 0), (0.035, 0.002), (0.06, 0.014)], 'laiton', 14); A.tour(x, 0.012, b, [(0.06, 0.014), (0.034, 0.005), (0, 0.004)], 'laiton', 14)
    A.pan(-0.004, 0.004, 0.31, 0.39, 0.02, 'laiton'); [A.tour(0.09 + q, 0.06, 0.055, [(r, 0), (r, r * 1.7), (r * 0.4, r * 2), (r * 0.6, r * 2.6), (0, r * 2.9)], 'laiton', 8) for q, r in ((0, 0.013), (0.032, 0.01), (0.058, 0.008))]
def mortier(mat, pilon):
    """Le mortier creux et son pilon posé dedans, de biais."""
    def f(A): A.tour(0, 0, 0, [(0.075, 0), (0.075, 0.018), (0.056, 0.035), (0.072, 0.09), (0.098, 0.165), (0.112, 0.188)], mat, 18); A.tour(0, 0, 0, [(0.112, 0.188), (0.096, 0.188), (0.07, 0.09), (0, 0.07)], mat, 18); A.fuseau((0.01, 0.01, 0.09), (0.1, -0.01, 0.255), 0.013, pilon, 9, 1, 1, 1); A.fuseau((-0.004, 0.012, 0.075), (0.016, 0.008, 0.112), 0.024, pilon, 9, 2, 1, 0.7); A.fuseau((0.094, -0.009, 0.245), (0.112, -0.012, 0.278), 0.02, pilon, 9, 3, 1, 0.5); [A.tour(g * 0.106, 0, 0.12, [(0.006, 0), (0.016, 0.012), (0.006, 0.028)], mat, 7) for g in (-1, 1)]
    return f
def alambic(A):
    """L'alambic de cuivre : la cucurbite et son chapiteau, le col de cygne, le réfrigérant et sa fiole."""
    A.bloc(-0.34, 0.34, -0.15, 0.15, 0, 0.03, 'noyer', 'fgdha'); x = -0.16; z = 0.03; A.tour(x, 0, z, [(0.122, 0), (0.122, 0.05)], 'c-bronze', 16); A.tour(x, 0, z + 0.05, [(0.12, 0), (0.148, 0.05), (0.152, 0.1), (0.125, 0.165), (0.064, 0.215)], 'cuivre', 16); A.tour(x, 0, z + 0.262, [(0.066, 0), (0.075, 0.008), (0.062, 0.016)], 'laiton', 16); A.tour(x, 0, z + 0.275, [(0.06, 0), (0.1, 0.04), (0.104, 0.08), (0.07, 0.13), (0.028, 0.17)], 'cuivre', 16)
    T = [(x, z + 0.44), (x + 0.02, z + 0.485), (x + 0.07, z + 0.505), (x + 0.13, z + 0.49), (x + 0.24, z + 0.4), (x + 0.33, z + 0.31), (x + 0.345, z + 0.25)]; [A.fuseau((a, 0, b), (c, 0, d), 0.022 - 0.0015 * i, 'cuivre', 8, 1, 1, 1) for i, ((a, b), (c, d)) in enumerate(zip(T, T[1:]))]
    q = 0.185; A.tour(q, 0, z, [(0.1, 0), (0.1, 0.27), (0.106, 0.285)], 'cuivre', 16); A.tour(q, 0, z, [(0.106, 0.285), (0.09, 0.262), (0, 0.262)], 'c-ciel', 16); [A.tour(q, 0, z + h, [(0.1035, 0), (0.1035, 0.012)], 'laiton', 16) for h in (0.05, 0.2)]
    A.fuseau((q + 0.05, 0.08, z + 0.06), (q + 0.055, 0.13, z + 0.045), 0.009, 'laiton', 6, 1, 1, 1); fiole(A, 0.0, 0.09, 0.03, 0.1, 'c-ambre')
def fiole(A, s, d, z, h, m): r = h * 0.36; A.tour(s, d, z, [(r * 0.9, 0), (r, r * 0.25), (r * 0.75, r * 0.95)], m, 12); A.tour(s, d, z + r * 0.95, [(r * 0.75, 0), (r * 0.28, r * 0.7), (r * 0.26, h * 0.6), (r * 0.36, h * 0.64), (0, h * 0.6)], 'c-verre', 12)
def livre(A):
    """L'herbier ouvert sur son lutrin."""
    for g in (-1, 1):
        n = 3; X = [g * 0.17 * k / n for k in range(n + 1)]; H = [0.0, 0.017, 0.014, 0.004]; P = lambda x, h, t: (x, 0.09 - 0.17 * t - h * 0.35, 0.03 + 0.13 * t + h)
        for (a, b, u, v) in zip(X, X[1:], H, H[1:]): f = lambda x: 0.5 + x / 0.34; A.face([P(a, u, 0), P(b, v, 0), P(b, v, 1), P(a, u, 1)], ('p-page', (f(a), 0.02, f(b), 0.98)), (0, 0.6, 0.8)); A.face([P(a, u, 0), P(b, v, 0), P(b, -0.008, 0), P(a, -0.008, 0)], 'c-ivoire', (0, 1, -0.3))
    P = lambda x, h, t: (x, 0.092 - 0.18 * t - h * 0.35, 0.028 + 0.138 * t + h); A.face([P(-0.18, -0.01, -0.02), P(0.18, -0.01, -0.02), P(0.18, -0.01, 1.03), P(-0.18, -0.01, 1.03)], 'c-prune', (0, 0.6, 0.8)); A.face([P(-0.18, -0.02, -0.02), P(0.18, -0.02, -0.02), P(0.18, -0.02, 1.03), P(-0.18, -0.02, 1.03)], 'noyer', (0, -0.6, -0.8)); A.bloc(-0.15, 0.15, -0.07, 0.1, 0, 0.018, 'noyer', 'fgdha'); A.bloc(-0.12, 0.12, -0.085, -0.07, 0, 0.13, 'noyer', 'fgda'); A.bloc(-0.17, 0.17, 0.095, 0.11, 0.012, 0.034, 'noyer', 'fgdha'); A.pan(0.05, 0.062, 0.0, 0.05, 0.112, 'c-rouge')
def meuble(A):
    """Un petit meuble d'herboriste à seize tiroirs étiquetés : l'image du mur, ses boutons de laiton en volume."""
    w, h, p = 0.3, 0.42, 0.13; A.bloc(-w, w, -p, p, 0, h, 'noyer', 'gda'); A.pan(-w + 0.02, w - 0.02, 0.03, h - 0.02, p - 0.004, ('t-tiroirs', (0.02, 0.0125, 0.98, 0.5))); [A.bloc(a, b, p - 0.004, p + 0.004, 0.0, h, 'noyer', 'fgd') for a, b in ((-w, -w + 0.02), (w - 0.02, w))]; A.pan(-w, w, 0, 0.03, p + 0.004, 'noyer'); A.bloc(-w - 0.015, w + 0.015, -p - 0.01, p + 0.02, h - 0.02, h + 0.008, 'noyer', 'fgdhab')
def opaline(A): A.tour(0, 0, 0.16, [(0.007, 0), (0.007, HAUT - 2.2 - 0.16)], 'laiton', 6); A.tour(0, 0, 0.13, [(0.05, 0), (0.012, 0.05)], 'laiton', 10); A.tour(0, 0, 0, [(0.17, 0), (0.16, 0.035), (0.11, 0.1), (0.05, 0.135)], 'lumiere', 16, k=1.9); A.tour(0, 0, 0, [(0.17, 0.0), (0.11, 0.095), (0, 0.12)], 'lumiere', 16, k=2.6); A.tour(0, 0, 0.0, [(0.172, -0.003), (0.172, 0.007)], 'c-vert', 16)
def savons(A): R = random.Random(6); [boite(A, x, 0, 0, 0.085, 0.055, h, i, a) for x, h, i, a in ((-0.2, 0.16, 8, 0.1), (-0.1, 0.18, 0, -0.06))]; [flacon(A, x, d, 0, 0.034, h, 'p-ambre', 'c-noir', b, 12) for x, d, h, b in ((0.02, 0.0, 0.2, False), (0.11, 0.03, 0.17, False), (0.2, -0.01, 0.22, True))]; pot(A, -0.03, 0.09, 0, 0.034, 'c-ivoire', 'laiton'); pot(A, -0.16, 0.1, 0, 0.034, 'c-ivoire', 'laiton')


PIECES = {
    'tube-geant': tube_geant, 'flacon-geant': flacon_geant, 'etuis-vert': pyramide(0, 8), 'etuis-orange': pyramide(3, 6), 'etuis-bleu': pyramide(1, 4, 3), 'gamme': gamme, 'solaires': solaires, 'bebe': bebe, 'tensiometre': tension, 'pese-bebe': pese_bebe, 'cannes': cannes, 'aloes': aloes,
    'gondole-soins': gondole((('corps', 0), ('visage', 2)), 8, 1, 'c-vert'), 'gondole-sante': gondole((('sante', 0), ('solaire', 1)), 3, 6, 'c-orange'), 'ecran': ecran, 'pastilles': pastilles, 'gel': gel, 'sac': sac,
    'cube-bas': cube(0.32, 0.12, 'laque'), 'cube-haut': cube(0.3, 0.3, 'laque'), 'cube-vert': cube(0.3, 0.2, 'vert'), 'socle-noyer': cube(0.3, 0.16, 'noyer', 'laiton'), 'disque': disque,
    'affiche-soleil': BE.image('image-soleil', 'laque'), 'affiche-feuille': BE.image('image-feuille', 'laque'), 'cadre-plante': BE.image('image-plante', 'noyer'),
    'albarello-bleu': albarello('p-faience-0', 'c-cobalt'), 'albarello-vert': albarello('p-faience-1', 'c-vert'), 'chevrette': chevrette, 'vase': vase, 'bocal-herbes': bocal_(0, 0.3, 0.075), 'bocal-fleurs': bocal_(1, 0.36, 0.08), 'bocal-lavande': bocal_(2, 0.25, 0.07),
    'balance': balance, 'mortier-bronze': mortier('laiton', 'laiton'), 'mortier-blanc': mortier('c-blanc', 'chene'), 'alambic': alambic, 'livre': livre, 'meuble': meuble, 'opaline': opaline, 'preparations': savons}


# ---------------------------------------------------------------- l'adresse
def salle(A, style='moderne', travees=(), gauche=(), droite=(), vitrines=(), comptoirs=(), ton=None, sol=None, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes, `moderne` ou `ancien`. `travees` : le mur du fond de gauche à droite, un nom de `CLAIRES` ou d'`ANCIENNES` par travée ; `-nom` : sans
    son mot au bandeau (un mot ne se lit qu'une fois par boutique) ; `None` : un pan uni, à garnir d'une affiche. Il en faut `(largeur - 0,12) / 1,06`, à 12 % près. `gauche`, `droite` : trois
    travées par mur de côté, de la gauche vers la droite de qui leur fait face ; vide : mur uni. `vitrines`, `comptoirs` : [(s0, s1)] ; `ton` : la matière des pans unis."""
    if style not in ('moderne', 'ancien'): raise SystemExit('%s : décor inconnu : %s' % (A.cle, style))
    if haut > HAUT + 1e-9: raise SystemExit('%s : plafond à %.2f m, les suspensions finissent à %.2f' % (A.cle, haut, HAUT))
    neuf = style == 'moderne'; bon = CLAIRES if neuf else ANCIENNES; s0, s1 = 0.06, A.L - 0.06; w = (s1 - s0) / max(1, len(travees)); z0, z1 = SOL + RAYONS[0], SOL + RAYONS[1]; ton = ton or ('c-menthe' if neuf else 'vert'); bois = 'laque' if neuf else 'noyer'
    for q in (*travees, *gauche, *droite):
        if q is not None and q.lstrip('-') not in bon: raise SystemExit('%s : travée inconnue en %s : %s' % (A.cle, style, q))
    if not 0.93 <= w / TRAVEE <= 1.13: raise SystemExit('%s : %d travées de %.2f m, il en faut environ %d' % (A.cle, len(travees), w, round((s1 - s0) / TRAVEE)))
    sol = sol or ('dalle' if neuf else 'chene')
    def mur(noms, l, w, P, n, bas=True):
        """Un mur de `noms` large de `l` : `P(x, r)`, le point à `x` m de sa gauche et à `r` m devant lui (sans sa hauteur) ; `n` : vers la salle."""
        F = lambda x0, x1, y0, y1, r, mat, **o: A.face([(*P(x0, r), y0), (*P(x1, r), y0), (*P(x1, r), y1), (*P(x0, r), y1)], mat, n, o.get('fin', 1.3), o.get('k'))
        def dessus(x0, x1, r0, r1, z, mat, g=1, k=None): A.face([(*P(x0, r1), z), (*P(x1, r1), z), (*P(x1, r0), z), (*P(x0, r0), z)], mat, (0, 0, g), 1.3, k)
        def flanc(x, r0, r1, y0, y1, mat, g): a, b = P(x, r0), P(x, r1); c, d = P(x + g, r0), P(x, r0); A.face([(*a, y0), (*b, y0), (*b, y1), (*a, y1)], mat, (c[0] - d[0], c[1] - d[1], 0))
        f = 0.3 if bas else 0.0; h = 0.2; b0 = z1; b1 = z1 + 0.2; n_ = len(noms); envers = [False] * n_
        for k in range(1, n_): envers[k] = bool(noms[k]) and (noms[k - 1] or '').lstrip('-') == noms[k].lstrip('-') and not envers[k - 1]      # deux travées pareilles côte à côte : l'une est retournée
        for k, q in enumerate(noms):
            x0, x1 = w * k, w * (k + 1)
            if q is None: F(x0, x1, z0, z1, 0.02, ton)
            else: F(x0, x1, z0, z1, 0.0, ('t-' + q.lstrip('-'), (0.004, 0.003, 0.996, 0.997) if not envers[k] else (0.996, 0.003, 0.004, 0.997)))
            if q and not q.startswith('-') and q in MOTS: m = (x0 + x1) / 2; l_ = min(0.86, w * 0.84); F(m - l_ / 2, m + l_ / 2, b0 + 0.03, b0 + 0.03 + l_ / 6, h + 0.006, ('m-' + q, (0, 0.02, 1, 0.98)))
        # le bandeau, la gorge éclairée dessous, la corniche
        F(0, l, b0, b1, h, 'vert' if neuf else 'noyer'); dessus(0, l, 0, h, b0, bois, -1); dessus(0, l, 0.04, h - 0.03, b0 - 0.003, 'lumiere', -1, 2.5)
        if neuf: F(0, l, b1, haut, h - 0.05, 'laque'); dessus(0, l, h - 0.05, h, b1, 'laque')
        else: A.part += '+'; [A.face([(*P(0, r0), y0), (*P(l, r0), y0), (*P(l, r1), y1), (*P(0, r1), y1)], m, tuple(np.array(n) * 1.0 + np.array((0, 0, -0.7 if r1 > r0 else 0.2))), 1.4) for r0, y0, r1, y1, m in ((h, b1, h + 0.05, b1 + 0.03, 'noyer'), (h + 0.05, b1 + 0.03, h + 0.05, b1 + 0.05, 'laiton'), (h + 0.05, b1 + 0.05, h + 0.14, haut, 'noyer'))]; F(0, l, b0 + 0.004, b0 + 0.014, h + 0.003, 'laiton')
        # le meuble bas
        if bas:
            F(0, l, SOL, SOL + 0.08, f - 0.03, 'c-noir'); dessus(0, l, 0, f + 0.02, z0, 'laque' if neuf else 'noyer'); F(0, l, z0 - 0.03, z0, f + 0.02, 'laque' if neuf else 'noyer'); F(0, l, SOL + 0.08, z0 - 0.03, f, bois)
            for k in range(n_):
                x0, x1 = w * k, w * (k + 1); y0, y1 = SOL + 0.08, z0 - 0.03; q = (noms[k] or '').lstrip('-')
                if neuf: [F(x0 + 0.02, x1 - 0.02, y, y + 0.012, f + 0.003, 'c-gris') for y in ((y0 + 0.24, y0 + 0.48) if q == 'ordonnance' else (y1 - 0.02,))]; F(x0 - 0.004, x0 + 0.004, y0, y1, f + 0.003, 'c-gris'); q == 'ordonnance' or F((x0 + x1) / 2 - 0.003, (x0 + x1) / 2 + 0.003, y0, y1, f + 0.003, 'c-gris')
                else: F(x0 + 0.06, x1 - 0.06, y0 + 0.03, y1 - 0.02, f + 0.003, ('t-tiroirs', (0.0, 0.005, 1, 0.5))) if k % 2 == 0 else [(F(a, b, y0 + 0.06, y1 - 0.05, f + 0.003, 'laiton'), F(a + 0.01, b - 0.01, y0 + 0.07, y1 - 0.06, f + 0.005, 'noyer')) for a, b in ((x0 + 0.08, (x0 + x1) / 2 - 0.03), ((x0 + x1) / 2 + 0.03, x1 - 0.08))]
        # les montants, en volume : ils cachent le raccord de deux travées
        for k in range(n_ + 1):
            x = w * k; e = 0.022 if neuf else 0.045; r = 0.17 if neuf else 0.12; a, b = max(0, x - e), min(l, x + e)
            F(a, b, z0, z1, r, bois); a > 0 and flanc(a, 0, r, z0, z1, bois, -1); b < l and flanc(b, 0, r, z0, z1, bois, 1)
            if not neuf: F(max(0, x - 0.012), min(l, x + 0.012), z0 + 0.12, z1 - 0.14, r + 0.003, 'laiton'); A.part += "'"; F(max(0, x - 0.06), min(l, x + 0.06), z1 - 0.1, z1, r + 0.03, 'noyer'); F(max(0, x - 0.06), min(l, x + 0.06), z1 - 0.115, z1 - 0.1, r + 0.032, 'laiton'); F(max(0, x - 0.055), min(l, x + 0.055), z0, z0 + 0.1, r + 0.02, 'noyer')
    with A.dedans():
        n = round((prof - 0.07) / 0.24) if sol == 'chene' else 6
        for k in range(n): a, b = -prof + (prof - 0.07) * k / n, -prof + (prof - 0.07) * (k + 1) / n; A.part = 'sol%d' % k; A.plat(s0, s1, a, b, SOL, sol, True, 1.4)
        if sol != 'chene':                                                          # les joints du carrelage
            A.part = 'joint'; [A.plat(s0, s1, d - 0.003, d + 0.003, SOL + 0.002, 'c-gris') for d in np.arange(-prof + 0.6, -0.1, 0.6)]; [A.plat(s - 0.003, s + 0.003, -prof + 0.3, -0.07, SOL + 0.002, 'c-gris') for s in np.arange(s0 + 0.55, s1 - 0.1, 0.6)]
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'laque', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'laque', 1.5, dos=True)
        A.part = 'fond'; mur(travees, s1 - s0, w, lambda x, r: (s0 + x, -prof + r), (0, 1, 0)); p = prof - 0.09
        for noms, x, q in ((gauche, s0, 1), (droite, s1, -1)):
            A.part = 'cote%d' % q
            if noms: mur(noms, p, p / len(noms), lambda y, r: (x + q * r, -0.09 - y if q > 0 else -prof + y), (q, 0, 0), False); A.joue(x + q * 0.012, -prof, -0.09, SOL, z0, bois, q, 1.0); A.joue(x + q * 0.16, -prof, -0.09, SOL + 0.08, z0 - 0.03, bois, q, 1.0); A.plat(min(x, x + q * 0.18), max(x, x + q * 0.18), -prof, -0.09, z0, bois); A.pan(min(x, x + q * 0.2), max(x, x + q * 0.2), SOL, haut, -0.085, bois); A.joue(x + q * 0.18, -prof, -0.09, z0 - 0.03, z0, bois, q)
            else: A.joue(x, -prof, -0.07, SOL, haut, ton, q, 1.0); A.joue(x + q * 0.012, -prof, -0.07, SOL, SOL + 0.12, bois, q, 1.2); neuf or A.joue(x + q * 0.012, -prof, -0.07, SOL + 0.12, SOL + 1.0, 'noyer', q, 1.2); neuf or A.joue(x + q * 0.014, -prof, -0.07, SOL + 0.99, SOL + 1.01, 'laiton', q, 1.2)
        if neuf: A.part = 'dalles'; [A.plat(s - 0.3, s + 0.3, d - 0.05, d + 0.05, haut - 0.006, 'lumiere', False, k=2.5) for d in (-0.75, -1.7) for s in np.arange(s0 + 0.7, s1 - 0.4, 1.35)]
        for i, (a, b) in enumerate(comptoirs):
            A.part = 'comptoir%d' % i; q = COMPTOIR; d0, d1 = -2.15, -1.6
            if neuf:                                                                # un poste de vente : coins coupés, un pan vert, une ligne de lumière au pied
                c = 0.09; P = [(a, d0), (a, d1 - c), (a + c * 0.3, d1 - c * 0.3), (a + c, d1), (b - c, d1), (b - c * 0.3, d1 - c * 0.3), (b, d1 - c), (b, d0)]
                for (x0, y0), (x1, y1) in zip(P, P[1:]): v = (y0 - y1, x1 - x0, 0); A.face([(x0, y0, SOL + 0.09), (x1, y1, SOL + 0.09), (x1, y1, q - 0.04), (x0, y0, q - 0.04)], 'laque', v, 0.7)
                A.bloc(a + 0.05, b - 0.05, d0 + 0.02, d1 - 0.05, SOL, SOL + 0.09, 'c-noir', 'fgd'); A.pan(a + 0.1, b - 0.1, SOL + 0.075, SOL + 0.09, d1 - 0.02, 'lumiere', k=2.2); A.pan(a + 0.16, b - 0.16, SOL + 0.2, q - 0.14, d1 + 0.004, 'vert', 0.6); A.pan(a + 0.16, b - 0.16, q - 0.14, q - 0.128, d1 + 0.006, 'chene')
                A.bloc(a - 0.03, b + 0.03, d0 - 0.03, d1 + 0.04, q - 0.04, q, 'chene', 'fgdha', 0.8)
            else:
                A.bloc(a, b, d0, d1, SOL + 0.08, q - 0.05, 'noyer', 'gd', 0.7); A.pan(a, b, SOL, SOL + 0.1, d1 + 0.02, 'noyer'); A.bloc(a - 0.05, b + 0.05, d0 - 0.04, d1 + 0.06, q - 0.05, q, 'noyer', 'fgdh', 0.7); A.pan(a - 0.05, b + 0.05, q - 0.03, q - 0.022, d1 + 0.062, 'laiton'); n = max(1, round((b - a) / 0.6)); l = (b - a) / n; A.pan(a, b, SOL + 0.1, q - 0.05, d1 - 0.004, 'noyer', 0.7)
                for k in range(n): E.panneau(A, a + l * k + 0.05, a + l * (k + 1) - 0.05, SOL + 0.13, q - 0.12, d1 + 0.012, 'noyer', 0.02, 0.05); A.pan(a + l * k + 0.12, a + l * (k + 1) - 0.12, q - 0.09, q - 0.082, d1 + 0.014, 'laiton')
                for k in range(n + 1): x = a + l * k; A.pan(max(a, x - 0.035), min(b, x + 0.035), SOL + 0.1, q - 0.05, d1 + 0.022, 'noyer')
        for i, (a, b) in enumerate(vitrines): A.part = 'vitrine%d' % i; A.bloc(a, b, -0.85, -0.06, VITRINE - 0.05, VITRINE, 'laque' if neuf else 'noyer', 'ha', 0.7); A.pan(a, b, SOL, VITRINE - 0.05, -0.83, bois, 0.9, dos=True); neuf or A.plat(a + 0.06, b - 0.06, -0.79, -0.12, VITRINE + 0.004, 'vert', True, 0.7)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)


V, C, G, AFFICHE = VITRINE, COMPTOIR, GONDOLE, 1.75
SALLE = dict(style='moderne', travees=('visage', 'corps', None, 'solaire', 'ordonnance', '-ordonnance', 'sante', 'bebe'), gauche=('-corps', '-visage', '-sante'), vitrines=((0.2, 5.44), (6.95, 8.2)), comptoirs=((4.3, 5.5), (5.9, 7.1)))
# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MURALES = ('affiche-soleil', 'affiche-feuille', 'cadre-plante')  # la sonde : le dos au mur
MODELE = [
    ('cube-bas', 0.4, -0.5, V), ('tube-geant', 0.4, -0.5, V + 0.12), ('cube-haut', 0.72, -0.5, V), ('flacon-geant', 0.72, -0.5, V + 0.3), ('etuis-vert', 1.12, -0.55, V), ('etuis-orange', 1.6, -0.55, V), ('etuis-bleu', 2.0, -0.55, V), ('gamme', 2.61, -0.5, V), ('solaires', 3.4, -0.5, V), ('bebe', 4.2, -0.5, V), ('alambic', 5.0, -0.5, V),
    ('cube-vert', 7.11, -0.55, V), ('vase', 7.11, -0.55, V + 0.2), ('socle-noyer', 7.42, -0.55, V), ('chevrette', 7.4, -0.55, V + 0.16), ('meuble', 7.88, -0.6, V), ('balance', 0.55, -0.2, V), ('tensiometre', 1.0, -0.2, V), ('pese-bebe', 1.85, -0.26, V), ('mortier-bronze', 2.62, -0.19, V), ('mortier-blanc', 3.03, -0.19, V), ('livre', 4.2, -0.2, V),
    ('bocal-herbes', 7.05, -0.22, V), ('albarello-vert', 7.32, -0.22, V), ('bocal-fleurs', 7.65, -0.25, V), ('bocal-lavande', 7.95, -0.25, V), ('albarello-bleu', 0.7, -2.8, SOL + 0.85), ('gondole-soins', 1.2, -1.45, SOL), ('gondole-sante', 2.6, -1.45, SOL), ('cannes', 3.4, -1.2, SOL), ('gel', 5.2, -1.15, SOL),
    ('ecran', 4.75, -1.85, C), ('pastilles', 5.25, -1.75, C), ('sac', 6.1, -1.8, C), ('aloes', 6.45, -1.8, C), ('preparations', 6.85, -1.8, C), ('disque', 4.9, -1.3, 2.45), ('disque', 6.5, -1.3, 2.45), ('opaline', 1.6, -1.3, 2.2), ('opaline', 3.0, -1.3, 2.2),
    ('affiche-feuille', 2.72, -2.95, AFFICHE), ('affiche-soleil', L - 0.09, -0.65, AFFICHE, -90), ('cadre-plante', L - 0.09, -1.5, AFFICHE, -90)]


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.45), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.45, 'noyer', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'noyer', 'fab')
        for a, b in ((0.0, 0.27), (2.79, 2.86), (5.38, 5.64), (6.76, 7.02), (8.13, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'noyer', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'noyer', 'fbh'); A.face([(0, 0.15, 3.31), (L, 0.15, 3.31), (L, 1.2, 3.19), (0, 1.2, 3.19)], 'noyer', (0, 0, 1)); A.pan(0, L, 2.77, 3.19, 1.2, 'noyer')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc : une vieille officine étroite, une grande pharmacie moderne ; `modele()` ne les lit pas
DEMOS = {
    'etroite': dict(largeur=4.5, porte=(3.2, 4.3), salle=dict(style='ancien', travees=('faience', 'niche', 'bocaux', 'chevrettes'), gauche=('-tiroirs', '-bocaux', '-etuis'), droite=('-tiroirs', '-faience', '-tiroirs'), vitrines=((0.2, 3.0),), comptoirs=((0.75, 2.85),)),
        lampes=[(s, -1.2, 2.35, 1.3) for s in (0.9, 2.3, 3.7)] + [(s, -0.3, 2.55, 0.6) for s in (0.8, 2.2)] + [(s, -2.0, 2.6, 0.9) for s in (1.5, 3.4)], pieces=[
        ('alambic', 0.68, -0.46, V, 6), ('meuble', 1.37, -0.6, V, 0), ('albarello-bleu', 1.22, -0.6, V + 0.428, 5), ('mortier-bronze', 1.3, -0.26, V, 20), ('livre', 1.72, -0.25, V, -6), ('socle-noyer', 2.12, -0.55, V, 5), ('vase', 2.12, -0.55, V + 0.16), ('chevrette', 2.62, -0.4, V, -8),
        ('balance', 1.3, -1.85, C, -8), ('bocal-lavande', 1.85, -1.88, C), ('bocal-fleurs', 2.06, -1.9, C), ('opaline', 2.27, -1.35, 2.2)]),
    'large': dict(largeur=11.0, porte=(5.0, 6.2), salle=dict(style='moderne', travees=('visage', 'corps', None, 'solaire', 'bebe', 'sante', '-ordonnance', 'ordonnance', '-ordonnance', None), gauche=('-sante', '-visage', '-corps'), vitrines=((0.2, 4.8), (6.4, 10.8)), comptoirs=((6.6, 7.85), (8.3, 9.55))),
        lampes=[*LAMPES, (9.0, -1.15, 2.6, 1.05), (10.3, -1.15, 2.6, 1.05), (9.6, -2.0, 2.7, 0.8), (10.0, -0.3, 2.55, 0.6)], pieces=[
        ('cube-haut', 0.75, -0.5, V, 6), ('tube-geant', 0.75, -0.5, V + 0.3, 6), ('etuis-vert', 1.45, -0.45, V, -5), ('gamme', 2.6, -0.45, V), ('cube-vert', 3.5, -0.5, V, 8), ('flacon-geant', 3.5, -0.5, V + 0.2), ('etuis-bleu', 4.15, -0.42, V, 6),
        ('bebe', 7.0, -0.42, V), ('pese-bebe', 7.95, -0.45, V, 8), ('solaires', 9.0, -0.45, V), ('tensiometre', 10.1, -0.4, V, -8),
        ('gondole-soins', 2.9, -1.55, SOL, 0), ('ecran', 7.1, -1.85, C), ('ecran', 8.8, -1.85, C), ('sac', 9.3, -1.8, C, 12), ('affiche-feuille', 2.78, -2.95, AFFICHE), ('affiche-soleil', 10.4, -2.95, AFFICHE), ('disque', 6.75, -1.35, 2.45), ('disque', 9.3, -1.35, 2.45)]),
}
