"""Cartes du palier léger, en KTX2 ASTC : peau nue d'une teinte (couleur et relief, 2048 devant, 1024 derrière) et calque du joueur
(poils à ras, rousseurs, grains de beauté : racine du rapport entre sa peau et la peau nue, 1024 devant, 512 derrière).
Usage : python cartes.py <nom> <plein> <nu> <sortie>"""
import sys,os
import numpy as np
from PIL import Image
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../tex'))
Image.MAX_IMAGE_PIXELS=None
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4).astype(np.float32)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
ouvre=lambda f:np.asarray(Image.open(f).convert('RGB'),np.float32)/255
def reduit(a,k): h,l=a.shape[:2];return a if k==1 else a.reshape(h//k,k,l//k,k,-1).mean((1,3))
def lit(chemin,bloc,coul,niveau):
    """un niveau d'une carte KTX2 déjà faite -> (h, l, 3) entre 0 et 1, première ligne en haut"""
    import struct,astc_encoder as astc,pack
    b=open(chemin,'rb').read();L,H=(x>>niveau for x in struct.unpack_from('<II',b,20));o,n=struct.unpack_from('<QQ',b,80+24*niveau)
    im=astc.ASTCImage(astc.ASTCType.U8,L,H,1);astc.ASTCContext(astc.ASTCConfig(astc.ASTCProfile.LDR_SRGB if coul else astc.ASTCProfile.LDR,bloc,bloc,1,60.)).decompress(b[o:o+n],im,pack.SW);return np.frombuffer(im.data,np.uint8).reshape(H,L,4)[::-1,:,:3]/255.
def ktx(chemin,a,coul,bloc):
    """a (h, l, 3), linéaire -> KTX2 ASTC avec ses niveaux, jusqu'à 4 px ; première ligne en bas, comme la lit WebGL"""
    import astc_encoder as astc,pack
    cx=astc.ASTCContext(astc.ASTCConfig(astc.ASTCProfile.LDR_SRGB if coul else astc.ASTCProfile.LDR,bloc,bloc,1,98.));L,H=a.shape[1],a.shape[0];niv=[];a=a[::-1]
    while True:
        q=np.dstack([np.clip(np.rint((srgb(a) if coul else a)*255),0,255),np.full(a.shape[:2],255.)]).astype(np.uint8);niv.append(cx.compress(astc.ASTCImage(astc.ASTCType.U8,q.shape[1],q.shape[0],1,q.tobytes()),pack.SW))
        if min(a.shape[:2])<=4: break
        a=reduit(a,2)
    pack.ktx2(chemin,pack.VK_ASTC[bloc],bloc,L,H,niv);print(os.path.basename(chemin),L,H,os.path.getsize(chemin)//1024,'Ko',flush=True)
if __name__=='__main__':
    nom,plein,nu,out=sys.argv[1:5]
    for m in(0,1):
        p,n=lin(ouvre(f'{plein}/{nom}-c{m}.jpg')),lin(ouvre(f'{nu}/{nom}-c{m}.jpg'));ktx(f'{out}/{nom}-teinte{m}.ktx2',reduit(n,2),True,6);ktx(f'{out}/{nom}-relief{m}.ktx2',reduit(ouvre(f'{nu}/{nom}-n{m}.png'),2),False,6)
        k=4;ktx(f'{out}/{nom}-calque{m}.ktx2',np.sqrt(np.clip(reduit(p,k)/np.maximum(reduit(n,k),1e-4),0,1)),False,8);del p,n
    ktx(f'{out}/iris-{nom}.ktx2',lin(ouvre(f'{plein}/iris-{nom}.jpg')),True,6);ktx(f'{out}/blanc.ktx2',lin(ouvre(f'{plein}/blanc.jpg')),True,6);ktx(f'{out}/maille.ktx2',ouvre(f'{plein}/maille.png'),False,6)
