"""Les cheveux d'un passant (T1233) : une nappe couchée sur sa chevelure d'origine et des brins tirés de la même surface, à la façon du héros (livrer.py).
La nappe est une grille commune à tous les visages : ses colonnes suivent les mèches, de la racine à la pointe, donc la fibre est la même partout dans la carte de relief et seule la couleur
(ton, creux, contour) est propre à chacun. La forme vient du corps d'origine : rayon par direction autour de l'épi, lisière lue dans l'atlas. Un visage sans coupe (`COUPES`) replie sa nappe en un point.
Une seconde grille, plus petite, porte ce qui sort du crâne (chignon). Repère : celui d'origine.py, en centimètres."""
import numpy as np,trimesh
from scipy.spatial import Delaunay
from scipy.ndimage import distance_transform_edt as EDT,label,grey_closing,maximum_filter,gaussian_filter as flou,map_coordinates
from origine import foule,geometrie,nm,sm
# axe : l'épi, vu du centre du crâne ; sens : 1 des racines à l'épi vers les pointes (courts), -1 des racines à la lisière vers l'épi (tirés en arrière) ; long : longueur des brins (cm) ; epais : la nappe au-dessus de la peau, au moins ;
# lis : largeur (cm) où la lisière s'éclaircit devant et ailleurs ; fins : part de cheveux fins ; avance : la lisière du front plus bas (rad) ; front : la lisière du front, donnée en (tour, hauteur) (rad) ; voile : ce que la peinture garde de fins cheveux devant la lisière ; oreille : ce que l'encoche autour de l'oreille se referme (0 à 1) ; racine : part de poil peint sur le crâne, le reste est de la peau assombrie ; crane : sa clarté, contre celle des cheveux ; clair : idem que `lis` au bord de l'épi, dégarni ; peigne : ce que les côtés reculent (rad) ; loin : jusqu'où (cm de plus) la peau est repeinte devant la lisière ; ton : clarté linéaire moyenne de la nappe ;
# vol : épaisseur de la chevelure au plus (cm) ; rond : largeur (cm) où elle redescend sur la peau à ses lisières ; libre : la lisière a des côtés (rideau, frange, boule) et s'éloigne de la peau ; couvre : l'oreille est dessous ; tempes : le jour entre la chevelure et les pattes se referme, et le crâne y suit un ovale (demi-axes, cm) ; gonfle : la chevelure plus épaisse que les cartes d'origine ne le disent, partout et vers le haut (cm) ; tombe : ce que le bas d'un carré descend tout droit (cm) ; teinte : contre celle de l'atlas ; nuque : la lisière de la nuque, pas plus haut que cela (rad) ; releve : devant, les cheveux partent de la lisière vers l'arrière, dressés d'autant (cm) ;
# gris : part de cheveux gris aux côtés, dessus ; effile : raideur du bord de la nappe ;
# balaye : ce qu'une frange part de côté (rad) ; boucle : rayon des boucles (cm), au lieu de mèches ; barbe : brins de barbe (ceux du héros, posés sur ce visage) et clarté de son gris ; larg : largeur d'un cheveu, d'un cheveu fin (m)
DEFAUT=dict(sens=1,epais=.22,fins=.35,avance=0,front=0,loin=0,voile=.35,oreille=.25,racine=.4,crane=.8,clair=0,peigne=0,ton=.30,lisse=5,creux=.4,vol=1.6,rond=1.6,libre=0,couvre=0,tempes=0,gonfle=0,nuque=0,releve=0,balaye=0,boucle=0,tombe=0,teinte=(1,1,1),barbe=(0,0),larg=(.0009,.00042),gris=(0,0),effile=1.4)
COUPES={'h2':dict(axe=(0,.72,-.7),sens=1,long=(1.7,3.4),epais=.22,lis=(3.4,2.6),fins=.40,avance=0,voile=.35,oreille=.25,racine=.3,crane=1.3,clair=5.4,peigne=.35,ton=.30,lisse=5,creux=.35),
        'f1':dict(axe=(0,.58,-.81),sens=-1,long=(5,12),epais=.24,lis=(4.4,2.4),fins=.44,front=((0,1.93),(.2,1.92),(.4,1.84),(.6,1.73),(.8,1.68),(1.,1.75),(1.3,2.)),loin=4.4,voile=.6,oreille=.6,racine=.62,crane=.27,clair=0,peigne=0,ton=.34,lisse=9,creux=.5,chignon=dict(c=(.2,9.7,-18.),axe=(0,.86,-.51),r=(4.3,3.3,3.7),tours=2.2,lobe=.09)),
        'p1':dict(racine=.45,crane=.7,teinte=(1.2,1.25,1.3),axe=(0,.72,-.7),long=(1.7,3.6),lis=(4.6,3.8),fins=.40,peigne=.45,loin=2,releve=.45,lisse=4),
        'h5':dict(axe=(0,.76,-.65),long=(3,6.5),teinte=(1.,1.05,1.15),effile=1.1,lis=(3.6,2.2),fins=.30,voile=.1,vol=2.4,rond=.9,libre=1,balaye=-.5,oreille=.1),
        'h4':dict(axe=(0,.76,-.65),long=(1.3,2.8),gris=(.6,.1),lisse=13,lis=(2.6,2.4),fins=.36,peigne=.25,releve=.6,vol=2.,barbe=(380,.30)),
        'f2':dict(axe=(0,.82,-.57),long=(5,11),lis=(1.,.8),fins=.24,voile=.1,vol=6.,rond=.9,libre=1,couvre=1,nuque=2.52,tombe=3.2,teinte=(.88,.97,1.12),balaye=.5,ton=.32),
        'h3':dict(axe=(0,.9,-.44),long=(1.5,3.),lis=(1.2,.3),fins=.30,voile=.08,vol=9.,rond=2.6,libre=1,avance=.07,loin=-4,racine=.2,crane=5,tempes=(7.7,10.5,11.5),gonfle=(.2,4.6),boucle=.42,ton=.34,creux=.8,lisse=6,larg=(.0012,.0007)),
        'f3':dict(axe=(0,.9,-.44),long=(1.5,3.),lis=(1.2,1.),fins=.26,voile=.08,vol=12.,rond=4.,libre=1,racine=.2,crane=5,gonfle=(-.5,1.3),nuque=2.55,avance=.05,loin=1.,couvre=1,boucle=.48,ton=.34,creux=.8,lisse=6,larg=(.0015,.0007))}
CEN=np.array([0,3.,-8.5]);NU,NV=40,10;MU,MV=16,8
nP,nT,TMAX=360,220,2.75
def grille(nu,nv,o=0):
    """Triangles d'une nappe (nu x nv carrés) à trois finesses : tous les sommets, un sur deux, un sur quatre."""
    L=[]
    for p in(1,2,4):
        t=[];lv=list(range(0,nv,p))+[nv]
        for a,b in zip(lv[:-1],lv[1:]):
            for i in range(0,nu,p): q=lambda j,k:o+k*(nu+1)+j;t+=[[q(i,a),q(i+p,a),q(i+p,b)],[q(i,a),q(i+p,b),q(i,b)]]
        L.append(np.array(t))
    return L
NAPPE,CHIGNON=(NU+1)*(NV+1),(MU+1)*(MV+1)
def topologie(o):
    """Triangles des trois niveaux et place dans la zone de la carte (0-1) de la nappe, puis du chignon."""
    a,b=grille(NU,NV,o),grille(MU,MV,o+NAPPE);uv=lambda n,m:np.stack(np.meshgrid(np.arange(n+1)/n,np.arange(m+1)/m),-1).reshape(-1,2);return [np.concatenate([x,y]) for x,y in zip(a,b)],[len(x) for x in a],uv(NU,NV),uv(MU,MV)
def bruit(rng,h,l,sy,sx):
    """bruit étalé de 0 à 1, répété en travers"""
    a=flou(rng.standard_normal((h,l)),(sy,sx),mode=('nearest','wrap'));return np.argsort(np.argsort(a.ravel())).reshape(h,l)/(h*l)
class Coiffe:
    def __init__(s,te,peau,T,c):
        """te : la tête d'origine (origine.Tete) ; c : sa coupe (COUPES) ; peau, T : la peau sculptée (cm)."""
        c=s.c={**DEFAUT,**c};s.axe=nm(np.array(c['axe'],float));s.ex=np.array([1.,0,0]);s.ez=np.cross(s.ex,s.axe);_,_,uv,_,_,L=foule.geo(geometrie(te.m));p=te.p;Tc=np.concatenate([te.T[~te.fond]]+[t.astype(int) for k,t in L if k]);nc=len(te.T[~te.fond]);g=p[Tc].mean(1)
        if 'chignon' in c: q=c['chignon'];k=np.linalg.norm((g-q['c'])/(np.array(q['r'])+1.2),axis=1)>1;ici=np.where(k)[0]
        else: ici=np.arange(len(Tc))
        ph,th=np.arange(nP)/nP*2*np.pi-np.pi,(np.arange(nT)+.5)/nT*TMAX;D=s.dir(*np.meshgrid(ph,th)).reshape(-1,3);O=np.tile(CEN,(len(D),1))
        def loin(M): h,r,t=M.ray.intersects_location(O,D,multiple_hits=True);R=np.zeros(len(D));d=np.linalg.norm(h-CEN,axis=1);o=np.argsort(d);R[r[o]]=d[o];return R,r[o],t[o],h[o]
        S0=Rs=loin(trimesh.Trimesh(peau,T,process=False))[0].reshape(nT,nP);R,r,t,h=loin(trimesh.Trimesh(p,Tc[ici],process=False));W=np.clip(np.nan_to_num(trimesh.triangles.points_to_barycentric(p[Tc[ici[t]]],h)),0,1);al=te.lire((te.px[Tc[ici[t]]]*W[...,None]).sum(1))[:,3];al=np.where(ici[t]>=nc,255,al)
        # une carte découpée laisse voir celle de dessous : seul ce qui n'est pas troué compte
        if c['libre']: k=al>127;d=np.linalg.norm(h[k]-CEN,axis=1);o=np.argsort(d);r,al=r[k][o],al[k][o];R[r]=d[o]
        A=np.zeros(nP*nT);A[r]=al;A=A.reshape(nT,nP);R=R.reshape(nT,nP)
        F=lambda a,q:flou(a,(q,q),mode=('nearest','wrap'))
        # entre deux cartes de boucles, un jour : la boule y passe quand même
        if c['boucle']: k=(A>0).astype(float);R=np.where(k>0,R,F(R*k,6)/np.maximum(F(k,6),1e-6))
        # la tête sculptée est ouverte sous une chevelure épaisse : le crâne y est tendu d'un bord à l'autre ; sous le menton et les épaules, le cou continue
        if c['libre']:
            m=(S0<=0)&(th[:,None]<1.75);S0=np.where(S0>0,S0,np.where(m,np.median(S0[S0>0])*.9,7.))
            for _ in range(3000): b=np.pad(S0,((1,1),(0,0)),'edge');b[0]=np.roll(b[1],nP//2);S0[m]=((b[:-2]+b[2:]+np.roll(S0,1,1)+np.roll(S0,-1,1))/4)[m]
            S0=Rs=np.where(m,np.minimum(S0,F(R,4)-c['epais']),S0)
        # l'oreille n'est pas le crâne ; à la nuque, rien à raboter : la peau y repart vers l'arrière, et des pointes couchées sur une peau rabotée passaient dessous
        Rs=np.minimum(Rs,F(np.minimum(Rs,14),9)+.2+3*sm(2.3,2.6,np.abs(ph)));Rs=F(Rs,2);s.O=np.zeros(S0.shape) if c['couvre'] else s.oreilles((S0-Rs>.3)&((not c['tempes'])|((th[:,None]>1.88)&(np.abs(ph)>1.5))))
        # la peau de h3 s'évase au-dessus des tempes, sous sa chevelure : le crâne, lui, est un ovale
        if c['tempes']: q=D.reshape(nT,nP,3)/c['tempes'];b=(q*[0,0,2.5/c['tempes'][2]]).sum(2);a=(q*q).sum(2);Rs=np.minimum(Rs,((b+np.sqrt(b*b-a*((2.5/c['tempes'][2])**2-1)))/a)+30*(sm(.75,.4,np.abs(ph))+sm(1.7,2.,np.abs(ph))+sm(1.95,2.15,th[:,None])))
        R=np.clip(R,Rs+c['epais'],Rs+c['vol']);R=np.maximum(R,F(maximum_filter(S0,5,mode=('nearest','wrap')),3)+.2) if c['couvre'] else R;s.R=F(R,12 if c['boucle'] else 5);s.R=np.maximum(s.R,Rs+c['epais']);q=.7*sm(.05,.5,s.O);s.R=s.R-q;s.Rs=Rs-q
        # sous un carré, la peau repart vers les épaules : les pointes tombent droit
        if c['couvre']: s.Rs=np.minimum(s.Rs,9.5+9*sm(2.4,2.,th)[:,None]);s.R=np.minimum(s.R,s.Rs+c['vol'])
        # sous un chignon, les cheveux se relèvent vers lui
        if 'chignon' in c: s.R=s.R+1.3*np.exp(-(th[:,None]/.32)**2)
        # lisières : le premier morceau chevelu en partant de l'épi
        H=flou((A>127).astype(float),(1,2),mode=('nearest','wrap'))>.5
        # une boule de boucles va jusqu'à sa dernière carte, jours compris ; les cils et les sourcils n'en sont pas
        if c['couvre'] and c['boucle']: n,_=label(np.concatenate([H,H],1));n=n[:,nP//2:nP//2+nP];H=np.roll(n==n[0,0],nP//2,1)
        t0=np.zeros(nP);t1=np.zeros(nP)
        for i in range(nP):
            k=np.where(H[:,i])[0];a=k[0] if c['sens']>0 else 0;b=a
            while b<nT and (H[b:b+(90 if c['couvre'] and c['boucle'] else 40 if c['tempes'] else 7),i].any() or b<40): b+=1
            t0[i],t1[i]=(a+.5)/nT*TMAX,b/nT*TMAX
        # la lisière d'origine garde ses golfes, ses pattes et son encoche autour de l'oreille : seules les entailles d'un doigt se referment, et l'encoche pour une part (derrière l'oreille, la peau nue se voyait de profil)
        t1=grey_closing(t1,9,mode='wrap');t1=np.where(np.abs(ph)<1.3,grey_closing(t1,41,mode='wrap'),t1) if c['tempes'] else t1;t1=t1+c['oreille']*sm(1.25,1.5,np.abs(ph))*(grey_closing(t1,70,mode='wrap')-t1)
        g=c['gonfle'];s.R=np.maximum(s.R+g[0]+g[1]*np.clip(D.reshape(nT,nP,3)[...,1],0,1)**1.5,s.Rs+c['epais']) if g else s.R
        # à l'épi, une seule hauteur
        if c['libre']: s.R=s.R[:20].mean()+(s.R-s.R[:20].mean())*sm(.05,.5,th)[:,None]
        if c['boucle']: s.R=s.R+8.*F(np.random.default_rng(3).standard_normal(s.R.shape),10)*sm(.5,3,s.R-s.Rs)*sm(.05,.5,th)[:,None]
        L_=lambda a:flou(a,c['lisse'],mode='wrap');s.t0=L_(t0) if c['clair'] else np.full(nP,.002);s.t1=np.maximum(L_(t1),c['nuque']*sm(1.8,2.3,np.abs(ph)))+c['avance']*sm(1.6,1.2,np.abs(ph))
        # front dégagé : la courbe est donnée, celle de l'atlas y était une droite à deux coins
        if c['front']: x=sm(1.3,1.,np.abs(ph));s.t1=s.t1*(1-x)+x*L_(np.interp(np.abs(ph),*np.array(c['front']).T))
        rng=s.rng=np.random.default_rng(1233+ord(te.m[1]));on=lambda k,a:flou(rng.standard_normal(nP),k,mode='wrap')*a*np.sqrt(k*3.5);s.t1=s.t1+on(2,.012)+(on(6,.022)+(on(3,.02)+on(10,.03) if c['boucle'] else 0))*sm(1.4,2.,np.abs(ph));s.t0=s.t0+(on(3,.03) if c['clair'] else 0)
        # une chevelure tirée naît sur une ligne courbe, un peu irrégulière
        if c['sens']<0: s.t1=s.t1+(on(3,.016)+on(9,.03))*sm(1.4,1.1,np.abs(ph))
        # distance signée (cm) à la lisière, de côté comme de haut en bas
        if c['libre']: M=th[:,None]<s.t1;M=np.concatenate([M[:,-60:],M,M[:,:60]],1);q=(TMAX/nT*11,2*np.pi/nP*10);s.E=(EDT(M,sampling=q)-EDT(~M,sampling=q))[:,60:-60]
        s.traits=bruit(rng,nT*4,nP*5,14,.9)
    def oreilles(s,M):
        """Les deux pavillons : le contour convexe de l'ourlet, seule partie qui dépasse nettement du crâne."""
        n,k=label(M);O=np.zeros(M.shape);q=np.argwhere(O==0);P=[np.argwhere(n==i) for i in range(1,k+1)];lieu=lambda p:p.mean(0)/[nT/TMAX,nP/2/np.pi]-[0,np.pi];bon=lambda p,m:len(p)>m and 1.2<abs(lieu(p)[1])<2.6 and 1.4<lieu(p)[0]<2.2;N=[p for p in P if bon(p,30)]
        # des plis du cou en plus : le plus grand de chaque côté ; un pavillon pris avec la joue : le reflet de l'autre
        if len(N)!=2: N=[max((p for p in N if lieu(p)[1]*c>0),key=len) for c in(1,-1)];p=max(N,key=len);N=[p,np.c_[p[:,0],-p[:,1]%nP]] if len(p)>300 else N
        for p in N: O[tuple(q[Delaunay(p).find_simplex(q)>=0].T)]=1
        return flou(O,(1.5,1.5))
    def dir(s,ph,th): return np.cos(th)[...,None]*s.axe+np.sin(th)[...,None]*(np.sin(ph)[...,None]*s.ex+np.cos(ph)[...,None]*s.ez)
    # une nappe qui va de la lisière à l'épi tourne dans l'autre sens : les triangles communs regardent toujours dehors
    def phi(s,u): return (np.pi-u*2*np.pi)*s.c['sens']
    def tour(s,a,ph): return np.interp((ph+np.pi)/(2*np.pi)*nP%nP,np.arange(nP+1),np.r_[a,a[0]])
    def ray(s,R,ph,th): return map_coordinates(np.concatenate([R,R[:,:1]],1),[np.clip(th/TMAX*nT-.5,0,nT-1),(ph+np.pi)/(2*np.pi)*nP%nP],order=1)
    def polaire(s,p): d=p-CEN;r=np.linalg.norm(d,axis=-1);d=d/r[...,None];return np.arctan2(d @ s.ex,d @ s.ez),np.arccos(np.clip(d @ s.axe,-1,1)),r
    def lieu(s,u,v):
        """Direction (tour, hauteur) d'un point de la nappe ; les côtés sont peignés en arrière, la frange de côté."""
        f=s.phi(u);q=s.c['peigne']*np.sin(f)+s.c['balaye']*np.exp(-(f/.8)**2);w=v if s.c['sens']>0 else 1-v;a=s.tour(s.t0,f);return f+q*np.maximum(w,0)**1.5,a+(s.tour(s.t1,f+q)-a)*w
    def surface(s,u,v,h=0):
        """u : tour de l'épi ; v : de la racine à la pointe ; h : au-dessus de la nappe (cm)"""
        ph,th=s.lieu(u,v);a=s.tour(s.t0,ph);r,rs=s.ray(s.R,ph,th),s.ray(s.Rs,ph,th)
        # aux deux lisières, la nappe descend sur la peau
        d=np.minimum(s.vers(ph,th,r),(th-a)*r+9*(not s.c['clair']));x=s.rondeur(d);x=np.maximum(x,.6*sm(.9,1.6,np.abs(ph))) if s.c['tombe'] else x;r=rs+.05+(r-rs-.05)*x;p=CEN+s.dir(ph,th)*(r+h)[...,None]
        # la pesanteur : le bas d'un carré tombe droit
        if s.c['tombe']: x=s.c['tombe']*(1-sm(0,7,d));p[...,1]-=x*sm(.9,1.6,np.abs(ph))*(1-.5*sm(2.,2.7,np.abs(ph)));p[...,2]-=1.1*x*sm(2.,2.8,np.abs(ph))
        return p
    def rondeur(s,d):
        """Part de l'épaisseur à `d` cm de la lisière : une boule de boucles la garde presque jusqu'au bord."""
        x=np.clip(d/s.c['rond'],0,1);return np.sqrt(1-(1-x)**2) if s.c['boucle'] else sm(-.1,s.c['rond'],d)
    def vers(s,ph,th,r):
        """Distance (cm) à la lisière, positive dans les cheveux."""
        d=(s.tour(s.t1,ph)-th)*r;return np.minimum(d,s.ray(s.E,ph,th)) if s.c['libre'] else d
    def dense(s,ph,th,large=1.):
        """Densité de la chevelure, 0 à 1 : elle s'éclaircit vers ses lisières ; rien sur l'oreille."""
        r=s.ray(s.R,ph,th);a,b=s.c['lis'];f=sm(1.5,.6,np.abs(ph));l=(b+(a-b)*f)*large;d=sm(-.25*l,.75*l,s.vers(ph,th,r))
        d=d*(1-sm(.1,.4,s.ray(s.O,ph,th)))
        if s.c['clair']: k=s.c['clair']*large;d=d*sm(-.3*k,.7*k,(th-s.tour(s.t0,ph))*r)
        return d
    def bord(s,p):
        """En un point de la peau : distance à la lisière (cm, positive dans les cheveux), densité de la peinture du cuir chevelu, oreille (0 à 1).
        La peinture est pleine là où la nappe commence, si bien que le bord de la nappe ne se voit pas ; elle se défait vers la peau nue en traits fins, dans le sens des mèches."""
        ph,th,r=s.polaire(p);a,b=s.c['lis'];l=b+(a-b)*sm(1.5,.6,np.abs(ph));x=s.vers(ph,th,r);f=sm(1.5,.6,np.abs(ph));d=sm((-.28-.17*f)*l,(.32-.17*f*(s.c['sens']<0))*l,x)
        if s.c['clair']: k=s.c['clair'];d=d*sm(-.4*k,.4*k,(th-s.tour(s.t0,ph))*r)
        n=map_coordinates(s.traits,[np.clip(th/TMAX,0,1)*(s.traits.shape[0]-1),(ph+np.pi)/(2*np.pi)*s.traits.shape[1]%s.traits.shape[1]],order=1,mode='grid-wrap')
        d=np.maximum(d,s.c['voile']*sm(.45,.9,n)*sm(-1.7,-.1,x)*sm(*((.9,1.3) if s.c['sens']<0 else (.1,.7)),np.abs(ph))*(d<.999)*(sm(-1,1,(th-s.tour(s.t0,ph))*r) if s.c['clair'] else 1))
        # sous un rideau de cheveux, le cou n'est pas un cuir chevelu
        if s.c['libre']: R,rs=s.ray(s.R,ph,th),s.ray(s.Rs,ph,th);d=d*(1-sm(1.,2.6,rs+(R-rs)*s.rondeur(x)-r)*sm(1.,1.5,np.abs(ph)))*(sm(2.2,1.85,th) if s.c['couvre'] else 1)
        # à la racine d'une chevelure tirée, les traits se fondent : nets, ils pointaient vers le bas comme une frange courte
        k=1.2 if s.c['boucle'] else 3.2-1.7*sm(1.4,1.1,np.abs(ph))*(s.c['sens']<0);o=s.ray(s.O,ph,th);return x,np.clip(d+k*(n-.5)*d*(1-d),0,1)*(1-sm(.1,.4,o)),o
    def grison(s,ph,th):
        """Part de cheveux gris : les tempes et les pattes d'abord."""
        a,b=s.c['gris'];return b+(a-b)*sm(.55,1.1,np.abs(ph))*sm(.7,1.3,th)
    def grain(s):
        """Par sommet de la nappe, ce que le nuanceur y dessine (tete-heros.ts) : 1, des boucles ; de 0,2 à 0,45, des cheveux un par un, avec leur part de gris."""
        u,v=[x.ravel() for x in np.meshgrid(np.arange(NU+1)/NU,np.arange(NV+1)/NV)];return np.ones(len(u)) if s.c['boucle'] else .2+.25*s.grison(*s.lieu(u,v))
    def noeud(s,u,v,h=0):
        """La surface du chignon : un ovale enroulé, une mèche en spirale autour de lui."""
        q=s.c['chignon'];a=nm(np.array(q['axe'],float));e=np.cross(s.ex,a);t=np.pi*(.86*(1-v))+1e-3;f=s.phi(u);ph=u+q['tours']*v;l=1+q['lobe']*(np.abs(np.sin(np.pi*ph))**.7-.6)*np.sin(t);r=q['r'];d=np.sin(t)[...,None]*(np.sin(f)[...,None]*s.ex*r[0]+np.cos(f)[...,None]*e*r[2])+np.cos(t)[...,None]*a*r[1];return np.array(q['c'])+d*(l+h/3.7)[...,None]
    def raboter(s,p):
        """La peau d'origine suivait le dessous de la chevelure : sous la nappe, ce qui en fait un rebord rentre au crâne."""
        ph,th,r=s.polaire(p);f=np.clip(s.ray(s.Rs,ph,th)-.1,1,None)/r;return CEN+(p-CEN)*(1+(np.minimum(f,1)-1)*sm(-.6,.2,s.vers(ph,th,r))*(1-sm(.05,.3,s.ray(s.O,ph,th)))*sm(2.15,1.9,th))[:,None]
    def haute(s):
        """Sommets de la nappe assez loin de la peau pour lui faire de l'ombre."""
        u,v=[x.ravel() for x in np.meshgrid(np.arange(NU+1)/NU,np.arange(NV+1)/NV)];p=s.surface(u,v);ph,th,r=s.polaire(p);return r-s.ray(s.Rs,ph,th)>.9
    def normales(s,f,u,v):
        e=2e-3;return nm(np.cross(f(u+e,v)-f(u-e,v),f(u,np.minimum(v+e,1))-f(u,np.maximum(v-e,0))))
    def maille(s):
        """Sommets et normales de la nappe puis du chignon."""
        g=lambda n,m:[x.ravel() for x in np.meshgrid(np.arange(n+1)/n,np.arange(m+1)/m)];u,v=g(NU,NV);p=s.surface(u,v);n=s.normales(s.surface,u,v);assert ((n*(p-CEN)).sum(1)>0).mean()>.97,'nappe à l’envers';P,N=[p],[n]
        if 'chignon' in s.c: u,v=g(MU,MV);p=s.noeud(u,v);n=s.normales(s.noeud,u,np.clip(v,.01,.985));assert ((n*(p-s.c['chignon']['c'])).sum(1)>0).mean()>.97,'chignon à l’envers';P.append(p);N.append(n)
        else: P.append(np.tile(CEN,(CHIGNON,1)));N.append(np.tile([0,1.,0],(CHIGNON,1)))
        return np.concatenate(P),np.concatenate(N)
    def matiere(s,h,l,hb,lb):
        """Couleur (ton, creux, profondeur, contour) de la nappe et du chignon."""
        rng=np.random.default_rng(77);c=s.c;srgb=lambda v:np.where(v<=.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-.055)
        def fibres(h,l,sy): f,m,g=bruit(rng,h,l,sy,.8),bruit(rng,h,l,sy*1.3,3.),bruit(rng,h,l,sy*1.6,11.);return f,m,g
        def poser(f,m,g,a): t=c['ton']*(.30+.85*f+.55*m+.30*g);z=np.clip(.30+.45*m+.40*f,0,1);return np.dstack([srgb(np.clip(t,0,1)),np.clip(.36+.30*z+.2*g,0,1),z**c['creux'],a])
        v,u=(np.mgrid[0:h,0:l]+.5)/[[[h]],[[l]]];f,m,g=fibres(h,l,26 if c['sens']<0 else 13)
        d=s.dense(*s.lieu(u,v));n=.6*bruit(rng,h,l,4,.8)+.4*bruit(rng,h,l,6,3.)
        # le bord : une pente douce, que le nuanceur découpe cheveu par cheveu (tete-heros.ts, `meche`)
        # au bord de la maille, rien : la densité y plafonne le bruit, sinon ce bord droit se lisait sur le front
        A=poser(f,m,g,np.clip(np.minimum(.5+(d-.45-.25*n)*c['effile'],2*d if not c['boucle'] else 1),0,1))
        # le bas d'un carré : des pointes de longueurs inégales
        if c['tombe']: cote=sm(1.9,2.3,np.abs(s.lieu(u,v)[0]));A[...,3]=np.minimum(A[...,3],np.clip(.5+(1-v-.07-.020*bruit(rng,h,l,h,1.2)-.022*bruit(rng,h,l,h,4.))*9,0,1)*cote+1-cote)
        if c['boucle']: return A,s.pave(hb,lb)
        if 'chignon' not in c: return A,np.zeros((hb,lb,4))
        v,u=(np.mgrid[0:hb,0:lb]+.5)/[[[hb]],[[lb]]];q=c['chignon'];t=q['tours'];X=(u+0*v);k=(u+t*v)%1
        # la fibre suit l'enroulement : le bruit est lu le long des lignes u + tours x v
        def tord(sx): b_=bruit(rng,512,lb,sx,20);return map_coordinates(b_,[(k*512)%512,(u*lb)%lb],order=1,mode='grid-wrap')
        f,m,g=tord(1.6),tord(6.),tord(16.);B=poser(f,m,g,np.ones((hb,lb)));s_=sm(0,.10,np.minimum(k,1-k));B[...,1]*=.45+.55*s_;B[...,2]*=.55+.45*s_;return A,B
    def pave(s,h,l):
        """Un carreau de boucles, à la place du chignon, que le nuanceur répète sur la nappe (tete-heros.ts, `BOUCLES`) : trop large pour ses points, elle les étalait. Des mèches en ressort, posées de la plus basse à la plus haute ; (ton, fibre, profondeur). La fibre est l'angle avec le tour de la tête, au signe près."""
        rng=np.random.default_rng(78);n,k,q=900,260,21;L,l_=8.5,3;C_=rng.random((n,2))*L;z=rng.random(n);ra=s.c['boucle']*rng.uniform(.5,1.,n);t=np.linspace(0,1,k);g=rng.random(n)[:,None]*2*np.pi+rng.choice([-1,1],n)[:,None]*t*rng.uniform(5,12,n)[:,None]
        o=rng.random(n)*np.pi;e=rng.uniform(.45,1,n)[:,None]*ra[:,None]*np.sin(g);x=ra[:,None]*np.cos(g);f=rng.uniform(.3,1.1,n)[:,None]*(t-.5);co,si=np.cos(o)[:,None],np.sin(o)[:,None];P=np.stack([C_[:,:1]+co*x-si*e+.35*f,C_[:,1:]+si*x+co*e+f],2);T=nm(np.gradient(P,axis=1))
        w=np.linspace(-1,1,q);b=rng.uniform(.07,.13,n)[:,None]*np.minimum(1,6*np.minimum(t,1-t)+.15);X=P[:,:,None]+(np.stack([-T[...,1],T[...,0]],2)*b[...,None])[:,:,None]*w[:,None]
        z=(z[:,None]+.22*np.sin(g+1))[...,None]-.10*w**2;ton=(.08+.6*rng.random(n)**1.3)[:,None,None]*(1-.75*w**2)*(.8+.2*np.cos(w*np.pi*3))*(.15+.95*np.clip(z,0,1));fi=np.broadcast_to((T[...,0]**2)[...,None],z.shape);H_,L_=h*l_,l*l_
        m=np.zeros((H_,L_,3));m[...,1]=.5;i=np.argsort(z.ravel());X=X.reshape(-1,2)[i];y_,x_=((X[:,1]/L*.96*H_).astype(int)%int(.96*H_)),((X[:,0]/L*.96*L_).astype(int)%int(.96*L_));m[y_,x_]=np.stack([ton,fi,np.clip(.1+.8*z,0,1)],3).reshape(-1,3)[i]
        # deux centièmes de marge de chaque côté, repris du bord d'en face
        m=m[:int(.96*H_),:int(.96*L_)];v,u=np.arange(H_)-int(.02*H_),np.arange(L_)-int(.02*L_);m=m[v%m.shape[0]][:,u%m.shape[1]];m=m.reshape(h,l_,l,l_,3).mean((1,3));m[...,0]=np.where(m[...,0]<=.0031308,m[...,0]*12.92,1.055*np.maximum(m[...,0],1e-9)**(1/2.4)-.055);return np.dstack([m,np.ones((h,l))])
    def brins(s,n,k):
        """n brins de k points : positions (cm), part de ciel, 1 pour un cheveu fin ; l'ordre est tiré au sort, donc toute part des premiers couvre la tête."""
        rng=np.random.default_rng(500);c=s.c;t=np.linspace(0,1,k);P=np.zeros((n,k,3));O=np.zeros((n,k));G=np.zeros(n);ch='chignon' in c;genre=rng.random(n);nb=.20 if ch else 0;nf=c['fins']
        for i in range(n):
            x=genre[i]
            if x<nb:
                q=c['chignon'];ph=rng.random();v0=rng.uniform(.02,.9);dv=rng.uniform(.10,.17);v=np.clip(v0+dv*t,0,1);h=.03+.10*rng.random()+(.35*rng.random()*t**2 if rng.random()<.16 else 0);P[i]=s.noeud(ph-q['tours']*v,v,h+.05);O[i]=.6+.4*rng.random();continue
            fin=x>1-nf;G[i]=fin
            if c['boucle']: P[i],O[i]=s.boucles(rng,t,fin);continue
            for _ in range(50):
                for _ in range(400):
                    u=rng.random();f=s.phi(u);a,b=s.tour(s.t0,f),s.tour(s.t1,f);arc=(b-a)*9.5;duvet=fin and c['sens']<0 and abs(f)>.75 and rng.random()<.35;lg=rng.uniform(*c['long']) if not fin else rng.uniform(.5,1.5) if duvet else rng.uniform(.7,2.) if c['sens']>0 else .8+4.2*rng.random()**2;dv=min(lg/arc,.95)
                    # cheveux fins : semés de part et d'autre de la lisière, de toutes longueurs ; aux tempes et à la nuque d'une chevelure tirée, un duvet qui retombe ; autour d'un épi dégarni, quelques-uns sur la peau
                    if fin: v0=rng.uniform(-.2,.5)/arc if duvet else rng.uniform(-.6,1.1)/arc if c['sens']<0 else rng.uniform(-2.6,1.2)/arc if rng.random()<.35 else 1-dv+rng.uniform(-.4,1.4 if abs(f)>1.6 else .5)/arc
                    if duvet: dv=-dv
                    if not fin: v0=rng.uniform(0,max(1-dv,.02))
                    # devant, des cheveux relevés : la racine est à la lisière, la pointe en arrière
                    leve=c['releve'] and abs(f)<1.2+.3*rng.random()
                    if leve: v0,dv=v0+dv if not fin else 1+rng.uniform(-1.6,.5)/arc,-dv
                    m=v0+abs(dv)*((.25 if c['sens']<0 or leve else .75) if fin else .05 if c['sens']<0 else .95);d=s.dense(*s.lieu(np.array([u]),np.array([m])))[0]
                    f,y=s.lieu(np.full(3,u),np.array([v0,m,np.clip(v0+dv,-.15,1)]))
                    # rien sur l'oreille ; autant de brins par surface près de l'épi qu'au bord
                    if s.ray(s.O,f,y).max()<.12 and rng.random()<(.3+.7*d if fin else d)*np.sin(y[1]): break
                v=v0+dv*t;am=rng.normal(0,.0045*min(lg,2.5)+.001 if fin else .004 if c['sens']<0 else .007);ph=u+am*t+rng.normal(0,.0012*min(lg/3,1))*np.sin(t*np.pi*2+rng.random()*6)
                # le milieu d'un segment passe sous la courbe : la flèche de l'arc s'ajoute
                fl=(dv*arc/(k-1))**2/(8*9.);r=rng.random()
                if leve: h=fl-.03+(.05+c['releve']*(.35+.65*r))*t**1.2
                elif c['sens']>0: h=fl-.04+(.06+.20*r)*t**1.3+.05*fin
                elif fin: h=fl+.02+(.10+.45*r*r+(.45 if r>.93 else 0))*np.sin(t*np.pi*.8)
                else: h=fl+.02+.09*r+(.4*rng.random()*np.sin(t*np.pi) if rng.random()<.05 else 0)
                P[i]=s.surface(ph%1,np.clip(v,-.18,1.1),h)[::-1 if fin and c['sens']<0 and not duvet and abs(f[0])<1.2 else 1];O[i]=np.clip(.7+.3*r+.1*t,0,1)
                # la lisière fait un angle derrière l'oreille : un brin qui l'enjambe sauterait de plusieurs centimètres, on le retire au sort
                if np.linalg.norm(np.diff(P[i],axis=0),axis=1).max()<2*lg/(k-1): break
            else: raise SystemExit(f'brin {i} : saut')
        assert np.isfinite(P).all();return P,O,G
    def boucles(s,rng,t,fin):
        """Un cheveu frisé : un tour d'hélice posé sur la surface ; les fins, plus serrés, à la lisière et au contour."""
        while 1:
            u=rng.random();f=s.phi(u);arc=s.tour(s.t1,f)*11;v=rng.random() if not fin or rng.random()<.5 else 1-rng.uniform(-.7,1.4)/arc;y=s.lieu(np.array([u]),np.array([v]));d=s.dense(*y)[0]
            if s.ray(s.O,*y)[0]<.12 and rng.random()<(.35+.65*d if fin else d)*np.sin(y[1][0]): break
        p=s.surface(np.array([u]),np.array([min(v,1.05)]))[0];n=s.normales(s.surface,np.array([u]),np.array([np.clip(v,.01,.98)]))[0];r=s.c['boucle']*rng.uniform(.55,1.25)*(.6 if fin else 1);a=nm(rng.standard_normal(3)+n*rng.uniform(-.5,1.2));b=nm(np.cross(a,n)+1e-6);w=np.cross(a,b)
        g=rng.random()*2*np.pi+rng.choice([-1,1])*t*rng.uniform(2.4,4.);h=rng.random();return p+n*(-.1+r*(.5+(.9 if v<.9 else .4)*h))+r*(np.cos(g)[:,None]*b+np.sin(g)[:,None]*w)+a*(t[:,None]-.5)*r*rng.uniform(.8,2.4),np.clip(.6+.4*h+.15*np.sin(g+1),0,1)
