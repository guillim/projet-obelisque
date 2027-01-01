"""Peau d'une tête de joueur (T1402) : couleur et relief, du reflet de chair au pore. Cartes 4096 (visage) et 2048 (crâne, nuque).
La couleur de fond vient des peaux portées par report.py ; taches, rougeurs, veines, pores, ridules, racines de poils et sueur sont calculés ici.
Usage : python peau.py <nom> <sortie> ; lit <nom>-forme.npz, <nom>-peaux.npz ; écrit <nom>-c0.jpg (couleur), <nom>-n0.png (pente x, pente y, rugosité), c1/n1 pour le crâne, et <nom>-zones.npz"""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
import cv2
from scipy.spatial import cKDTree
from PIL import Image
TON={
 'a':dict(cible=(.128,.066,.043),melange=((0,1.),),detail=0.,poil=(.012,.009,.008),sang=(1.06,.86,.85),sombre=(.55,.47,.44),cerne=.34,rousseur=12,grains=9,pores=1.,ride=.8,levre=((.100,.040,.030),(.158,.070,.056)),graine=5,tempe=.0),
 'b':dict(cible=(.335,.182,.120),melange=((1,.45),(2,.55)),detail=.75,poil=(.036,.023,.016),sang=(1.06,.58,.58),sombre=(.72,.66,.62),cerne=.30,rousseur=260,grains=16,pores=1.,ride=1.,levre=((.30,.125,.098),(.335,.142,.114)),graine=9,tempe=.0)}
# teinte moyenne du palier léger (T1450), sur la forme de b et avec son tirage : ses pores tombent sur ceux du relief de b
TON['m']=dict(TON['b'],cible=(.222,.120,.076),melange=((0,.45),(2,.55)),detail=.4,sang=(1.06,.72,.70),sombre=(.63,.56,.52),cerne=.32,levre=((.185,.077,.058),(.230,.100,.079)))
up=lambda a,S:cv2.resize(a.astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC)
fl=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s,borderType=cv2.BORDER_REPLICATE)
@nb.njit(cache=True)
def trous(H,x,y,r,p,mode):
    """creux ronds (ou bosses) de rayon r, profondeur p"""
    S,L=H.shape
    for i in range(len(x)):
        R=int(r[i]*2.5)+1;cx,cy=int(x[i]),int(y[i])
        for b in range(max(cy-R,0),min(cy+R+1,S)):
            for a in range(max(cx-R,0),min(cx+R+1,L)):
                d=((a+.5-x[i])**2+(b+.5-y[i])**2)/(r[i]*r[i]);v=np.exp(-d)*p[i]
                if mode==0: H[b,a]-=v
                elif v>H[b,a]: H[b,a]=v
@nb.njit(cache=True)
def traits(A,x,y,dx,dy,l,w,al):
    """petits traits effilés : poils pris dans la carte ; garde la plus forte couverture"""
    S,L=A.shape
    for i in range(len(x)):
        n=int(max(abs(dx[i]),abs(dy[i]))*l[i]*1.5)+2
        for k in range(n):
            t=k/(n-1);cx=x[i]+dx[i]*l[i]*t;cy=y[i]+dy[i]*l[i]*t;ww=w[i]*(1-.6*t)
            for b in range(int(cy-ww-1),int(cy+ww+2)):
                if b<0 or b>=S: continue
                for a in range(int(cx-ww-1),int(cx+ww+2)):
                    if a<0 or a>=L: continue
                    d=np.sqrt((a+.5-cx)**2+(b+.5-cy)**2);v=min(max(ww+.5-d,0.),1.)*al[i]*min(1.,2*ww)
                    if v>A[b,a]: A[b,a]=A[b,a]+(1-A[b,a])*v if v<A[b,a] else v
def semis(r,n,dens,I):
    """n places tirées dans la carte selon une densité"""
    d=(dens*(I>=0)).ravel().astype(np.float64);c=np.cumsum(d);k=np.searchsorted(c,r.random(n)*c[-1]);S=I.shape[0];return np.minimum(k%S+r.random(n),S-1),np.minimum(k//S+r.random(n),S-1)
def zone(pts,flou,S=1024,mir=True):
    """aire douce dessinée en pour-cent de la carte du visage"""
    a=np.zeros((S,S),np.float32);p=np.array(pts,float)
    for q in([p,np.c_[100-p[:,0],p[:,1]]] if mir else [p]): cv2.fillPoly(a,[np.round(q*S/100*16).astype(np.int32)],1.,cv2.LINE_AA,4)
    return fl(a,flou*S/100)
def tache(u,v,a,b,S=1024,mir=True):
    y,x=(np.mgrid[0:S,0:S]+.5)*100/S;g=lambda c:np.exp(-((x-c)/a)**2-((y-v)/b)**2);return g(u)+(g(100-u) if mir and u!=50 else 0)
def levres(F,gros=1.):
    """aire des lèvres d'après les repères du visage, à peine agrandie"""
    m=F['M']==0;s=np.full(len(F['P']),-1);s[F['Q'][m].ravel()]=F['QT'][m].ravel();q=F['V'][s[F['rang'][48:60]]];q=np.c_[q[:,0],1-q[:,1]]*100;c=q.mean(0);return (q-c)*gros+c
def barbe(nom,F):
    """densité de la barbe, 0 à 1, carte de 1024"""
    nue=1-np.clip(zone(levres(F,1.10),.35,mir=False)*1.15,0,1);u=(np.arange(1024)+.5)*100/1024;u=np.minimum(u,100-u);return fl(_barbe(nom).astype(np.float32),14 if nom=='a' else 20)*nue*sm(10.,15.5,u)[None,:]
def cou(p,nom):
    """la barbe s'éteint sous la mâchoire, et rien ne pousse sur le côté du cou ni sous l'oreille"""
    y,z=p[...,1],p[...,2];bas,_,av=OREILLE[nom];m=np.interp(z,[av-1,av+1,5,9,11.5],[bas+1.2,bas-2.2,-5.6,-7.6,-8.4]);return sm(-1.9 if nom=='a' else -1.5,.3,y-m)*sm(av-.6,av+1.4,z)
def _barbe(nom):
    if nom=='a':
        m=zone([(8.5,44),(13,44),(15.5,55),(22,66),(33,70),(38,64.5),(39.5,57),(42,53),(50,51.2),(58,53),(50,80),(30,83),(14,80),(9,70)],.9);tr=zone([(37.6,57),(42,53.6),(50,52),(50,48.6),(43,49.2),(37.5,53)],.5)
        bas=zone([(8,74),(30,82.5),(50,79.5),(50,100),(0,100),(0,70)],1.6);a=np.clip(np.maximum(m,tr)*(1-bas),0,1);lev=zone([(38,56.6),(43,51.8),(48,50.4),(50,51),(50,64),(43,62.6)],.5);a*=1-lev
        a*=1-.75*np.clip(tache(43.5,66.5,2.6,2.2),0,1);return np.clip(a,0,1)
    m=zone([(7,40),(12.5,41),(15,52),(21,60),(30,63),(35.5,58),(38,51),(43,47.3),(50,47.4),(50,84),(28,87),(12,84),(6,70)],1.5);lev=zone([(37.5,56.6),(43,51),(48,49.6),(50,50.2),(50,64.5),(43,63)],.5)
    bas=zone([(0,76),(26,84),(50,82),(50,100),(0,100)],2.5);return np.clip(m*(1-lev)*(1-bas)*(1-.45*tache(42.5,67,3,2.4)-.25*tache(29,56,4,4)),0,1)
def sourcil(nom):
    d=-.3 if nom=='a' else .5;u=(np.arange(1024)+.5)*100/1024;u=np.minimum(u,100-u)
    return zone([(43,22.7+d),(43,21.5+d),(38.5,20.45+d),(33,19.55+d),(29,19.95+d),(26.2,21.3+d),(30.5,20.65+d),(36,21.6+d)],.4)*((.25+.75*sm(42.8,38.2,u))*(.18+.82*sm(26.2,32.5,u)))[None,:]
def oreille(p,F):
    """1 sur le pavillon : ce qui dépasse de la paroi du crâne prise devant et derrière l'oreille"""
    x,y,z=np.moveaxis(p,-1,0);a,b,c=F['P'].T;Y=np.arange(-9,14);l=lambda k:np.array([np.abs(a[(np.abs(b-j)<.5)&(np.abs(c-k)<.45)]).max(initial=6.) for j in Y]);w0,w1=np.interp(y,Y,l(-4.6)),np.interp(y,Y,l(2.2));t=np.clip((z+4.6)/6.8,0,1)
    return sm(.10,.40,np.abs(x)-(w0*(1-t)+w1*t))*sm(6,5,y)*sm(-4.6,-3.6,y)*sm(-5,-4.2,z)*sm(2.4,1.6,z)
def pavillon(p,F):
    """1 dans l'ovale de l'oreille, conque et lobe compris : aucun cheveu n'y pousse"""
    q=F['P'];q=q[(oreille(q,F)>.5)&(q[:,0]>0)][:,1:];a,b=np.percentile(q,2,axis=0),np.percentile(q,98,axis=0);c,l=(a+b)/2,(b-a)/2*1.04+.03;
    ax=np.abs(p[...,0]);o=sm(1.05,.97,np.hypot((p[...,1]-c[0])/l[0],(p[...,2]-c[1])/l[1]))*(ax>5.5)
    # dos du pavillon : plus écarté que le crâne
    crane=np.interp(p[...,1],[b[0]-4,b[0]],[7.15,8.0] if b[0]>3.8 else [7.3,8.35]);crane=crane-.19*np.clip(b[1]-1-p[...,2],0,9)*.6
    return np.maximum(o,sm(.10,.28,ax-crane)*sm(b[0]+.40,b[0]+.15,p[...,1])*sm(b[1]-.5,b[1]-.9,p[...,2]))
# grains de beauté, à leur place validée : u, v (0 à 1), rayon en cm
GRAINS=dict(a0=[[0.9911,0.8185,0.655,0.4873,0.8153,0.6117,0.3678,0.2138,0.3484],[0.8871,0.8059,0.9001,0.9442,0.9775,0.3036,0.984,0.4616,0.8808],[0.082,0.039,0.043,0.077,0.082,0.068,0.056,0.064,0.079]],
    a1=[[0.0754,0.6444,0.4722,0.2038],[0.0648,0.8961,0.8319,0.2375],[0.083,0.084,0.069,0.056]],
    b0=[[0.9921,0.4644,0.6183,0.7861,0.5763,0.2467,0.6084,0.4994,0.5201,0.3579,0.6158,0.4818,0.7855,0.4533,0.6728,0.5734],[0.4447,0.4454,0.9476,0.9775,0.4621,0.1736,0.4461,0.254,0.8356,0.3533,0.8433,0.34,0.4602,0.9838,0.9779,0.2041],[0.058,0.047,0.064,0.059,0.047,0.061,0.046,0.073,0.053,0.036,0.039,0.061,0.044,0.074,0.039,0.082]],
    b1=[[0.1775,0.2136,0.5968,0.3752],[0.1316,0.1916,0.7894,0.4954],[0.038,0.063,0.031,0.072]])
# repères de l'oreille, en centimètres : bas, haut, bord avant
OREILLE=dict(a=(-1.,4.2,.9),b=(-2.2,3.3,.7))
OREILLE['m']=OREILLE['b'];GRAINS.update(m0=GRAINS['b0'],m1=GRAINS['b1'])
def dessous(p,nom):
    """aire large où la teinte vient de la peau voisine (les peaux d'origine y montrent des cheveux) ; validée par le propriétaire, à ne pas changer"""
    x,y,z=np.moveaxis(p,-1,0);ax=np.abs(x);b=bruit(p*1.3,77)*.32+bruit(p*5,78)*.16
    if nom=='a':
        front=10.5-.030*ax**2+b*.5;f=sm(-.25,.35,y-front)
        # côté : bord vertical de la tempe, puis patte
        zt=np.interp(y,[-1,1.2,3.2,5.0,7.,9.5,12],[5.2,5.1,5.5,6.9,7.9,8.4,8.0])+b*.45
    else:
        front=11.15-.012*ax**2+b*.6;f=sm(-.35,.55,y-front)
        zt=np.interp(y,[-1.,1.2,3.2,5.,7.,9.5,12],[5.1,5.0,5.3,6.3,7.3,7.9,7.6])+b*.5
    c=sm(.3,-.3,z-zt)*sm(5.6,6.3,ax+.10*np.maximum(y,0))
    h=np.maximum(f,c);h=h*sm(-9.3,-8.1,y+b*.6)
    return h
def cheveux(p,n,nom):
    """densité d'implantation à la place p (cm), de 0 à 1 : front et golfes arrondis, pointe de la tempe, descente droite et patte devant l'oreille, nuque ; les bords tombent sur près d'un centimètre"""
    x,y,z=np.moveaxis(p,-1,0);ax=np.abs(x);bas,haut,av=OREILLE[nom];b=bruit(p*1.3,77)*.30+bruit(p*5,78)*.20;lar=.42
    if nom=='a': front=10.5-.022*ax**2+b*.5;f=sm(-.30,.45,y-front)
    else: front=10.95-.012*ax**2+.28*np.cos(x*1.1+.5)+b*.9;f=sm(-.5,.7,y-front)
    zt=np.interp(y,[bas,haut-1.,haut,5.4,6.4,7.2,8.2,9.2,10.2,12.],[av+2.1,av+2.3,av+2.3,av+2.7,av+3.7,av+4.25,av+4.3,av+4.6,av+5.6,av+8.])+b*.55
    c=sm(lar,-lar*1.3,z-zt)*np.maximum(sm(4.6,5.4,ax+.10*np.maximum(y,0)),sm(0,-2,z))
    # la patte s'éteint vers le bas et laisse la barbe prendre la suite
    c=c*(1-sm(av-.9,av-.4,z)*sm(bas+.8,bas-1.5,y+b))
    bord=np.interp(z,[-8.,-6.,-4.2,-3.,-2.2,av-.9,av],[-5.6,-5.3,-3.6,bas+.4,bas+1.3,bas+1.5,bas+.3])
    return np.maximum(f,c)*sm(-.75,.95,y-bord+b*1.3)
def fondu(p,nom):
    """dégradé de la coupe : 0 à ras près de l'oreille et de la nuque, 1 où la pleine longueur commence"""
    y,z=p[...,1],p[...,2];bas,haut,_=OREILLE[nom];return np.clip((y-(haut-2.6)+sm(-1.,-7.5,z)*(3.4+.25*haut)+1.7*sm(-.3,1.2,z)*sm(haut,bas,y))/6.6+.05*bruit(p*.5,79),0,1)
if __name__=='__main__':
    nom,sortie=sys.argv[1:3];NU='nu' in sys.argv[3:];os.makedirs(sortie,exist_ok=True);K=TON[nom];F=np.load(f'{nom}-forme.npz');PX=np.load(f'{nom}-peaux.npz');g=K['graine'];r=np.random.default_rng(g)
    T=tri(F['Q']);TV=tri(F['QT']);M=np.concatenate([F['M'],F['M'][F['Q'][:,2]!=F['Q'][:,3]]]);cy=float(F['globes'][:,1].mean())
    # teinte du dessous, sommet par sommet : la couleur de la peau nue voisine s'étend sous les cheveux et derrière la tête, sans raccord entre les deux cartes
    nu_=lambda p:np.clip(sm(0,.25,dessous(p,nom))+oreille(p,F)+sm(2.5,0,p[...,2])*sm(-7,-5,p[...,1]),0,1)
    cs=(sum(PX[f'p{i}m0'].astype(np.float32)*a for i,a in K['melange']));cs=np.stack([fl(cs[...,i],9) for i in range(3)],-1);sv=np.full(len(F['P']),-1);f0=M==0;sv[T[f0].ravel()]=TV[f0].ravel();ok=(sv>=0)&(nu_(F['P'])<.02)&(F['P'][:,1]>-6)
    q=F['V'][sv[ok]];R_=cs.shape[0];cv=cs[np.minimum((1-q[:,1])*R_,R_-1).astype(int),np.minimum(q[:,0]*R_,R_-1).astype(int)];kd=cKDTree(F['P'][ok]);d_,j_=kd.query(F['P'],k=400);p_=np.exp(-((d_-d_[:,:1])/1.6)**2);SOUS=(cv[j_]*p_[...,None]).sum(1)/p_.sum(1)[:,None]
    fr=np.median(cv[(F['P'][ok][:,2]>4)&(F['P'][ok][:,1]>-4)],0);loin=sm(.5,5,d_[:,0])[:,None];SOUS=(SOUS*(1-loin)+fr*loin).astype(np.float32);GAIN=np.array(K['cible'],np.float32)/fr;print('gain',GAIN.round(3))
    Z={}
    for m,S in((0,4096),(1,2048)):
        s=1024 if m==0 else 1024;k=S/4096
        I,w=raster(F['V'],TV[M==m],S);v=I>=0;P=comble(porte(I,w,T[M==m],F['P']),v);N=comble(porte(I,w,T[M==m],F['N']),v)
        i1,w1=raster(F['V'],TV[M==m],s);p1=comble(porte(i1,w1,T[M==m],F['P']),i1>=0);n1=nm(comble(porte(i1,w1,T[M==m],F['N']),i1>=0))
        Pl=np.stack([fl(up(p1[...,i],S),2.5) for i in range(3)],-1)
        # échelle locale : centimètres par texel
        du=np.gradient(Pl,axis=1);dv=-np.gradient(Pl,axis=0);eu=np.linalg.norm(du,axis=-1);ev=np.linalg.norm(dv,axis=-1);pas=np.sqrt(np.maximum(eu*ev,1e-9));print(nom,m,'mm par texel',np.round(np.median(pas[v])*10,4),flush=True)
        oz=oreille(Pl,F).astype(np.float32)
        # ---- couleur de fond
        c=sum(PX[f'p{i}m{m}'].astype(np.float32)*a for i,a in K['melange'])*GAIN
        if K['detail']:
            d=np.log(PX[f'p0m{m}'].mean(-1)+.004);d=d-fl(d,9 if m==0 else 4);c=c*np.exp(np.clip(d,-.5,.5)*K['detail']*.6)[...,None]
        H0=(cheveux(Pl,None,nom)*(1-pavillon(Pl,F))*(.45+.55*sm(0,.42,fondu(Pl,nom)))).astype(np.float32);B0=(up(barbe(nom,F),S)*cou(Pl,nom) if m==0 else np.zeros((S,S))).astype(np.float32);B0=np.clip(B0,0,1)
        # « nu » : la même peau sans poil ni grain de beauté, fond commun du palier léger
        if NU: H0=H0*0;B0=B0*0
        C=np.stack([up(c[...,i],S) for i in range(3)],-1);C=np.maximum(C,.002)
        med=np.median(C[v&(np.abs(Pl[...,0])<6)&(Pl[...,1]<2)&(Pl[...,1]>-4)&(Pl[...,2]>4)],0) if m==0 else Z['med'];Z['med']=med;print('teinte médiane',np.round(med,3))
        # cuir chevelu, oreilles et derrière de la tête : la photo n'y est pas bonne, on repart de la teinte médiane et de son grain
        lis=np.clip(fl(nu_(Pl),14*k)+(up(tache(45.3,46.8,3.4,1.5),S) if m==0 else 0),0,1)[...,None];so_=comble(porte(i1,w1,T[M==m],SOUS),i1>=0);so_=np.stack([up(fl(so_[...,i],3),S) for i in range(3)],-1)*GAIN;C=C*(1-lis)+so_*(1+.06*fbm(Pl,.9,3,g+3)+.04*fbm(Pl,6,2,g+4))[...,None]*lis
        if m==0:
            # intérieur de la bouche et des paupières : la peau d'origine y montre le dedans
            lv=up(zone(levres(F,1.02),.45,mir=False),S);lh=up(zone([(38.2,56.6),(42.5,53),(46.5,51),(48.5,50.6),(50,51.2),(50,57),(40,57)],.5),S)[...,None];a,b_=K['levre'];lc=np.array(a)*lh+np.array(b_)*(1-lh);lc=lc*(1+.16*fbm(Pl*[2.2,.6,1],2.2,3,g+8)[...,None]);ph=C/np.maximum(np.stack([fl(C[...,i],40) for i in range(3)],-1),1e-4);C=C*(1-lv[...,None]*.97)+lc*np.clip(ph,.8,1.15)*lv[...,None]*.97
        # ---- teintes de chair : sang, cernes, zones plus sombres, marbrures
        sang=np.zeros((S,S),np.float32)
        if m==0:
            sang=up(.8*tache(50,42,4.5,5)+.75*tache(42.5,44.5,2.6,3)+.60*tache(31,45,8,7)+.35*tache(50,70,8,4)+.25*tache(50,10,16,6)+.45*tache(35.5,31.5,7,1.6)+.5*tache(41,28.5,1.5,1.6),S)
        sang=sang+oz*(.45 if nom=='a' else .5);ma=fbm(Pl,.8,3,g+20);mf=fbm(Pl,4.5,3,g+21);sang=np.clip(sang*(1+.5*ma)+.22*ma+.30*mf+.10,-.4,1.8)
        C=C*np.power(np.array(K['sang'],np.float32),sang[...,None])
        mel=.15*fbm(Pl,1.7,4,g+30)+.09*fbm(Pl,12,2,g+31)
        if m==0: mel=mel-K['cerne']*up(tache(35.8,32.6,5.2,1.9)+.6*tache(41.5,30.6,2,2.2)+.35*tache(34,25.5,6.5,2.2),S)-.10*up(tache(50,13,26,9),S)*(nom=='a')-.14*up(tache(50,66.6,6,1.5)+1.6*tache(38.3,57,1.5,1.9),S)
        C=C*np.power(np.array(K['sombre'],np.float32),(-mel)[...,None]*1.6)
        # veines : tempes, paupière du bas, cou
        vn=np.exp(-(fbm(Pl,.55,2,g+40)/.018)**2)*sm(.0,.3,fbm(Pl,.5,1,g+41))*(np.clip((sm(5.3,6.3,np.abs(Pl[...,0]))*sm(1.5,3,Pl[...,1]-cy+3)*sm(6,3,Pl[...,1]-cy)),0,1)*(m==0)+.5*sm(-8,-10,Pl[...,1]));vn=fl(vn,6*k);C=C*np.array([.90,.97,1.0],np.float32)**(vn[...,None]*(1.4 if nom=='b' else .5))
        # ---- relief, en centimètres
        h=np.zeros((S,S),np.float32);cav=np.zeros((S,S),np.float32)
        # réseau de la peau : cellules d'un demi-millimètre, étirées
        aire=pas**2*v;nbc=int(aire.sum()/(.046**2));x,y=semis(r,nbc,aire,I);q=Pl[y.astype(int),x.astype(int)];kd=cKDTree(q);b_=Pl+.012*np.stack([fbm(Pl,14,2,g+50+i) for i in range(3)],-1).astype(np.float32);d=np.full((S,S,2),.05,np.float32);d[v]=kd.query(b_[v],k=2,workers=-1)[0];res=np.exp(-((d[...,1]-d[...,0])/.0075)**2);del d,b_
        chair=np.clip(1-lis[...,0]*.5,0,1);h-=res*.0026*(1+.5*fbm(Pl,1.1,2,g+52))*chair
        # pores : plus serrés et plus creux sur le nez, les joues, le front
        if m==0: po=np.clip(.35+1.1*up(tache(50,42,5,6),S)+1.0*up(tache(40.5,37.5,5,5),S)+.55*up(tache(30,44,10,9),S)+.5*up(tache(50,14,20,8),S)+.45*up(tache(50,68,7,5),S),0,1.6)
        else: po=np.full((S,S),.3,np.float32)
        po=po*(1-oz*.7)*(1-(lv if m==0 else 0));nbp=int((aire*po).sum()*70);x,y=semis(r,nbp,aire*po,I);ix,iy=x.astype(int),y.astype(int);t=r.gamma(4,.25,nbp);rr=np.clip(.0075+.0055*t*np.sqrt(po[iy,ix]),.006,.021)/pas[iy,ix];H_=np.zeros((S,S),np.float32);trous(H_,x,y,np.clip(rr,.7,8).astype(np.float32),(.0036+.0042*t*po[iy,ix]).astype(np.float32),0);h+=H_;cav+=np.clip(-H_/.006,0,1)
        # chair : ondulations de un à cinq millimètres
        h+=.0032*fbm(Pl,3.2,3,g+60)+.0026*fbm(Pl,11,2,g+61)
        if m==0:
            # grain de la photo portée
            l=np.log(PX['p0m0'].mean(-1)+.01);l=fl(l,1.2)-fl(l,7);h+=up(np.clip(l,-.35,.35),S)*.011*(1-lv)*(1-up(zone([(30,0),(50,0),(50,5),(30,5)],3),S))*(1-np.clip(B0*1.2+lis[...,0],0,1)*.85)
            # rides : lignes dessinées dans la carte (pour-cent), profondeur et largeur en centimètres
            def ride(pts,prof,larg,gr,bour=.35):
                p=np.array(pts,float);tt=np.linspace(0,1,80);kk=np.linspace(0,1,len(p));from_=np.stack([np.interp(tt,kk,p[:,0]),np.interp(tt,kk,p[:,1])],1);from_=cv2.blur(from_.astype(np.float32),(1,13),borderType=cv2.BORDER_REPLICATE).astype(float);from_[:,1]+=.16*bruit(np.c_[tt*7,tt*0,tt*0],gr)+.07*bruit(np.c_[tt*19,tt*0,tt*0],gr+1)
                R=1024;q=from_*R/100;x0,y0=np.maximum(q.min(0)-26,0).astype(int);x1,y1=np.minimum(q.max(0)+26,R).astype(int);yy,xx=np.mgrid[y0:y1,x0:x1]+.5;dd,jj=cKDTree(np.stack([np.interp(np.linspace(0,79,1200),np.arange(80),q[:,i]) for i in(0,1)],1)).query(np.stack([xx,yy],-1));u=jj/1199.;pp=np.median(pas[pas>0])*4;e=dd*pp/larg;am=np.sin(np.pi*np.clip(u,0,1))**.6*(.75+.35*bruit(np.stack([u*9,u*0,u*0],-1),gr+2));o=np.zeros((R,R),np.float32);o[y0:y1,x0:x1]=am*(-np.exp(-np.abs(e)**1.4)+bour*np.exp(-((e-1.9)/1.1)**2));return o*prof
            K_=K['ride'];o=np.zeros((1024,1024),np.float32)
            for i,(yy,a) in enumerate(((15.4,.7),(11.6,1.),(7.8,.75))): o+=ride([(27+2*i,yy-.3),(38,yy-.9),(50,yy+.45),(62,yy-.8),(73-i,yy+.1)],.013*a*K_,.085,g+70+i)
            for sg in(0,1):
                f=lambda L:[(100-a if sg else a,b_) for a,b_ in L];G=g+90+sg*17
                o+=ride(f([(45.9,24.6),(46.6,22.),(46.1,19.4)]),.016*K_,.09,G);
                # pattes d'oie, poches, sillon du nez à la bouche, commissure, menton
                for j,(a,b_) in enumerate((((28.7,28.2),(23.2,26.4)),((28.5,29.1),(22.4,29.4)),((28.9,30.1),(23.6,32.6)))): o+=ride(f([a,((a[0]+b_[0])/2,(a[1]+b_[1])/2+.15),b_]),.010*K_,.055,G+j+1)
                o+=ride(f([(41.3,30.6),(38.5,32.6),(34,33.4),(30.3,32.2)]),.015*K_,.10,G+5);o+=ride(f([(40.6,31.8),(37.8,34.9),(34,36.6)]),.010*K_,.14,G+6);o+=ride(f([(40.6,31.2),(37.,33.5),(32.,34.6),(29.5,33.5)]),.007*K_,.05,G+12)
                o+=ride(f([(39.9,44.),(37.2,48.5),(35.4,53.),(35.,57.)]),.020*K_,.16,G+7);o+=ride(f([(38.6,56.9),(36.9,59.2),(36.6,61.6)]),.016*K_,.12,G+8)
            o+=ride([(43.5,66.6),(50,67.6),(56.5,66.6)],.014*K_,.18,g+120)+ride([(18,85.5),(35,87.6),(50,86.8),(66,87.8),(82,85.5)],.018*K_,.10,g+121)+ride([(16,90.5),(34,92.7),(50,91.6),(68,92.5),(84,90.3)],.014*K_,.09,g+122);h+=up(o,S);cav+=np.clip(-up(o,S)/.016,0,1)*.6
            # lèvres : plis verticaux
            uu=np.stack([Pl[...,0]*(1+.035*(Pl[...,1]-Pl[...,1][int(.565*S),S//2])*np.sign(Pl[...,0])),Pl[...,1]*.22,Pl[...,2]*.22],-1);pl=fbm(uu,7.5,3,g+130);pl=-np.exp(-(pl/.11)**2);h+=pl*.0085*lv+.002*lv*fbm(Pl,20,2,g+131);cav+=lv*(-pl)*.45
        # ---- poils pris dans la peau : racines du crâne, de la barbe, des sourcils ; rousseurs, grains de beauté
        rp=np.random.default_rng(g+500+m);poil=np.zeros((S,S),np.float32);ech=1/np.maximum(pas,1e-4)
        def rac(dens,n,lg,lar,al,sens):
            if n<1: return
            x,y=semis(rp,int(n),dens*aire,I);ix,iy=x.astype(int),y.astype(int);e=ech[iy,ix];a=sens(x/S*100,y/S*100)+rp.normal(0,.35,len(x));traits(poil,x,y,np.cos(a),np.sin(a),(lg*rp.uniform(.5,1.3,len(x))*e).astype(np.float32),np.clip(lar*rp.uniform(.7,1.25,len(x))*e,.28,4),(al*rp.uniform(.55,1,len(x))).astype(np.float32))
        bas_=lambda u,v_:np.pi/2+(u-50)*.012
        if nom=='a': rac(H0,(aire*H0).sum()*260,.045,.0042,.95,lambda u,v_:rp.uniform(0,6.28,len(u)));rac(B0,(aire*B0).sum()*190,.06,.0042,.9,bas_)
        else: rac(H0,(aire*H0).sum()*190,.16,.0040,.85,(lambda u,v_:np.where(v_<20,-np.pi/2+.3,np.pi/2)) if m==0 else (lambda u,v_:np.full(len(u),np.pi/2)));rac(B0,(aire*B0).sum()*190,.045,.0044,.9,bas_)
        if m==0:
            so=up(sourcil(nom),S);C=C*(1-np.clip(fl(so,7*k),0,1)[...,None]*np.array([.58,.56,.52],np.float32)*(.9 if nom=='a' else .62));rac(so,(aire*so).sum()*130,.20,.0038,.55,lambda u,v_:np.where(u<50,np.pi,0)+np.where(u<50,1,-1)*.35)
            # duvet de la lèvre, du front : trois fois rien
        poil=poil*(not NU);ombre=fl(poil,5*k)
        sousc=.72*(.45+.55*sm(0,.6,fondu(Pl,nom))) if nom=='a' else .66*(.66+.34*sm(0,.6,fondu(Pl,nom)));C=C*(1-np.clip(fl(H0,(26 if nom=='a' else 16)*k)*sousc+B0*(.30 if nom=='a' else .30),0,1)[...,None]*np.array([1.,.94,.86] if nom=='a' else [1.,.95,.91],np.float32));C=C*(1-poil[...,None])+np.array(K['poil'],np.float32)*poil[...,None]
        ta=np.zeros((S,S),np.float32);face_=aire*(1-np.clip(H0+B0+(lv if m==0 else 0),0,1));nr=K['rousseur'] if m==0 else K['rousseur']//5
        x,y=semis(r,nr,face_*(up(tache(38,38,12,7)+tache(50,36,8,8)+.3,S) if m==0 else 1),I);ix,iy=x.astype(int),y.astype(int);trous(ta,x,y,(r.uniform(.022,.060,nr)*ech[iy,ix]).astype(np.float32),r.uniform(.08,.30,nr).astype(np.float32),1)
        ng=len(GRAINS[nom+str(m)][0]);x,y,rg=np.array(GRAINS[nom+str(m)],np.float32);x,y=x*S,y*S;ix,iy=x.astype(int),y.astype(int);gb=np.zeros((S,S),np.float32);trous(gb,x,y,(rg*ech[iy,ix]).astype(np.float32),np.full(ng,1.5,np.float32),1);gb=np.clip(gb,0,1)*.72*(not NU);h+=gb*.010
        ta=ta*(not NU);C=C*(1-ta[...,None]*np.array([.35,.55,.65],np.float32))*(1-gb[...,None]*np.array([.62,.76,.82],np.float32))
        C=C*(1-.42*np.clip(cav,0,1)*K['pores'])[...,None]*(1-.05*res*chair)[...,None]
        # ---- rugosité : zones grasses, lèvres, sueur
        ru=.50+.05*fbm(Pl,1.2,3,g+140)+.06*fbm(Pl,9,2,g+141)
        if m==0: ru=ru-.115*np.clip(up(tache(50,38,5,9)+.8*tache(50,12,19,8)+.75*tache(33,38,7,3.5)+.5*tache(50,69,5,3.5)+.5*tache(50,49,3,2),S),0,1)-.17*lv-.11*up(tache(50,61.6,6.,1.2)+.6*tache(50,52.6,5,1.),S)-.07*up(tache(35.5,25.5,6,2),S)
        ru=ru+.08*np.clip(cav,0,1)+.10*np.clip(H0+B0*.8,0,1)+.02*res
        # sueur : perles éparses, aplaties, au front, aux tempes et sous l'œil
        if m==0:
            su=np.clip(up(tache(50,10,20,7)+.7*tache(26,20,6,8)+.35*tache(37,35,4,2)+.5*tache(50,48.5,4,1.5),S),0,1)*(1-H0);ns=900;x,y=semis(r,ns,aire*su**2,I);ix,iy=x.astype(int),y.astype(int);rs=r.gamma(2.2,.0095,ns)+.007;pe=np.zeros((S,S),np.float32);trous(pe,x,y,(rs*ech[iy,ix]).astype(np.float32),(rs*.33).astype(np.float32),1);h=np.maximum(h,pe)*(pe>.0008)+h*(pe<=.0008);ru=ru*(1-np.clip(pe/.003,0,1)*.62);Z['sueur']=int(ns)
        ru=np.clip(ru,.12,.95)
        # ---- pentes dans le repère de la maille ; nulles au bord de la carte, sinon un pli marque la couture du cou
        hx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8;hy=-cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8
        nn=nm(N);t_=nm(du-nn*(du*nn).sum(-1,keepdims=True));b_=np.cross(nn,t_);a11=(du*t_).sum(-1);a21=(dv*t_).sum(-1);a22=(dv*b_).sum(-1);a22=np.where(np.abs(a22)<1e-5,1e-5,a22);a11=np.where(np.abs(a11)<1e-5,1e-5,a11);gx=hx/a11;gy=(hy-a21*gx)/a22;gx=np.clip(gx,-1.2,1.2);gy=np.clip(gy,-1.2,1.2);dans=cv2.copyMakeBorder(v.astype(np.uint8),1,1,1,1,cv2.BORDER_CONSTANT,value=0);couture=np.clip((cv2.distanceTransform(dans,cv2.DIST_L2,3)[1:-1,1:-1]-5*k)/(18*k),0,1);gx=gx*couture;gy=gy*couture;q=np.sqrt(1+gx*gx+gy*gy)
        n_=np.stack([-gx/q*.5+.5,-gy/q*.5+.5,ru],-1);print('pente moyenne',np.abs(gx[v]).mean().round(4),'poils',poil[v].mean().round(3))
        ec=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-9)**(1/2.4)-.055)
        for A_,n in((ec(np.clip(C,0,1)),'c'),(n_,'n')):
            A_=comble(A_,v);a8=np.clip(A_*255+r.random(A_.shape[:2])[...,None]*.99,0,255).astype(np.uint8);im=Image.fromarray(a8);im.save(f'{sortie}/{nom}-{n}{m}.'+('jpg' if n=='c' else 'png'),**(dict(quality=95,subsampling=0) if n=='c' else dict(compress_level=3)))
        del C,Pl,P,N
