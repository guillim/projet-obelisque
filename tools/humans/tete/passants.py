"""Range les têtes des passants (T1231) : une seule topologie, celle du héros, couchée sur la peau d'origine de chaque corps du paquet (origine.py). Chacun garde donc son visage,
sa teinte et ses cheveux, sauf ceux que nomme COUPES (T1233), refaits en nappe et en brins (coiffure.py) ; il gagne la finesse de la maille, les vrais yeux, les paupières, la bouche et les expressions. En commun : triangles, place dans la carte, expressions, cils, relief ;
par visage : positions, normales, ombre propre, et une petite carte de couleur. <sortie>/<version>-gens-tete.txt, <version>-gens-tete-n.ktx2.txt et <version>-<visage>-tete-c.ktx2.txt,
lus par client/src/personnages/tete-fichier.ts.
Usage, dans le dossier de travail du héros (celui de livrer.py) : ICT=<copie d'ICT-FaceKit> python passants.py <sortie> [clé=valeur ...] ; clés : REGLAGES."""
from livrer import *
from scipy.ndimage import map_coordinates
from origine import OEIL,Tete,Surface,coucher,dehors,geometrie,foule
import coiffure
from coiffure import COUPES,Coiffe
VERSION='v4';FORME='v4'
VISAGES=['p1','f1','h2','h3','f2','h4','h5','f3']   # l'ordre des couches et des lignes ; p1 : le corps h1 quand un passant le porte
CORPS={'p1':'h1'}
# carte de référence : 1024 px de large, livrée à `carte` / `carten`
REGLAGES=dict(peau=2600,peau1=1450,peau2=420,cils=120,pts=3,cheveux=900,ptsc=5,carte=512,carten=256,bloc=8,blocn=8)
A,H=1024,1536
ZONE=dict(visage=(0,0,1024,1024),dos=(0,1024,256,256),iris=(256,1024,192,192),blanc=(448,1024,128,128),dent=(576,1024,64,64),gencive=(576,1088,64,64),chignon=(640,1024,384,256),nappe=(0,1280,1024,256))
tourne=lambda v:np.stack([v[...,2],v[...,1],-v[...,0]],-1)
# iris (sRVB) ; rayon du globe (cm) : l'iris en fait les deux cinquièmes
IRIS={'p1':(82,60,40),'f1':(70,92,104),'h2':(74,56,38),'h3':(52,36,24),'f2':(88,72,46),'h4':(66,48,32),'h5':(84,96,92),'f3':(60,42,28)}
GLOBE=dict(h=1.6,f=1.5)
# part de peau cachée par les cheveux, la barbe et les sourcils, au plus : le reste, la carte le rend, donc la teinte d'origine revient juste ; clarté que le nuanceur donne à cette part
CACHE=.9
# le nuanceur de la tête (réglé sur la carte du héros) réchauffe la peau : ce gain rend la teinte du corps, celle des mains (mesuré à l'écran, même pose)
PEAU=[.9,1.05,1.24]
# corps dont la chevelure d'origine cache le cou
NU={'f3'}
# collier peint sur la peau du corps (place dans l'atlas de tête, 512 px, moitié gauche) : trop fin pour la carte de la tête, il reste celui du corps, et la tête sculptée s'arrête `MARGE` (rad, vu de l'axe du cou) au-dessus
COLLIER={'f1':[(66,307),(110,322),(150,340),(200,362),(256,380)],'f2':[(66,309),(134,316),(180,330),(210,342),(256,354)]}
MARGE={'f1':.1,'f2':.03}
def base():
    """La tête du héros avant allègement : ses pièces, ses cils, ses yeux, et les 68 repères (sommet de la peau le plus proche, et l'écart)."""
    MA=json.load(open('maille.json'));K=np.load('meches.npz');G={g['nom']:dict(p=de(g['p'],'<f4').reshape(-1,3).astype(float),no=de(g['no'],'i1').reshape(-1,3)/127,uv=de(g['uv'],'<f4').reshape(-1,2).astype(float),i=de(g['i'],'<u2').reshape(-1,3).astype(int),ao=de(g['ao'],'u1')/255,
        **{k:np.stack([de(x,ty).reshape(-1,3)/q for x in g[k]]) if k in g else np.zeros((nx,g['n'],3)) for k,ty,q,nx in TABLES}) for g in MA['g']}
    import ident
    L=json.load(open(os.path.join(os.environ['ICT'],'FaceXModel/vertex_indices.json')))['idx_to_landmark_verts'];return G,K['cil'],K['cd'],np.array([y[:3] for y in MA['yeux']]),ident.P[L]
class Cou:
    """Surface du cou d'un corps du paquet, vue d'un point bas de son axe : rayon par direction, et site du bord de la zone de tête (ce que le col cache)."""
    def __init__(s,m):
        _,pos,uv,qb,qw,L=foule.geo(geometrie(m));T=T0=np.concatenate([l[1] for l in L if not l[0]]).astype(int);s.pos,s.bi,s.bw=pos,qb,qw;_,so_=np.unique(pos.round(5),axis=0,return_inverse=True);s.nrm=normales(pos,T,so_.ravel())
        z=s.zone=(uv[:,1]>.66668)&(uv[:,0]<=1.5);T=T[z[T].all(1)];ys=pos[np.unique(T)];s.bas=ys[:,1].min();s.M=trimesh.Trimesh(pos,T,process=False)
        # l'axe du cou, à l'aplomb du milieu de sa section : mesuré par rapport aux yeux, le col cachant la nuque de plusieurs corps
        s.c=np.array([OEIL[m][0]-(.077 if m[0]=='h' else .085),s.bas-.05,0.])
        nF,nT=96,120;s.th=np.linspace(-.3,1.35,nT);ph=(np.arange(nF)+.5)/nF*2*np.pi-np.pi;F_,H_=np.meshgrid(ph,s.th,indexing='ij');D=np.stack([np.cos(H_)*np.cos(F_),np.sin(H_),np.cos(H_)*np.sin(F_)],-1).reshape(-1,3)
        lo,ray,_=s.M.ray.intersects_location(np.tile(s.c,(len(D),1)),D,multiple_hits=True);R=np.full(len(D),np.inf);np.minimum.at(R,ray,np.linalg.norm(lo-s.c,axis=1));R=R.reshape(nF,nT);ok=np.isfinite(R)
        s.site=np.array([s.th[np.argmax(o)] if o.any() else np.nan for o in ok]);s.site=np.where(np.isnan(s.site),np.nanmedian(s.site),s.site)
        # devant, un col fermé cache le bas du cou : ces directions prennent le bord et le profil de leurs voisines
        r=np.array([R[i][np.argmin(np.abs(s.th-s.site[i]))] for i in range(nF)]);trou=(np.cos(ph)>0)&(s.c[1]+np.sin(s.site)*r>OEIL[m][1]-.15)
        for i in range(nF): k=np.where(ok[i])[0];R[i]=np.interp(np.arange(nT),k,R[i][k]) if len(k) else .1
        k=np.where(~trou)[0];kk=np.r_[k-nF,k,k+nF];s.site=np.interp(np.arange(nF),kk,np.tile(s.site[k],3));R=np.stack([np.interp(np.arange(nF),kk,np.tile(R[k,j],3)) for j in range(nT)],1)
        s.R=np.concatenate([R[-3:],R,R[:3]]);s.R=flou(s.R,(.7,1.));
        if m in NU: th,rc_=s.col(pos,T0[~z[T0].any(1)],ph);s.site=np.maximum(s.site,th)
        if m in NU: c_=np.cos(s.th);R=np.minimum(R,rc_[:,None]/c_);s.R=np.concatenate([R[-3:],R,R[:3]]);s.R=flou(s.R,(.7,1.))
        if m in COLLIER:
            q=Tete(m).lieu(COLLIER[m]);q=np.stack([OEIL[m][0]+q[:,2]*.01,OEIL[m][1]+q[:,1]*.01,-q[:,0]*.01],1)-s.c;a=np.abs(np.arctan2(q[:,2],q[:,0]));k=np.argsort(a);s.site=np.maximum(s.site,np.interp(np.abs(ph),a[k],np.arctan2(q[:,1],np.hypot(q[:,0],q[:,2]))[k])+MARGE[m])
        s.site3=flou(np.concatenate([s.site[-3:],s.site,s.site[:3]]),.8);s.nF=nF
        # sous le bord, la peau descend droit dans le vêtement sur 1,4 cm : arrêtée au bord, elle laissait voir le jour entre deux dents de l'encolure
        s.dep=np.zeros(nF+6)
        for i,t in enumerate(s.site3): r=np.interp(t,s.th,s.R[i])*np.cos(t);k=s.th<t;s.R[i][k]=r*.97/np.cos(s.th[k]);s.dep[i]=t-.014*np.cos(t)**2/r
    def sous(s,p,nuque=0):
        """plus bas que le bord de la tête sculptée ? (`nuque` : rad de moins derrière)"""
        d=p-s.c;return nuque*sm(.1,-.5,d[:,0]/np.hypot(d[:,0],d[:,2]))+np.arctan2(d[:,1],np.hypot(d[:,0],d[:,2]))<np.interp((np.arctan2(d[:,2],d[:,0])+np.pi)/(2*np.pi)*s.nF+2.5,np.arange(s.nF+6),s.site3)
    def ecarter(s,p,w,m,T,soude,niv):
        """Au-dessus du bord, la peau sculptée passe à 2,5 mm au moins de celle du corps qui reste dessous ; plus bas, elle rentre d'au moins 2 mm : les deux peaux mêlées se voyaient en éclats.
        Au-dessus du bord aussi, partout où la peau gardée monte encore : à la nuque, ses grands triangles perçaient la tête en une plaque grise à bord net. La tête y rentre donc plus bas aussi (f1 seulement : chez f2, dont la nuque est sous les cheveux, sa mâchoire se plissait)."""
        S=Surface(s.pos,s.M.faces);haut=m=='f1';so=s.sous(p,.055*haut);x=np.concatenate([s.pos[t] for t in s.gardes(m)]);x=(x[:,None]*np.random.default_rng(0).dirichlet([1,1,1],(len(x),24))[...,None]).sum(2).reshape(-1,3);w=np.maximum(sm(0,.3,w),sm(.014,.006,cKDTree(x).query(p)[0])*haut);k=np.where(w>0)[0];so=so[k];p=p.copy();f_=np.where(so,1,w[k])
        for _ in range(3): q,_d,f,_w=S.pres(p[k]);h=((p[k]-q)*S.N[f]).sum(1);p[k]+=S.N[f]*(np.where(so,np.minimum(-.002-h,0),np.maximum(.0025-h,0))*f_)[:,None]
        # entre ses sommets, la tête allégée coupe droit dans le cou rond : les points du corps qui percent encore poussent le triangle qui les couvre
        x=x[~s.sous(x-[0,.002,0])]
        for t in niv*6*haut:
            S=Surface(p,t);q,_d,f,b=S.pres(x);h=((x-q)*S.N[f]).sum(1);j=np.where((h>-.0012)&(np.linalg.norm(x-q,axis=1)<.012))[0]
            e=np.zeros(soude.max()+1);np.maximum.at(e,soude[t[f[j]]].ravel(),np.repeat(np.minimum(h[j]+.002,.002),3));p=p+normales(p,T,soude)*e[soude,None]
        return p
    def dessous(s,m):
        """Sommets du corps à garder sous un collier, à tous les niveaux : ceux des triangles de peau dont un coin est plus bas que le bord de la tête sculptée."""
        g=np.zeros(len(s.pos),bool)
        for t in s.gardes(m,0): g[t]=True
        return g
    def gardes(s,m,tous=1):
        """`tous` : avec les triangles entièrement au-dessus du bord mais dont les trois coins restent ; le tri du client se fait par sommet, il les dessine aussi."""
        if tous:
            g=s.dessous(m)
            for n in range(3):
                for coupe,t in foule.geo(geometrie(m),n)[-1]:
                    if not coupe: t=t.astype(int);yield t[g[t].all(1)]
            return
        bas=s.sous(s.pos)
        for n in range(3):
            for coupe,t in foule.geo(geometrie(m),n)[-1]:
                if not coupe: t=t.astype(int);yield t[s.zone[t].all(1)&bas[t].any(1)&(s.pos[t][:,:,1].max(1)<OEIL[m][1]-.09)]
    def attache(s,p,m,wv):
        """Contre la peau gardée sous un collier, la tête suit exactement les os du triangle qu'elle couvre : sinon il la perce dès que le cou bouge."""
        if m not in COLLIER: return wv
        S=Surface(s.pos,np.unique(np.concatenate(list(s.gardes(m))),axis=0));q,_d,f,b=S.pres(p);t=S.T[f];wt=np.stack([np.where(s.bi==OS[o],s.bw,0).sum(1) for o in('tete','cou')],1);l=sm(.022,.006,np.linalg.norm(p-q,axis=1))[:,None]
        return wv*(1-l)+(wt[t]*b[...,None]).sum(1)*l
    def normale(s,p):
        """celle du corps, au plus près : la lumière ne casse pas là où la tête s'arrête"""
        d,i=cKDTree(s.pos).query(p,k=4);w=1/(d+.003)**2;return nm((s.nrm[i]*w[...,None]).sum(1))
    def col(s,pos,T,ph):
        """Le haut du vêtement, par direction : là où la chevelure d'origine descend sur les épaules, la zone de tête ne dit plus où commence la peau."""
        M=trimesh.Trimesh(pos,T,process=False);o=[]
        for a in ph:
            q,r,_=M.ray.intersects_location(np.tile(s.c,(len(s.th),1)),np.stack([np.cos(s.th)*np.cos(a),np.sin(s.th),np.cos(s.th)*np.sin(a)],1),multiple_hits=False)
            assert len(r),'aucun vêtement dans cette direction';k=np.argmax(r);o.append([s.th[r[k]],np.hypot(q[k,0]-s.c[0],q[k,2])*1.02])
        return np.array(o).T
    def raccord(s,p,yi):
        """Part de raccord à la nuque, selon la distance au bord qu'on voit : matité, lumière du corps. Le bord y passe plus haut que celui de la maille (le collier remonte vers la nuque), là où la tête avait encore
        sa lumière chaude : une marche orange contre violet, à l'ombre."""
        d=p-s.c;e=np.arctan2(d[:,1],np.hypot(d[:,0],d[:,2]))-np.interp((np.arctan2(d[:,2],d[:,0])+np.pi)/(2*np.pi)*s.nF+2.5,np.arange(s.nF+6),s.site3);n=sm(-5.2,-6.8,yi);return sm(.055,.004,e)*n,sm(.03,.0,e)*n
    def coucher(s,p,yi,zi,bord):
        """p : sommets de la peau (m) ; yi, zi : leur place dans le visage de base (cm) ; bord : ceux du bas du cou. Du haut du cou au bord, chaque hauteur du visage de base va à la même part du profil du corps (longueur d'arc),
        dans la même direction autour du cou. Rend les sommets couchés et la part de raccord (1 au bord : la lumière du corps)."""
        b=p[bord];cx=(b[:,0].min()+b[:,0].max())/2;ph=np.arctan2(p[:,2],p[:,0]-cx);nb=48;tr=lambda q,g:np.interp((q+np.pi)/(2*np.pi)*nb-.5,np.arange(-1,nb+1),np.r_[g[-1],g,g[0]]);cz=np.clip(((ph[bord]+np.pi)/(2*np.pi)*nb).astype(int),0,nb-1)
        yb=np.full(nb,np.nan)
        for a,y in zip(cz,yi[bord]): yb[a]=np.nanmin([yb[a],y])
        k=np.where(~np.isnan(yb))[0];yb=np.interp(np.arange(nb),np.r_[k-nb,k,k+nb],np.tile(yb[k],3));yb=flou(np.tile(yb,3),1.)[nb:2*nb];f=np.cos((np.arange(nb)+.5)/nb*2*np.pi-np.pi);yj=-7.2-2.8*sm(.45,.95,f)
        S=np.clip((tr(ph,yj)-yi)/np.maximum(tr(ph,yj)-tr(ph,yb),.5),0,1);w=sm(.02,.75,S);k=np.median((p[:,1]*100-yi));haut=(yj+k)/100
        # profil du corps, par direction : du point à la hauteur où le cou commence jusqu'au bord du vêtement
        nF=s.nF;f_=(np.arange(nF)+.5)/nF*2*np.pi-np.pi;Q=[]
        for i in range(nF):
            r=s.R[i+3];q=np.stack([np.cos(s.th)*np.cos(f_[i]),np.sin(s.th),np.cos(s.th)*np.sin(f_[i])],1)*r[:,None]+s.c;yh=tr(f_[i],haut);t=np.linspace(s.dep[i+3],1.3,160);q=np.stack([np.interp(t,s.th,q[:,j]) for j in range(3)],1);e=np.argmax(q[:,1]>yh) if (q[:,1]>yh).any() else len(q)-1;q=q[:max(e,8)+1][::-1];l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];Q.append(np.stack([np.interp(np.linspace(0,l[-1],40),l,q[:,j]) for j in range(3)],1))
        Q=np.array(Q);Q=np.concatenate([Q[-3:],Q,Q[:3]]);Q=flou(Q,(.8,0,0));u=(ph+np.pi)/(2*np.pi)*nF-.5+3;q=np.stack([map_coordinates(Q[...,j],[u,S*39],order=1,mode='nearest') for j in range(3)],1);return p*(1-w[:,None])+q*w[:,None],sm(.3,.9,S)
def normales(p,T,soude):
    n=np.zeros((soude.max()+1,3));f=np.cross(p[T[:,1]]-p[T[:,0]],p[T[:,2]]-p[T[:,0]])
    for k in range(3): np.add.at(n,soude[T[:,k]],f)
    return nm(n)[soude]
def oct8(n):
    n=n/np.abs(n).sum(1,keepdims=True);xy=n[:,:2].copy();b=n[:,2]<0;s=np.where(xy>=0,1.,-1.);xy[b]=((1-np.abs(n[:,1::-1]))*s)[b];return np.round(xy*127)
def globe(ce,ray):
    V_=[];Li=[];o=0
    for an,se in((9,16),(4,10),(3,7)):
        a=np.linspace(0,1.75,an+1)[1:];ph=np.arange(se)/se*2*np.pi;v=[[0,0,1]]+[[np.sin(t)*np.cos(f),np.sin(t)*np.sin(f),np.cos(t)] for t in a for f in ph];f=[[0,1+j,1+(j+1)%se] for j in range(se)]
        for i in range(an-1):
            for j in range(se): A_,B_=1+i*se+j,1+i*se+(j+1)%se;f+=[[A_,A_+se,B_],[B_,A_+se,B_+se]]
        V_.append(np.array(v));Li.append(np.array(f)+o);o+=len(v)
    v=np.concatenate(V_);t=np.arccos(np.clip(v[:,2],-1,1));s=np.clip((.50-t)/.34,0,1);q=v*(1+.075*s*s*(3-2*s))[:,None];no=nm(v+np.c_[v[:,:2]*(.9*np.sin(np.clip(t/.5,0,1)*np.pi))[:,None],np.zeros(len(v))]);return q*ray*.985+ce,no,Li
def etaler(uvp,T):
    """Pour chaque point de la carte de référence : le triangle de peau et ses poids (−1 : aucun)."""
    tri=np.full((H,A),-1);bar=np.zeros((H,A,3),np.float32);U=uvp*[A,H]-.5
    for k,t in enumerate(T):
        a,b,c=U[t];x0,y0=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)),0).astype(int);x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int);d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-9: continue
        yy,xx=np.mgrid[y0:min(y1,H-1)+1,x0:min(x1,A-1)+1];v=((xx-a[0])*(c[1]-a[1])-(yy-a[1])*(c[0]-a[0]))/d;w=((b[0]-a[0])*(yy-a[1])-(b[1]-a[1])*(xx-a[0]))/d;o=(v>=-1e-4)&(w>=-1e-4)&(v+w<=1.0001);tri[yy[o],xx[o]]=k;bar[yy[o],xx[o]]=np.stack([1-v[o]-w[o],v[o],w[o]],1)
    return tri,bar
def bords(a,plein):
    """Prolonge chaque pièce de la carte dans le vide : sans cela le fond passe sur les coutures."""
    i=EDT(~plein,return_distances=False,return_indices=True);return a[tuple(i)]
def couleur(te,x,T,DP,CL,CILS,tri,bar,iris,bas,coi):
    """La carte de couleur d'un visage : la peau d'origine lue au point le plus proche ; alpha : moitié de la part cachée par le poil. Rend aussi la teinte moyenne de ses cheveux (linéaire)."""
    ou=tri>=0;t=T[tri[ou]];w=bar[ou][...,None];p=(x[t]*w).sum(1);t_,b_,part=bas;k=part[ou]>0;p[k]+=((x[t_[ou][k]]*b_[ou][k][...,None]).sum(1)-p[k])*part[ou][k][:,None];poche=1-(DP[t]*w[...,0]).sum(1);S=Surface(te.p,te.T[~te.fond]);tt=te.T[~te.fond];px=np.zeros((len(p),2))
    for i in range(0,len(p),60000): _,_,f,W=S.pres(p[i:i+60000],6);px[i:i+60000]=(te.px[tt[f]]*W[...,None]).sum(1)
    q=te.lire(px);c=lin(q[:,:3]/255);cov=sm(.12,.88,q[:,3]/255);ch=np.median(c[cov>.95],0);k=cov*CACHE;peau=np.median(c[(cov<.05)&(poche<.1)],0);k0=k
    # sous une chevelure refaite, le cuir chevelu est repeint : il s'éclaircit vers la lisière, et cache toute la peau là où la nappe commence, qui s'y perd ; la peau y est celle des points propres les plus proches, jusqu'à 1,5 cm au-delà des cheveux de l'atlas, dont l'ombre déborde. L'oreille garde la sienne : ses creux et sa boucle, sombres, passaient pour des cheveux et s'effaçaient
    if coi: d,de_,or_=coi.bord(p);or_=(1-sm(.02,.15,or_))*sm(.8,1.7,cKDTree(coi.traits_visage).query(p)[0]);d=d+coi.c['loin']+(6*sm(1.7,2.1,np.abs(coi.polaire(p)[0])) if coi.c['couvre'] else 0);g=sm(-4.2,-2.8,d)*or_;rng=np.random.default_rng(4);de_=np.clip(de_*(.9+.2*rng.random(len(de_))),0,1)*g;k=k*(1-g)+coi.c['racine']*de_
    # ce que le nuanceur pose sur la part cachée (tete-heros.ts, COULEUR) ; la peau de la carte compense, pour que la somme rende la teinte d'origine
    pose=ch*CLAIR_POIL*(.38+.7*(1-k0))[:,None];r=np.clip((c-k0[:,None]*pose)/(1-k0[:,None]),0,np.maximum(1-k0,.0)[:,None]+k0[:,None]*peau)
    if coi:
        tir=np.random.default_rng(5).permutation(len(p));lu=c.sum(1)/peau.sum();sale=((k0>.08)&(g>0))|((lu<(.88 if coi.c['front'] else .8))&(d>-3.)&(poche<.05)&(or_>.5));e=cKDTree(p[tir[sale[tir]][:6000]]).query(p,workers=-1)[0];net=tir[((e>1.5)&(k0<.05)&(lu>.85)&(poche<.05)&(p[:,2]>-14))[tir]][:20000];j,i=cKDTree(p[net]).query(p,k=48,workers=-1);j=1/(j+.6)**2;c_=(r[net][i]*j[...,None]).sum(1)/j.sum(1)[:,None];g=(sm(1.5,.6,e)*sm(-5,-4,d)*or_)[:,None];r=r*(1-g)+c_*g
        # le nuanceur laisse passer un huitième de la peau sous le poil peint, qui y faisait une bande claire le long de la nappe : la peau s'y assombrit elle-même
        r=(r*(1-de_[:,None])+coi.c['crane']*ch*[1.45,1.,.4]*de_[:,None])*(1-de_[:,None]**.75*[0,.1,.65])
    # la paupière (`CL`, cm : ce que le clignement déplace) portait le creux et les cils peints autour de l'œil ouvert, une tache brune une fois fermée : elle prend la teinte des points propres voisins, et n'en garde qu'un pli léger
    f=(CL[t]*w[...,0]).sum(1);g=sm(.03,.22,f)*(p[:,2]>-4);ic=np.where(g>0)[0];net=np.where((f<.02)&(poche<.02)&(cov<.04)&(np.abs(p[:,1])<2.6)&(np.abs(p[:,0])<5.5)&(p[:,2]>-4)&(r.sum(1)>.8*peau.sum()))[0];j,i=cKDTree(p[net[::5]]).query(p[ic],k=64,workers=-1);j=1/(j+.35)**2;c_=(r[net[::5]][i]*j[...,None]).sum(1)/j.sum(1)[:,None];lu=np.clip(r[ic].sum(1)/c_.sum(1),.62,1)**.5
    gi=g[ic][:,None];r[ic]=r[ic]*(1-gi)+c_*lu[:,None]*gi;k[ic]*=1-g[ic];poche=poche*(1-g)
    # le bord libre garde le trait des cils : sans lui un œil fermé paraissait effacé
    d=cKDTree(x[CILS]).query(p)[0];r=r*(1-.72*np.exp(-(d/.085)**2)*(p[:,2]>-4))[:,None]
    s=sm(.15,.7,poche)[:,None];r=r*(1-s)+np.array([.075,.014,.011])*s;k=k*(1-s[:,0])
    m=np.zeros((H,A,4),np.float32);m[ou]=np.c_[srgb(r),k/2];m=bords(m,ou)
    for z,v in(('iris',iris),('blanc',oeil(128)[1]),('dent',[.87,.79,.66,0]),('gencive',[.56,.26,.24,0])): a,b,l,h=ZONE[z];m[b:b+h,a:a+l]=v
    if coi:
        for z,v in zip(('nappe','chignon'),coi.matiere(256,1024,256,384)): a,b,l,h=ZONE[z];m[b:b+h,a:a+l]=v
    return m,ch
# œil rentré (cm) : le globe de f3, saillant, perçait sa paupière fermée (T1340)
RENTRE=dict(f3=.08)
# la clarté moyenne que le nuanceur donne au poil peint, inversée : 0,38 + 0,7 × (1 − CACHE)
CLAIR_POIL=1/(.38+.7*(1-CACHE))
def relief(tri,bar,rac,mat):
    """La carte de relief, commune : celle du héros (relief, brillance, creux), qui s'efface au raccord avec le corps (la joueuse, au cou le plus découvert, le mesure) ; `mat` : cou et poitrine, aussi mats que la peau des corps, sans quoi ils paraissent mouillés."""
    im=lambda f,s:np.asarray(Image.open(f'page/{f}.png').convert('RGB').resize((s,s),Image.LANCZOS),np.float32)/255;m=np.zeros((H,A,4),np.float32);m[...]=[.5,.5,.6,1];r=im('peau_r',1024);m[:1024]=np.dstack([im('peau_n',1024)[...,:2],r[...,1],r[...,0]])
    r=im('dos_r',256);a,b,l,h=ZONE['dos'];m[b:b+h,a:a+l]=np.dstack([im('dos_n',256)[...,:2],np.full((h,l,1),.56),r[...,:1]])
    for z,v in(('iris',[.5,.5,.6,1]),('blanc',[.5,.5,.6,1]),('dent',[.5,.5,.30,1]),('gencive',[.5,.5,.38,1])): a,b,l,h=ZONE[z];m[b:b+h,a:a+l]=v
    # la fibre des cheveux : le long des colonnes de la nappe ; au chignon, le long de l'enroulement
    a,b,l,h=ZONE['chignon'];f=nm(np.array([l/A,-h/H/COUPES['f1']['chignon']['tours']]));m[b:b+h,a:a+l]=[.5+.5*f[0],.5+.5*f[1],.5,1];a,b,l,h=ZONE['nappe'];m[b:b+h,a:a+l]=[.5,1,.5,1]
    ou=tri>=0;r=np.zeros((H,A,2));r[ou]=(np.stack([rac,mat],-1)[tri[ou]]*bar[ou][...,None]).sum(1);r=bords(r,ou);r[1024:,256:]=0;m=m*(1-r[...,:1])+np.array([.5,.5,.6,1])*r[...,:1];m[...,2]+=(1-m[...,2])*r[...,1];return m
def main(sortie,R):
    G,cil,cd,yx,LM=base();nv=len(VISAGES);dans=lambda z,uv:(np.array(ZONE[z][:2])+uv*np.array(ZONE[z][2:]))/[A,H]
    # ---- peau : allégée une fois ; cou coupé sous le col
    nvi=len(G['visage']['p']);pe={k:np.concatenate([G[z][k] for z in('visage','dos')],1 if k in MORPHES else 0) for k in('p','no','ao',*MORPHES)};uvp=np.concatenate([dans(z,np.stack([G[z]['uv'][:,0],1-G[z]['uv'][:,1]],1)) for z in('visage','dos')]);T=TT=np.concatenate([G['visage']['i'],G['dos']['i']+nvi])
    c=pe['p'][T].mean(1);T=T[~((c[:,1]<-9)&(np.hypot(c[:,0],c[:,2]+.5)>8.6-.1*(-9-c[:,1])+1.6*sm(2,6,c[:,2])))];x,y,z=np.abs(pe['p'][:,0]),pe['p'][:,1],pe['p'][:,2];imp=1+2.4*np.clip(1.6-np.minimum(np.hypot(x-3,y-3.5),np.hypot(np.maximum(x-1.5,0),y+3.6))/4,0,1)*(z>4)
    Lp=allege(pe['p'],T,np.concatenate([pe['no']*imp[:,None],uvp*2]+[e*.8 for e in pe['m']],1),[.5]*3+[.6]*2+[.35]*15,[R['peau'],R['peau1'],R['peau2']],[1,0,0]);_,pr,soude=np.unique(pe['p'].round(3),axis=0,return_index=True,return_inverse=True);soude=soude.ravel()
    ar=np.sort(np.concatenate([soude[T[:,[0,1]]],soude[T[:,[1,2]]],soude[T[:,[2,0]]]]),1);u,n_=np.unique(ar,axis=0,return_counts=True);bord=np.isin(soude,np.unique(u[n_==1]))&(y<-8)&np.isin(np.arange(len(y)),T)
    # ---- bouche : les arcades du héros ; yeux : des grilles ; fond de la bouche
    bo,Tb=bouche(G,dans);s_=trimesh.creation.uv_sphere(count=[6,8]);cav=s_.vertices*[2.7,2.5,3.7]+[0,-4.2,4.9]
    # ---- chaque visage : la peau couchée sur celle du corps, le cou dans son vêtement
    C0=yx.mean(0);P0=pe['p']-C0;DH=dehors(P0,TT,soude);DV=DH[soude];ec,rang=cKDTree(P0).query(LM-C0);ecart=P0[rang]-(LM-C0);tri,bar=etaler(uvp,TT);
    # au cou, la carte est lue sur la maille allégée, celle qu'on voit : lue sur la maille fine, un collier peint y ondulait d'un triangle à l'autre
    t0,b0=etaler(uvp,Lp[0]);h_=np.where(tri>=0,(pe['p'][:,1][TT[tri]]*bar).sum(-1),0);bas=(Lp[0][t0],b0,np.where(t0>=0,sm(-7.5,-9.5,h_),0))
    rac=None;mat=sm(-5.5,-11.5,pe['p'][:,1]);F_={};ca={}
    # une poche touche la peau par un triangle, plus long une fois la maille allégée : près du bord, elle prend la normale, l'ombre et la teinte du dehors, sinon un coin sombre dépasse aux commissures (`cm_` : la bouche s'y assombrit plus loin encore)
    ed_,ei_=cKDTree(P0[DV]).query(P0);cm_=sm(1.8,.9,np.linalg.norm(P0[:,None]-P0[rang[[48,54]]],axis=2).min(1));DP=1-~DV*sm(.25+.45*cm_,.8+.5*cm_,ed_);lisse=np.where(~DV&(ed_<.8),np.where(DV)[0][ei_],np.arange(len(P0)));lev=[i for i in range(48,68)]
    CL=np.linalg.norm(pe['l'][0],axis=1)*(pe['p'][:,1]>0)
    # bord des paupières, haut et bas
    N_=pe['no'];py=pe['p'][:,1];BORD_H=(N_[:,1]<-.85)&(N_[:,2]>0)&(CL>.45)&(py>3);BORD_B=(N_[:,1]>.8)&(N_[:,2]>0)&(py>2.3)&(py<4)&(np.abs(np.abs(pe['p'][:,0])-2.95)<1.6)&(pe['p'][:,2]>8);print('bords des paupières',BORD_H.sum(),BORD_B.sum())
    for v in VISAGES:
        co=CORPS.get(v,v);te=Tete(co);X,(ech,Rt,tr),_=coucher(te,P0[pr],soude[TT],DH,soude[rang],ecart);x=X[soude];OX,OY=OEIL[co]
        place=lambda p,OX=OX,OY=OY:np.stack([OX+p[...,2]*.01,OY+p[...,1]*.01,-p[...,0]*.01],-1);sim=lambda p,ech=ech,Rt=Rt,tr=tr:ech*(p-C0)@Rt.T+tr
        # (le col de f3 bâille : son cou y va un peu plus large)
        # le raccord n'est à l'air que sous un collier (`COLLIER`) ; ailleurs le bord est sous le vêtement
        cou=Cou(co);pb,w=cou.coucher(place(x),pe['p'][:,1],pe['p'][:,2],np.where(bord)[0]);S=w;w=w*(co in COLLIER);mt,w_=cou.raccord(pb,pe['p'][:,1]) if co in COLLIER else (0*w,w);w=np.maximum(w,w_);mat=np.maximum(mat,mt);te.garde|=cou.dessous(co) if co in COLLIER else False;ax=pb*[1,0,1]-[np.median(pb[bord,0]),0,0];pb=pb+cou.normale(pb)*.0015*w[:,None]+nm(ax)*.004*(S*(v=='f3'))[:,None];pb=cou.ecarter(pb,S,co,T,soude,Lp[:2]) if co in COLLIER else pb;no=normales(pb,T,soude)[lisse];no=nm(no*(1-w[:,None])+cou.normale(pb)*w[:,None]);rac=w if v=='f1' else rac
        # la bouche suit les lèvres ; les globes, plus petits que ceux du corps, affleurent au même endroit
        dl=(x-sim(pe['p']))[rang[lev]].mean(0);ye=te.yeux();r=GLOBE[co[0]];ye=np.c_[ye[:,:2],ye[:,2]+ye[:,3]-r-RENTRE.get(v,0),[r,r]];m_=ye.mean(0);dx=np.abs(ye[:,0]).mean();ye=np.array([[g*dx,m_[1],m_[2],r] for g in(1,-1)])
        gl=[globe(a[:3],a[3]) for a in ye];tm=lambda p:sim(p)+dl
        cm=lambda q:np.stack([-q[:,2],q[:,1]-OY,q[:,0]-OX],1)*100;coi=Coiffe(te,cm(pb),TT,COUPES[v]) if v in COUPES else None
        if coi and coi.c['libre']: q=coi.raboter(cm(pb));k=np.linalg.norm(q-cm(pb),axis=1)>.02;pb=np.stack([q[:,2]/100+OX,q[:,1]/100+OY,-q[:,0]/100],1);no=np.where(k[:,None],normales(pb,T,soude)[lisse],no)
        # le dessous de la lèvre du haut et la commissure : sur une bouche mince, la normale y regardait le ciel ou l'arrière, et le liseré du soir y allumait un éclat clair dès que la bouche bougeait (T1340)
        q=pe['p'];levre=np.maximum(sm(-.1,-.45,pe['no'][:,1])*(np.abs(q[:,0])<4)*sm(-4.2,-3.9,q[:,1])*sm(-2.2,-2.6,q[:,1]),sm(1.1,.5,np.hypot(np.abs(q[:,0])-2.55,q[:,1]+3.4)))*(q[:,2]>6.7)*(np.linalg.norm(pe['m'][2],axis=1)<.9);levre=levre[:,None];no=nm(no*(1-levre)+np.stack([np.maximum(no[:,0],.45),np.minimum(no[:,1],-.2),no[:,2]],1)*levre)
        cp,cn=coi.maille() if coi else (np.tile(coiffure.CEN,(coiffure.NAPPE+coiffure.CHIGNON,1)),np.tile([0,1.,0],(coiffure.NAPPE+coiffure.CHIGNON,1)))
        Pb=np.concatenate([pb]+[place(a) for a in(tm(bo['p']-[0,0,.15]),tm(cav),gl[0][0],gl[1][0],cp)]);No=np.concatenate([no]+[tourne(a) for a in(bo['no'],nm(-s_.vertices),gl[0][1],gl[1][1],cn)])
        # les cheveux d'origine s'en vont ; du corps ne reste que la peau qui porte un collier
        if coi:
            te.garde=(cou.dessous(co) if co in COLLIER else te.garde&False)|te.anneaux
            # sous un carré, le bas de l'ancienne chevelure passait aussi sous le bord de la tête sculptée
            if coi.c['couvre']:
                for n in range(3):
                    for _c,t in foule.geo(geometrie(co),n)[-1]: t=t.astype(int);te.garde[t[te.chevelu(t,False)]]=False
                te.garde|=te.anneaux
            # sourcils et yeux, que la peau repeinte sous une frange n'efface pas
            q=cm(pb)[rang];coi.traits_visage=np.concatenate([q[a:b][i]*(1-w_)+q[a:b][i+1]*w_ for a,b in((17,22),(22,27),(36,42),(42,48)) for i in range(b-a-1) for w_ in np.linspace(0,1,5)[None,:,None]]).reshape(-1,3)
        # part du battement de cils qui ferme cet œil-ci, colonne par colonne : le bord de la paupière du haut va un millimètre sous celui du bas, pas plus (T1340 : deux fois trop, elle pendait en pointe sur la joue)
        need=[]
        for g in(1,-1):
            h_,b_=(np.where(c&(pe['p'][:,0]*g>0))[0] for c in(BORD_H,BORD_B));o_=np.argsort(x[b_,0]);d_=x[h_,1]-np.interp(x[h_,0],x[b_,0][o_],x[b_,1][o_])+.10*ech;need.append(d_/(-pe['l'][0][h_,1]*ech))
        need=np.concatenate(need);clin=float(np.percentile(need,90));print(v,'rideau',len(need),np.percentile(need,[10,50,90,100]).round(2))
        m4,ch=couleur(te,cm(pb),TT,DP,CL,BORD_H,tri,bar,oeil(192,IRIS[v])[0],bas,coi);ca[v]=ktx(f'{sortie}/{VERSION}-{v}-tete-c.ktx2',reduit(m4,R['carte']/A),True,R['bloc'])
        F_[v]=dict(rac=np.r_[w,np.zeros(len(Pb)-len(pb))],Pb=Pb,No=No,cou=cou,place=place,sim=sim,x=x,ech=ech,yeux=place(ye[:,:3]),r=r,clin=clin,ch=ch,coi=coi,garde=base64.b64encode(np.packbits(te.garde,bitorder='little').tobytes()).decode())
        print(v,'ouverture des yeux',round(float(clin),2),'cheveux',ch.round(3),'sommets gardés',int(te.garde.sum()),'/',len(te.garde))
    ca['n']=ktx(f'{sortie}/{VERSION}-gens-tete-n.ktx2',reduit(relief(tri,bar,rac[TT],mat[TT]),R['carten']/A),False,R['blocn'])
    # ---- la topologie commune, dans l'ordre d'usage, les sommets qui bougent d'abord
    nq,nb,ncv,ng=len(pb),len(bo['p']),len(cav),len(gl[0][0]);nch=coiffure.NAPPE+coiffure.CHIGNON;of=np.cumsum([0,nq,nb,ncv,ng,ng,nch]);Lc,nn_,un,uc=coiffure.topologie(of[-2]);yL=gl[0][2];tot=of[-1]
    LL=[np.concatenate([Lp[k]]+([Tb+of[1]] if k==0 else [])+([s_.faces[:,::-1]+of[2]] if k<2 else [])+[yL[k]+of[3+j] for j in(0,1)]+[Lc[k]]) for k in range(3)]
    part=np.concatenate([np.full(n,p) for n,p in((nq,0),(nb,1),(ncv,1),(2*ng,2),(nch,3))]);uv=np.concatenate([uvp,bo['uv'],np.tile(dans('gencive',np.array([.5,.5])),(ncv,1)),np.tile(dans('blanc',np.array([.5,.5])),(2*ng,1)),dans('nappe',un*[1,.98]+[0,.01]),dans('chignon',uc*[.98,.98]+.01)]);mo,ml,mn=(np.concatenate([pe[k],bo[k],np.zeros((nx,tot-nq-nb,3))],1) for k,_,_,nx in TABLES)
    ao=np.concatenate([pe['ao'],bo['ao'],np.full(ncv,.03),np.ones(2*ng+nch)]);mince=np.concatenate([sm(6.9,8.2,x_)*sm(5.8,4.5,y)*sm(-4.6,-2.5,y) for x_ in [np.abs(pe['p'][:,0])]]+[np.zeros(tot-nq)])
    pr_=np.full(tot,1<<30);U=np.concatenate([l.ravel() for l in LL]);np.minimum.at(pr_,U,np.arange(len(U)));bouge=np.abs(mo).max((0,2))>.002;cle=np.where(pr_<1<<30,pr_+np.where(bouge,0,1<<28),1<<30);od=np.argsort(cle,kind='stable')[:(pr_<1<<30).sum()];inv=np.full(tot,-1);inv[od]=np.arange(len(od));LL=[inv[l] for l in LL];part,uv=part[od],uv[od];mo,mn=ml[:,od],mn[:,od];nm_=int(bouge[od].sum());immobile(mo[:,nm_:]);n=len(od)
    F=Fichier();F.met('part',part,'u1');F.met('uv',np.round(np.clip(uv,0,1)*65535),'u2')
    for k_,l in enumerate(LL): F.met(f'i{k_}',l.ravel(),'i2',True)
    P=np.stack([F_[v]['Pb'][od] for v in VISAGES],1);ds=P.reshape(-1,3);lo,hi=ds.min(0),ds.max(0);qP=np.round((P-lo)/(hi-lo)*65535).astype(int);ref=(qP.min(1)+qP.max(1))//2;F.met('pos',ref,'u2');dq=qP-ref[:,None];assert np.abs(dq).max()<32768;F.met('dpos',dq,'i2')
    rp=np.r_[lisse,np.arange(nq,tot)];iv=np.full(tot,-1);iv[od]=np.arange(n);report=iv[rp[od]]
    # le voisin du dehors n'a pas toujours survécu à l'allègement : le plus proche qui reste
    vus_=np.where((od<nq)&DV[np.minimum(od,nq-1)])[0];q_=np.where(report<0)[0];report[q_]=vus_[cKDTree(P0[od[vus_]]).query(P0[od[q_]])[1]]
    # la nappe épouse le crâne, qui fait déjà la même ombre : elle n'en porte pas (elle noircirait la peau qu'elle laisse voir)
    nappe=(od>=of[-2])&(od<of[-2]+coiffure.NAPPE);aux=[];om=[];nor=[]
    for v in VISAGES:
        f=F_[v];pb=f['Pb'][od];cou=f['cou'];OY=OEIL[CORPS.get(v,v)][1];sel=(cou.pos[:,1]>cou.bas-.03)&(np.abs(cou.pos[:,2])<.2);cp,bi,bw=cou.pos[sel],cou.bi[sel],cou.bw[sel];wt=np.stack([np.where(bi==OS['tete'],bw,0).sum(1),np.where(bi==OS['cou'],bw,0).sum(1)],1);d,i=cKDTree(cp).query(pb,k=8);w=1/(d+.004)**2;w/=w.sum(1,keepdims=True);wv=np.einsum('ij,ijk->ik',w,wt[i]);h=sm(OY-.126,OY-.076,pb[:,1])[:,None];wv=np.where(part[:,None]>0,np.array([[1.,0]]),cou.attache(pb,CORPS.get(v,v),wv*(1-h)+np.array([[1.,0]])*h))
        haute=np.zeros(len(od),bool)
        if f['coi']: k=np.where(nappe)[0];haute[k]=f['coi'].haute()[od[k]-of[-2]]
        # l'ombre propre se calcule sur la tête posée, dans le repère du visage de base
        rc=f['rac'][od][:,None];gr=mince[od];gr[nappe]=f['coi'].grain()[od[nappe]-of[-2]] if f['coi'] else 0;aux.append(np.round(np.c_[ao[od],wv,gr]*255));r_=(pb-pb.mean(0))*100;an=np.stack([-r_[:,2],r_[:,1],r_[:,0]],1);nb_=f['No'][od];k=cache_soleil(an,np.stack([-nb_[:,2],nb_[:,1],nb_[:,0]],1),part,LL[0][~(nappe&~haute)[LL[0]].any(1)]);k=k[report]*(1-rc)+np.array([12.,0,0,0])*rc;om.append(np.round(np.c_[tourne(k[:,1:]),k[:,0]]/12*127));nor.append(oct8(nb_))
    F.met('nor',np.stack(nor,1),'i1');F.met('ombre',np.stack(om,1),'i1');F.met('aux',np.stack(aux,1),'u1')
    # ---- cheveux des visages refaits (COUPES) : même nombre et même ordre pour tous, racine puis écarts seconds (1/6000 m) ; les autres visages n'en ont pas
    barbe=reech(np.load('meches.npz')['B'],R['ptsc']);refaits=[v for v in VISAGES if v in COUPES];nc_,kc=R['cheveux'],R['ptsc'];Cr,Ce,Co,Cg=[],[],[],[]
    for v in refaits:
        P_,O_,g_=F_[v]['coi'].brins(nc_,kc);nb_,_g=F_[v]['coi'].c['barbe']
        # la barbe du héros, posée sur ce visage
        if nb_: j=np.random.default_rng(12);a=barbe[j.permutation(len(barbe))[:nb_]];q=cKDTree(pe['p'][DV]).query(a[:,0],k=6)[1];d=(F_[v]['x'][np.where(DV)[0][q]]-F_[v]['sim'](pe['p'][np.where(DV)[0][q]])).mean(1)[:,None];a=F_[v]['sim'](a)+d;k=j.permutation(nc_)[:nb_];P_[k]=a[:,:1]+(a-a[:,:1])*j.uniform(.9,1.7,nb_)[:,None,None];O_[k]=.55+.45*j.random((nb_,1));g_[k]=2;ph,th,_=F_[v]['coi'].polaire(P_[:,2]);g_[(g_==0)&(j.random(nc_)<F_[v]['coi'].grison(ph,th))]=2
        B_=np.round(F_[v]['place'](P_)*6000).astype(int);cur=B_[:,0].copy();vi_=np.zeros_like(cur);E_=np.zeros((nc_,kc-1,3),int)
        for j in range(1,kc): e_=B_[:,j]-cur-vi_;E_[:,j-1]=e_;vi_=vi_+e_;cur=cur+vi_
        Cr.append(B_[:,0]);Ce.append(E_.reshape(nc_,-1));Co.append(np.round(np.clip(O_,0,1)*15));Cg.append(g_[:,None])
    F.met('cq',np.round((np.arange(nc_)+.5)/nc_*65535),'u2');F.met('ca',np.round(np.random.default_rng(8).random(nc_)*255),'u1');F.met('cr',np.concatenate(Cr,1),'i2');F.met('ce',np.concatenate(Ce,1),'i2');F.met('co',np.concatenate(Co,1),'u1');F.met('cg',np.concatenate(Cg,1),'u1')
    # ---- cils ; la barbe et les sourcils sont peints, à la couleur du corps
    kb,nci=R['pts'],R['cils'];rng=np.random.default_rng(6);ch_=np.sort(rng.permutation(len(cil))[:nci]);ci=reech(cil,kb)[ch_];cdl=np.stack([reech(e,kb) for e in cd])[:,ch_];ir=cKDTree(pe['p'][DV]).query(ci[:,0],k=6)[1];ir=np.where(DV)[0][ir];alea=np.round(rng.random(nci)*255);X=[];visages=[]
    F.met('bq',np.round(np.linspace(.3,.6,nci)[rng.permutation(nci)]*65535),'u2');F.met('bm',nm_+np.arange(nci*kb),'u2')
    for v in VISAGES:
        f=F_[v];d=(f['x'][ir]-f['sim'](pe['p'][ir])).mean(1)[:,None];X.append(np.round(f['place'](f['sim'](ci)+d).reshape(-1,3)*16383));ye=f['yeux'];ch=f['ch'];g=[[round(float(x*k),5) for x in ch] for k in(.27,1.73)]
        # chevelure peinte : la teinte entière d'origine, au gain que la carte attend
        ba=[[round(float(x*CLAIR_POIL),5) for x in ch]]*2;visages.append(dict(nom=v,corps=CORPS.get(v,v),centre=f['place'](np.array([0,3.,-9.])).round(5).tolist(),yeux=[ye[:,0].mean(),ye[:,1].mean(),abs(ye[:,2]).mean(),f['r']*.01*.985],nez=[[*q[:3],[f['coi'].c['barbe'][1] if f['coi'] else 0,.009,q[3],q[3]][i]] for i,q in enumerate(nez(f['Pb'][:nvi],G['visage']['i']))],taille=round(float(f['ech']),4),clin=round(float(f['clin']),3),peau=PEAU,chev=[[round(x*y,5) for x,y in zip(a,f['coi'].c['teinte'] if f['coi'] else(1,1,1))] for a in g],barbe=ba,larg=list(f['coi'].c['larg'] if f['coi'] else (.0009,.00042)),garde=f['garde'],coupe=refaits.index(v) if v in refaits else -1))
    F.met('bx',np.stack(X,1),'i2');F.met('ba',alea,'u1')
    mt=np.concatenate([tourne(mo[:,:nm_])*.01,tourne(cdl.reshape(N_EX,-1,3))*.01],1);ech=float(np.abs(mt).max()/32767);mnn=np.concatenate([tourne(mn[:,:nm_]),np.zeros((N_EX,nci*kb,3))],1);n5=np.clip(np.round(mnn*15)+16,1,31).astype(int);F.met('morphe',np.round(mt/ech).transpose(1,0,2).reshape(mt.shape[1],-1),'i2');F.met('morphn',(n5[...,0]|n5[...,1]<<5|n5[...,2]<<10).T,'u2')
    ent=json.loads(json.dumps(dict(v=2,p0=lo.round(6).tolist(),ps=((hi-lo)/65535).tolist(),bouge=nm_,ech=ech,pts=[kc,kb],atlas={k_:[ZONE[k_][0]/A,ZONE[k_][1]/H,ZONE[k_][2]/A,ZONE[k_][3]/H] for k_ in('iris','blanc')},visages=visages),default=float));brut,txt=F.ecrit(f'{sortie}/{FORME}-gens-tete.txt',ent)
    print(json.dumps(dict(sommets=n,bougent=nm_,triangles=[len(l) for l in LL],brut=brut,texte=txt,cartes_texte=sum(c['texte'] for c in ca.values()),cartes_gpu=sum(c['gpu'] for c in ca.values()))))
if __name__=='__main__':
    R=dict(REGLAGES)
    for s in sys.argv[2:]: k,v=s.split('=');assert k in R,k;R[k]=int(v)
    main(sys.argv[1],R)
