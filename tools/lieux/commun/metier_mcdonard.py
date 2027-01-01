"""T1390 (docs/lieux/devantures-hd.md, « Les chaînes de restauration rapide ») : la chaîne « McDonard's » (nom du jeu), ses réglages sur `chaine_rapide.py`.

Chêne clair, vert sombre, quelques touches de jaune. Ni emblème, ni mascotte, ni slogan, ni nom de produit réel : des plats, en français. Pas de grande forme
jaune arrondie (rien qui puisse passer pour une arche), pas de rouge et jaune ensemble en grand."""
import chaine_rapide as CH

P = CH.PLATS
VERT, CREME, JAUNE, BOIS = (26, 54, 41), (250, 242, 220), (244, 196, 84), (210, 168, 116)
ROUX, CUIVRE, TILLEUL = (200, 112, 62), (178, 96, 58), (124, 158, 96)
REGLAGES = dict(
    nom='mcdonard',
    couleurs={'c-fond': (30, 66, 49), 'c-accent': (222, 152, 22), 'c-rouge': (58, 124, 88), 'c-turquoise': (196, 222, 200)},
    cuisine=('passe-plat', dict(carreau=(42, 86, 64), joint=(28, 58, 44), cadre=(34, 38, 36), boite=(58, 124, 88), accent=(236, 184, 72))),
    salon=('fresque', dict(mur=(36, 74, 56), bois=BOIS, couches=[(1.32, 1.5, 0.98, ROUX), (1.535, 1.655, 1.06, (104, 62, 44)), (1.69, 1.765, 1.12, (236, 196, 110)), (1.8, 1.9, 1.02, CUIVRE), (1.935, 2.03, 1.14, TILLEUL)], dessus=(2.065, 1.0, (216, 142, 82)), graine=(248, 226, 180))),
    menus=[(VERT, CREME, 'BURGERS', [(P['burger'], 'CLASSIQUE'), (P['double'], 'DOUBLE'), (P['croustillants'], 'POULET')]),
           (JAUNE, (44, 48, 34), 'MENU DU JOUR', [(P['double'], 'BURGER'), (P['cornet']((58, 124, 88)), 'FRITES'), (P['gobelet']((58, 124, 88)), 'BOISSON')]),
           (BOIS, (38, 44, 32), 'FRAÎCHEUR', [(P['salade'], 'SALADE'), (P['glace'], 'GLACE'), (P['muffin'], 'MUFFIN')]),
           (VERT, CREME, 'BOISSONS', [(P['gobelet']((206, 122, 50)), 'ORANGE'), (P['gobelet']((92, 146, 70)), 'MENTHE'), (P['tasse'], 'CAFÉ')])],
    borne=(VERT, JAUNE, 'BONJOUR', [P['burger'], P['cornet']((58, 124, 88)), P['gobelet']((58, 124, 88)), P['salade'], P['double'], P['glace'], P['croustillants']]),
    affiche=((232, 222, 198), VERT, P['double'], 'GRILLÉ ICI'), panneaux=(VERT, CREME),
    bas='lames', comptoir='lames', chaises=('chaise-verte', 'chaise-jaune'), tabouret='tabouret-vert', lampe='tambour',
    couleurs_chaises={'chaise-verte': 'c-fond', 'chaise-jaune': 'c-accent'}, couleurs_tabourets={'tabouret-vert': 'c-fond'})
CH.installer(globals(), REGLAGES)
