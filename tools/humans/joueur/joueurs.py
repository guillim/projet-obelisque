"""Table des 22 têtes de joueurs (T1450, T1452), rangs 0 à 21 dans l'ordre d'ALLURES (client/src/match/allures.ts) : elle n'en reprend que le teint, les cheveux, la coupe, la barbe et les yeux.
Treize visages sont inventés : tirage fixe (graine) des formes d'identité ICT-FaceKit (MIT) et mesures choisies ici. Ceux des rangs 1, 2, 3, 8, 9, 10, 16, 18 et 21 sont ajustés d'après photos (visages.json, écrit par ressemble.py) : leur ligne de FORMES ne sert plus que par sa graine, pour le grain de la peau.
Mesures en centimètres : nez, levres (les deux ensemble), machoire, long (racine du nez au menton), pommettes, yeux (les deux ouvertures, avant le regard posé), bouche ; menton = avancée ajoutée."""
# rang 12 = tête b (ses brins restent livrés), rang 14 = tête a, validées : formes, peaux et poils d'origine
VALIDEES={12:'b',14:'a'}
F=lambda g,nez,levres,machoire,long,pommettes,yeux,bouche,menton=.2:dict(graine=g,mesures=(nez,levres,machoire,long,pommettes,yeux,bouche),menton=menton)
FORMES={
 0:F(1061,2.72,1.75,11.8,12.0,14.5,1.60,5.35,.25),
 1:F(2065,3.25,2.55,11.7,11.7,14.5,1.53,5.55),
 2:F(593,2.95,2.0,12.2,11.9,15.2,1.43,5.5,.15),
 3:F(1051,3.65,2.85,12.9,12.3,15.8,1.43,5.9,.3),
 4:F(794,3.3,2.6,11.9,12.5,15.1,1.38,5.5),
 5:F(340,3.1,2.35,11.3,12.2,14.3,1.58,5.35,.3),
 6:F(840,2.7,2.15,11.5,11.6,14.2,1.60,5.3,.1),
 7:F(458,2.6,1.7,11.5,11.5,14.5,1.63,5.2,.3),
 8:F(1156,3.2,2.5,12.1,11.7,15.0,1.38,5.5,.1),
 9:F(313,3.3,2.4,11.8,12.4,14.6,1.50,5.45,.35),
 10:F(950,2.9,1.75,12.2,12.7,14.9,1.43,5.6,.4),
 11:F(1818,2.75,1.65,12.1,12.1,15.3,1.48,5.4,.1),
 13:F(896,3.7,2.65,12.2,13.1,15.0,1.33,5.9,.4),
 15:F(1735,2.8,1.9,12.4,12.5,15.0,1.53,5.55,.35),
 16:F(1912,2.85,1.8,12.3,12.5,15.0,1.48,5.7,.3),
 17:F(553,3.05,2.25,12.6,12.6,15.6,1.38,5.75,.1),
 18:F(1664,2.65,1.75,11.5,12.2,14.3,1.56,5.3,.15),
 19:F(1936,3.3,2.3,11.9,12.4,15.5,1.42,5.5,.45),
 20:F(2200,2.7,1.7,12.0,12.9,14.4,1.46,5.35,.4),
 21:F(1095,2.9,2.0,11.9,11.9,14.6,1.48,5.45,.3)}
# Coiffures inventées, à partir de la seule table d'allures. dessus, cotes : longueurs en cm ; deg : hauteur du dégradé (cm, plus haut = côtés plus courts) ;
# front : hauteur de la ligne du front ; pointe : avancée au milieu ; golfe : recul aux tempes ; volume : hauteur des cheveux au-dessus du crâne.
# dense : poils au cm2 et ombre de la barbe, puis des sourcils, en multiple du réglage ordinaire ; les rangs qui ont un contour dans visages.json (T1452) prennent là leur ligne de cheveux, leur barbe et leurs sourcils.
# peau : le dégradé finit à la peau nue, la densité devient pleine à cette part du fondu.
# contourne : les cheveux longs passent autour de l'oreille, jamais devant, et la patte rejoint la barbe ; barbe : (genre, forme, longueur en cm) ; sourcil : (épaisseur, arc, écart au nez), 1, 0, 0 : ceux de la tête b.
def C(genre,sens,dessus,cotes,deg=0.,front=0.,pointe=0.,golfe=0.,volume=1.,barbe=None,sourcil=(1.,0.,0.),**k): return dict(genre=genre,sens=sens,dessus=dessus,cotes=cotes,deg=deg,front=front,pointe=pointe,golfe=golfe,volume=volume,barbe=barbe,sourcil=sourcil,**k)
COIFFES={
 0:C('long','arriere',11.,8.,-1.5,.0,.0,.1,1.,contourne=1,patte=0,cils=(.8,.15),barbe=('courte','bouc',.5),barbe_leve=.34,sous_menton=.3,dense=(3.2,1.),sourcil=(.95,.1,.1),brins=dict(cheveux=dict(pas=6,large=1.35,par=150,min=.5,epais=(.0014,.0040),jit=.012,lg=(.90,1.05),lift=.02,frise=(0,0),meche=(22,.30,.80)),barbe=dict(pas=2,lg=(.6,1.1),jit=.22,epais=(.0022,.0036),meche=(7,.1,.4)))),
 1:C('boucle','libre',2.6,.18,1.3,.0,.0,.0,1.,cils=(.85,.15),barbe=('naissante','pleine',.22),dense=(2.0,5.4),poil_sourcil=(.60,.20,.30),brins=dict(duvet=dict(par=80,large=2),cheveux=dict(pas=10,large=2.4,par=100,min=0,epais=(.0026,.0050),lg=(.88,1.06),jit=.10,lift=.10,frise=(.46,.26),meche=(8,1.,1.07)),barbe=dict(pas=1,large=1.9,epais=(.0036,.0056),frise=(0,0)),sourcils=dict(pas=1,par=900,large=1.15,epais=(.0020,.0034),jit=.10))),
 2:C('boucle','arriere',3.,.5,.6,.35,.15,.55,1.,cils=(.8,.15),barbe=('courte','pleine',.35),sous_menton=.4,dense=(3.2,4.6),poil_sourcil=(.55,.20,.30),brins=dict(duvet=dict(par=80,large=2),cheveux=dict(pas=10,large=2.3,par=105,min=0,epais=(.0026,.0050),lg=(.88,1.08),jit=.10,lift=.10,frise=(.48,.25),meche=(8,1.,1.07)),barbe=dict(pas=1,large=1.9,epais=(.0036,.0056),frise=(0,0)),sourcils=dict(pas=1,par=900,large=1.15,epais=(.0020,.0034),jit=.10))),
 3:C('ras','libre',.28,.10,.3,.2,.0,.1,1.,barbe=('courte','pleine',.2),dense=(4.5,4.5),cils=(.75,.12),poil_sourcil=(.36,.16,.35),brins=dict(cheveux=dict(par=170,large=2.2,jit=.25),barbe=dict(pas=2,large=1.4,epais=(.0036,.0052),frise=(.02,2.6)),sourcils=dict(pas=2,par=1000,large=1.3,epais=(.0018,.0028),jit=.14))),
 4:C('boucle','libre',1.9,.14,1.0,.1,.0,.1,.9,('naissante','collier',.12),(.95,-.1,.1)),
 5:C('crepu','libre',1.1,.09,1.9,-.1,.0,.0,1.,None,(1.,.2,.0)),
 6:C('long','milieu',9.,6.,-1.5,.0,.0,.1,1.,contourne=1,cils=(.9,.2),barbe=('courte','pleine',.6),barbe_leve=.34,sous_menton=.3,dense=(5.6,2.3),sourcil=(1.15,.15,.1),brins=dict(cheveux=dict(pas=8,large=1.6,par=120,min=2.2,epais=(.0018,.0052),jit=.03,lg=(.80,1.08),lift=.06,frise=(.42,.095),meche=(34,.55,.95)),cheveux2=dict(pas=1,large=1.35,par=38,max=99,lift=.02,jit=.25,lg=(.6,1.15),meche=(9,0,.6),court=1.5),barbe=dict(pas=1,lg=(.6,1.1),jit=.24,epais=(.0026,.0042),meche=(7,.1,.4)))),
 7:C('court','avant',3.0,.9,-.5,-.35,.0,.0,1.15,None,(.9,.0,.2)),
 8:C('boucle','libre',3.6,.45,.3,-.1,.0,.0,1.25,cils=(.8,.15),barbe=('courte','bouc',.4),sous_menton=.3,dense=(2.8,4.8),poil_sourcil=(.60,.20,.30),brins=dict(duvet=dict(par=100,large=1.9),cheveux=dict(pas=10,large=1.9,par=150,min=0,epais=(.0026,.0050),lg=(.92,1.04),jit=.05,lift=.05,frise=(.31,.38),meche=(9,1.,1.07)),barbe=dict(pas=1,large=1.9,epais=(.0036,.0056),frise=(0,0)),sourcils=dict(pas=1,par=900,large=1.15,epais=(.0020,.0034),jit=.10))),
 9:C('crepu','libre',.62,.07,2.1,peau=.60,barbe=('courte','pleine',.2),dense=(5.,4.5),cils=(.75,.12),poil_sourcil=(.36,.16,.35),brins=dict(cheveux=dict(par=120,jit=.30),cheveux2=dict(par=330),barbe=dict(pas=2,large=1.5,epais=(.0040,.0058),frise=(.02,2.6)),sourcils=dict(pas=2,par=1000,large=1.3,epais=(.0018,.0028),jit=.14))),
 10:C('court','releve',5.0,1.0,-.6,volume=1.6,penche=1.15,mou=.52,remous=.15,net=(.10,1.),cils=(.75,.12),nuque=-.4,derriere=(-1.7,-.5),lisiere=.5,oreille_nue=1,barbe=('courte','pleine',.6),barbe_leve=.34,sous_menton=.65,dense=(3.6,5.),poil_sourcil=(.62,.24,.30),brins=dict(sourcils=dict(pas=1,par=1300,large=1.2,epais=(.0024,.0036),jit=.06),barbe=dict(pas=1,lg=(.75,1.06),jit=.24,epais=(.0030,.0048),meche=(9,.1,.45)),cheveux2=dict(pas=1,large=1.25,lift=.02,par=115,jit=.25,lg=(.6,1.15),meche=(9,0,.6),court=1.5),cheveux=dict(pas=6,large=1.3,par=170,min=2.2,epais=(.0014,.0044),jit=.04,lg=(.85,1.05),lift=.05,meche=(26,.45,.92)))),
 11:C('court','raie',3.6,.7,.0,.1,.0,.35,.9,('courte','pleine',.26),(1.,.1,.0)),
 13:C('ras','libre',.13,.07,.6,.45,.0,.4,1.,('courte','pleine',.24),(1.,.0,.05)),
 15:C('long','milieu',9.5,5.,-1.5,.0,.0,.1,1.,('naissante','pleine',.12),(1.,-.05,.0),contourne=1,brins=dict(cheveux=dict(pas=7,large=1.4,par=120,min=2.2,epais=(.0014,.0044),jit=.02,lg=(.85,1.05),lift=.04,frise=(.34,.07),meche=(34,.45,.92)),cheveux2=dict(pas=1,large=1.35,par=60,max=99,lift=.02,jit=.25,lg=(.6,1.15),meche=(9,0,.6),court=1.5))),
 16:C('long','arriere',6.5,3.,-1.5,.0,.0,.1,1.,contourne=1,cils=(.8,.15),barbe=('courte','pleine',.42),barbe_leve=.34,sous_menton=.5,dense=(2.7,3.4),poil_sourcil=(.60,.20,.30),brins=dict(cheveux=dict(pas=6,large=1.4,par=120,min=2.2,epais=(.0014,.0044),jit=.03,lg=(.85,1.05),lift=.04,frise=(0,0),meche=(34,.45,.92)),cheveux2=dict(pas=1,large=1.35,par=75,max=99,lift=.02,jit=.25,lg=(.6,1.15),meche=(9,0,.6),court=1.5),sourcils=dict(pas=1,par=1100,large=1.2,epais=(.0020,.0034),jit=.14),barbe=dict(pas=1,lg=(.6,1.1),jit=.24,epais=(.0026,.0042),meche=(7,.1,.4)))),
 17:C('court','avant',1.5,.32,.8,.4,.0,.6,.8,('courte','bouc',.26),(1.05,.05,-.05)),
 18:C('long','cote',6.5,3.,-.3,.1,.0,.2,1.,contourne=1,cils=(.8,.15),barbe=('courte','pleine',.45),sous_menton=.3,dense=(4.5,3.0),poil_sourcil=(.50,.20,.30),brins=dict(cheveux=dict(pas=6,large=1.4,par=120,min=2.2,epais=(.0014,.0044),jit=.03,lg=(.85,1.05),lift=.04,frise=(0,0),meche=(34,.45,.92)),cheveux2=dict(pas=1,large=1.35,par=75,max=99,lift=.02,jit=.25,lg=(.6,1.15),meche=(9,0,.6),court=1.5),sourcils=dict(pas=1,par=1100,large=1.2,epais=(.0020,.0034),jit=.14),barbe=dict(pas=1,lg=(.6,1.1),jit=.24,epais=(.0026,.0042),meche=(7,.1,.4)))),
 19:C('crepu','libre',1.9,.12,1.5,.05,.0,.0,1.,('naissante','bouc',.14),(1.,.1,.1)),
 20:C('long','raie',8.,3.6,-.7,.2,.0,.4,1.,('naissante','legere',.11),(1.,-.1,.05),contourne=1),
 21:C('court','haut',5.,1.,.4,.05,.0,.15,1.05,cils=(.8,.15),dense=(1.,3.2),poil_sourcil=(.60,.20,.30),brins=dict(cheveux=dict(pas=6,large=1.3,par=170,min=2.2,epais=(.0018,.0052),jit=.05,lg=(.92,1.15),lift=.30,frise=(0,0),meche=(26,.45,.92)),cheveux2=dict(pas=1,large=1.25,lift=.02,par=115,jit=.25,lg=(.6,1.15),meche=(9,0,.6),court=1.5),sourcils=dict(pas=1,par=800,large=1.1,epais=(.0018,.0030),jit=.14)))}
# Regard (T1459), lu par regard.py ; un rang absent garde les paupières de sa forme et le blanc commun. En degrés autour du globe : couvre (la paupière haute descend), monte (la basse remonte), pli (hauteur du pli au-dessus des cils) ; en cm : etire et leve (coin externe),
# fond (saillie de la paupière au pli), limbe (rayon de l'iris sombre) ; puis trait et lumiere (pli et bombé peints), ombre et coins (sur l'œil), blanc (teinte et clarté, 1 = blanc commun).
REGARD={
 1:dict(couvre=2.6,monte=1.0,etire=.05,leve=.0,naturel=1.,carte=128,pli=12.,trait=.50,lumiere=.12,ombre=.62,coins=.45,blanc=(.46,.41,.35),limbe=.57),
 2:dict(couvre=6.2,monte=1.6,etire=.03,leve=.0,naturel=1.,carte=128,pli=14.,trait=.45,lumiere=.10,ombre=.60,coins=.42,blanc=(.46,.41,.35),limbe=.57),
 8:dict(couvre=3.6,monte=1.0,etire=.05,leve=.0,naturel=1.,carte=128,pli=12.,trait=.50,lumiere=.12,ombre=.62,coins=.42,blanc=(.44,.39,.32),limbe=.57),
 9:dict(couvre=3.4,etire=.17,leve=.0,pli=15.,fond=.30,trait=.82,lumiere=.30,ombre=.45,coins=.35,blanc=(.52,.46,.36),limbe=.58),
 10:dict(couvre=2.6,etire=.10,leve=.0,naturel=1.,carte=128,pli=13.,trait=.20,lumiere=.05,ombre=.50,coins=.40,blanc=(.56,.50,.41),limbe=.56),
 3:dict(couvre=3.8,monte=1.0,etire=.04,leve=.0,naturel=1.,carte=128,pli=13.,trait=.55,lumiere=.15,ombre=.62,coins=.40,blanc=(.40,.35,.28),limbe=.58),
 16:dict(couvre=7.,monte=2.,etire=.05,leve=.0,naturel=1.,carte=128,pli=12.,trait=.45,lumiere=.10,ombre=.60,coins=.45,blanc=(.52,.47,.41),limbe=.56),
 18:dict(couvre=6.5,monte=2.,etire=.05,leve=.0,naturel=1.,carte=128,pli=12.,trait=.40,lumiere=.10,ombre=.55,coins=.40,blanc=(.54,.49,.43),limbe=.56),
 21:dict(couvre=3.6,monte=1.5,etire=.05,leve=.0,naturel=1.,carte=128,pli=12.,trait=.45,lumiere=.10,ombre=.62,coins=.45,blanc=(.46,.41,.35),limbe=.56)}
# ecart : angle (degrés) dont chaque iris s'ouvre vers la tempe quand le regard vise l'objectif ; blanc : clarté du blanc de l'œil, 1 par défaut ; creux : 1 rend la teinte de la peau à l'ombre des orbites, que la pelouse verdit (T1452).
# levres : couleur de la lèvre du haut et de celle du bas, en multiple de la peau (T1452).
# Peau : clarté de la table d'allures, puis nuance (rouge, bleu), âge, rousseurs, grains de beauté, sang aux joues, cernes, force du relief (pores et rides), brillance, œil (carte, intensité)
def S(clarte,nuance,age,rousseurs,grains,sang,cernes,force,huile,oeil,**k): return dict(clarte=clarte,nuance=nuance,age=age,rousseurs=rousseurs,grains=grains,sang=sang,cernes=cernes,force=force,huile=huile,oeil=oeil,**k)
PEAUX={
 0:S(1.00,(1.02,.97),.5,90,9,.35,.20,1.45,1.08,('c',.75),racines=.4,cuir=(.80,.84,.88),ombre_sourcil=(.8,.85,.9),poils=dict(cheveux=dict(teinte=[.050,.0305,.0155],pointe=[.165,.106,.053],brille=1.,racine=.55),barbe=dict(teinte=[.105,.050,.021],pointe=[.225,.118,.052],brille=.3),sourcils=dict(teinte=[.085,.050,.024],pointe=[.150,.092,.046],brille=.3))),
 1:S(.49,(1.20,.79),.25,0,7,.22,.16,1.25,1.02,('a',.20),racines=.8,fond=1.5,cuir=(.985,.985,.98),levres=((.84,.64,.66),(1.06,.80,.82)),paupieres=.28,ecart=5,modele=((50,35.,.42,.38,(.22,.17,.14)),),ombre_sourcil=(1.05,1.10,1.15),poils=dict(sourcils=dict(teinte=[.0085,.0058,.0044],pointe=[.014,.0095,.0070],brille=.15),barbe=dict(teinte=[.0090,.0060,.0045],pointe=[.016,.0105,.0075],brille=.25),cheveux=dict(teinte=[.0050,.0039,.0034],pointe=[.0110,.0082,.0066],brille=.6,racine=.35))),
 2:S(.49,(1.22,.77),.45,0,9,.18,.20,1.35,1.02,('a',.20),racines=.8,fond=1.5,cuir=(.985,.985,.98),levres=((.84,.66,.68),(1.00,.78,.80)),paupieres=.28,ecart=5,ombre_sourcil=(1.05,1.10,1.15),poils=dict(sourcils=dict(teinte=[.0085,.0058,.0044],pointe=[.014,.0095,.0070],brille=.15),barbe=dict(teinte=[.0090,.0060,.0045],pointe=[.016,.0105,.0075],brille=.25),cheveux=dict(teinte=[.0045,.0036,.0032],pointe=[.0095,.0072,.0060],brille=.6,racine=.35))),
 3:S(.27,(1.14,.86),.15,0,6,.06,.14,1.20,1.10,('a',.10),racines=2.5,levres=((.56,.40,.44),(1.10,.44,.49)),paupieres=.30,ecart=5,ombre_sourcil=(1.10,1.16,1.22),poils=dict(barbe=dict(brille=.25,teinte=[.0055,.0040,.0034],pointe=[.0090,.0066,.0055]),sourcils=dict(brille=.25),cheveux=dict(brille=.45,teinte=[.0050,.0038,.0033],pointe=[.0075,.0057,.0050]))),
 4:S(.34,(1.04,.98),.3,0,8,.05,.20,1.10,.95,('a',.36)),
 5:S(.36,(1.00,1.00),.05,0,3,.05,.05,.95,.98,('a',.38)),
 6:S(.90,(.98,1.03),.35,160,18,.20,.25,1.30,1.10,('c',.6),racines=.8,fond=1.9,cuir=(.965,.972,.977),poils=dict(cheveux=dict(teinte=[.0072,.0046,.0033],pointe=[.0215,.0132,.0088],brille=.6,racine=.5),barbe=dict(teinte=[.0120,.0066,.0042],pointe=[.036,.0185,.0095],brille=.3),sourcils=dict(teinte=[.0100,.0062,.0042],pointe=[.0180,.0110,.0074],brille=.15))),
 7:S(.94,(1.03,.95),.1,420,12,.40,.10,1.15,1.06,('c',.7)),
 8:S(.47,(1.24,.78),.05,0,5,.14,.12,1.10,1.00,('a',.16),racines=.9,fond=1.2,levres=((.80,.62,.66),(1.10,.78,.80)),paupieres=.30,ecart=5,ombre_sourcil=(1.06,1.12,1.18),poils=dict(sourcils=dict(teinte=[.0085,.0058,.0044],pointe=[.014,.0095,.0070],brille=.15),barbe=dict(teinte=[.0090,.0060,.0045],pointe=[.016,.0105,.0075],brille=.25),cheveux=dict(teinte=[.008,.0055,.004],pointe=[.62,.42,.20],brille=.8,racine=.12))),
 9:S(.30,(1.22,.68),.30,0,6,.04,.12,1.25,1.25,('a',.045),sombre=.50,levres=((.76,.66,.72),(1.95,1.22,1.32)),paupieres=.35,ecart=5,uni=(0.,.80),modele=((36,28,8,6,(1.16,.98,.78)),),ombre=(1.,1.05,1.09),ombre_sourcil=(1.25,1.36,1.46),poils=dict(barbe=dict(brille=.25,teinte=[.0060,.0042,.0034],pointe=[.010,.0070,.0055]),sourcils=dict(brille=.3),cheveux=dict(brille=1.4))),
 10:S(.875,(1.09,.79),.10,110,14,.20,.18,1.5,1.1,('c',.23),levres=((.96,.84,.84),(1.,.88,.88)),paupieres=.30,sombre=.95,racines=.15,oreilles=(.87,.98,1.),ombre_sourcil=(1.10,1.20,1.32),modele=((43.2,25.4,2.6,3.,(.36,.27,.22)),(46.3,36,1.2,6.,(.72,.63,.56)),(50,36,1.1,8.,(1.10,1.09,1.06)),(41.6,45.6,1.5,2.6,(.78,.70,.64)),(45.,46.5,2.2,1.7,(.38,.30,.26)),(30,50,6.,6.5,(.76,.68,.60)),(35,25.2,5.,1.3,(.78,.70,.64))),creux=1.,ecart=5,fond=1.4,ombre=(1.,1.,1.),poils=dict(sourcils=dict(teinte=[.0105,.0062,.0040],pointe=[.016,.0095,.0060],brille=.12),barbe=dict(teinte=[.0070,.0040,.0026],pointe=[.030,.0150,.0072],brille=.16),cheveux=dict(teinte=[.0085,.0053,.0036],pointe=[.026,.0155,.0096],brille=.6,racine=.55))),
 11:S(.88,(.99,.98),.65,40,16,.20,.35,1.60,1.05,('a',.6)),
 13:S(.36,(1.05,.97),.35,0,6,.05,.15,1.15,.90,('a',.36)),
 15:S(.92,(1.02,.94),.25,110,13,.30,.15,1.25,1.02,('c',.65),fond=1.4,cuir=(.95,.96,.97),poils=dict(cheveux=dict(teinte=[.030,.0170,.0092],pointe=[.095,.055,.029],brille=.6,racine=.5))),
 16:S(.885,(1.31,1.15),.20,220,11,.66,.12,1.40,1.05,('b',.45),racines=.45,cuir=(.95,.965,.975),levres=((.92,.50,.58),(1.04,.62,.70)),paupieres=.28,ecart=5,ombre_sourcil=(1.05,1.12,1.20),poils=dict(sourcils=dict(teinte=[.0120,.0068,.0044],pointe=[.020,.0115,.0070],brille=.15),barbe=dict(teinte=[.095,.036,.0135],pointe=[.250,.098,.033],brille=.3),cheveux=dict(teinte=[.0062,.0041,.0030],pointe=[.016,.0102,.0070],brille=.6,racine=.55))),
 17:S(.80,(.97,1.00),.5,0,11,.10,.35,1.40,1.00,('a',.48)),
 18:S(.90,(1.27,1.00),.20,120,14,.55,.12,1.30,1.05,('b',.62),racines=.3,cuir=(.96,.97,.975),levres=((.92,.50,.58),(1.04,.62,.70)),paupieres=.20,ecart=5,ombre_sourcil=(1.04,1.10,1.16),poils=dict(sourcils=dict(teinte=[.055,.030,.0150],pointe=[.100,.057,.028],brille=.2),barbe=dict(teinte=[.100,.050,.020],pointe=[.240,.130,.053],brille=.3),cheveux=dict(teinte=[.030,.0175,.0088],pointe=[.240,.142,.062],brille=.55,racine=.8))),
 19:S(.34,(1.02,1.00),.1,0,5,.05,.10,1.00,.94,('a',.38)),
 20:S(.98,(1.01,1.04),.35,140,20,.30,.35,1.35,1.08,('b',.85)),
 21:S(.80,(1.34,.98),.15,20,26,.75,.12,1.40,1.05,('a',.30),racines=.5,cuir=(.93,.95,.965),levres=((.92,.52,.60),(1.04,.64,.72)),paupieres=.25,ecart=5,ombre_sourcil=(1.05,1.10,1.15),poils=dict(sourcils=dict(teinte=[.0220,.0125,.0075],pointe=[.042,.0240,.0140],brille=.15),cheveux=dict(teinte=[.0095,.0055,.0034],pointe=[.040,.023,.0125],brille=.55,racine=.5)))}
