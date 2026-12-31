"""Range les têtes des passants (T1231) : une seule topologie pour tous les visages (mêmes triangles, mêmes places dans l'atlas, mêmes expressions, mêmes brins),
et par visage ce qui change : positions, normales, ombre propre, brins, et deux petites cartes. <sortie>/<version>-gens-tete.txt et <version>-<visage>-tete-{c,n}.ktx2.txt,
lus par client/src/personnages/tete-fichier.ts. Le cou de chacun est couché sur celui du corps du paquet, jusqu'au bord que le vêtement couvre.
Usage, dans le dossier qui contient un dossier de travail par visage (faire.sh) : python passants.py <sortie> [clé=valeur ...] ; clés : REGLAGES."""
import sys,os,glob;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from livrer import *
import foule
from visages import V
VERSION='v2'
VISAGES=['p1','f1','h2','h3','f2','h4','h5','f3']   # l'ordre des couches et des lignes (modeles.json, h1 devenant p1)
REGLAGES=dict(peau=2000,peau1=1000,peau2=360,bouche=300,anneaux=13,secteurs=36,cheveux=320,barbe=200,sourcils=60,cils=120,pts=5,ptsb=3,effile=26,carte=384,carten=256,bloc=8,blocn=8)
# milieu des globes (x, y) et taille de la tête : au centimètre près, une femme a la tête plus petite
OEIL={'h1':(.0944,1.6861),'f1':(.0259,1.6126),'h2':(.0949,1.6856),'h3':(.0956,1.6863),'f2':(.0258,1.6126),'h4':(.0957,1.6861),'h5':(.0960,1.6861),'f3':(.0249,1.6113)}
tourne=lambda v:np.stack([v[...,2],v[...,1],-v[...,0]],-1)
TAILLE=dict(h=.01,f=.0095)
# main de chaque corps (sRVB, médiane de l'atlas) : la peau du visage y est ramenée, au même rapport que le joueur (T1230)
MAIN={'h1':(224,157,130),'h2':(193,137,115),'h3':(151,101,72),'h4':(206,144,111),'h5':(188,133,115),'f1':(211,160,136),'f2':(204,149,119),'f3':(204,141,101)}
# corps dont la chevelure d'origine cache le cou
NU={'f3'}
# un brin ne sort pas de la coque de plus que cela (cm) : seul en l'air, il se lisait comme un fil de fer
SAILLIE=dict(afro=.15,boucles=.16,chignon=.18,court=.35,brosse=.45,couronne=.3,frange=.4,carre=.5)
# part du reflet blanc : une boule crépue ne brille pas
LUIT=dict(afro=.12,boucles=.4)
# cheveux crépus et bouclés : peu de reflet
MAT=dict(afro=.62,boucles=.8)
RAPPORT=np.array([1.15,1.21,1.26])
def lit_visage(v):
    d=v+'/';MA=json.load(open(d+'maille.json'));K=dict(np.load(d+'meches.npz'));o=os.getcwd()
    G={g['nom']:dict(p=de(g['p'],'<f4').reshape(-1,3).astype(float),no=de(g['no'],'i1').reshape(-1,3)/127,uv=de(g['uv'],'<f4').reshape(-1,2).astype(float),i=de(g['i'],'<u2').reshape(-1,3).astype(int),ao=de(g['ao'],'u1')/255,
        m=np.stack([de(x,'<i2').reshape(-1,3)/8000 for x in g['m']]) if 'm' in g else np.zeros((5,g['n'],3)),mn=np.stack([de(x,'i1').reshape(-1,3)/63 for x in g['mn']]) if 'mn' in g else np.zeros((5,g['n'],3))) for g in MA['g']}
    return dict(MA=MA,K=K,G=G,yx=np.array([y[:3] for y in MA['yeux']]))
class Cou:
    """Surface du cou d'un corps du paquet, vue d'un point bas de son axe : rayon par direction, et site du bord de la zone de tête (ce que le col cache)."""
    def __init__(s,m):
        f=glob.glob(f'{CLIENT}/public/tex/p?-{m}-geo.txt')
        assert len(f)==1,f;f=f[0];_,pos,uv,qb,qw,L=foule.geo(f);T=T0=np.concatenate([l[1] for l in L if not l[0]]).astype(int);s.pos,s.bi,s.bw=pos,qb,qw
        z=(uv[:,1]>.66668)&(uv[:,0]<=1.5);T=T[z[T].all(1)];ys=pos[np.unique(T)];s.bas=ys[:,1].min();s.M=trimesh.Trimesh(pos,T,process=False)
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
        s.site3=flou(np.concatenate([s.site[-3:],s.site,s.site[:3]]),.8);s.nF=nF
        # sous le bord, la peau descend droit dans le vêtement sur 1,4 cm : arrêtée au bord, elle laissait voir le jour entre deux dents de l'encolure
        s.dep=np.zeros(nF+6)
        for i,t in enumerate(s.site3): r=np.interp(t,s.th,s.R[i])*np.cos(t);k=s.th<t;s.R[i][k]=r*.97/np.cos(s.th[k]);s.dep[i]=t-.014*np.cos(t)**2/r
    def col(s,pos,T,ph):
        """Le haut du vêtement, par direction : là où la chevelure d'origine descend sur les épaules, la zone de tête ne dit plus où commence la peau."""
        M=trimesh.Trimesh(pos,T,process=False);o=[]
        for a in ph:
            q,r,_=M.ray.intersects_location(np.tile(s.c,(len(s.th),1)),np.stack([np.cos(s.th)*np.cos(a),np.sin(s.th),np.cos(s.th)*np.sin(a)],1),multiple_hits=False)
            assert len(r),'aucun vêtement dans cette direction';k=np.argmax(r);o.append([s.th[r[k]],np.hypot(q[k,0]-s.c[0],q[k,2])*1.02])
        return np.array(o).T
    def coucher(s,p,yi,zi,bord):
        """p : sommets de la peau (m) ; yi, zi : leur place dans le visage de base (cm) ; bord : ceux du bas du cou. Du haut du cou au bord, chaque hauteur du visage de base va à la même part du profil du corps (longueur d'arc),
        dans la même direction autour du cou. Rend les sommets couchés et la part de cou."""
        from scipy.ndimage import map_coordinates as mc
        b=p[bord];cx=(b[:,0].min()+b[:,0].max())/2;ph=np.arctan2(p[:,2],p[:,0]-cx);nb=48;tr=lambda q,g:np.interp((q+np.pi)/(2*np.pi)*nb-.5,np.arange(-1,nb+1),np.r_[g[-1],g,g[0]]);cz=np.clip(((ph[bord]+np.pi)/(2*np.pi)*nb).astype(int),0,nb-1)
        yb=np.full(nb,np.nan)
        for a,y in zip(cz,yi[bord]): yb[a]=np.nanmin([yb[a],y])
        k=np.where(~np.isnan(yb))[0];yb=np.interp(np.arange(nb),np.r_[k-nb,k,k+nb],np.tile(yb[k],3));yb=flou(np.tile(yb,3),1.)[nb:2*nb];f=np.cos((np.arange(nb)+.5)/nb*2*np.pi-np.pi);yj=-7.2-2.8*sm(.45,.95,f)
        S=np.clip((tr(ph,yj)-yi)/np.maximum(tr(ph,yj)-tr(ph,yb),.5),0,1);w=sm(.02,.75,S);k=np.median((p[:,1]*100-yi));haut=(yj+k)/100
        # profil du corps, par direction : du point à la hauteur où le cou commence jusqu'au bord du vêtement
        nF=s.nF;f_=(np.arange(nF)+.5)/nF*2*np.pi-np.pi;Q=[]
        for i in range(nF):
            r=s.R[i+3];q=np.stack([np.cos(s.th)*np.cos(f_[i]),np.sin(s.th),np.cos(s.th)*np.sin(f_[i])],1)*r[:,None]+s.c;yh=tr(f_[i],haut);t=np.linspace(s.dep[i+3],1.3,160);q=np.stack([np.interp(t,s.th,q[:,j]) for j in range(3)],1);e=np.argmax(q[:,1]>yh) if (q[:,1]>yh).any() else len(q)-1;q=q[:max(e,8)+1][::-1];l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];Q.append(np.stack([np.interp(np.linspace(0,l[-1],40),l,q[:,j]) for j in range(3)],1))
        Q=np.array(Q);Q=np.concatenate([Q[-3:],Q,Q[:3]]);Q=flou(Q,(.8,0,0));u=(ph+np.pi)/(2*np.pi)*nF-.5+3;q=np.stack([mc(Q[...,j],[u,S*39],order=1,mode='nearest') for j in range(3)],1);return p*(1-w[:,None])+q*w[:,None],w
def rentre(L,f,m,serre):
    """Ramène les brins à `m` cm au plus au-dessus de la coque ; `serre` (frisés) : et sur elle, là où elle s'arrête."""
    q=L.reshape(-1,3);uv,_=f['pol'](L);uv=uv.reshape(-1,2);cq=f['cq'];N=cq['N'];px=np.clip((uv*N).astype(int),0,N-1);loin,(a,b)=EDT(cq['dens']<.5,return_indices=True);j=(px[:,1],px[:,0]);rc=cq['Rc'][a,b][j];v=q-f['cen'];r=np.linalg.norm(v,axis=1);d=v/r[:,None]
    if serre: au=(np.stack([b[j],a[j]],1)+.5)/N;w=np.maximum(loin[j]/N,np.linalg.norm(uv-au,axis=1));k=np.minimum(1,.03/np.maximum(w,1e-6));d=f['dirs'](au+(uv-au)*k[:,None])
    h=np.maximum(r-rc,0);return (f['cen']+d*(np.minimum(r,rc)+m*np.tanh(h/m))[:,None]).reshape(L.shape)
def normales(p,T,soude):
    n=np.zeros((soude.max()+1,3));f=np.cross(p[T[:,1]]-p[T[:,0]],p[T[:,2]]-p[T[:,0]])
    for k in range(3): np.add.at(n,soude[T[:,k]],f)
    return nm(n)[soude]
def bord_cheveux(K):
    """Jusqu'où vont les cheveux dans chaque direction autour du crâne : part de TM, lissée."""
    pol,_,_=repere(1.);uv,_=pol(reech(K['C'],41).reshape(-1,3));q=uv*2-1;th=np.linalg.norm(q,axis=1);ph=np.arctan2(q[:,1],q[:,0]);nb=72;a=np.clip(((ph+np.pi)/(2*np.pi)*nb).astype(int),0,nb-1);b=np.array([np.quantile(th[a==i],.988) if (a==i).sum()>30 else np.nan for i in range(nb)]);k=np.where(~np.isnan(b))[0];b=np.interp(np.arange(nb),np.r_[k-nb,k,k+nb],np.tile(b[k],3));b=flou(np.tile(b,3),1.2)[nb:2*nb]+.10
    b=np.clip(b,.6,2.75)/TM_;return lambda f:np.interp((f+np.pi)/(2*np.pi)*nb-.5,np.arange(-1,nb+1),np.r_[b[-1],b,b[0]])
TM_=2.75
def grille(R):
    """La coque : des anneaux et des secteurs, les mêmes pour toutes les têtes ; le troisième niveau en garde autant que le deuxième : moins, la peau perce entre deux cordes."""
    A,S=R['anneaux'],R['secteurs'];s=np.linspace(0,1,A)**.92*.995;f=np.arange(S)/S*2*np.pi;uv=np.concatenate([[[0,0]]]+[np.stack([k*np.cos(f),k*np.sin(f)],1) for k in s[1:]])*.5+.5;id_=lambda a,j:0 if a==0 else 1+(a-1)*S+j%S
    def tri(pa,ps):
        o=[];an=list(range(0,A,pa));assert an[-1]==A-1
        for a,b in zip(an,an[1:]):
            for j in range(0,S,ps):
                p,q,r,t=id_(a,j),id_(a,j+ps),id_(b,j+ps),id_(b,j)
                if a==0: o.append([0,r,t])
                else: o+=[[p,r,t],[p,q,r]]
        return np.array(o)
    return uv,[tri(1,1),tri(2,2),tri(2,2)]
def oct8(n):
    n=n/np.abs(n).sum(1,keepdims=True);xy=n[:,:2].copy();b=n[:,2]<0;s=np.where(xy>=0,1.,-1.);xy[b]=((1-np.abs(n[:,1::-1]))*s)[b];return np.round(xy*127)

def main(sortie,R):
    E={v:lit_visage(v) for v in VISAGES};nv=len(VISAGES);r0=E[VISAGES[0]];moy=lambda f:np.mean([f(E[v]) for v in VISAGES],0)
    A=1024;H=1536;zone=dict(visage=(0,0,1024,1024),coque=(0,1024,512,512),dos=(512,1024,320,320),iris=(832,1024,192,192),blanc=(832,1216,128,128),dent=(976,1224,48,48),gencive=(976,1288,48,48));dans=lambda z,uv:(np.array(zone[z][:2])+uv*np.array(zone[z][2:]))/[A,H]
    # ---- peau : allégée une fois, sur le visage moyen
    o=len(r0['G']['visage']['p'])
    def peau(e): return {k:np.concatenate([e['G'][z][k] for z in('visage','dos')],1 if k in('m','mn') else 0) for k in('p','no','ao','m','mn')}
    pe={k:np.mean([peau(E[v])[k] for v in VISAGES],0) for k in('p','no','ao','m','mn')};pe['no']=nm(pe['no']);uvp=np.concatenate([dans(z,np.stack([r0['G'][z]['uv'][:,0],1-r0['G'][z]['uv'][:,1]],1)) for z in('visage','dos')]);T=np.concatenate([r0['G']['visage']['i'],r0['G']['dos']['i']+o])
    for v in VISAGES: assert np.array_equal(E[v]['G']['visage']['i'],r0['G']['visage']['i']) and np.array_equal(E[v]['G']['dos']['i'],r0['G']['dos']['i']),v
    c=pe['p'][T].mean(1);rr=np.hypot(c[:,0],c[:,2]+.5);T=T[~((c[:,1]<-9)&(rr>8.6-.1*(-9-c[:,1])+1.6*sm(2,6,c[:,2])))];x=np.abs(pe['p'][:,0]);y=pe['p'][:,1];z=pe['p'][:,2];imp=1+1.4*np.clip(1.6-np.minimum(np.hypot(x-3,y-3.5),np.hypot(np.maximum(x-1.5,0),y+3.6))/4,0,1)*(z>4)
    Lp=allege(pe['p'],T,np.concatenate([pe['no']*imp[:,None],uvp*2]+[e*.8 for e in pe['m']],1),[.5]*3+[.6]*2+[.35]*15,[R['peau'],R['peau1'],R['peau2']],[1,0,0]);_,soude=np.unique(pe['p'].round(3),axis=0,return_inverse=True);soude=soude.ravel()
    ar=np.sort(np.concatenate([soude[T[:,[0,1]]],soude[T[:,[1,2]]],soude[T[:,[2,0]]]]),1);u,n_=np.unique(ar,axis=0,return_counts=True);b_=np.unique(u[n_==1]);bord=np.isin(soude,b_)&(y<-8);gard=np.unique(T)
    # ---- bouche : idem ; yeux et coque : des grilles
    B={v:bouche(E[v]['G'],dans) for v in VISAGES};bm={k:np.mean([B[v][0][k] for v in VISAGES],0) for k in('p','no','uv','ao','m','mn')};bm['no']=nm(bm['no']);Lb=allege(bm['p'],B['p1'][1],np.concatenate([bm['no'],bm['uv']*4]+[e for e in bm['m']],1),[.12]*3+[.5]*2+[.1]*15,[R['bouche']],[0])[0]
    s_=trimesh.creation.uv_sphere(count=[6,8]);uvc,Lc=grille(R);vide=np.zeros((0,3),int)
    def globe(ce,ray):
        V_=[];Li=[];o=0
        for an,se in((9,16),(4,10),(3,7)):
            a=np.linspace(0,1.75,an+1)[1:];ph=np.arange(se)/se*2*np.pi;v=[[0,0,1]]+[[np.sin(t)*np.cos(f),np.sin(t)*np.sin(f),np.cos(t)] for t in a for f in ph];f=[[0,1+j,1+(j+1)%se] for j in range(se)]
            for i in range(an-1):
                for j in range(se): A_,B_=1+i*se+j,1+i*se+(j+1)%se;f+=[[A_,A_+se,B_],[B_,A_+se,B_+se]]
            V_.append(np.array(v));Li.append(np.array(f)+o);o+=len(v)
        v=np.concatenate(V_);t=np.arccos(np.clip(v[:,2],-1,1));s=np.clip((.50-t)/.34,0,1);q=v*(1+.075*s*s*(3-2*s))[:,None];no=nm(v+np.c_[v[:,:2]*(.9*np.sin(np.clip(t/.5,0,1)*np.pi))[:,None],np.zeros(len(v))]);return q*ray*.985+ce,no,Li
    F_={}
    for v in VISAGES:
        e=E[v];sp=V[v];co=sp['corps'];ech=TAILLE[sp['sexe']];C0=e['yx'].mean(0);OX,OY=OEIL[co]
        place=lambda p,C0=C0,OX=OX,OY=OY,ech=ech:np.stack([OX+(p[...,2]-C0[2])*ech,OY+(p[...,1]-C0[1])*ech,-p[...,0]*ech],-1)
        q=peau(e);cou=Cou(co);pb=place(q['p']);bo_=np.where(bord&np.isin(np.arange(len(pb)),gard))[0];pb2,w=cou.coucher(pb,q['p'][:,1],q['p'][:,2],bo_);nn=normales(pb2,T,soude);n0=tourne(q['no']);no=nm(n0*(1-sm(0,.3,w))[:,None]+nn*sm(0,.3,w)[:,None])
        bo=B[v][0];cav=s_.vertices*[3.4,3.0,4.0]+[0,-4.2,4.9]
        pol,dirs,cen=repere(TM_,bord_cheveux(e['K']));cq=champ_coque(e['K'],q['p'],T,pol,dirs,cen,0 if sp['coupe'] in('couronne','chignon') else 25,(45,110) if sp['coupe']=='couronne' else (10,32));N=cq['N'];from scipy.ndimage import map_coordinates as mc
        k=np.linalg.norm(uvc*2-1,axis=1);
        lis=lambda g:mc(g,[uvc[:,1]*N-.5,uvc[:,0]*N-.5],order=1,mode='nearest');rc=lis(np.where(cq['Rc']>0,cq['Rc'],np.nan_to_num(cq['Rp'])-.5));der=k>.99;D=dirs(uvc);rp=lis(cq['Rp']);rc=np.where(lis(cq['dens'])>.9,np.maximum(rc,rp+.28),rc)-1.1*sm(.3,.1,lis(cq['dens']));rc=np.where(der,np.minimum(rc,np.maximum(rp-.45,3.)),np.maximum(rc,3.));pc=cen+D*rc[:,None]
        g=np.cross(pc[Lc[0][:,1]]-pc[Lc[0][:,0]],pc[Lc[0][:,2]]-pc[Lc[0][:,0]]);assert np.median((g*D[Lc[0][:,0]]).sum(1))>0,'coque à l’envers';nc=np.zeros_like(pc);[np.add.at(nc,Lc[0][:,j],g) for j in range(3)];nc=nm(nc);nc=nm(nc+D*.25)
        yx=[globe(np.array(a[:3]),a[3]) for a in e['MA']['yeux']];P_=np.concatenate([q['p'],bo['p'],cav,pc]+[a[0] for a in yx]);Pb=np.concatenate([pb2,place(bo['p']),place(cav),place(pc)]+[place(a[0]) for a in yx]);No=np.concatenate([no]+[tourne(a) for a in(bo['no'],nm(-s_.vertices),nc)]+[tourne(a[1]) for a in yx])
        F_[v]=dict(P=P_,Pb=Pb,No=No,ao=np.concatenate([q['ao'],bo['ao'],np.full(len(cav),.03),lis(cq['dens'])]+[np.ones(len(a[0])) for a in yx]),w=w,cou=cou,cq=cq,pol=pol,cen=cen,dirs=dirs,place=place,ech=ech,yx=yx,nv=len(q['p']))
    # ---- la topologie commune, dans l'ordre d'usage, les sommets qui bougent d'abord
    nq=len(pe['p']);nb=len(bm['p']);ncv=len(s_.vertices);nco=len(uvc);ng=len(F_['p1']['yx'][0][0]);of=np.cumsum([0,nq,nb,ncv,nco,ng]);yL=F_['p1']['yx'][0][2]
    LL=[np.concatenate([Lp[k]]+([Lb+of[1]] if k==0 else [])+([s_.faces[:,::-1]+of[2]] if k<2 else [])+[Lc[k]+of[3]]+[yL[k]+of[4]+j*ng for j in(0,1)]) for k in range(3)];tot=of[5]+ng
    part=np.concatenate([np.full(n,p) for n,p in((nq,0),(nb,1),(ncv,1),(nco,3),(2*ng,2))]);uv=np.concatenate([uvp,bm['uv'],np.tile(dans('gencive',np.array([.5,.5])),(ncv,1)),dans('coque',uvc),np.tile(dans('blanc',np.array([.5,.5])),(2*ng,1))]);z_=np.zeros((5,tot-nq-nb,3));mo=np.concatenate([pe['m'],bm['m'],z_],1);mn=np.concatenate([pe['mn'],bm['mn'],z_],1)
    pr_=np.full(tot,1<<30);U=np.concatenate([l.ravel() for l in LL]);np.minimum.at(pr_,U,np.arange(len(U)));bouge=np.abs(mo).max((0,2))>.002;cle=np.where(pr_<1<<30,pr_+np.where(bouge,0,1<<28),1<<30);od=np.argsort(cle,kind='stable')[:(pr_<1<<30).sum()];inv=np.full(tot,-1);inv[od]=np.arange(len(od));LL=[inv[l] for l in LL];part,uv=part[od],uv[od];mo,mn=mo[:,od],mn[:,od];nm_=int(bouge[od].sum());n=len(od)
    F=Fichier();F.met('part',part,'u1');F.met('uv',np.round(np.clip(uv,0,1)*65535),'u2')
    for k_,l in enumerate(LL): F.met(f'i{k_}',l.ravel(),'i2',True)
    P=np.stack([F_[v]['Pb'][od] for v in VISAGES],1)
    if os.environ.get('VOIR'): np.savez(os.environ['VOIR'],P=P,part=part,od=od,**{f'i{k}':l for k,l in enumerate(LL)},w=np.stack([F_[v]['w'] for v in VISAGES],1),bas=[F_[v]['cou'].bas for v in VISAGES],c=np.array([F_[v]['cou'].c for v in VISAGES]))
    ds=P.reshape(-1,3);lo,hi=ds.min(0),ds.max(0);qP=np.round((P-lo)/(hi-lo)*65535).astype(int);ref=np.round(qP.mean(1)).astype(int);F.met('pos',ref,'u2');dq=qP-ref[:,None];assert np.abs(dq).max()<32768;F.met('dpos',dq,'i2')
    aux=[];om=[];nor=[]
    for j,v in enumerate(VISAGES):
        f=F_[v];pb=f['Pb'][od];cou=f['cou'];OY=OEIL[V[v]['corps']][1];sel=(cou.pos[:,1]>cou.bas-.03)&(np.abs(cou.pos[:,2])<.2);cp,bi,bw=cou.pos[sel],cou.bi[sel],cou.bw[sel];wt=np.stack([np.where(bi==OS['tete'],bw,0).sum(1),np.where(bi==OS['cou'],bw,0).sum(1)],1);d,i=cKDTree(cp).query(pb,k=8);w=1/(d+.004)**2;w/=w.sum(1,keepdims=True);wv=np.einsum('ij,ijk->ik',w,wt[i]);h=sm(OY-.126,OY-.076,pb[:,1])[:,None];wv=np.where(part[:,None]>0,np.array([[1.,0]]),wv*(1-h)+np.array([[1.,0]])*h)
        q=f['P'][od];mince=sm(6.9,8.2,np.abs(q[:,0]))*sm(5.8,4.5,q[:,1])*sm(-4.6,-2.5,q[:,1])*(part==0);aux.append(np.round(np.c_[f['ao'][od],wv,mince]*255))
        # l'ombre propre se calcule sur la tête posée, dans le repère du visage de base
        r_=(pb-pb.mean(0))/f['ech'];an=np.stack([-r_[:,2],r_[:,1],r_[:,0]],1);nb_=f['No'][od];k=cache_soleil(an,np.stack([-nb_[:,2],nb_[:,1],nb_[:,0]],1),part,LL[0]);om.append(np.round(np.c_[tourne(k[:,1:]),k[:,0]]/12*127));nor.append(oct8(nb_))
    F.met('nor',np.stack(nor,1),'i1');F.met('ombre',np.stack(om,1),'i1');F.met('aux',np.stack(aux,1),'u1')
    # ---- brins : mêmes places, même ordre d'apparition pour tous ; une place de barbe sans barbe porte une mèche courte
    rng=np.random.default_rng(6);nc,nba,nbs,nci=R['cheveux'],R['barbe'],R['sourcils'],R['cils'];kp,kb=R['pts'],R['ptsb'];nB=nba+nbs+nci;qc=.02+.98*np.arange(nc)/nc;qb=np.concatenate([.22+.78*np.arange(nba)/nba,.22+.38*np.arange(nbs)/nbs,np.linspace(.3,.6,nci)[rng.permutation(nci)]]);F.met('cq',np.round(qc*65535),'u2');F.met('bq',np.round(qb*65535),'u2')
    ci0=reech(E['p1']['K']['cil'],kb);cd0=np.stack([reech(e_,kb) for e_ in E['p1']['K']['cd']]);ch=np.sort(rng.permutation(len(ci0))[:nci]);ci0,cd0=ci0[ch],cd0[:,ch];vis_=np.nonzero(part==0)[0];vis_=vis_[vis_<nm_];pp=E['p1']['G']['visage']['p'];_,ir=cKDTree(pp).query(ci0[:,0],k=6)
    X=[];oc_=[];al=[];gg=[];mm=[];visages=[]
    for v in VISAGES:
        f=F_[v];K=E[v]['K'];sp=V[v];C,occ=K['C'],K['occ'];so=occ[:,3:].mean(1);cq=f['cq'];N=cq['N'];uv_,_=f['pol'](reech(C,9));px=np.clip((uv_*N).astype(int),0,N-1);dq_=cq['dens'][px[...,1],px[...,0]];so=np.maximum(so,np.maximum(.02,.8*sm(5,2,cq['bo_'][px[...,1],px[...,0]][:,-3:].min(1))))**3*(1+14*sm(.75,.25,dq_.min(1)));od_=np.argsort(-rng.random(len(C))**(1/so),kind='stable')
        rj=np.random.default_rng(3).random(1100)[K['Cj']];r1=.72*rj+.28*np.random.default_rng(5).random(len(C));barbu=sp['ras']<.9 and sp['barbe']>0;a=od_[:nc];s2=od_[nc:nc+nba];tr=cKDTree(f['P'][od][vis_])
        re=lambda L:rentre(L,f,SAILLIE[sp['coupe']],MAT.get(sp['coupe'],1.)<1);ba=reech(K['B'][:nba],kb) if barbu else re(reech(C[s2],kb));su=reech(K['So'][:nbs],kb);cil=ci0+(E[v]['G']['visage']['p'][ir]-pp[ir]).mean(1)[:,None];L=np.concatenate([re(reech(C[a],kp)).reshape(-1,3),ba.reshape(-1,3),su.reshape(-1,3),cil.reshape(-1,3)])
        ml=lambda p:np.repeat(vis_[tr.query(p[:,0])[1]],kb);X.append(np.round(f['place'](L)*16383));oc_.append(np.round(np.clip(np.concatenate([reech(occ[a][...,None],kp).ravel(),(np.tile(np.linspace(.35,1,kb),nba) if barbu else reech(occ[s2][...,None],kb).ravel()),np.ones(kb*(nbs+nci))]),0,1)*15));al.append(np.round(np.concatenate([r1[a],rng.random(nba) if barbu else r1[s2],rng.random(nbs+nci)])*255));gg.append(np.concatenate([np.full(nba,1 if barbu else 0),np.full(nbs,2),np.full(nci,3)]))
        mm.append(np.concatenate([ml(ba) if barbu else np.full(nba*kb,65535),ml(su),nm_+np.arange(nci*kb)]))
        cen=f['place'](np.array([0,3.,-1.]));ce=f['place'](E[v]['yx']);g=lambda c_,a_,b_:[[round(x*a_,5) for x in c_],[round(x*b_,5) for x in c_]]
        med=lin(np.median((np.asarray(Image.open(v+'/page/peau_c.png').convert('RGB'),float)/255)[700:1300,420:1628].reshape(-1,3),0))
        visages.append(dict(nom=v,corps=sp['corps'],centre=cen.round(5).tolist(),yeux=[ce[:,0].mean(),ce[:,1].mean(),abs(ce[:,2]).mean(),np.mean([y[3] for y in E[v]['MA']['yeux']])*f['ech']*.985],nez=nez(f['place'](E[v]['G']['visage']['p']),E[v]['G']['visage']['i']),taille=f['ech']/.01,med=med.tolist(),chev=g(sp['chev'],.27,1.73),barbe=g(sp['poil'],.30,1.70),larg=[.0009,.00042]))
    # peau : gain qui ramène le visage aux mains du corps, au rapport du joueur
    mh=lin(np.median((np.asarray(Image.open('h1/page/peau_c.png').convert('RGB'),float)/255)[700:1300,420:1628].reshape(-1,3),0));hm=lambda b:lin(np.array(MAIN[b])/255)
    for q in visages: q['peau']=(RAPPORT*(hm(q['corps'])/hm('h1'))*(mh/np.array(q.pop('med')))).round(4).tolist()
    F.met('bx',np.stack(X,1),'i2');F.met('bo',np.stack(oc_,1),'u1');F.met('ba',np.stack(al,1),'u1');F.met('bg',np.stack(gg,1),'u1');F.met('bm',np.stack(mm,1),'u2')
    mt=np.concatenate([tourne(mo[:,:nm_])*.01,tourne(cd0.reshape(5,-1,3))*.01],1);ech=float(np.abs(mt).max()/32767);mnn=np.concatenate([tourne(mn[:,:nm_]),np.zeros((5,nci*kb,3))],1);n5=np.clip(np.round(mnn*15)+16,1,31).astype(int);F.met('morphe',np.round(mt/ech).transpose(1,0,2).reshape(mt.shape[1],-1),'i2');F.met('morphn',(n5[...,0]|n5[...,1]<<5|n5[...,2]<<10).T,'u2')
    ent=json.loads(json.dumps(dict(v=2,p0=lo.round(6).tolist(),ps=((hi-lo)/65535).tolist(),bouge=nm_,ech=ech,pts=[kp,kb],atlas={k_:[zone[k_][0]/A,zone[k_][1]/H,zone[k_][2]/A,zone[k_][3]/H] for k_ in('coque','iris','blanc')},visages=visages),default=float));brut,txt=F.ecrit(f'{sortie}/{VERSION}-gens-tete.txt',ent);ca={}
    for v in VISAGES:
        e=E[v];o_=os.getcwd();os.chdir(v);cC,cN,_=matiere_coque(e['K'],F_[v]['cq'],F_[v]['pol'],R);cC[...,1]=np.maximum(cC[...,1],.6*sm(.97,.75,cC[...,3]))*MAT.get(V[v]['coupe'],1.);cN[...,2]*=LUIT.get(V[v]['coupe'],1.);c4,n4=cartes(e['K'],e['G'],R,zone,cC,cN,H,A,list(V[v]['iris']));os.chdir(o_)
        for k_,a,cle_ in(('c',c4,'carte'),('n',n4,'carten')): ca[v+k_]=ktx(f'{sortie}/{VERSION}-{v}-tete-{k_}.ktx2',reduit(a,R[cle_]/1024),k_=='c',R['bloc' if k_=='c' else 'blocn'])
    print(json.dumps(dict(sommets=n,bougent=nm_,points=nc*kp+nB*kb,triangles=[len(l) for l in LL],brut=brut,texte=txt,cartes_texte=sum(c['texte'] for c in ca.values()),cartes_gpu=sum(c['gpu'] for c in ca.values()))))
if __name__=='__main__':
    R=dict(REGLAGES)
    for s in sys.argv[2:]: k,v=s.split('=');assert k in R,k;R[k]=int(v)
    main(sys.argv[1],R)
