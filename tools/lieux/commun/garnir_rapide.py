"""Le comptoir rapide posé tout seul (T1051) : kebab, burger, rôtisserie. Contrat : `garnitures.py`. L'enseigne décide quand elle le dit ; sinon un voisin sur deux est un kebab, l'autre un burger."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'grill': 'grill', 'rotisserie': 'roti'}
BOUTIQUES = {**dict.fromkeys(('am-vizir', 'am-brochecoin', 'p-grill', 'beykoz'), 'grec'),
             **dict.fromkeys(('am-marquisam', 'marquis', 'marquisangle', 'marquisretour', 'mcdonard', 'cy-burger', 'cy-brioche', 'vif', 'macadams-g', 'cinqcomperes', 'crousti', 'paindodu', 'billot', 'bimbam', 'ita34-rapide'), 'burger')}
SAUF = {'mt-nusa': 'cantine asiatique', 'cy-mangoustan': 'cantine asiatique', 'cy-delta': 'cantine asiatique', 'peio': 'charcuterie basque'}

# sur le comptoir, du bout vers la porte (largeur prise) ; sur le plan de cuisine ; sièges, lampes, murs : une ligne par voisin
STYLES = {
    'grec': dict(comptoir=(('broche', 0.6, -1.66), ('crudites', 1.2, -1.62), ('caisse', 0.6, -1.62), ('plateau-grec', 0.5, -1.62), ('sauces', 0.4, -1.6), ('gobelets', 0.45, -1.62)), plan=('bac-frites', 'pains', 'sacs'), plat='plateau-grec',
                 teintes=(('tabouret-rouge', 'chaise-turquoise', 'cloche-jaune', None), ('tabouret-noir', 'chaise-rouge', 'cloche-rouge', 'c-orange'))),
    'burger': dict(comptoir=(('plateau-burger', 0.55, -1.62), ('caisse', 0.6, -1.62), ('sauces', 0.4, -1.6), ('gobelets', 0.45, -1.62), ('sacs', 0.6, -1.65)), plan=('bac-frites', 'plaque', 'pains', 'sacs'), plat='plateau-burger',
                   teintes=(('tabouret-noir', 'chaise-rouge', 'cloche-rouge', None), ('tabouret-rouge', 'chaise-turquoise', 'cloche-jaune', 'c-turquoise'))),
    'roti': dict(comptoir=(('poulets-plat', 0.75, -1.65), ('caisse', 0.6, -1.62), ('sacs', 0.6, -1.65), ('pains', 0.6, -1.66), ('sauces', 0.4, -1.6)), plan=('pains', 'bac-frites', 'sacs'), plat=None,
                 teintes=(('tabouret-sapin', 'chaise-sapin', 'cloche-verte', None), ('tabouret-noir', 'chaise-rouge', 'cloche-noire', 'c-jaune')))}
TITRES = {'grec': 'menu-grec', 'burger': 'menu-burger', 'roti': 'menu-roti'}


def garnir(P):
    import metier_rapide as M
    L, v, C, K, B = P.L, P.v, M.C, M.K, M.B + 0.012; q = v // 2 if P.genre == 'grill' else v; style = ('grec', 'burger')[v % 2] if P.genre == 'grill' else P.genre
    S = STYLES[style]; tabouret, chaise, cloche, ton = S['teintes'][q % 2]; p0, p1 = P.porte or (-1, -1); milieu = P.axe
    # le comptoir part du bout le plus loin de la porte ; le frigo et le passage sont à l'autre bout. `X` : de ce bout vers la porte, à gauche comme à droite.
    gauche = milieu > L / 2 if abs(milieu - L / 2) > 0.4 else q // 2 % 2 == 0; X = (lambda s: s) if gauche else (lambda s: L - s); g = 1 if gauche else -1
    four = style == 'roti' and L > 4.3 and (X(0.25) if gauche else L - 0.25) is not None; z0 = 0.35
    if four:
        a, b = sorted((X(0.2), X(1.36))); four = not (p0 < b and p1 > a)
        if four: P.met('rotissoire', X(0.8), -1.5 if L > 5 else -1.35, SOL); z0 = 1.5
    w = min(4.0 if style != 'burger' else 3.4, max(1.5, (L - z0) * (0.62 if L < 6 else 0.5)), L - z0 - 1.05); bar = tuple(sorted((X(z0), X(z0 + w))))
    if style == 'roti' and not four: P.met('rotissoire', X(0.95), -2.68, SOL)
    # d'abord ce qui fait le métier, puis le reste tant que les triangles suivent
    x = 0.0; pose = []
    for k, (n, l, d) in enumerate(S['comptoir']):
        if x + l > w: continue
        pose.append((n, l, d)); x += l
    jeu = (w - x) / (len(pose) + 1); x = z0 + jeu
    for n, l, d in pose: P.met(n, X(x + l / 2), d, C, 0 if n in ('crudites', 'broche') else (5, -6, 3)[len(P.mis) % 3]); x += l + jeu
    titres = file(*bar, 1.36, 0.1)[:2]; titres = titres or [sum(bar) / 2]
    for n, s in zip((TITRES[style], 'menu-boissons'), titres[::g]): P.met(n, s, -1.95, 2.14)
    plan = tuple(sorted((X(z0 - 0.1 if style != 'roti' or four else 1.6), X(z0 + w + (0.1 if L < 6 else 0.25)))))
    fin = X(z0 + w); frigo = X(z0 + w + 0.62); 0.4 < frigo < L - 0.4 and P.met('frigo', frigo, -2.65, SOL)
    # la vitrine : une tablette et ses tabourets devant le comptoir, une affiche pendue ; au-delà du comptoir, des tables
    libre = [(a, b) for a, b in P.libres([(p0 - 0.08, p1 + 0.08)] if P.porte else [], 0.15) if b - a > 0.5]; tables, assis = [], 0
    if four: libre = [(max(a, 1.55), b) if gauche else (a, min(b, L - 1.55)) for a, b in libre]
    for a, b in libre:
        loin = b - a > 1.95 and (a >= bar[1] - 0.1 or b <= bar[0] + 0.1); mixte = b - a > 4.4
        if loin or mixte: tables += [(s, k) for k, s in enumerate(file(a if loin or gauche is False else max(a, bar[1] + 0.35), b if loin or gauche else min(b, bar[0] - 0.35), 1.8, 0.2))]
        if not loin and b - a > 1.55 and assis < 2:
            s = min(max(a + 0.78, (a + b) / 2 + (-0.25, 0.25)[q % 2]), b - 0.78) if not mixte else X(z0 + 0.9); P.met('tablette', s, -0.38, SOL); [P.met(tabouret, s + e, -0.82 - 0.03 * (q % 2), SOL, r) for e, r in ((-0.36, 0), (0.34, 20))]; assis += 1
            assis == 1 and S['plat'] and P.met(S['plat'], s - 0.36 * g, -0.38, B, 174)
    ordre = ('grec', 'burger', 'roti'); aff = [style] + [n for n in ordre if n != style]
    if L > 3.8 and (r := max(libre, key=lambda i: i[1] - i[0], default=None)) and r[1] - r[0] > 1.2: s = r[0] + 0.3 if (q % 2 == 0) == gauche else r[1] - 0.3; any(a + 0.24 < s < b - 0.24 for a, b in P.baies) and P.met('pendue-' + style, s, -0.2, 1.5)
    for s, k in tables[:4]: [P.met(*o) for o in M.coin(s, -1.2 - 0.12 * (k % 2), chaise, (8, -7)[(k + q) % 2], S['plat'] if k == 0 else None)]
    peint = None
    if L - z0 - w > 3.2:                                                               # le mur peint s'arrête avec la cuisine ; la salle a son mur uni et ses affiches
        peint = (0, z0 + w + 1.05) if gauche else (L - z0 - w - 1.05, L); a, b = (peint[1], L - 0.1) if gauche else (0.1, peint[0]); [P.met('affiche-' + aff[1 + k % 2], s, -2.988, 1.95) for k, s in enumerate(file(a, b, 0.6, 1.1)[:2])]
    bout = [(0.09, 90), (L - 0.09, -90)]; P.met('affiche-' + aff[(1 + q) % 3], bout[1 if gauche else 0][0], -1.35, 1.75, bout[1 if gauche else 0][1])
    if not four: P.met('affiche-' + aff[(2 + q) % 3], bout[0 if gauche else 1][0], -0.75, 1.8, bout[0 if gauche else 1][1])
    for s, k in tables[:2]: P.met(cloche, s, -1.25, 2.2)
    if not tables: P.met(cloche, min(max(X(z0 + w + 0.62), 0.45), L - 0.45), -0.95, 2.2)          # au bout du comptoir : jamais devant un titre
    if plan[1] - plan[0] > 0.9: [P.met(n, s, -2.72, K, (4, -3)[k % 2]) for k, (n, s) in enumerate(zip(S['plan'][q % 2:] + S['plan'][:q % 2], file(plan[0], plan[1], 0.62 if style != 'burger' else 0.84, 0.15)))]
    if tables and L > 8: P.met('plante-haute', (L - 0.4) if gauche else 0.4, -2.6, SOL)
    return M, lambda A: salle(A, M.salle, style, bar, plan, depart=(0.0, 0.7, 1.38)[q % 3], peint=peint, ton=ton), rampes(L, (-0.8, 2.5, 1.0, 2.0), (-1.5, 2.45, 1.1, 2.0), (-2.45, 2.6, 0.9, 2.1)), None
