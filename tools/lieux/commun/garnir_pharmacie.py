"""Pharmacies posées toutes seules (T1050). Contrat : `garnitures.py`. Elles sont rangées sous d'autres commerces : chacune est nommée. La croix verte est déjà dehors, sur la devanture simple."""
from garnitures import SOL, Refus, file, rampes, salle

COMMERCES = {}
BOUTIQUES = {'am-pharma': 'moderne', 'am-pharma2': 'ancien', 'pharmacie-s': 'moderne', 'pharmacie-g': 'moderne', 'pharmacie-v': 'ancien', 'mt-pharmacie': 'moderne', 'pharmacie': 'moderne', 'pharmacie-ouest': 'ancien', 'pharmacie-est': 'moderne', 'wa-pharmacie': 'moderne'}

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]).
SUR = lambda socle, h, q, a=0, w=0.42, *devant: (w, [(socle, 0, -0.55, 0, a / 2), (q, 0, -0.55, h, a), *devant])
NEUF = (
    [SUR('cube-haut', 0.3, 'tube-geant', 6), (0.52, [('etuis-vert', 0, -0.5, 0, -5)]), (0.84, [('gamme', 0, -0.47, 0, 0)]), SUR('cube-vert', 0.2, 'flacon-geant', 8), (0.46, [('etuis-bleu', 0, -0.55, 0, 6), ('tensiometre', 0, -0.24, 0, -6)]), (0.76, [('solaires', 0, -0.47, 0, 0)])],
    [(0.76, [('solaires', 0, -0.47, 0, 0)]), (0.52, [('etuis-orange', 0, -0.55, 0, 6)]), SUR('cube-haut', 0.3, 'flacon-geant', -8), (0.72, [('bebe', 0, -0.45, 0, 0)]), (0.62, [('pese-bebe', 0, -0.45, 0, 8)]), SUR('cube-bas', 0.12, 'tube-geant', -6), (0.52, [('etuis-vert', 0, -0.5, 0, -6)])],
    [(0.72, [('bebe', 0, -0.45, 0, 0)]), SUR('cube-vert', 0.2, 'tube-geant', 8), (0.84, [('gamme', 0, -0.47, 0, 0)]), (0.5, [('etuis-orange', 0, -0.6, 0, -5), ('tensiometre', 0, -0.26, 0, 5)]), SUR('cube-haut', 0.3, 'flacon-geant', 6), (0.46, [('etuis-bleu', 0, -0.52, 0, 8)])])
ANCIEN = (
    [(0.72, [('alambic', 0, -0.46, 0, 6)]), (0.68, [('meuble', 0, -0.62, 0, 0), ('albarello-bleu', -0.16, -0.62, 0.428, 5), ('bocal-fleurs', 0.14, -0.62, 0.428, 0), ('mortier-bronze', 0, -0.26, 0, 20)]), SUR('socle-noyer', 0.16, 'vase', 0), (0.44, [('livre', 0, -0.3, 0, -6), ('chevrette', 0.02, -0.66, 0, 0)]), (0.5, [('balance', 0, -0.5, 0, 6)])],
    [SUR('socle-noyer', 0.16, 'vase', 0), (0.68, [('meuble', 0, -0.62, 0, 0), ('bocal-herbes', -0.17, -0.62, 0.428, 0), ('albarello-vert', 0.13, -0.62, 0.428, 5), ('livre', 0, -0.27, 0, 6)]), (0.5, [('balance', 0, -0.55, 0, -5), ('bocal-lavande', 0.12, -0.24, 0, 0)]), (0.42, [('chevrette', 0, -0.6, 0, -8), ('mortier-blanc', 0, -0.25, 0, 0)]), (0.72, [('alambic', 0, -0.46, 0, -6)])])
RAYONS, BOISERIES = ('visage', 'corps', 'solaire', 'bebe', 'sante'), ('faience', 'bocaux', 'tiroirs', 'chevrettes', 'etuis')


def murs(P, neuf, a, b):
    """Les travées du fond et des côtés : ce qui se délivre derrière le comptoir (`a`, `b`), le reste à tour de rôle ; un mot de bandeau ne se lit qu'une fois par boutique."""
    L, v = P.L, P.v; n = max(2, round((L - 0.12) / 1.06)); n -= n > 2 and (L - 0.12) / n < 0.986 and (L - 0.12) / (n - 1) < 1.197; w = (L - 0.12) / n
    if not 0.93 <= (x := (P.fond - 0.12) / n) / 1.06 <= 1.13: raise Refus('pharmacie : ses rayons, à leur vraie taille, ne tiennent pas dans %.2f m (%d travées de %.2f m)' % (P.fond, n, x))      # T1314 : les bornes de `salle`, qui arrêtait toute la rue
    milieu = [0.06 + w * (k + 0.5) for k in range(n)]; suite = RAYONS if neuf else BOISERIES; dits, l, r = set(), [], v
    def dire(q): deja = q in dits; dits.add(q); return '-' + q if deja else q
    derriere = [k for k, s in enumerate(milieu) if a - 0.2 < s < b + 0.2] or [min(range(n), key=lambda k: abs(milieu[k] - (a + b) / 2))]; coeur = derriere[len(derriere) // 2]
    libre = [k for k in range(n) if k not in derriere]; nu = libre[v % len(libre)] if neuf and n > 4 and libre else None      # un pan uni pour l'affiche, jamais derrière le comptoir
    for k in range(n):
        if k == nu: l.append(None); continue
        if neuf and k in derriere: l.append('ordonnance' if k == coeur else '-ordonnance'); continue
        if not neuf and k == coeur: l.append('niche'); continue
        l.append(dire(suite[r % 5])); r += 1
    cote = lambda d: tuple('-' + suite[(r + d + i) % 5] for i in range(3)); return l, milieu, nu, coeur, cote(0), cote(2)


def garnir(P):
    import metier_pharmacie as M
    L, v, C, g = P.L, P.v, M.COMPTOIR, P.sens; neuf = P.genre != 'ancien'
    if neuf:                                                                         # des postes de vente séparés, à leur vraie taille
        n = 1 if L < 5.2 else 2 if L < 10.5 else 3; a, b = P.comptoir(1.25 * n + 0.42 * (n - 1), 0.6); postes = [(a + 1.67 * k, a + 1.67 * k + 1.25) for k in range(n)]
    else: a, b = P.comptoir(min(3.4, max(1.4, L * (0.36, 0.44)[v // 2 % 2])), 0.6); postes = [(a, b)]
    fond, milieu, nu, coeur, gauche, droite = murs(P, neuf, a, b); milieux = [(x + y) / 2 for x, y in postes]
    if neuf:
        for k, c in enumerate(milieux): P.met('ecran', c - 0.2 * g, -1.85, C, 0); P.met(('sac', 'pastilles', 'aloes')[(k + v) % 3], c + 0.36 * g, -1.83, C, 10)
        if nu is not None: P.met(('affiche-feuille', 'affiche-soleil')[v % 2], milieu[nu], -2.95, M.AFFICHE)
    else:
        c = milieux[0]; l = b - a; P.met('balance', c - l * 0.26 * g, -1.85, C, -6); P.met(('bocal-lavande', 'bocal-herbes')[v // 2 % 2], c + l * 0.1 * g, -1.88, C); P.met('bocal-fleurs', c + l * 0.1 * g + 0.21 * g, -1.9, C); l > 1.9 and P.met('mortier-blanc' if v // 2 % 2 else 'preparations', c + l * 0.36 * g, -1.85, C, 8)
    # les meubles du milieu, hors du passage de la porte
    for x, y in P.libres([(a - 0.45, b + 0.45)] + ([tuple(P.porte)] if P.porte else []), 0.5):
        if y - x < 1.0: neuf and y - x > 0.4 and P.met('gel', (x + y) / 2, -1.35, SOL); continue
        for k, s in enumerate(file(x, y, 0.96, 0.9)[:2]): P.met(('gondole-soins', 'gondole-sante')[(k + v) % 2], s, -1.55, SOL) if neuf else k or P.met('cannes', s, -1.5, SOL, 20)
    # les lampes, jamais devant un mot du bandeau
    muets = [s for s, q in zip(milieu, fond) if not q or q[0] == '-' or q == 'niche']
    for s in ([s for s in muets if a - 0.3 < s < b + 0.3] or muets)[:2 + (L > 8)]: P.met('disque' if neuf else 'opaline', s, -1.35, 2.45 if neuf else 2.2)
    P.vitrines((NEUF[v % 3] if neuf else ANCIEN[v // 2 % 2]), P.Z, 0.92, (0.2, 0.26, 0.16)[v % 3], 0.14)
    ton, sol = ((('c-menthe', 'dalle'), ('c-sable', 'chene'), ('c-ciel', 'dalle'), ('c-ivoire', 'dalle'))[v % 4] if neuf else (('vert', 'chene'), ('c-paille', 'dalle'))[v // 2 % 2])
    return M, lambda A: salle(A, M.salle, 'moderne' if neuf else 'ancien', fond, gauche, droite, (), postes, ton, sol), rampes(L, (-1.2, 2.45, 1.2, 1.6), (-2.0, 2.65, 0.9, 2.2), (-0.3, 2.55, 0.6, 1.7)), 'laque' if neuf else 'vert'
