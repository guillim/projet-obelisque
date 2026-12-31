"""Allège et range la tenue d'un corps dans un fichier du paquet : <sortie>/t1-<m>-tenue.txt (deflate brut, base64), lu par personnages/tenue-heros.ts."""
import sys,json,zlib,base64,subprocess,os,numpy as np, voir
from corps import Corps
CLIENT=os.environ.get('CLIENT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../client')); NT=dict(h=int(os.environ.get('TH',2500)),b=int(os.environ.get('TB',1500)))
SH=dict(h=['N','A','B','RA','RB','U'],b=['N','A','B','RA','RB','S'])
def allege(X,NN,t,cible):
    """X, NN : jeux de plis [k][n,3]"""
    d=[(X[k]-X[0]) for k in(1,3,5)]; at=np.concatenate([NN[0],NN[1],NN[3],NN[5]]+d,1); w=[0.10]*3+[0.06]*3+[0.06]*3+[0.04]*3+[0.6]*9
    f=os.path.abspath('_a.json'); g=os.path.abspath('_b.json'); json.dump(dict(pos=X[0].ravel().round(5).tolist(),idx=t.ravel().tolist(),attr=at.ravel().round(4).tolist(),poids=w,cible=cible),open(f,'w'))
    subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'alleger.mjs'),f,g],cwd=CLIENT,check=True); r=json.load(open(g)); print('triangles',len(t),'->',len(r['idx'])//3,'err',round(r['err'],4)); return np.array(r['idx']).reshape(-1,3)
def creuser(X,NN,AO,t,k=1.7,it=60):
    """plis lisibles de loin : normales écartées de celles de la même surface lissée, creux assombris et arêtes éclaircies (ombre peinte)"""
    from coupe import voisins
    A=voisins(len(X[0]),t); D=np.asarray(A.sum(1)).ravel()[:,None]
    for j in range(len(X)):
        xs=X[j].copy()
        for _ in range(it): xs=0.5*xs+0.5*(A@xs)/D
        ns=NN[j].copy()
        for _ in range(it): ns=0.5*ns+0.5*(A@ns)/D
        ns/=np.linalg.norm(ns,axis=1,keepdims=True); h=((X[j]-xs)*ns).sum(1)
        for _ in range(2): h=0.5*h+0.5*(A@h)/D[:,0]
        q=ns+k*(NN[j]-ns); q/=np.linalg.norm(q,axis=1,keepdims=True); NN[j]=q; AO[j]=np.clip(AO[j]*(0.86+np.clip(h/0.005,-1,1)*np.where(h<0,0.42,0.14)),0.05,1)
def livrer(m,out,cote=None):
    z=np.load(f'{m}-cuit.npz'); c=Corps(f'poses/{m}.json'); V=[];Ts=[];Ws=[];Pa=[];o=0;im=[]
    for p,vt,w in(('h','t','W'),('b','tp','Wp')):
        X=[z[f'{p}_{n}_x'] for n in SH[p]]; NN=[z[f'{p}_{n}_n'] for n in SH[p]]; AO=[z[f'{p}_{n}_a'] for n in SH[p]]; t=z[vt]
        g=np.cross(X[0][t[:,1]]-X[0][t[:,0]],X[0][t[:,2]]-X[0][t[:,0]]); 
        if np.median((g*NN[0][t[:,0]]).sum(1))<0: t=t[:,::-1]
        creuser(X,NN,AO,z[vt],2.2 if p=='h' else 1.2)
        t2=allege(X,NN,t,NT[p]); u,t2=np.unique(t2,return_inverse=True); t2=t2.reshape(-1,3)
        V.append(np.stack([np.concatenate([X[k][u],NN[k][u],AO[k][u][:,None]],1) for k in range(6)])); Ts.append(t2+o); Ws.append(z[w][u]); Pa.append(np.full(len(u),0 if p=='h' else 1)); o+=len(u)
    V=np.concatenate(V,1); T=np.concatenate(Ts); W=np.concatenate(Ws); Pa=np.concatenate(Pa); n=V.shape[1]
    # ordre des sommets : celui de leur premier usage (le cache du processeur graphique et la compression y gagnent)
    pr=np.full(n,1<<30); np.minimum.at(pr,T.ravel(),np.arange(T.size)); od=np.argsort(pr); inv=np.empty(n,int); inv[od]=np.arange(n); V=V[:,od]; W=W[od]; Pa=Pa[od]; T=inv[T]
    b=V[0,:,:3]; p0=b.min(0); ps=(b.max(0)-p0)/65535; q0=np.round((b-p0)/ps).astype('<u2'); base=p0+q0*ps
    D=V[1:,:,:3]-base[None]; ds=np.abs(D).max((1,2))/127; qd=np.round(D/ds[:,None,None]).astype('i1'); qn=np.round(V[...,3:6]*127).astype('i1'); qa=np.round(np.clip(V[...,6],0,1)*255).astype('u1')
    o4=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,o4,1); w4/=w4.sum(1,keepdims=True); qw=np.round(w4*255).astype(int); qw[:,0]+=255-qw.sum(1); 
    M=np.stack([z['M_'+k] for k in('N','A','B','RA','RB','U','S')]); ex={k:np.stack([M[j][...,:3] for j in range(7)]) for k in('R',)}
    os_=[c.i[k] for k in('pelvis','spine_03','upperarm_l','lowerarm_l','upperarm_r','lowerarm_r','thigh_l','calf_l','thigh_r','calf_r')]
    tete=dict(sommets=n,indices=int(T.size),jeux=6,p0=p0.tolist(),ps=ps.tolist(),ds=ds.tolist(),exemples=np.round(M[:,os_,:,:3],4).reshape(7,-1).tolist())
    h=json.dumps(tete,separators=(',',':')).encode(); h+=b' '*(-(len(h)+4)%4)
    col=lambda a:a.reshape(-1,a.shape[-1]).T.tobytes()   # composante par composante : se compresse mieux
    dt=np.diff(T.ravel().astype(int),prepend=0).astype('<i2')
    brut=len(h).to_bytes(4,'little')+h+q0.T.astype('<u2').tobytes()+dt.tobytes()+b''.join(col(qd[k]) for k in range(5))+b''.join(col(qn[k]) for k in range(6))+qa.tobytes()+o4.astype('u1').T.tobytes()+qw.astype('u1').T.tobytes()+Pa.astype('u1').tobytes()
    k=zlib.compressobj(9,zlib.DEFLATED,-15); z2=k.compress(brut)+k.flush(); s=f'{len(brut)}:'+base64.b64encode(z2).decode(); f=f'{out}/t1-{m}-tenue.txt'; open(f,'w').write(s); print(f,n,'sommets',T.size//3,'triangles',len(brut),'octets ->',len(s))
    import sim
    for k,nom in((0,'N'),(1,'A'),(3,'RA')):
        x=V[k,:,:3]; Mo=z['M_'+nom]; P=sim.Tissu.peau(W,Mo,x); N=sim.Tissu.peau(W,Mo,V[k,:,3:6],True); N/=np.linalg.norm(N,axis=1,keepdims=True); co=np.where(Pa[:,None]==0,np.array([[.75,.72,.67]]),np.array([[.25,.28,.34]]))*V[k,:,6:7]; B=sim.Tissu.peau(c.W,Mo,c.pos-0.012*c.nrm)
        im+= [voir.image([(B,c.idx,(.6,.45,.35),None),(P,T,co,N)],0.0,H=760,W=430)]
    voir.cote(*im).save(f'{m}-allege.jpg'); return len(brut)
if __name__=='__main__':
    t=livrer(sys.argv[1],sys.argv[2]); print('taille',t)
