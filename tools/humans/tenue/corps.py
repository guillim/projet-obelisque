"""Corps de repos d'un joueur, squelette et matrices de pose (T1123)."""
import json, numpy as np
PAR=dict(pelvis=None,spine_01='pelvis',spine_02='spine_01',spine_03='spine_02',neck_01='spine_03',head='neck_01')
for s in('l','r'):
    PAR.update({f'clavicle_{s}':'spine_03',f'upperarm_{s}':f'clavicle_{s}',f'lowerarm_{s}':f'upperarm_{s}',f'hand_{s}':f'lowerarm_{s}',f'thigh_{s}':'pelvis',f'calf_{s}':f'thigh_{s}',f'foot_{s}':f'calf_{s}',f'ball_{s}':f'foot_{s}'})
class Corps:
    def __init__(s,f):
        d=json.load(open(f)); s.d=d; s.os=d['os']; s.i={n:k for k,n in enumerate(s.os)}
        s.J=np.array(d['joints']); s.pos=np.array(d['pos']).reshape(-1,3); s.idx=np.array(d['idx']).reshape(-1,3); s.uv=np.array(d['uv']).reshape(-1,2)
        s.nrm=np.array(d['nrm']).reshape(-1,3)
        s.bi=np.array(d['bi']).reshape(-1,4).astype(int); s.bw=np.array(d['bw']).reshape(-1,4); n=len(s.pos)
        s.W=np.zeros((n,len(s.os)))
        for k in range(4): np.add.at(s.W,(np.arange(n),s.bi[:,k]),s.bw[:,k])
        s.poses={k:np.array(v).reshape(len(v),len(s.os),3,4) for k,v in d['poses'].items()}
    def joints(s,A): return np.einsum('bij,bj->bi',A[...,:3],s.J)+A[...,3]
