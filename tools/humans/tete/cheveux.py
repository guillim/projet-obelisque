"""Cheveux, barbe, sourcils et cils : une courbe par brin, guides poussés sur le crâne puis brins mêlés à leurs guides (meches.npz)."""
from ident import *
import trimesh,json,base64
from scipy.spatial import cKDTree
HER=bool(MOI.get('heros'));COUPE=MOI.get('coupe','heros');rng=np.random.default_rng(11 if HER else 200+MOI['graine']);K=np.load('cuit.npz');N=K['N'];EX=np.load('ex.npy');nm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
sel=(M<2)&(F.max(1)<11248);FF=F[sel];FFT=FT[sel];MM=M[sel]
tri=P[FF];ar=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)
def seme(n,poids=None):
    w=ar if poids is None else ar*poids;f=rng.choice(len(FF),n,p=w/w.sum());r=rng.random((n,2));r[r.sum(1)>1]=1-r[r.sum(1)>1];b=np.c_[1-r.sum(1),r]
    return np.einsum('ij,ijk->ik',b,P[FF[f]]),nm(np.einsum('ij,ijk->ik',b,N[FF[f]])),np.einsum('ij,ijk->ik',b,VT[FFT[f]]),MM[f],FF[f],b
sp,sn,*_=seme(260000);KD=cKDTree(sp)
# nuque d'une femme aux cheveux tirés : plus haute, en pointe au milieu
NUQ=(lambda x:0*x) if HER or MOI['sexe']=='h' else (lambda x:1.5+1.3*np.clip(np.abs(x)/4,0,1)**1.5)
def pousse(p,h):
    d,i=KD.query(p,workers=-1);s=((p-sp[i])*sn[i]).sum(-1);k=np.maximum(h-s,0);k=np.where(np.linalg.norm(p-sp[i],axis=-1)>2.5,0,k);return p+sn[i]*k[...,None],sn[i]
def lit(nom,uv):
    m=K[nom];S=m.shape[0];return m[np.clip(((1-uv[:,1])*S).astype(int),0,S-1),np.clip((uv[:,0]*S).astype(int),0,S-1)]
def racines(nom,n,dens=lambda p,uv:1.):
    o=[];
    while sum(len(a[0]) for a in o)<n:
        p,q,uv,m,f,b=seme(60000)
        if nom=='chev':
            back=np.maximum(sm(-5.4+NUQ(p[:,0]),-3.6+NUQ(p[:,0]),p[:,1])*sm(4.6,2.6,p[:,2]),sm(6,8,p[:,1]))
            if COUPE=='couronne': back=back*(1-sm(8.2,9.8,p[:,1]+.5*np.sin(p[:,2]*1.1)))
            d=np.where(m==0,lit('chev',uv),back)
        else: d=np.where(m==0,lit(nom,uv),0)
        k=rng.random(len(p))<np.maximum(d,0)**1.3*dens(p,uv);o.append((p[k],q[k],f[k],b[k]))
    return [np.concatenate([a[i] for a in o])[:n] for i in range(4)]
# --- chevelure : guides simulés
def champ(p):
    x,y,zz=p.T;cote=np.tanh((x-2.6-.5*np.sin(zz*1.7))/1.0);av=sm(-3,5,zz);haut=sm(7.5,11,y)
    dessus=np.stack([cote*(.95-.25*av),np.zeros_like(x),.05+.85*av-.9*(1-av)],-1)
    cote_=np.stack([np.zeros_like(x),-np.ones_like(x),-.75+0*x],-1);arr=np.stack([x*.02,-np.ones_like(x),-.2*np.ones_like(x)],-1)
    c2=np.where((zz<-4)[:,None],arr,cote_);base=dessus*haut[:,None]+c2*(1-haut[:,None])
    fr=(sm(1.5,5.5,zz)*sm(4.5,7,y)*sm(-6.2,-3.4,x))[:,None];g=(x<2.6)[:,None]
    mg=np.stack([-np.ones_like(x),-.10-.55*sm(-1,-5,x),.16+0*x],-1);md=np.stack([.75+0*x,-.15+0*x,-.75+0*x],-1)
    return nm(base*(1-fr)+np.where(g,mg,md)*fr)
def longueur(p):
    x,y,zz=p.T;h=sm(6.,11,y);l=2.4+4.9*h;fr=sm(2.5,6,zz)*sm(5,8,y);l=np.where(x>2.6,l*.62,l+fr*(3.6+.45*np.clip(x+2,-2,4)));l*=np.where((y<1),.62,1);return l
NP=11
def guides(p,n):
    G_=len(p);dirc=champ(p);L=longueur(p)*rng.uniform(.62,1.15,G_);h=sm(6,11,p[:,1]);fr=sm(2.5,6,p[:,2])*sm(5,8,p[:,1]);lift=(.22+.72*h+.75*fr)*rng.uniform(.75,1.2,G_)
    e=rng.normal(size=(G_,3))*.20;d=nm(n*lift[:,None]+dirc*.75+e);out=[p];q=p.copy();couche=(.15+1.15*h*rng.random(G_)+.22*(1-h)*rng.random(G_)+fr*(.35+.7*rng.random(G_)))
    ns=(NP-1)*3;ph=rng.random(G_)*6.28;am=rng.uniform(.0,.16,G_)
    for k in range(ns):
        t=(k+1)/ns;fl=champ(q)
        d=nm(d+fl*.20+np.array([0,-1,0])*((.10+.17*t)*(1-.55*fr))[:,None]+np.stack([np.sin(ph+t*7),0*ph,np.cos(ph+t*7)],-1)*am[:,None]*.6)
        q=q+d*(L/ns)[:,None];q,nn=pousse(q,couche*np.minimum(1,t*4)+.03)
        dist,ii=KD.query(q);ht=((q-sp[ii])*nn).sum(-1);tr_=ht>couche*1.25+.15;d[tr_]=nm(d[tr_]-nn[tr_]*.27);v=(d*nn).sum(-1);r=(dist<1.4)&(v<0);d[r]=nm(d[r]-nn[r]*v[r][:,None]*.9)
        if k%3==2: out.append(q)
    return np.stack(out,1)
if HER or COUPE in ('court','frange','brosse','couronne','carre','chignon'):
    if not HER: from coupes import *;champ,longueur,guides=coupe(COUPE,globals())
    gp,gn,_,_=racines('chev',1100);GP=guides(gp,gn)
    def tresse(n):
        p,q,f,b=racines('chev',n);d,i=cKDTree(gp).query(p,k=3);w=1/(d+.15)**2;cote=np.sign(p[:,:1]-2.3);w=w*np.where(np.sign(gp[i][:,:,0]-2.3)==cote,1,.02);w/=w.sum(1,keepdims=True)
        rel=GP-GP[:,:1];pa=p[:,None]+np.einsum('ij,ijkl->ikl',w,rel[i]);j=i[np.arange(n),w.argmax(1)];t=np.linspace(0,1,NP)[None,:,None]
        c=(rng.uniform(.5,1.,(n,1,1))*t**.7);cible=GP[j]+(p-gp[j])[:,None]*(1-.84*t);pa=pa*(1-c)+cible*c
        fou=rng.random((n,1,1))<.09;ph=rng.random((n,1,3))*6.28;fr=rng.uniform(3,8,(n,1,3));pa=pa+np.sin(ph+fr*t)*t*(.05+.28*fou)*rng.random((n,1,1))-np.sin(ph)*0
        co=rng.uniform(.72,1.,(n,1));T_=np.linspace(0,1,NP)[None]*co*(NP-1);i0=np.minimum(T_.astype(int),NP-2);fq=(T_-i0)[...,None];r=np.arange(n)[:,None];pa=pa[r,i0]*(1-fq)+pa[r,i0+1]*fq
        s=pa.shape;pp,_=pousse(pa[:,1:].reshape(-1,3),.11);pa=np.concatenate([p[:,None]-q[:,None]*.05,pp.reshape(n,NP-1,3)],1);return pa,j,f,b
    C,Cj,_,_=tresse(int(26000))
    if COUPE=='chignon': C,Cj=chignon(C,Cj,globals())
else:
    from coupes import boucles
    C,Cj=boucles(COUPE,globals())
# occlusion des mèches : densité au-dessus (vers l'extérieur)
dv=cKDTree(C[::4].reshape(-1,3));q=C.reshape(-1,3);_,nn=pousse(q,-9);u=nm(nn+np.array([0,.5,.3]));cnt=sum(dv.query_ball_point(q+u*e,.32,return_length=True,workers=-1) for e in (.35,.75));occ=np.exp(-cnt/42.).reshape(C.shape[:2])
# --- poils couchés (barbe, sourcils)
def poils(p,n,d,L,NP,couche,plie,bruit):
    m=len(p);d=nm(d+rng.normal(size=(m,3))*bruit);o=[p-n*.04];q=p.copy()
    for k in range(NP-1):
        q=q+d*(L/(NP-1))[:,None];q,nn=pousse(q,couche*(k+1)/(NP-1));d=nm(d+plie-nn*0);o.append(q)
    return np.stack(o,1)
dens=lambda p,uv:1.
BA=HER or (MOI['ras']<.9 and MOI['barbe']>0)   # sinon la barbe est rasée : seule son ombre est peinte (cuit.py)
if not BA: K=dict(K,barbe=K['sourc'])
bp,bn,bf,bb=racines('barbe',10500 if BA else 600);x,y,zz=bp.T
mous=(y>-3.0)&(np.abs(x)<3.3)&(zz>8);
lv=np.load('cuit.npz')['lev'];
tang=lambda d,n:nm(d-n*(d*n).sum(-1,keepdims=True))
d=np.stack([x*.03,-np.ones_like(x),np.full_like(x,.10)],-1);dm=np.stack([np.sign(x)*(.35+.28*np.abs(x)),-.85+0*x,0*x],-1);d[mous]=dm[mous];d=tang(d,bn)+bn*(np.where(mous,.45,.62))[:,None]
bas=sm(-4,-8,y);L=np.where(mous,.62,.52+.62*bas)*rng.uniform(.55,1.25,len(x));L*=np.clip(1.15-.5*sm(1,4.5,y),.45,1)*(1 if HER else 1-MOI['ras'] if BA else .02)
b_=nm(rng.normal(size=(500,3))) ;gi=cKDTree(bp[:900]).query(bp)[1];tw=(rng.normal(size=(900,3))*.24)[gi]
B=poils(bp,bn,d+tw,L,5,.10,np.array([0,-.10,0]),.20)
for k in range(1,5): B[:,k]+= (B[gi,k]-B[:,k]+ (bp-bp[gi])*.7)*(.30*k/4)*rng.random((len(bp),1))
so_p,so_n,so_f,so_b=racines('sourc',1500);x=so_p[:,0];a=np.abs(x);sg=np.sign(x);e=sm(1.2,2.6,a);d=np.stack([sg*(.35+.75*e),1.0-1.18*e+0*x,0*x],-1);y0=np.array([np.median(so_p[np.abs(a-v)<.5,1]) for v in a]);d[:,1]+=-(so_p[:,1]-y0)*1.4
d=tang(d,so_n)+so_n*.22;So=poils(so_p,so_n,d,rng.uniform(.4,.85,len(x))*(1-.25*sm(3.8,5.2,a))*(1 if HER else .55+.45*MOI['sourcils']),5,.06,np.array([0,-.05,0]),.13)
# --- cils : bord des paupières
vis=set();E_=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);fa=np.tile((F.max(1)<9409),3);so=np.tile((F.min(1)<14062)&(F.max(1)>=13294),3)
key=E_[:,0]*100000+E_[:,1];com=np.intersect1d(key[fa],key[so]);bd=np.unique(np.r_[com//100000,com%100000]);print('bord',len(bd),P[bd].min(0),P[bd].max(0))
eR=json.load(open('maille.json'))['yeux'];cil=[];cd=[]
for c in eR:
    c=np.array(c[:3]);v=bd[np.sign(P[bd,0])==np.sign(c[0])]
    ei=com[np.isin(com//100000,v)];ea,eb=ei//100000,ei%100000
    out=P[ea];mid=(P[v,1].min()+P[v,1].max())/2
    lo=P[v][:,0].min();hi=P[v][:,0].max()
    ob=EX[0][ea][:,1]<-.12;blink=np.abs(EX[0][:,1])
    for haut,n in ((True,150),(False,85)):
        k=np.where(((EX[0][ea][:,1]+EX[0][eb][:,1])<-.25)==haut)[0]
        if len(k)<2: print('cils ?',haut,len(k));continue
        ll=np.linalg.norm(P[ea[k]]-P[eb[k]],axis=1);kk=rng.choice(k,n,p=ll/ll.sum());t=rng.random((n,1));a_=P[ea[kk]]*(1-t)+P[eb[kk]]*t;dl=EX[:,ea[kk]]*(1-t)+EX[:,eb[kk]]*t
        s=(a_[:,0]-c[0]);sg=np.sign(c[0]);ext=s*sg/1.5;keep=ext>-.88;a_=a_[keep];dl=dl[:,keep];s=s[keep];ext=ext[keep];n=len(a_)
        L=(.62+.22*ext if haut else .34+.1*ext)*rng.uniform(.7,1.1,n)*(1.18 if MOI.get('sexe')=='f' else 1);d0=nm(np.stack([s*.35+rng.normal(size=n)*.12,(-.62 if haut else -.55)+0*s+rng.normal(size=n)*.05,1.+0*s],-1));q=a_.copy();q[:,2]+=(.13 if haut else .10);q[:,1]-=(.05 if haut else 0);ps=[q];cu=np.array([0,.52 if haut else .0,0])
        for i in range(4): q=q+d0*(L/4)[:,None];d0=nm(d0+cu);ps.append(q)
        ps=np.stack(ps,1);D_=np.repeat(dl[:,:,None],5,2)
        if haut:
            R=ps-ps[:,:1];tb=-.95*np.ones(n);co,si=np.cos(tb)[:,None],np.sin(tb)[:,None];ry=R[...,1]*co+R[...,2]*si;rz=R[...,2]*co-R[...,1]*si;D_[0]+=np.stack([0*ry,ry-R[...,1],rz-R[...,2]],-1)
        cil.append(ps);cd.append(D_)
cil=np.concatenate(cil);cd=np.concatenate(cd,1)
np.savez("meches.npz",C=C,occ=occ,Cj=Cj,B=B,bf=bf,bb=bb,So=So,sf=so_f,sb=so_b,cil=cil,cd=cd)
