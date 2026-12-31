"""Les cheveux d'un passant (T1233) : une nappe couchée sur sa chevelure d'origine et des brins tirés de la même surface, à la façon du héros (livrer.py).
La nappe est une grille commune à tous les visages : ses colonnes suivent les mèches, de la racine à la pointe, donc la fibre est la même partout dans la carte de relief et seule la couleur
(ton, creux, contour) est propre à chacun. La forme vient du corps d'origine : rayon par direction autour de l'épi, lisière lue dans l'atlas. Un visage sans coupe (`COUPES`) replie sa nappe en un point.
Une seconde grille, plus petite, porte ce qui sort du crâne (chignon). Repère : celui d'origine.py, en centimètres."""
import numpy as np,trimesh
from scipy.spatial import Delaunay
from scipy.ndimage import label,grey_closing,gaussian_filter as flou,map_coordinates
from origine import foule,geometrie,nm,sm
# axe : l'épi, vu du centre du crâne ; sens : 1 des racines à l'épi vers les pointes (courts), -1 des racines à la lisière vers l'épi (tirés en arrière) ; long : longueur des brins (cm) ; epais : la nappe au-dessus de la peau, au moins ;
# lis : largeur (cm) où la lisière s'éclaircit devant et ailleurs ; fins : part de cheveux fins ; avance : la lisière du front plus bas (rad) ; voile : ce que la peinture garde de fins cheveux devant la lisière ; oreille : ce que l'encoche autour de l'oreille se referme (0 à 1) ; racine : part de poil peint sur le crâne, le reste est de la peau assombrie ; crane : sa clarté, contre celle des cheveux ; clair : idem que `lis` au bord de l'épi, dégarni ; peigne : ce que les côtés reculent (rad) ; ton : clarté linéaire moyenne de la nappe
COUPES={'h2':dict(axe=(0,.72,-.7),sens=1,long=(1.7,3.4),epais=.22,lis=(3.4,2.),fins=.40,avance=0,voile=.35,oreille=.25,racine=.3,crane=1.3,clair=5.4,peigne=.35,ton=.30,lisse=5,creux=.35),
        'f1':dict(axe=(0,.58,-.81),sens=-1,long=(5,12),epais=.24,lis=(3.,1.9),fins=.44,avance=.045,voile=.6,oreille=.6,racine=.4,crane=.36,clair=0,peigne=0,ton=.34,lisse=9,creux=.5,chignon=dict(c=(.2,9.7,-18.),axe=(0,.86,-.51),r=(4.3,3.3,3.7),tours=2.2,lobe=.09))}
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
    def __init__(s,te,peau,T):
        """te : la tête d'origine (origine.Tete) ; peau, T : la peau sculptée (cm)."""
        c=s.c=COUPES[te.m];s.axe=nm(np.array(c['axe'],float));s.ex=np.array([1.,0,0]);s.ez=np.cross(s.ex,s.axe);_,_,uv,_,_,L=foule.geo(geometrie(te.m));p=te.p;Tc=np.concatenate([te.T[~te.fond]]+[t.astype(int) for k,t in L if k]);nc=len(te.T[~te.fond]);g=p[Tc].mean(1)
        if 'chignon' in c: q=c['chignon'];k=np.linalg.norm((g-q['c'])/(np.array(q['r'])+1.2),axis=1)>1;ici=np.where(k)[0]
        else: ici=np.arange(len(Tc))
        ph,th=np.arange(nP)/nP*2*np.pi-np.pi,(np.arange(nT)+.5)/nT*TMAX;D=s.dir(*np.meshgrid(ph,th)).reshape(-1,3);O=np.tile(CEN,(len(D),1))
        def loin(M): h,r,t=M.ray.intersects_location(O,D,multiple_hits=True);R=np.zeros(len(D));d=np.linalg.norm(h-CEN,axis=1);o=np.argsort(d);R[r[o]]=d[o];return R,r[o],t[o],h[o]
        S0=Rs=loin(trimesh.Trimesh(peau,T,process=False))[0].reshape(nT,nP);R,r,t,h=loin(trimesh.Trimesh(p,Tc[ici],process=False));R=R.reshape(nT,nP);W=np.clip(np.nan_to_num(trimesh.triangles.points_to_barycentric(p[Tc[ici[t]]],h)),0,1);al=te.lire((te.px[Tc[ici[t]]]*W[...,None]).sum(1))[:,3];A=np.zeros(nP*nT);A[r]=np.where(ici[t]>=nc,255,al);A=A.reshape(nT,nP)
        F=lambda a,q:flou(a,(q,q),mode=('nearest','wrap'))
        # l'oreille n'est pas le crâne ; à la nuque, rien à raboter : la peau y repart vers l'arrière, et des pointes couchées sur une peau rabotée passaient dessous
        Rs=np.minimum(Rs,F(np.minimum(Rs,14),9)+.2+3*sm(2.3,2.6,np.abs(ph)));Rs=F(Rs,2);s.O=s.oreilles(S0-Rs>.3);R=np.clip(R,Rs+c['epais'],Rs+1.6);s.R=F(R,5);s.R=np.maximum(s.R,Rs+c['epais']);q=.7*sm(.05,.5,s.O);s.R=s.R-q;s.Rs=Rs-q
        # sous un chignon, les cheveux se relèvent vers lui
        if 'chignon' in c: s.R=s.R+1.3*np.exp(-(th[:,None]/.32)**2)
        # lisières : le premier morceau chevelu en partant de l'épi
        H=flou((A>127).astype(float),(1,2),mode=('nearest','wrap'))>.5;t0=np.zeros(nP);t1=np.zeros(nP)
        for i in range(nP):
            k=np.where(H[:,i])[0];a=k[0] if c['sens']>0 else 0;b=a
            while b<nT and (H[b:b+7,i].any() or b<40): b+=1
            t0[i],t1[i]=(a+.5)/nT*TMAX,b/nT*TMAX
        # la lisière d'origine garde ses golfes, ses pattes et son encoche autour de l'oreille : seules les entailles d'un doigt se referment, et l'encoche pour une part (derrière l'oreille, la peau nue se voyait de profil)
        t1=grey_closing(t1,9,mode='wrap');t1=t1+c['oreille']*sm(1.25,1.5,np.abs(ph))*(grey_closing(t1,70,mode='wrap')-t1)
        L_=lambda a:flou(a,c['lisse'],mode='wrap');s.t0=L_(t0) if c['sens']>0 else np.full(nP,.002);s.t1=L_(t1)+c['avance']*sm(1.6,1.2,np.abs(ph))*(1+sm(.35,.8,np.abs(ph)))
        rng=s.rng=np.random.default_rng(1233+ord(te.m[1]));on=lambda k,a:flou(rng.standard_normal(nP),k,mode='wrap')*a*np.sqrt(k*3.5);s.t1=s.t1+on(2,.012)+on(6,.022)*sm(1.4,2.,np.abs(ph));s.t0=s.t0+(on(3,.03) if c['sens']>0 else 0)
        s.traits=bruit(rng,nT*4,nP*5,14,.9)
    def oreilles(s,M):
        """Les deux pavillons : le contour convexe de l'ourlet, seule partie qui dépasse nettement du crâne."""
        n,k=label(M);O=np.zeros(M.shape);q=np.argwhere(O==0);nb=0
        for i in range(1,k+1):
            p=np.argwhere(n==i);t,f=p.mean(0)/[nT/TMAX,nP/2/np.pi]-[0,np.pi]
            if len(p)>30 and 1.2<abs(f)<2.6 and 1.4<t<2.2: nb+=1;O[tuple(q[Delaunay(p).find_simplex(q)>=0].T)]=1
        assert nb==2,'oreilles';return flou(O,(1.5,1.5))
    def dir(s,ph,th): return np.cos(th)[...,None]*s.axe+np.sin(th)[...,None]*(np.sin(ph)[...,None]*s.ex+np.cos(ph)[...,None]*s.ez)
    # une nappe qui va de la lisière à l'épi tourne dans l'autre sens : les triangles communs regardent toujours dehors
    def phi(s,u): return (np.pi-u*2*np.pi)*s.c['sens']
    def tour(s,a,ph): return np.interp((ph+np.pi)/(2*np.pi)*nP%nP,np.arange(nP+1),np.r_[a,a[0]])
    def ray(s,R,ph,th): return map_coordinates(np.concatenate([R,R[:,:1]],1),[np.clip(th/TMAX*nT-.5,0,nT-1),(ph+np.pi)/(2*np.pi)*nP%nP],order=1)
    def polaire(s,p): d=p-CEN;r=np.linalg.norm(d,axis=-1);d=d/r[...,None];return np.arctan2(d @ s.ex,d @ s.ez),np.arccos(np.clip(d @ s.axe,-1,1)),r
    def lieu(s,u,v):
        """Direction (tour, hauteur) d'un point de la nappe ; les côtés sont peignés en arrière."""
        f=s.phi(u);q=s.c['peigne']*np.sin(f);w=v if s.c['sens']>0 else 1-v;a=s.tour(s.t0,f);return f+q*np.maximum(w,0)**1.5,a+(s.tour(s.t1,f+q)-a)*w
    def surface(s,u,v,h=0):
        """u : tour de l'épi ; v : de la racine à la pointe ; h : au-dessus de la nappe (cm)"""
        ph,th=s.lieu(u,v);a,b=s.tour(s.t0,ph),s.tour(s.t1,ph);r,rs=s.ray(s.R,ph,th),s.ray(s.Rs,ph,th)
        # aux deux lisières, la nappe descend sur la peau
        d=np.minimum((b-th)*r,(th-a)*r+9*(s.c['sens']<0));r=rs+.05+(r-rs-.05)*sm(-.1,1.6,d);return CEN+s.dir(ph,th)*(r+h)[...,None]
    def dense(s,ph,th,large=1.):
        """Densité de la chevelure, 0 à 1 : elle s'éclaircit vers ses lisières ; rien sur l'oreille."""
        r=s.ray(s.R,ph,th);a,b=s.c['lis'];f=sm(1.5,.6,np.abs(ph));l=(b+(a-b)*f)*large;d=sm(-.25*l,.75*l,(s.tour(s.t1,ph)-th)*r)
        d=d*(1-sm(.1,.4,s.ray(s.O,ph,th)))
        if s.c['clair']: k=s.c['clair']*large;d=d*sm(-.3*k,.7*k,(th-s.tour(s.t0,ph))*r)
        return d
    def bord(s,p):
        """En un point de la peau : distance à la lisière (cm, positive dans les cheveux), densité de la peinture du cuir chevelu, oreille (0 à 1).
        La peinture est pleine là où la nappe commence, si bien que le bord de la nappe ne se voit pas ; elle se défait vers la peau nue en traits fins, dans le sens des mèches."""
        ph,th,r=s.polaire(p);a,b=s.c['lis'];l=b+(a-b)*sm(1.5,.6,np.abs(ph));x=(s.tour(s.t1,ph)-th)*r;d=sm((-.28-.17*sm(1.5,.6,np.abs(ph)))*l,.32*l,x)
        if s.c['clair']: k=s.c['clair'];d=d*sm(-.4*k,.4*k,(th-s.tour(s.t0,ph))*r)
        n=map_coordinates(s.traits,[np.clip(th/TMAX,0,1)*(s.traits.shape[0]-1),(ph+np.pi)/(2*np.pi)*s.traits.shape[1]%s.traits.shape[1]],order=1,mode='grid-wrap')
        d=np.maximum(d,s.c['voile']*sm(.45,.9,n)*sm(-1.7,-.1,x)*sm(.1,.7,np.abs(ph))*(d<.999)*(sm(-1,1,(th-s.tour(s.t0,ph))*r) if s.c['clair'] else 1))
        o=s.ray(s.O,ph,th);return x,np.clip(d+3.2*(n-.5)*d*(1-d),0,1)*(1-sm(.1,.4,o)),o
    def noeud(s,u,v,h=0):
        """La surface du chignon : un ovale enroulé, une mèche en spirale autour de lui."""
        q=s.c['chignon'];a=nm(np.array(q['axe'],float));e=np.cross(s.ex,a);t=np.pi*(.86*(1-v))+1e-3;f=s.phi(u);ph=u+q['tours']*v;l=1+q['lobe']*(np.abs(np.sin(np.pi*ph))**.7-.6)*np.sin(t);r=q['r'];d=np.sin(t)[...,None]*(np.sin(f)[...,None]*s.ex*r[0]+np.cos(f)[...,None]*e*r[2])+np.cos(t)[...,None]*a*r[1];return np.array(q['c'])+d*(l+h/3.7)[...,None]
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
        v,u=(np.mgrid[0:h,0:l]+.5)/[[[h]],[[l]]];f,m,g=fibres(h,l,26 if c['sens']<0 else 13);d=s.dense(*s.lieu(u,v));n=.6*bruit(rng,h,l,4,.8)+.4*bruit(rng,h,l,6,3.)
        # le bord de la nappe, plus clair, se perd dans la peinture du crâne
        A=poser(f,m,g,np.clip(.5+(d-.5-.45*n)*2.4,0,1));A[...,0]=np.clip(A[...,0]+.18*sm(.95,.5,d),0,1)
        if 'chignon' not in c: return A,np.zeros((hb,lb,4))
        v,u=(np.mgrid[0:hb,0:lb]+.5)/[[[hb]],[[lb]]];q=c['chignon'];t=q['tours'];X=(u+0*v);k=(u+t*v)%1
        # la fibre suit l'enroulement : le bruit est lu le long des lignes u + tours x v
        def tord(sx): b_=bruit(rng,512,lb,sx,20);return map_coordinates(b_,[(k*512)%512,(u*lb)%lb],order=1,mode='grid-wrap')
        f,m,g=tord(1.6),tord(6.),tord(16.);B=poser(f,m,g,np.ones((hb,lb)));s_=sm(0,.10,np.minimum(k,1-k));B[...,1]*=.45+.55*s_;B[...,2]*=.55+.45*s_;return A,B
    def brins(s,n,k):
        """n brins de k points : positions (cm), part de ciel, 1 pour un cheveu fin ; l'ordre est tiré au sort, donc toute part des premiers couvre la tête."""
        rng=np.random.default_rng(500);c=s.c;t=np.linspace(0,1,k);P=np.zeros((n,k,3));O=np.zeros((n,k));G=np.zeros(n);ch='chignon' in c;genre=rng.random(n);nb=.20 if ch else 0;nf=c['fins']
        for i in range(n):
            x=genre[i]
            if x<nb:
                q=c['chignon'];ph=rng.random();v0=rng.uniform(.02,.9);dv=rng.uniform(.10,.17);v=np.clip(v0+dv*t,0,1);h=.03+.10*rng.random()+(.35*rng.random()*t**2 if rng.random()<.16 else 0);P[i]=s.noeud(ph-q['tours']*v,v,h+.05);O[i]=.6+.4*rng.random();continue
            fin=x>1-nf;G[i]=fin
            for _ in range(50):
                for _ in range(400):
                    u=rng.random();f=s.phi(u);a,b=s.tour(s.t0,f),s.tour(s.t1,f);arc=(b-a)*9.5;duvet=fin and c['sens']<0 and abs(f)>.75 and rng.random()<.35;lg=rng.uniform(*c['long']) if not fin else rng.uniform(.5,1.5) if duvet else rng.uniform(.7,2.) if c['sens']>0 else .8+4.2*rng.random()**2;dv=min(lg/arc,.95)
                    # cheveux fins : semés de part et d'autre de la lisière, de toutes longueurs ; aux tempes et à la nuque d'une chevelure tirée, un duvet qui retombe ; autour d'un épi dégarni, quelques-uns sur la peau
                    if fin: v0=rng.uniform(-.2,.5)/arc if duvet else rng.uniform(-.6,1.1)/arc if c['sens']<0 else rng.uniform(-2.6,1.2)/arc if rng.random()<.35 else 1-dv+rng.uniform(-.4,1.4 if abs(f)>1.6 else .5)/arc
                    if duvet: dv=-dv
                    if not fin: v0=rng.uniform(0,max(1-dv,.02))
                    m=v0+abs(dv)*((.25 if c['sens']<0 else .75) if fin else .05 if c['sens']<0 else .95);d=s.dense(*s.lieu(np.array([u]),np.array([m])))[0]
                    f,y=s.lieu(np.full(3,u),np.array([v0,m,np.clip(v0+dv,-.15,1)]))
                    # rien sur l'oreille ; autant de brins par surface près de l'épi qu'au bord
                    if s.ray(s.O,f,y).max()<.12 and rng.random()<(.3+.7*d if fin else d)*np.sin(y[1]): break
                v=v0+dv*t;am=rng.normal(0,.0045*min(lg,2.5)+.001 if fin else .004 if c['sens']<0 else .007);ph=u+am*t+rng.normal(0,.0012*min(lg/3,1))*np.sin(t*np.pi*2+rng.random()*6)
                # le milieu d'un segment passe sous la courbe : la flèche de l'arc s'ajoute
                fl=(dv*arc/(k-1))**2/(8*9.);r=rng.random()
                if c['sens']>0: h=fl-.04+(.06+.20*r)*t**1.3+.05*fin
                elif fin: h=fl+.02+(.10+.45*r*r)*np.sin(t*np.pi*.8)
                else: h=fl+.02+.09*r+(.4*rng.random()*np.sin(t*np.pi) if rng.random()<.05 else 0)
                P[i]=s.surface(ph%1,np.clip(v,-.18,1.1),h);O[i]=np.clip(.7+.3*r+.1*t,0,1)
                # la lisière fait un angle derrière l'oreille : un brin qui l'enjambe sauterait de plusieurs centimètres, on le retire au sort
                if np.linalg.norm(np.diff(P[i],axis=0),axis=1).max()<2*lg/(k-1): break
            else: raise SystemExit(f'brin {i} : saut')
        assert np.isfinite(P).all();return P,O,G
