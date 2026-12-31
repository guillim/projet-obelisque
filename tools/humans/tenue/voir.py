"""Rendu simple (z-buffer numba) pour juger les plis hors du jeu."""
import numpy as np, numba as nb
from PIL import Image
@nb.njit(cache=True)
def raster(p,t,c,H,W,zb,im):
    for i in range(len(t)):
        a,b,d=p[t[i,0]],p[t[i,1]],p[t[i,2]]; x0=max(0,int(min(a[0],b[0],d[0]))); x1=min(W-1,int(max(a[0],b[0],d[0]))+1); y0=max(0,int(min(a[1],b[1],d[1]))); y1=min(H-1,int(max(a[1],b[1],d[1]))+1)
        ar=(b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1])
        if abs(ar)<1e-9: continue
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                u=((b[0]-x)*(d[1]-y)-(d[0]-x)*(b[1]-y))/ar; v=((d[0]-x)*(a[1]-y)-(a[0]-x)*(d[1]-y))/ar; w=1-u-v
                if u<0 or v<0 or w<0: continue
                z=u*a[2]+v*b[2]+w*d[2]
                if z<zb[y,x]:
                    zb[y,x]=z
                    for k in range(3): im[y,x,k]=u*c[t[i,0],k]+v*c[t[i,1],k]+w*c[t[i,2],k]
def normales(x,t):
    n=np.cross(x[t[:,1]]-x[t[:,0]],x[t[:,2]]-x[t[:,0]]); N=np.zeros_like(x)
    for k in range(3): np.add.at(N,t[:,k],n)
    return N/np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True))
def image(objs,yaw=0,H=900,W=620,y0=-0.05,y1=1.85,sol=(-0.5,0.6,-0.55)):
    """yaw 0 : vu de dos (caméra derrière, à −x). objs : (x, t, couleur, normales ou None)"""
    c,s=np.cos(yaw),np.sin(yaw); e=H/(y1-y0); zb=np.full((H,W),1e9); im=np.full((H,W,3),0.32); L=np.array(sol); L=L/np.linalg.norm(L)
    for x,t,col,N in objs:
        if N is None: N=normales(x,t)
        X=x[:,0]*c+x[:,2]*s; Z=-x[:,0]*s+x[:,2]*c; p=np.c_[W/2+Z*e,(y1-x[:,1])*e,X]
        nx=N[:,0]*c+N[:,2]*s; nz=-N[:,0]*s+N[:,2]*c; n=np.c_[nx,N[:,1],nz]; f=np.sign(-n[:,0:1]); lum=np.maximum(0,n@L)*0.8+0.22+0.12*n[:,1]; raster(p,t,np.clip(np.array(col)*lum[:,None],0,1),H,W,zb,im)
    return Image.fromarray((np.clip(im,0,1)**(1/2.2)*255).astype(np.uint8))
def cote(*ims):
    W=sum(i.width for i in ims); o=Image.new('RGB',(W,max(i.height for i in ims))); x=0
    for i in ims: o.paste(i,(x,0)); x+=i.width
    return o
