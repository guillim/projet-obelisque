"""Les visages : une ligne par personne inventée. Le héros (T1230) garde ses formules d'origine ; les autres (T1231) partagent leur topologie
(passants.py). La variable d'environnement VISAGE dit laquelle on fait, dans un dossier de travail à elle (faire.sh)."""
import os
# modes : poids des premières formes d'identité (0 : petite tête fine +, grande et carrée − ; 1 : rond +, long − ; 2 : long nez mûr +, lèvres pleines −
#   ; 4 : arcade et mâchoire fortes + ; 5 : traits doux +, durs −), puis tirage `graine` × `part` des suivantes ; mines : expression de repos
# peau : teinte de base sRVB, avant le gain qui la ramène à celle des mains du corps ; barbe, rides, rousseur, rouge : forces ; sourcils : épaisseur
# coupe : coiffure (cheveux.py) ; chev, poil : couleur moyenne (linéaire) des cheveux, puis de la barbe et des sourcils ; iris : sRVB
_H=dict(brow=.40,squint=.40,blink=.19,roule=.30);_F=dict(brow=0.,squint=.10,blink=.13,roule=.22,arc=.22,sourire=.07)
V={
 'h1':dict(heros=True),
 'p1':dict(corps='h1',sexe='h',graine=21,part=.55,modes={0:-.35,1:-.7,2:.35,4:.55,5:-.6},mines=_H,peau=(206,152,126),barbe=.55,ras=1.,rides=.45,rousseur=.3,rouge=.55,sourcils=.9,coupe='court',chev=(.075,.036,.018),poil=(.060,.030,.016),iris=(92,104,84)),
 'h2':dict(corps='h2',sexe='h',graine=22,part=.55,modes={0:-1.0,1:.7,2:1.2,4:.5,5:-.5},mines=dict(_H,roule=.6),peau=(206,150,128),barbe=.40,ras=1.,rides=1.5,rousseur=.4,rouge=.9,sourcils=.8,coupe='couronne',chev=(.034,.021,.014),poil=(.034,.022,.015),iris=(78,100,116)),
 'h3':dict(corps='h3',sexe='h',graine=23,part=.55,modes={0:-.35,1:-.4,2:-1.35,4:.35,5:-.5},mines=dict(_H,roule=.05),peau=(150,98,68),barbe=1.,ras=.45,rides=.25,rousseur=0,rouge=.35,sourcils=1.,coupe='afro',chev=(.030,.022,.017),poil=(.014,.010,.008),iris=(66,42,28)),
 'h4':dict(corps='h4',sexe='h',graine=24,part=.55,modes={0:-1.1,1:.1,2:1.4,4:.9,5:-.9},mines=dict(_H,roule=.5),peau=(206,148,122),barbe=1.,ras=0.,rides=1.7,rousseur=.4,rouge=.8,sourcils=1.15,coupe='brosse',chev=(.075,.070,.066),poil=(.36,.34,.31),iris=(88,106,118)),
 'h5':dict(corps='h5',sexe='h',graine=25,part=.5,modes={0:.05,1:-.75,2:.1,4:.1,5:-.25},mines=dict(_H,brow=.3),peau=(210,158,134),barbe=.22,ras=1.,rides=.12,rousseur=.3,rouge=.5,sourcils=.95,coupe='frange',chev=(.034,.019,.011),poil=(.034,.020,.012),iris=(98,78,50)),
 'f1':dict(corps='f1',sexe='f',graine=31,part=.5,modes={0:1.15,1:.0,2:.1,4:-.35,5:.9},mines=_F,fem=1.,peau=(214,162,138),barbe=0.,ras=0.,rides=.05,rousseur=.12,rouge=.35,sourcils=.62,coupe='chignon',chev=(.29,.165,.066),poil=(.13,.075,.036),iris=(84,112,124)),
 'f2':dict(corps='f2',sexe='f',graine=32,part=.5,modes={0:.9,1:.45,2:.85,4:-.2,5:.5},mines=_F,fem=.8,peau=(208,154,130),barbe=0.,ras=0.,rides=.45,rousseur=.2,rouge=.45,sourcils=.62,coupe='carre',chev=(.048,.026,.015),poil=(.036,.021,.013),iris=(96,98,70)),
 'f3':dict(corps='f3',sexe='f',graine=33,part=.5,modes={0:1.0,1:.1,2:-1.0,4:-.35,5:.9},mines=_F,fem=1.,peau=(186,130,94),barbe=0.,ras=0.,rides=.05,rousseur=0,rouge=.25,sourcils=.78,coupe='boucles',chev=(.022,.013,.009),poil=(.020,.012,.008),iris=(84,56,34)),
}
NOM=os.environ.get('VISAGE','h1');MOI=V[NOM]
