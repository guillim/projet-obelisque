"""Cheveux peignés d'un joueur (T1463) : quelques courbes guides par coiffure, dans coiffures.json, interpolées sur tout le crâne puis rassemblées en mèches inégales.
Un rang absent de coiffures.json garde le peigne calculé de coupes.py. Rien ici n'est propre à un rang ; les réglages sont décrits dans LISEZMOI.md, « Coiffer une tête »."""
import os,json,cv2,numpy as np
from outils import *
from visages import trace,CENTRE
from scipy.spatial import cKDTree
COIFFURES=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'coiffures.json')))
RAYON=8.5
def dirige(a):
    """direction (azimut, hauteur en degrés) en vecteur unité"""
    a=np.radians(np.asarray(a,float));return np.stack([np.sin(a[...,0])*np.cos(a[...,1]),np.sin(a[...,1]),np.cos(a[...,0])*np.cos(a[...,1])],-1)
def tang(d,n): return nm(d-n*(d*n).sum(-1,keepdims=True)+1e-9)
def adoucit(c,pli):
    """ramène vers une courbe plus tendue tout guide dont le tracé tournerait de plus de pli degrés en un huitième de sa longueur : les poils n'ont que quelques segments, un virage serré s'y voit comme une cassure"""
    t=np.linspace(0,1,9);B=np.stack([3*(1-t)**2*t,3*(1-t)*t*t,t**3],1);c=c.copy();i=np.arange(len(c))
    for _ in range(14):
        d=nm(np.diff(np.einsum('kt,ntj->nkj',B,c[i]),axis=1)+1e-9);a=np.degrees(np.arccos(np.clip((d[:,1:]*d[:,:-1]).sum(-1),-1,1))).max(1);i=i[a>pli]
        if not len(i): break
        e=c[i,2];m=(3*(c[i,0]+c[i,1])-e)/4;m=.6*m+.2*e;c[i,0]+=.3*(m*2/3-c[i,0]);c[i,1]+=.3*(e/3+m*2/3-c[i,1])
    return c
class Coiffure:
    def __init__(s,nom):
        k=str(int(nom[1:]));K=s.K=COIFFURES[k];s.g=int(k)*7;G=K['guides'];c=dirige([g['points'] for g in G]);s.racine=c[:,0];s.part=nm(c[:,1]-c[:,0]);s.fin=nm(c[:,2]-c[:,1])
        s.val=np.array([[g['long'],g['haut'],g.get('dens',1.),g.get('meche',1.)] for g in G],float)
        s.portees=np.array([g.get('portee',K.get('portee',20.)) for g in G],float)
        s.force=np.array([g.get('force',0) for g in G],float);s.ondes=np.array([g.get('onde',1) for g in G],float)
        l=np.array(K.get('lisiere') or trace(k,'cheveux')[0]['pts'],float);t=np.linspace(0,1,40)[:,None];s.li=np.concatenate([a+(b-a)*t for a,b in zip(l[:-1],l[1:])]);s.ligne=cKDTree(dirige(s.li)*RAYON)
        p=np.concatenate([l,[[l[-1,0],-90],[180,-90],[180,90],[-180,90],[-180,-90],[l[0,0],-90]]]);a=np.zeros((720,1440),np.uint8)
        s.dedans=cv2.fillPoly(a,[np.round(np.c_[p[:,0]+180,90-p[:,1]]*4).astype(np.int32)],1)
        s.graines=None;s.semis=None;s.B=K.get('boucles');s.R=K.get('racines');s.val_b=np.array([[g.get('boucle',0),g.get('avance',.5),g.get('ras',.4)] for g in G],float);s.attache=s.ruban=None
    def bord(s,p):
        """distance (cm) à la ligne d'implantation, positive dans les cheveux ; golfes larges et accrocs fins"""
        u=nm(np.asarray(p,float)-CENTRE);f=u.reshape(-1,3);az=np.degrees(np.arctan2(f[:,0],f[:,2]));el=np.degrees(np.arcsin(np.clip(f[:,1],-1,1)));d=s.ligne.query(f*RAYON,workers=4)[0]*np.where(s.dedans[np.clip((90-el)*4,0,719).astype(int),np.clip((az+180)*4,0,1439).astype(int)]>0,1,-1)
        a,b=s.K.get('golfes',(.30,.14));q=f*RAYON;return (d+a*bruit(q*.75,91+s.g)+b*bruit(q*2.6,92+s.g)+.5*b*bruit(q*7.,93+s.g)).reshape(u.shape[:-1])
    def poids(s,p):
        """part de chaque guide en chaque point : les guides proches l'emportent"""
        a=np.degrees(np.arccos(np.clip(nm(p-CENTRE)@s.racine.T,-1,1)));e=(a/s.portees)**2-s.force
        # raie : de part et d'autre, chacun n'écoute que les guides de son côté
        if 'raie' in s.K: e=e+1e3*((p[:,:1]-s.K['raie']['x'])*s.racine[:,0]*(np.abs(s.racine[:,0])>.02)<0)
        w=np.exp(-(e-e.min(1,keepdims=True)));return w/w.sum(1,keepdims=True)
    def nuque(s,p):
        """présence des cheveux derrière l'oreille et sur la nuque : au-dessus de la ligne nuque (azimut de 0 à 180, même ligne des deux côtés)"""
        l=np.array(s.K['nuque'],float);u=nm(np.asarray(p,float)-CENTRE);az=np.abs(np.degrees(np.arctan2(u[...,0],u[...,2])));el=np.degrees(np.arcsin(np.clip(u[...,1],-1,1)));q=u*RAYON
        d=np.radians(el-np.interp(az,l[:,0],l[:,1]))*RAYON+.28*bruit(q*.9,94+s.g)+.20*bruit(q*3.,95+s.g);return sm(-.1,s.K.get('fondu_nuque',1.3),d)
    def densite(s,p,cuir=False):
        """densité à la racine : elle monte du bord sur fondu cm, et suit la part dens des guides, sauf pour l'ombre peinte sur le cuir"""
        q=np.asarray(p,float);f=q.reshape(-1,3);o=np.zeros(len(f));d=s.bord(f)
        if s.R:
            # racines couchées : le cuir se teinte en pente douce sous la bande, les poils s'y serrent peu à peu, plus vite par places
            b=s.R.get('bande',.7);i=np.flatnonzero(d>-.35);x=d[i];o[i]=sm(-.3,s.R.get('cuir',1.25),x+.25*b*bruit(f[i]*3.3,98+s.g)) if cuir else sm(-.15,b,x+.3*b*bruit(f[i]*3.3,98+s.g))*(s.poids(f[i])@s.val[:,2]);return (o*s.ouvre(f)).reshape(q.shape[:-1])
        i=np.flatnonzero(d>-.1);w=1 if cuir else s.poids(f[i])@s.val[:,2];o[i]=sm(-.05,s.K.get('fondu',.8),d[i])*w;return (o*s.ouvre(f)).reshape(q.shape[:-1])
    def ouvre(s,f):
        """où rien ne pousse : le trait de la raie, et sous le bandeau là où il est à découvert"""
        o=1.
        if 'raie' in s.K: a=s.K['raie'];x=f[:,0]-a['x']-.10*bruit(f*.9,98+s.g);o=1-a.get('creux',.85)*np.exp(-(x/a['large'])**2)*sm(a['fin'],a['fin']+2.,f[:,2])
        if 'bandeau' in s.K: c,z=s.sous_bandeau(f);b=s.K['bandeau'];o=o*(1-sm(.5,.9,z)*sm(b['large']*.5,b['large']*.5-.15,np.abs(c)))
        return o
    def sous_bandeau(s,p):
        """distance (cm) à la ligne du bandeau, positive au-dessus, et de 0 à 1, combien il serre les cheveux là (tenu : azimuts où il passe par-dessus eux)"""
        b=s.K['bandeau'];l=np.array(b['ligne'],float);t=np.array(b['tenu'],float);u=nm(p-CENTRE);az=np.abs(np.degrees(np.arctan2(u[...,0],u[...,2])));return np.radians(np.degrees(np.arcsin(np.clip(u[...,1],-1,1)))-np.interp(az,l[:,0],l[:,1]))*RAYON,np.interp(az,t[:,0],t[:,1])
    def meches(s,p,L):
        """grosses mèches : centres tirés sur le crâne, de tailles inégales, chacun avec son écart de sens, de longueur et de hauteur"""
        M=s.K['meches'];r=np.random.default_rng(s.g+5);i=np.flatnonzero((L>M['des'])&(s.bord(p)>.15));i=i[r.permutation(len(i))];a,b=M['taille'];t=a+(b-a)*r.random(len(i))**1.6;C=[]
        for j,z in zip(i,t):
            if all(np.linalg.norm(p[j]-p[c])>.62*(z+y) for c,y in C): C.append((j,z))
        j=np.array([c for c,_ in C]);n=len(j);s.graines=p[j];s.taille=np.array([z for _,z in C]);s.axe=nm(s.poids(p[j])@s.part);u=lambda e:np.clip(r.normal(0,1,n),-1.8,1.8)*e
        s.ecart=np.radians(u(M['sens']));s.onde=np.radians(u(M['onde']));s.allonge=1+u(M['longueur']);s.monte=np.maximum(1+u(M['hauteur']),.45)
        return j
    def range_(s,p):
        """mèche de chaque point et distance (cm) à la mèche voisine ; une mèche est plus longue que large le long du peigne"""
        M=s.K['meches'];m=np.zeros(len(p),int);e=np.zeros(len(p))
        for a in range(0,len(p),20000):
            d=p[a:a+20000,None]-s.graines;l=(d*s.axe).sum(-1);c=np.sqrt(np.maximum((d*d).sum(-1)-l*l,0)+(l/M['etire'])**2)/s.taille;o=np.argpartition(c,1,1)[:,:2];v=np.take_along_axis(c,o,1);k=v.argmin(1);m[a:a+20000]=o[np.arange(len(o)),k];e[a:a+20000]=np.abs(v[:,1]-v[:,0])*s.taille[m[a:a+20000]]
        return m,e
    def sillons(s,p):
        """densité le long des bords de mèche : le cuir sombre s'y voit"""
        M=s.K['meches'];q=p.reshape(-1,3);o=np.ones(len(q));i=np.flatnonzero(s.bord(q)>.3);w=s.poids(q[i]);l=sm(M['des'],M['des']+1.5,w @ s.val[:,0])*(w @ s.val[:,3]);_,e=s.range_(q[i]);l=l*(sm(.5,2.5,s.bord(q[i])) if s.R else 1);o[i]=1-M['creux']*l*np.exp(-(e/M['sillon'])**2);return o.reshape(p.shape[:-1])
    def longueur(s,p):
        """longueur voulue ; les premiers millimètres ne portent que des poils courts"""
        d=s.bord(p)
        if s.R: a=s.R.get('depart',.55);return (s.poids(p)@s.val[:,0])*(a+(1-a)*sm(0,s.R.get('volume',1.6),d))*(.1+.9*sm(-.2,.2,d-s.R.get('recul',.45)-.25*bruit(p*3.1,96+s.g)))
        return (s.poids(p)@s.val[:,0])*(.16+.84*sm(.05,s.K.get('fondu',.8)*1.35,d))
    def peigne(s,p,n,L,arbre,P,N,nb=14):
        """trois points de courbe par racine : départ selon les guides, montée à leur hauteur, retombée sur le crâne, puis resserrage vers le cœur de la mèche"""
        M=s.K['meches'];j=s.meches(p,L);m,_=s.range_(p);w=s.poids(p);H=w @ s.val[:,1];o=w @ s.ondes;F=sm(M['des'],M['des']+1.5,L)*(w @ s.val[:,3]);a,b=w @ s.part,w @ s.fin;l=L*(1+(s.allonge[m]-1)*F);H=np.minimum(H*(1+(s.monte[m]-1)*F),.55*L);mou=s.K.get('mou',.45);lis=(1-sm(.1,s.K.get('fondu',.8)*1.3,s.bord(p)))*bruit(p*1.7,97+s.g)*s.K.get('duvet',.9)
        v0=np.clip(H/np.maximum(l,.1)*2.6,.12,.80)*sm(-.1,1.,s.bord(p));colle=np.zeros(len(p));fin=.30;R=s.R;at,ba=s.K.get('attache'),s.K.get('bandeau')
        if R:
            # racine couchée : angle faible au bord, le brin longe la peau sur colle cm avant de prendre sa hauteur ; plus loin il part plus droit
            z=sm(0,R.get('volume',1.6),s.bord(p));a0,a1=R.get('angle',(18,50));v0=np.minimum(np.sin(np.radians(a0+(a1-a0)*z)),np.maximum(v0,.17));colle=R.get('colle',.5)*(1-z);fin=R.get('retombe',1.)
        if at:
            from attaches import noeud
            T,_=noeud(s.K,P,N)
        if ba: c0,_=s.sous_bandeau(p)
        d0=tang(a,n);d=nm(d0*np.sqrt(1-v0*v0)[:,None]+n*v0[:,None]);q=p.copy();tr=[q.copy()];pas=(l/nb)[:,None]
        for i in range(nb):
            t=(i+1)/nb;_,k=arbre.query(q,k=3,workers=4);nq=nm(N[k].sum(1));h=((q-P[k].mean(1))*nq).sum(1);e=tang(a*(1-t)+b*t,nq);y=(s.ecart[m]*(1-.5*t)+s.onde[m]*o*np.sin(2*np.pi*(t*.9+.1)))*F+lis;e=e*np.cos(y)[:,None]+np.cross(nq,e)*np.sin(y)[:,None]
            but=H*(np.sin(np.pi/2*min(t/.55,1))**.8 if t<.55 else 1-.30*((t-.55)/.45)**1.5)+.05
            if R: u=np.clip((t*l-colle)/np.maximum(l-colle,.1),0,1);but=H*np.where(u<.5,np.sin(np.pi*np.minimum(u,.5))**1.1,1-fin*(np.maximum(u-.5,0)/.5)**1.6)+.05
            v=np.clip((but-h)/(pas[:,0]*2.2+1e-6),-.75,.85);e=e*np.sqrt(1-v*v)[:,None]+nq*v[:,None]
            # sous l'oreille, les cheveux longs pendent droit sans se recoller au cou
            if 'tombe' in s.K: g=sm(s.K['tombe'],s.K['tombe']-2.5,q[:,1])[:,None];e=nm(e*(1-g)+g*(np.array([0,-1.,0])+b*.35+nq*np.clip(but-h,0,1)[:,None]))
            av=pas
            # tenus : ils convergent vers le nœud, s'y serrent et s'y arrêtent
            if at: z=T-q;r_=np.linalg.norm(z,axis=1);g=(sm(*at['prise'],r_)*sm(0,.25,t))[:,None];k_=tang(z,nq);b_=np.clip((at.get('haut',.45)*sm(3.5,.8,r_)+but*sm(.8,3.5,r_)-h)/(pas[:,0]*2.2+1e-6),-.75,.85)[:,None];e=nm(e*(1-g)+g*(k_*np.sqrt(1-b_*b_)+nq*b_));av=np.clip(r_-at['rayon']*.8,0,pas[:,0])[:,None]
            # sous le bandeau ils s'écrasent ; ceux qui naissent au-dessus s'y arrêtent, pris dessous
            if ba: c,z=s.sous_bandeau(q);e=nm(e-nq*(z*np.exp(-(c/1.1)**2)*sm(.1,.4,h)*.9)[:,None]);av=np.where((c0>0)&(z>.5),np.clip(c-ba['large']*.3,0,pas[:,0]),pas[:,0])[:,None]
            d=nm(d*(1-mou)+e*mou);q=q+d*av;tr.append(q.copy())
        X=np.stack(tr,1);t=np.linspace(0,1,nb+1)
        if at or ba:
            # un brin arrêté en route : ses points se répartissent à nouveau sur ce qu'il a parcouru
            z=np.r_['1',np.zeros((len(X),1)),np.cumsum(np.linalg.norm(np.diff(X,axis=1),axis=2),1)]+np.arange(nb+1)*1e-6;o=np.arange(len(X))[:,None];u=t*z[:,-1:];k=np.clip((z[:,None]<=u[...,None]).sum(2)-1,0,nb-1);f=((u-z[o,k])/(z[o,k+1]-z[o,k]))[...,None];X=X[o,k]*(1-f)+X[o,k+1]*f
        X=X+(X[j][m]-X)*(M['serre']*(F*sm(1.,4.,L))[:,None]*t[None]**1.5)[...,None]
        for i in range(1,nb+1): _,k=arbre.query(X[:,i],workers=4);h=((X[:,i]-P[k])*N[k]).sum(1);X[:,i]+=N[k]*np.maximum(.06-h,0)[:,None]
        B=np.stack([(1-t)**3,3*(1-t)**2*t,3*(1-t)*t*t,t**3],1);Y=X-B[None,:,:1]*X[:,:1]-B[None,:,3:]*X[:,-1:];c=np.einsum('kt,ntj->nkj',np.linalg.pinv(B[:,1:3]),Y);return adoucit(np.stack([c[:,0]-p,c[:,1]-p,X[:,-1]-p],1),s.K.get('pli',14.))
    def ombrage(s,p,ao):
        """tons des mèches : chacune reçoit un peu plus ou un peu moins de ciel (réglage tons, 0 à 0,6), lu par les brins à leur racine"""
        f=s.R.get('tons',0)*sm(.2,1.2,s.bord(p));m,_=s.range_(p);return ao*(1-f*np.random.default_rng(s.g+9).random(len(s.graines))[m])
    def duvet_couche(s,p,n):
        """poils courts et fins de la bande d'implantation et du dessous : couchés dans le sens du coiffage, ils suivent l'arrondi du crâne ; longueur ras des guides (1,1 cm par défaut), moitié moins au bord"""
        w=s.poids(p);d=s.bord(p);a=np.radians(s.R.get('angle',(18,50))[0]*1.2);y=.5*bruit(p*2.3,99+s.g)*(1.3-sm(0,1.2,d));e=tang(w @ s.part,n);e=e*np.cos(y)[:,None]+np.cross(n,e)*np.sin(y)[:,None];l=np.minimum(w @ np.array([g.get('ras',s.R.get('ras',1.1)) for g in s.K['guides']],float),w @ s.val[:,0]*1.2)*(.5+.5*sm(0,1.,d))
        t=np.array([1/3,2/3,1.])[None,:,None];L=l[:,None,None];return e[:,None]*np.cos(a)*L*t+n[:,None]*(np.sin(a)*L*t*(1.15-.75*t)-L*L*t*t/(2*RAYON))
    def part_boucles(s,p,P):
        """densité des boucles à la racine : part boucle des guides, coupée net par net (des brins trop rares feraient des étoiles), nulle à moins de retrait cm de la ligne d'implantation et là où la lisière s'éclaircit (la ligne nuque, elle, ne compte pas ici : boucle 0 sur les guides du dégradé). semis=(écart, rayon) en cm groupe les racines par taches : chaque boucle part d'un point, donc son anneau reste creux"""
        B=s.B;q=np.asarray(p,float);f=q.reshape(-1,3);o=np.zeros(len(f));d=s.bord(f);i=np.flatnonzero(d>0);o[i]=sm(B['retrait'],B['retrait']+B.get('fondu',.8),d[i])*sm(*B.get('net',(0,1)),s.poids(f[i]) @ s.val_b[:,0])*sm(.45,.75,s.densite(f[i],cuir=True))
        if 'semis' in B:
            e,r=B['semis']
            if s.semis is None:
                g=np.random.default_rng(s.g+7);k=np.flatnonzero(s.bord(P)>0);k=k[g.permutation(len(k))];X=P[k];A=cKDTree(X);libre=np.ones(len(k),bool);C=[]
                for a in range(len(k)):
                    if libre[a]: C.append(a);libre[A.query_ball_point(X[a],e*(.85+.3*g.random()))]=False
                s.semis=cKDTree(X[C])
            o[i]*=sm(r,.6*r,s.semis.query(f[i],workers=4)[0])
        return o.reshape(q.shape[:-1])
    def ressorts(s,p,n,arbre,P,N):
        """poil guide d'une boucle : il file vers sa place (avance cm le long du peigne, haut cm au-dessus du crâne), puis y reste pendant que frise le fait tourner. Le tracé a la longueur long du guide : le trop dépasse la place et revient, donc l'anneau se forme au bout"""
        w=s.poids(p);a,b=w @ s.part,w @ s.fin;H=w @ s.val[:,1];A=w @ s.val_b[:,1];L=w @ s.val[:,0];q=p.copy();nq=n;m=6
        for i in range(m): t=(i+.5)/m;q=q+tang(a*(1-t)+b*t,nq)*(A/m)[:,None];_,k=arbre.query(q,k=3,workers=4);nq=nm(N[k].sum(1));q=q-nq*((q-P[k].mean(1))*nq).sum(1)[:,None]
        E=q+nq*H[:,None]-p;l=np.linalg.norm(E,axis=1);u=((np.clip(L/np.maximum(l,.05),1,4.5)-1)/3.2)[:,None];d=nm(E/l[:,None]+n*s.B.get('dresse',.6));G=np.stack([d*l[:,None]*(1+u),E*(1-.6*u)+n*(.1*l)[:,None],E],1)
        # le dernier tour ne rentre pas dans la peau
        for i in(1,2): X=p+G[:,i];_,k=arbre.query(X,workers=4);h=((X-P[k])*N[k]).sum(1);G[:,i]+=N[k]*np.maximum(s.B.get('ecart',.25)-h,0)[:,None]
        return G
    def duvet(s,p,n):
        """poils courts sous les boucles, dans le dégradé et au bord du front : à peine couchés, longueur ras des guides"""
        w=s.poids(p);d=nm(n+tang(w @ s.part,n)*s.B.get('couche',.5));return d[:,None]*((w @ s.val_b[:,2])*(.4+.6*sm(0,.5,s.bord(p))))[:,None,None]*np.array([.33,.67,1.])[None,:,None]
def couvre(G,p,ov,P,bas):
    """mèches qui passent par-dessus le haut de l'oreille : bas cm de pavillon couverts ; le guide y est écarté du crâne pour rester au-dessus de l'oreille, jamais au travers"""
    from coupes import hors_ovale
    c,l=(a.copy() for a in ov);c[:,0]-=bas/2;l[:,0]-=bas/2;E=P[hors_ovale(P,ov)[0]<.05];t=np.linspace(.15,1,24)[None,:,None];B=3*(1-t)**2*t*G[:,:1]+3*(1-t)*t*t*G[:,1:2]+t**3*G[:,2:];X=p[:,None]+B;k=np.zeros(len(p))
    dans=(hors_ovale(X,ov)[0]<.1)&(np.abs(X[...,0])>4.5)&(hors_ovale(p,ov)[0]>.1)[:,None];i,j=np.nonzero(dans)
    if len(i):
        for q in(1,-1):
            a=q*X[i,j,0]>0;A=E[q*E[:,0]>0];_,v=cKDTree(A[:,1:]).query(X[i[a],j[a],1:],k=8,workers=4);manque=np.abs(A[v,0]).max(1)+.15-np.abs(X[i[a],j[a],0]);u=t[0,j[a],0];np.maximum.at(k,i[a],np.clip(manque/(3*(1-u)*u*u+u**3+.05),0,2.2))
    G=G.copy();G[:,1:,0]+=(np.sign(p[:,0])*k)[:,None];return G,(c,l)
_faites={}
def coiffure(nom):
    """la coiffure dessinée du joueur, ou rien"""
    if str(int(nom[1:])) not in COIFFURES: return None
    if nom not in _faites: _faites[nom]=Coiffure(nom)
    return _faites[nom]
