"""Rez-de-chaussée vitré d'un immeuble récent (T711) : au lieu d'un aplat presque noir à l'ombre, une pièce sobre derrière la glace (mur du
fond, sol, plafond et son trait de lumière, un bureau, une plante, une armoire ou un store), le reflet du ciel et des toits d'en face en
haut, un châssis à montants et traverse. Tout est à plat sur le relief du mobilier (`vcFlat`) : ni texture, ni matière, ni appel de plus ;
une dizaine de panneaux par baie. Aucune enseigne ni inscription."""
CIEL, STORE = (150, 174, 204), (212, 208, 198)
FONDS = ((178, 166, 146), (160, 164, 164), (184, 176, 160), (166, 154, 140), (172, 172, 162))
SOL, PLAFOND, LAMPE = (124, 112, 100), (198, 192, 180), (250, 240, 214)
BOIS, FEUILLE, ARMOIRE, ECRAN = (128, 104, 82), (84, 102, 74), (134, 142, 150), (70, 78, 90)


def ton(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)


def mele(c, d, k): return tuple(int(a + (b - a) * k) for a, b in zip(c, d))


def piece(rect, a, b, z0, z1, av, chassis, r, montants=1, sol=None):
    """La baie de `a` à `b`, de `z0` à `z1`, sa glace à l'avancée `av` ; `rect(a, b, z0, z1, avancée, teinte)` pose un panneau ; `r` : hasard
    de l'immeuble ; `sol` : hauteur du plancher de la pièce (celle du bas de la baie sinon)."""
    l, h = b - a, z1 - z0; fond = ton(FONDS[r.randint(len(FONDS))], 0.88 + 0.16 * r.rand()); e = 0.012; sol = z0 if sol is None else sol; k = r.rand()
    rect(a, b, z0, z1, av, fond)
    if h > 1.9:                                                                    # une vraie baie : on voit le sol, un meuble, le plafond
        rect(a, b, z0, z0 + 0.13 * h, av + e, SOL); rect(a, b, z1 - 0.12 * h, z1, av + e, PLAFOND); rect(a + 0.12 * l, b - 0.12 * l, z1 - 0.085 * h, z1 - 0.055 * h, av + 2 * e, LAMPE)
        s = a + (0.12 + 0.4 * r.rand()) * l; zb = z0 + 0.06 * h
        if k < 0.4: rect(s, s + 0.36 * l, zb + 0.24 * h, zb + 0.28 * h, av + 3 * e, BOIS); rect(s + 0.03 * l, s + 0.33 * l, zb, zb + 0.24 * h, av + 2 * e, ton(BOIS, 0.7)); rect(s + 0.1 * l, s + 0.24 * l, zb + 0.29 * h, zb + 0.42 * h, av + 3 * e, ECRAN)
        elif k < 0.6: rect(s, s + 0.13 * l, zb, zb + 0.13 * h, av + 2 * e, (188, 180, 168)); [rect(s + (u - 0.03) * l, s + (u + 0.03) * l, zb + 0.12 * h, zb + t * h, av + 2 * e, ton(FEUILLE, c)) for u, t, c in ((0.0, 0.27, 0.8), (0.065, 0.38, 1.0), (0.13, 0.31, 0.88))]
        elif k < 0.8: rect(s, s + 0.26 * l, zb, zb + 0.5 * h, av + 2 * e, ARMOIRE); rect(s + 0.125 * l, s + 0.135 * l, zb + 0.02 * h, zb + 0.48 * h, av + 3 * e, ton(ARMOIRE, 0.72))
    else: rect(a, b, z1 - 0.2 * h, z1, av + e, PLAFOND)
    if k >= 0.8: rect(a + 0.03, b - 0.03, z1 - (0.35 + 0.35 * r.rand()) * h, z1, av + 4 * e, ton(STORE, 0.92))
    else:                                                                          # le ciel et les toits d'en face, plus bas d'un côté
        m = a + (0.3 + 0.4 * r.rand()) * l; c = mele(fond, CIEL, 0.6)
        rect(a, m, z1 - (0.26 + 0.16 * r.rand()) * h, z1 - 0.14 * h if h > 1.9 else z1, av + 1.5 * e, c); rect(m, b, z1 - (0.2 + 0.3 * r.rand()) * h, z1 - 0.14 * h if h > 1.9 else z1, av + 1.5 * e, ton(c, 1.05))
    for i in range(montants): s = a + l * (i + 1) / (montants + 1); rect(s - 0.035, s + 0.035, z0, z1, av + 0.07, chassis)
    for s in (a, b - 0.06): rect(s, s + 0.06, z0, z1, av + 0.07, chassis)
    if h > 1.9: rect(a, b, z0 + 0.7 * h, z0 + 0.7 * h + 0.06, av + 0.07, chassis)
