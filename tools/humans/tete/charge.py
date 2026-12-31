"""Lit le visage de base ICT-FaceKit (MIT) : formes et topologie rangées dans formes.npz et topo.npz, dans le dossier courant.
Le chemin du dépôt ICT-FaceKit est donné par la variable d'environnement ICT."""
import numpy as np,os,glob
from multiprocessing import Pool
B=os.path.join(os.environ['ICT'],'FaceXModel','') if 'ICT' in os.environ else ''
def v(f):
    return np.array([l.split()[1:4] for l in open(f) if l.startswith('v ')],dtype=np.float32)
if __name__=='__main__':
    fs=sorted(glob.glob(B+'*.obj'));n=[os.path.basename(f)[:-4] for f in fs]
    with Pool(8) as p: a=p.map(v,fs)
    base=a[n.index('generic_neutral_mesh')]
    d={k:x-base for k,x in zip(n,a) if k!='generic_neutral_mesh'}
    np.savez('formes.npz',base=base,**d)
    vt=[];F=[];FT=[];M=[];m=-1;noms=[]
    for l in open(B+'generic_neutral_mesh.obj'):
        if l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('usemtl'): noms.append(l.split()[1]);m=len(noms)-1
        elif l.startswith('f '):
            q=[t.split('/') for t in l.split()[1:]];a_=[int(t[0])-1 for t in q];b=[int(t[1])-1 for t in q]
            for k in range(1,len(q)-1): F.append([a_[0],a_[k],a_[k+1]]);FT.append([b[0],b[k],b[k+1]]);M.append(m)
    np.savez('topo.npz',F=np.array(F),FT=np.array(FT),M=np.array(M),vt=np.array(vt,dtype=np.float32),noms=np.array(noms))
    print(base.min(0),base.max(0),len(F),len(vt),noms,np.array(vt).min(0),np.array(vt).max(0))
