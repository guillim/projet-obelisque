"""Calque d'un joueur inventé et réglages des 22 (T1450). Le calque est le rapport entre sa peau et la peau nue partagée, tiré directement : poils à ras, sourcils, rousseurs, grains de beauté, sang, cernes, âge.
Même format que cartes.py (racine du rapport, 1024 devant, 512 derrière) ; il est divisé par MARGE, rendue par uGain, pour pouvoir aussi éclaircir.
Usage : python calque.py <jNN> <sortie> ; python calque.py partage <nu> <sortie> (teinte moyenne, iris) ; python calque.py reglages <sortie> (joueurs.json)."""
import os,sys,json
import cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
import peau as pe
from peau import up,fl,semis,traits,trous,tache
from cartes import ktx,lit,reduit,lin,ouvre
from joueurs import COIFFES,PEAUX,REGARD,VALIDEES
from coiffure import COIFFURES
import regard
MARGE=1.15
CHEVEUX=dict(noir=((.0055,.0042,.0038),(.010,.0072,.006)),brun=((.017,.0100,.0062),(.034,.0200,.0120)),fonce=((.0100,.0062,.0042),(.0200,.0122,.0078)),chatain=((.040,.0235,.0128),(.080,.0470,.0260)),blond=((.150,.0900,.0380),(.330,.2100,.0950)))
# une barbe naissante reste plus sombre que les cheveux clairs
BARBE=(.022,.0125,.0075)
TEINTE={0:'blond',6:'brun',7:'brun',10:'fonce',11:'brun',15:'brun',16:'chatain',18:'blond',20:'chatain',21:'brun'}
def ton(c):
    """clarté de la table -> couleur médiane, par les deux têtes validées (.48 et .98)"""
    c=max(c,.30);return np.array([.128*(c/.48)**1.348,.066*(c/.48)**1.421,.043*(c/.48)**1.438])
def base(k): c=PEAUX[k]['clarte'];return 'a' if c<.55 else 'm' if c<.86 else 'b'
def gain(k): t=ton(PEAUX[k]['clarte'])*[PEAUX[k]['nuance'][0],1.,PEAUX[k]['nuance'][1]]*PEAUX[k].get('sombre',1.);return t,t/np.array(pe.TON[base(k)]['cible'])
def uni(k,m,out,S):
    """rapport qui ramène les grandes taches de la peau partagée (paupières brûlées, joues roses, ombre de barbe, sourcils peints) à son teint moyen et éteint les poils peints, blancs ou noirs ; le grain reste"""
    c=np.array(pe.TON[base(k)]['cible'],np.float32);a=lin(lit(f'{out}/{base(k)}-teinte{m}.ktx2',6,True,1)).astype(np.float32);v=a[...,1];w=fl(v,len(a)*.0025);pic=np.clip(w/np.maximum(v,1e-3),.4,1.5);pic=np.where(np.abs(pic-1)>.07,pic,1.);a=np.stack([fl(a[...,i],len(a)*.007) for i in range(3)],-1);return up(np.clip(c/np.maximum(a,1e-3),.3,4.)*pic[...,None].astype(np.float32),S)
def places(F,i):
    """places de carte (pour-cent) des repères i du visage"""
    m=F['M']==0;s=np.full(len(F['P']),-1);s[F['Q'][m].ravel()]=F['QT'][m].ravel();q=F['V'][s[F['rang'][i]]];return np.c_[q[:,0],1-q[:,1]]*100
def calque(nom,out):
    from coiffure import coiffure
    from coupes import implant,pavillon,reperes,degrade,pose_barbe,pose_sourcil
    k=int(nom[1:]);C,H=COIFFES[k],PEAUX[k];marge=H.get('marge',MARGE);F=np.load(f'{nom}-forme.npz');yg=reperes(F,nom);r=np.random.default_rng(k+900);T,TV=tri(F['Q']),tri(F['QT']);M=np.concatenate([F['M'],F['M'][F['Q'][:,2]!=F['Q'][:,3]]]);peau,_=gain(k);cr=C['genre'] in('ras','crepu','boucle');db,ds=C.get('dense',(1,1))
    for m,S in((0,2048),(1,1024)):
        i1,w1=raster(F['V'],TV[M==m],1024);p1=comble(porte(i1,w1,T[M==m],F['P']),i1>=0);Pl=np.stack([fl(up(p1[...,i],S),1.3) for i in range(3)],-1);I=cv_proche(i1,S);e_=np.linalg.norm(np.gradient(Pl,axis=1),axis=-1);f_=np.linalg.norm(np.gradient(Pl,axis=0),axis=-1);pas=np.sqrt(np.maximum(e_*f_,1e-9));aire=pas**2*(I>=0);ech=1/np.maximum(pas,1e-4);q=S/4096
        # Hp : implantation d'avant la coiffure dessinée ; elle seule mène le tirage de la peau, pour que recoiffer ne déplace ni grain de beauté ni poil de barbe
        pv=1-pavillon(Pl,F);H0=(implant(Pl,nom,C,yg,cuir=True)*pv).astype(np.float32);Hp=(implant(Pl,nom,C,yg,False)*pv).astype(np.float32) if coiffure(nom) else H0;fo=degrade(Pl,nom,C);B0=np.zeros((S,S),np.float32);so=B0;G=np.zeros((S,S,3),np.float32)+1.
        u=lambda a:up(a,S)
        if m==0:
            so=pose_sourcil(nom,C,Pl).astype(np.float32);B0=np.clip(pose_barbe(nom,C,F,Pl),0,1).astype(np.float32);j=r.uniform(.7,1.3,8)
            # sang aux joues, au nez et au menton ; cernes ; front et tour des yeux plus sombres avec l'âge
            sang=u(j[0]*tache(50,42,4.5,5)*.7+j[1]*tache(30,43,8,7)+.4*j[2]*tache(50,70,8,4)+.3*j[3]*tache(50,12,16,6))*(1+.5*fbm(Pl,.9,3,k*11+1));sang=sang*H['sang']+.10*fbm(Pl,.7,3,k*11+2);G*=np.power(np.array([1.03,.72,.72],np.float32),sang[...,None])
            omb=H['cernes']*u(tache(35.8,32.6,4.6,1.7)+.5*tache(41.5,30.6,2,2.))+H['age']*u(.22*tache(34,25.5,6.5,2.2)+.18*tache(50,66.6,6,1.5)+.20*tache(37.2,48.5,1.6,5.))+.05*fbm(Pl,1.5,3,k*11+3);G*=np.power(np.array([.66,.58,.55] if peau[0]>.16 else [.6,.54,.5],np.float32),omb[...,None])
            for c,i in zip(H.get('levres',()),([*range(48,55),64,63,62,61,60],[48,60,67,66,65,64,*range(54,60)])): G*=1+u(pe.zone(places(F,i),.22,mir=False))[...,None]*(np.array(c,np.float32)-1)
            if 'paupieres' in H:
                # racines des cils : un trait sombre et doux au bord de la paupière haute, plus léger en bas
                l=np.zeros((1024,1024),np.float32)
                for i,v in(([36,37,38,39],1.),([42,43,44,45],1.),([36,41,40,39],.45),([42,47,46,45],.45)): a=np.zeros_like(l);cv2.polylines(a,[np.round((places(F,i)+[0,-.5 if v==1 else .45])*10.24*16).astype(np.int32)],False,1.,13,cv2.LINE_AA,4);l=np.maximum(l,fl(a,2.5)*v)
                G*=1-u(l)[...,None]*H['paupieres']
        else: G*=(1-.05*fbm(Pl,1.5,3,k*11+3))[...,None]
        G*=(1+.045*fbm(Pl,.45,2,k*11+4))[...,None]
        if 'uni' in H: 
            # uni : part des grandes taches effacée ; en paire, sur le visage puis autour des yeux
            a,b=H['uni'] if isinstance(H['uni'],tuple) else (H['uni'],)*2;e=(a+(b-a)*np.clip(u(tache(36,27,9,7)),0,1))*(1-u(pe.zone(pe.levres(F,1.05),.3,mir=False))) if m==0 else a;G*=np.power(uni(k,m,out,S),(e*np.ones((S,S),np.float32))[...,None])
        # ombre des cheveux et de la barbe sous la peau, puis racines une à une
        ge=C['genre'];force={'ras':.66,'crepu':.66,'boucle':.80,'court':.72 if TEINTE.get(k,'fonce')!='fonce' else .90,'long':.66}[ge]*(1. if k not in TEINTE or TEINTE[k]!='blond' else .55);sous=np.clip(fl(H0,(26 if cr else 18)*q)*force*(.50+.50*sm(0,.6,fo))+B0*(0 if not C['barbe'] else .26 if C['barbe'][0]=='naissante' else .34*(db**.8))*(1.35 if cr else .9),0,.9)
        sous=np.maximum(sous,np.clip(fl(H0,(26 if cr else 18)*q)*H.get('fond',0)*(.4+.6*sm(0,.6,fo)),0,1));om=np.array(H.get('ombre',(1.,.95,.90)),np.float32);G*=1-sous[...,None]*(om+(np.array(H['cuir'],np.float32)-om)*np.clip(H0,0,1)[...,None] if 'cuir' in H else om);poil=np.zeros((S,S),np.float32)
        def rac(dens,n,lg,lar,al,sens,r=r,poil=poil):
            if n<1: return
            x,y=semis(r,int(n),dens*aire,I);ix,iy=x.astype(int),y.astype(int);e=ech[iy,ix];a=sens(x/S*100,y/S*100)+r.normal(0,.35,len(x));traits(poil,x,y,np.cos(a),np.sin(a),(lg*r.uniform(.5,1.3,len(x))*e).astype(np.float32),np.clip(lar*r.uniform(.7,1.25,len(x))*e,.28,4).astype(np.float32),(al*r.uniform(.55,1,len(x))).astype(np.float32))
        def racines(Z,*a): D=Z*(.45+.55*sm(0,.42,fo));rac(D,(aire*D).sum()*(250 if cr else 190)*H.get('racines',1),.045 if cr else .13,.0042,.9,(lambda a,b:r.uniform(0,6.28,len(a))) if cr else (lambda a,b:np.full(len(a),np.pi/2)),*a)
        if coiffure(nom): racines(Hp,r,np.zeros((S,S),np.float32))
        # racines couchées : la teinte du cuir et le duvet font la bande, des traits peints debout y dessineraient un peigne
        if coiffure(nom): racines(H0*(sm(.6,1.,H0)*.5 if coiffure(nom).R else 1),np.random.default_rng(k+970+m))
        else: racines(H0)
        if C['barbe']: rac(B0,(aire*B0).sum()*(190 if C['barbe'][0]=='courte' else 165)*H.get('racines',1),.05,.0043,.9,lambda a,b:np.pi/2+(a-50)*.012)
        if m==0: G*=1-np.clip(fl(so,7*q),0,1)[...,None]*np.array([.58,.56,.52],np.float32)*np.array(H.get('ombre_sourcil',(1.,1.,1.)),np.float32)*(.60 if peau[0]<.16 else .34 if TEINTE.get(k)=='blond' else .60)*ds**.5;rac(so,(aire*so).sum()*130,.20,.0038,.55,lambda a,b:np.where(a<50,np.pi,0)+np.where(a<50,1,-1)*.35)
        cp=lambda c:np.minimum(np.array(c)*1.6/peau,.9).astype(np.float32);t=np.array(CHEVEUX[TEINTE.get(k,'noir')][0]);b_=(B0/np.maximum(B0+H0,1e-3))[...,None];G=G*(1-poil[...,None])+(cp(t)*(1-b_)+cp(np.minimum(t,BARBE))*b_)*poil[...,None]
        # rousseurs et grains de beauté, semés par la graine du joueur
        libre_=aire*(1-np.clip(Hp+B0+so,0,1));ta=np.zeros((S,S),np.float32);nr=H['rousseurs']//(1 if m==0 else 5)
        if nr: x,y=semis(r,nr,libre_*(u(tache(38,38,12,7)+tache(50,36,8,8)+.25) if m==0 else 1),I);e=ech[y.astype(int),x.astype(int)];trous(ta,x,y,(r.uniform(.022,.058,nr)*e).astype(np.float32),r.uniform(.08,.34,nr).astype(np.float32),1)
        ng=max(H['grains']//(2 if m==0 else 3),1);x,y=semis(r,ng,libre_,I);e=ech[y.astype(int),x.astype(int)];gb=np.zeros((S,S),np.float32);trous(gb,x,y,(r.uniform(.030,.072,ng)*e).astype(np.float32),np.full(ng,1.5,np.float32),1);gb=np.clip(gb,0,1)*.68
        G*=(1-ta[...,None]*np.array([.35,.55,.65],np.float32))*(1-gb[...,None]*np.array([.62,.76,.82],np.float32))
        # modelé propre au joueur : (azimut et hauteur de carte, rayons, teinte) des deux côtés, irrégulier
        if m==0:
            for n,(x,y,a,b,c) in enumerate(H.get('modele',())): G*=np.power(np.array(c,np.float32),np.clip(u(tache(x,y,a,b))*(1+.55*fbm(Pl,.55,3,k*11+20+n)),0,1.4)[...,None])
        # le bandeau pose son ombre sur le front, plus longue au-dessous de lui
        if coiffure(nom) and 'bandeau' in coiffure(nom).K: c_,z_=coiffure(nom).sous_bandeau(Pl);e_=-c_-coiffure(nom).K['bandeau']['large']*.5;G*=np.power(np.array([.62,.55,.53],np.float32),(z_*np.where(e_<0,1,np.exp(-np.maximum(e_,0)/.28))*sm(-2.,-1.,e_)*(1-sm(-.1,-.8,e_)*.3)).astype(np.float32)[...,None])
        # oreilles : teinte propre, la peau fine y rougit trop (T1460)
        if 'oreilles' in H: G*=np.power(np.array(H['oreilles'],np.float32),np.clip(pavillon(Pl,F),0,1)[...,None]).astype(np.float32)
        if m==0 and 'regard' in F: G*=regard.teinte(Pl,F,REGARD[k]);ktx(f'{out}/{nom}-blanc.ktx2',regard.blanc(REGARD[k],F['globes'][0][3],REGARD[k].get('carte',256)),True,6)
        G=comble(G,I>=0);ktx(f'{out}/{nom}-calque{m}.ktx2',np.sqrt(np.clip(reduit(G,2)/marge,0,1)),False,8)
def cv_proche(a,S): k=S//a.shape[0];return a if k==1 else np.repeat(np.repeat(a,k,0),k,1)
def reglages():
    """une ligne par rang : fichiers et nombres que la page lit"""
    o={}
    for k in range(22):
        maillot=dict(tissu=[.008,.013,.044],col=[.30,.012,.020]) if k<11 else dict(tissu=[.29,.010,.016],col=[.60,.60,.60])
        if k==0: maillot=dict(tissu=[.02,.11,.07],col=[.01,.04,.03])
        if k==11: maillot=dict(tissu=[.02,.06,.16],col=[.01,.02,.05])
        if k in VALIDEES: o['j%02d'%k]=dict(nom=VALIDEES[k],**maillot);continue
        H,C=PEAUX[k],COIFFES[k];cr=C['genre'] in('ras','crepu','boucle');t,p=(np.array(x) for x in CHEVEUX[TEINTE.get(k,'noir')]);f=gain(k)[0][0]<.16;l=lambda a:[round(float(x),5) for x in a]
        gros={'ras':2.2,'crepu':2.7,'boucle':2.3,'court':2.1,'long':2.3}[C['genre']]
        o['j%02d'%k]=dict(nom='j%02d'%k,teinte=base(k),relief='a' if base(k)=='a' else 'b',oeil=H['oeil'][0],iris=H['oeil'][1],pupille=.38 if f else .35,diffus=.75 if f else .9,huile=H['huile'],force=H['force'],**{a:H[a] for a in('ecart','blanc','creux') if a in H},**({'propre':1} if k in REGARD else {}),gain=l(gain(k)[1]*H.get('marge',MARGE)),
            poils=dict(cheveux=dict(**(dict(ras=.9) if C['genre']=='ras' else {}),teinte=l(t),pointe=l(p),brille={'ras':.35,'court':1.,'long':1.}.get(C['genre'],.8),epais=.9 if cr else .5,racine=.45,gros=gros),barbe=dict(teinte=l(t*1.6 if cr else np.minimum(t*1.5,np.array(BARBE)*1.3)),pointe=l(p*1.7 if cr else np.minimum(p*1.3,np.array(BARBE)*2.4)),brille=.75,epais=.65,racine=.7,gros=1.45),sourcils=dict(teinte=l(t*(1. if f or 'dense' in C else 1.6)),pointe=l(p*(1. if f or 'dense' in C else 1.4)),brille=.2 if 'dense' in C else .5,epais=.32,racine=.7,gros=1.15),cils=dict(teinte=l(np.minimum(t,.018)),pointe=l(np.minimum(p,.03)),brille=.45,epais=.2,racine=.8,gros=1)),**maillot)
        if 'duvet' in C.get('brins',{}): o['j%02d'%k]['poils']['duvet']=dict(o['j%02d'%k]['poils']['cheveux'])
        # élastique ou bandeau : rangé avec les cils, dont il prend la couleur, sombre et sans reflet
        if {'attache','bandeau'} & set(COIFFURES.get(str(k),{})): from attaches import GROS;o['j%02d'%k]['poils']['cils'].update(gros=GROS,teinte=[.0095,.0088,.0088],pointe=[.0120,.0110,.0110],brille=.15)
        for s,v in H.get('poils',{}).items(): o['j%02d'%k]['poils'][s].update(v)
    return o
if __name__=='__main__':
    a=sys.argv[1:]
    if a[0]=='partage':
        from iris import iris
        for m in(0,1): ktx(f'{a[2]}/m-teinte{m}.ktx2',reduit(lin(ouvre(f'{a[1]}/m-c{m}.jpg')),2),True,6)
        for n,c in dict(c=((.016,.010,.006),(.115,.062,.026),(.17,.090,.030),7),d=((.020,.030,.044),(.120,.185,.250),(.20,.21,.17),8)).items(): ktx(f'{a[2]}/iris-{n}.ktx2',np.clip(iris(*c),0,1).astype(np.float32),True,6)
    elif a[0]=='reglages': json.dump(reglages(),open(a[1]+'/joueurs.json','w'),indent=0)
    else: calque(*a)
