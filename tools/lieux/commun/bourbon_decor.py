"""Arbres, mobilier et bateaux du lieu `bourbon` (T783, étape 4) : les arbres relevés, chacun à sa taille, sous un houppier en coque
de feuilles ; réverbères, bancs, corbeilles, bacs et bornes du quai ; péniches à quai. Choix et coûts : docs/details-bourbon.md."""
import math

import numpy as np

import zones_royale_platanes as PL
from facade_quais import peniche
from mobilier_rue import rue
from zones_outils import VERS_SOLEIL

# la porte vers `esplanade` (fiche de ce lieu) : point et direction de sortie ; les arbres d'au-delà sont à lui
OUEST, SORTIE = (-264.7, -451.3), (-0.88478, -0.46601)
PORTE, LIBRE, HAUT_PORTE = 40.0, 7.0, 7.0                                       # près de la porte (m), couloir gardé de part et d'autre, dessous des couronnes
ANCIENS = ((-279.1, -446.1), (-283.8, -474.2), (-293.4, -479.4))                # au-delà de la porte, ceux que `esplanade` connaît déjà
TEINTE = (1.08, 0.94, 1.6)                                                      # platanes d'été, moins vifs que ceux de la rue Royale
PIERRE, SOCLE = (196, 190, 176), (178, 172, 158)                                  # bacs de la porte ouest
PENICHES = ((-113.0, 34.0, 5.0, (40, 62, 54), (150, 62, 46), True), (-158.0, 38.0, 5.2, (38, 50, 74), (196, 186, 164), False), (-213.0, 34.0, 5.0, (74, 44, 40), (84, 104, 92), True))


def sortie(x, y):
    """(distance à la porte ouest comptée vers `esplanade`, écart à son axe)."""
    dx, dy = x - OUEST[0], y - OUEST[1]; return dx * SORTIE[0] + dy * SORTIE[1], dx * SORTIE[1] - dy * SORTIE[0]


def echelle(haut): return min(1.28, max(0.66, (haut or 13.0) / 14.5))


def dessous(x, y, ech):
    """Hauteur du bas de la couronne : on passe et la caméra passe dessous ; plus haut devant la porte ouest."""
    s, t = sortie(x, y); b = max(4.3, 5.3 * ech); return max(b, HAUT_PORTE) if math.hypot(s, t) < PORTE else b


def houppier(H, x, y, rot, ech):
    """Une coque de touffes tournées vers le dehors autour de trois cartes sombres croisées : pleine vue d'en dessous comme de loin, éclairée
    comme une masse ronde (chaque touffe prend la lumière de sa place, pas celle de son inclinaison)."""
    r = np.random.RandomState((int(abs(x) * 10) * 7919 + int(abs(y) * 10)) % 2 ** 31); zb = dessous(x, y, ech); R = 4.1 * ech; V = max(2.3, (15.2 * ech - zb) / 2); cz = zb + V
    n = 14 if ech > 0.85 else 10; ton = 0.92 + 0.16 * r.rand(); a0 = r.rand() * 6.283
    def pose(c, nn, l, lum, deux):
        k = math.hypot(nn[0], nn[1]); u = (-nn[1] / k, nn[0] / k, 0.0) if k > 0.05 else (1.0, 0.0, 0.0); w = (nn[1] * u[2] - nn[2] * u[1], nn[2] * u[0] - nn[0] * u[2], nn[0] * u[1] - nn[1] * u[0])
        if w[2] < 0: u, w = tuple(-q for q in u), tuple(-q for q in w)
        P = [tuple(c[i] + su * u[i] * l / 2 + sv * w[i] * l / 2 for i in range(3)) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        bas = max(0.0, zb - min(q[2] for q in P)); P = [(q[0], q[1], q[2] + bas) for q in P]          # aucune feuille ne pend sous la hauteur voulue
        case = int(r.rand() * 2); u0, u1 = (case * PL.CASE_U + 1.5) / PL.L_AT, ((case + 1) * PL.CASE_U - 1.5) / PL.L_AT
        if r.rand() < 0.5: u0, u1 = u1, u0
        U = [(u0, 1 - 1.5 / PL.H_AT), (u1, 1 - 1.5 / PL.H_AT), (u1, 1.5 / PL.H_AT), (u0, 1.5 / PL.H_AT)]
        C = [[q * e * ton * (0.88 if i < 2 else 1.08) for q, e in zip(lum, TEINTE)] for i in range(4)]
        for s in ((1, -1) if deux else (1,)): H.face(P, tuple(s * q for q in nn), uv=U, color=C)
    for i in range(n):
        h = 1 - 2 * (i + 0.5) / n; a = a0 + i * 2.39996 + 0.5 * (r.rand() - 0.5); k = math.sqrt(1 - h * h); d = (k * math.cos(a), k * math.sin(a), h); e = 0.7 + 0.2 * r.rand()
        c = (x + d[0] * R * e, y + d[1] * R * e, cz + d[2] * V * (e - 0.06)); nn = [d[j] + 0.75 * (r.rand() - 0.5) for j in range(3)]; L = math.sqrt(sum(q * q for q in nn)); nn = tuple(q / L for q in nn)
        nl = sum(p * q for p, q in zip(d, VERS_SOLEIL)); ciel = 0.5 + 0.5 * h
        if H.o.a_l_ombre(*c): lum = tuple(q * (0.75 + 0.35 * ciel) for q in (0.44, 0.5, 0.5))
        else: f = max(0.0, nl); g = max(0.0, -nl); lum = (0.5 + 0.12 * ciel + 0.52 * f + 0.1 * g, 0.54 + 0.12 * ciel + 0.46 * f + 0.14 * g, 0.48 + 0.16 * ciel + 0.34 * f)
        pose(c, nn, min(1.18 * R, 1.5 * V) * (0.92 + 0.2 * r.rand()), lum, False)
    for i in range(3):                                                         # le coeur : deux cartes debout, une à plat qui ferme le dessous
        a = a0 + 1.57 * i; nn = (0.0, 0.0, -1.0) if i == 2 else (math.cos(a), math.sin(a), 0.0); pose((x, y, cz - (0.35 * V if i == 2 else 0.0)), nn, 1.75 * min(R, V) if i < 2 else 1.6 * R, (0.4, 0.45, 0.42), True)


def arbres(B):
    """Les arbres de la Ville et du plan, tous, à leur place et à leur taille, sauf ceux de la chaussée, des murs et du lieu voisin."""
    d, p = B.d, B.p; B.troncs = []; pts = []
    for q, haut in [(a['p'], a.get('haut')) for a in sorted(d['ville']['arbres'], key=lambda a: (-(a.get('haut') or 0), *a['p']))] + [(a['p'], None) for a in d['arbres'] if 'p' in a]:
        x, y = (round(v, 2) for v in q); s, t = sortie(x, y); P, T = p.profondeur(x, y), p.travers(x, y)
        if s > -1.5 and not any(math.dist((x, y), a) < 0.2 for a in ANCIENS) or s > -14 and abs(t) < LIBRE or P < 9 and abs(T) < B.s['gorge'] + 4: continue
        if any(math.dist((x, y), a) < 4.0 for a in pts) or not B.ok(x, y, 0.5, bord=1.0): continue
        pts.append((x, y)); h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; rot, ech = round(h * 6.283, 3), round(echelle(haut), 3)
        B.poses.setdefault('platane', []).extend([x, 0.0, -y, rot, ech]); houppier(B.H, x, y, rot, ech); B.troncs.append((x, y, 'platane'))
    jouable = p.elargir(p.jouable, 1.0)
    for x, y, _ in B.troncs:
        if p.lire(jouable, x, y): B.solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
        B.prendre(x, y, 0.45)


def bordure(B, x, y, n, loin=30.0):
    """Distance de (x, y) à la chaussée dans la direction `n`, ou rien."""
    return next((k * 0.1 for k in range(5, int(loin * 10)) if B.p.lire(B.p.chaussee, x + n[0] * k * 0.1, y + n[1] * k * 0.1)), None)


def le_long(P, pas, debut):
    """Points tous les `pas` m sur la ligne brisée : (x, y, direction)."""
    s = debut
    for a, b in zip(P, P[1:]):
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        while s < L: yield a[0] + t[0] * s, a[1] + t[1] * s, t; s += pas
        s -= L


def essais(e=0.0): return [e + s * k * 0.8 for k in range(8) for s in ((1, -1) if k else (1,))]


def libre(B, x, y, ray):
    s, t = sortie(x, y); return s < -1.0 and not (s > -30 and abs(t) < LIBRE) and B.ok(x, y, ray) and B.degage(x, y, ray * 0.6)


def meubler(B, quais, grilles):
    """Mobilier du quai. Côté Seine : réverbères et bancs à la bordure, les bancs tournés vers le fleuve ; côté palais : réverbères en quinconce, bornes devant le perron."""
    def piece(nom, x, y, rot, ray, *k): _, s, m = B.boite(rot)(x, y); F = B.boite(rot)(x, y)[0]; getattr(rue(F, s, m), nom)(0.0, 0.0, *k); B.prendre(x, y, ray)
    def lampe(x, y, t):
        rot = math.atan2(t[1], t[0]) - math.pi / 2; rot = (rot + math.pi / 2) % math.pi - math.pi / 2; F, s, m = B.boite(rot)(x, y); s(0.0, 0.0, 0.18, 0.18, 'zone-reverbere', 5.4); m.append(['reverbere', 0.0, 0.0, 0]); B.prendre(x, y, 0.5)
        B.poses.setdefault('reverbere', []).extend([round(x, 2), 0.0, round(-y, 2), round(rot, 4), 1.0]); B.ombre(x, y, 0.12, 0.12, 5.0, 0.6)
    for P, cote in ((quais[0], 1), (quais[1], 1), *((g, -1) for g in grilles)):
        for q, (x, y, t) in enumerate(le_long(P, 13.0, 8.0)):
            n = (-t[1] * cote, t[0] * cote); fond = next((k * 0.1 for k in range(0, 40) if B.ok(x + n[0] * k * 0.1, y + n[1] * k * 0.1, 0.4)), None); b = bordure(B, x, y, n)
            if fond is None or b is None or b - fond < 2.6: continue
            au = lambda e, r: (x + t[0] * e + n[0] * (b - r), y + t[1] * e + n[1] * (b - r))
            if q % 2 == 0:
                c = next((au(e, 0.65) for e in essais() if libre(B, *au(e, 0.65), 0.35)), None)
                if c: lampe(*c, t)
            elif cote > 0 and b - fond > 3.6:
                h = math.atan2(-n[1], -n[0]); c = next((e for e in essais() if libre(B, *au(e, 1.0), 0.7) and all(libre(B, *au(e + w, 1.0), 0.4) for w in (-0.8, 0.8)) and B.devant(*au(e, 1.0), h, 0.55)), None)
                if c is None: continue
                B.banc_simple(*au(c, 1.0), h)
                if q % 4 == 1 and libre(B, *au(c + 1.9, 0.8), 0.35): piece('corbeille', *au(c + 1.9, 0.8), 0.0, 0.35)
    for x in np.arange(-30.0, 31.0, 5.0):                                       # bornes de pierre à la bordure devant le perron, un corps et un fauteuil passent entre deux
        b = bordure(B, float(x), -376.0, (0, 1))
        if b and libre(B, float(x), -376.0 + b - 0.45, 0.25): piece('borne', float(x), -376.0 + b - 0.45, 0.0, 0.3)
    # T788 : la porte est à pied. Sans elles, une voiture butait à 1,7 m plus loin sur le bord de la place, sans rien de dessiné ; un corps passe entre deux, pas un véhicule.
    # B1246 : d'un parapet à l'autre, trottoirs compris. Les files automatiques sortent à x = ±5 : 2,1 m entre leurs deux bornes. B1247 : `rv`, leur largeur pour un véhicule (la moto est aussi fine qu'un corps)
    for x, rv in ((1.65, 0.75), (3.7, 1.05), (6.2, 1.05), (8.2, 0.75), (10.1, 0.75), (12.0, 0.75), (13.9, 0.75), (15.8, 0.75), (17.6, 0.75)):
        for s in (-1, 1): piece('borne', s * x, -170.8, 0.0, 0.3); B.solides[-1]['rv'] = rv
    for s in (-9.0, -14.0, -19.0):                                                    # bacs plantés de part et d'autre de la porte ouest, sur les trottoirs, le long du passage
        for c in (-1, 1):
            q = next(((OUEST[0] + SORTIE[0] * s + SORTIE[1] * c * w, OUEST[1] + SORTIE[1] * s - SORTIE[0] * c * w) for w in np.arange(LIBRE + 0.8, 22.0, 0.4)
                      if all(libre(B, OUEST[0] + SORTIE[0] * (s + e) + SORTIE[1] * c * w, OUEST[1] + SORTIE[1] * (s + e) - SORTIE[0] * c * w, 0.75) for e in (-1.2, 0.0, 1.2))), None)
            if q: bac(B, float(q[0]), float(q[1]), math.atan2(SORTIE[1], SORTIE[0]) - math.pi / 2 + math.pi)


def bac(B, x, y, rot):
    """Bac de pierre bas, socle et bandeau débordants, planté de touffes de feuilles et de fleurs blanches : on voit par-dessus."""
    F, s, m = B.boite(rot)(x, y); F.bloc(-0.44, -1.14, 0.44, 1.14, 0.0, 0.1, SOCLE, 'hsnoe'); F.bloc(-0.4, -1.1, 0.4, 1.1, 0.1, 0.52, PIERRE, 'snoe'); F.bloc(-0.47, -1.17, 0.47, 1.17, 0.52, 0.62, SOCLE, 'hbsnoe'); F.bloc(-0.36, -1.06, 0.36, 1.06, 0.62, 0.64, (62, 54, 42), 'h')
    s(0.0, 0.0, 0.47, 1.17, 'zone-jardiniere', 1.1); m.append(['jardiniere', 0.0, 0.0, 0]); B.prendre(x, y, 1.3); B.ombre(x, y, 0.8, 0.8, 0.8, 0.6); c, sn = math.cos(rot), math.sin(rot); w = rot + math.pi / 2
    for i, e in enumerate((-0.72, 0.0, 0.72)):
        px, py = x - sn * e, y + c * e; B.H.fleur(px, py, 0.55, 0.95, 0.72, w + 0.5 * (-1) ** i, i % 2, TEINTE, (1, 0), i == 1, True); B.H.fleur(px, py, 0.55, 0.85, 0.66, w + math.pi / 2, (i + 1) % 2, TEINTE, (0, 1), False, True)
        B.H.fleur(px + 0.1 * c, py + 0.1 * sn, 0.66, 0.6, 0.55, w + 0.2, 4, (0.95, 0.93, 0.9), (c, sn), i == 1, True)


def bateaux(B, arete, eau, port):
    """Trois péniches au port, l'étrave vers l'aval, leur passerelle et leurs bittes : leurs roofs et timoneries dépassent du parapet, on les voit du quai et du pont."""
    F = B.F
    for x0, l, large, coque, roof, terrasse in PENICHES:
        a, b = next((a, b) for a, b in zip(arete, arete[1:]) if b[0] <= x0 <= a[0]); L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); k = (a[0] - x0) / (a[0] - b[0]); q = (x0, a[1] + (b[1] - a[1]) * k)
        axe = lambda u, v, q=q, t=t, n=n, w=large / 2 + 0.45: (q[0] + t[0] * u + n[0] * (v + w), q[1] + t[1] * u + n[1] * (v + w)); peniche(F, axe, l, large, coque, roof, terrasse, eau)
        w = large / 2 + 0.45; P = lambda u, v, z: (*axe(u, v), z); F.plan([P(-l / 2 + 7.2, -w - 1.4, port + 0.05), P(-l / 2 + 8.0, -w - 1.4, port + 0.05), P(-l / 2 + 8.0, -large / 2 + 0.3, eau + 1.5), P(-l / 2 + 7.2, -large / 2 + 0.3, eau + 1.5)], (150, 128, 98), (0, 0, 1))
        for u in (-l / 2 + 2, l / 2 - 3): F.prisme(*axe(u, -w - 0.7), 0.16, 0.12, port, port + 0.5, 6, (44, 46, 48), True)


def effacables(mailles, copies):
    """Les réverbères prennent la matière qui s'efface devant la caméra : debout à la bordure, un fût barrait l'écran."""
    for e in mailles + copies:
        if e.get('modele') in ('reverbere', 'reverbere-loin') or e['nom'] in ('reverbere', 'reverbere-loin'): e['mat'] = 'vcFlat-efface'
