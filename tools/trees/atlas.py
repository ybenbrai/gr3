import numpy as np, base64, io, json
from PIL import Image, ImageFilter
import colorsys
S='work/'  # run from the repo folder, after trees.mjs
def lum(a,m): return (a[...,:3][m]@np.array([.3,.59,.11])).mean()
def pack(rgb,al,px,q):
    f=rgb*al[...,None]; w=al.copy(); out=rgb*(al[...,None]>.5); have=al>.5
    A=f*(have[...,None]); W=have.astype(float)
    for s in (2,4,8,16,32,64):   # leaf colour runs on past the edge, so small mip levels get no dark rim
        def bl(v):
            v=np.pad(v,((s+1,s),(s+1,s))).cumsum(0).cumsum(1); n=2*s+1; return v[n:,n:]-v[:-n,n:]-v[n:,:-n]+v[:-n,:-n]
        b=np.stack([bl(A[...,c]) for c in range(3)],-1); bw=bl(W)
        k=(~have)&(bw>.5); out[k]=b[k]/bw[k][:,None]; have|=k
    im=Image.fromarray(np.dstack([out.clip(0,255),al*255]).astype('uint8'),'RGBA').resize((px,px),Image.LANCZOS); o=io.BytesIO(); im.save(o,'WEBP',quality=q,alpha_quality=80,exact=True,method=6); return im,'data:image/webp;base64,'+base64.b64encode(o.getvalue()).decode()
L={}
target={'leafA':(88,(1.0,1.06,.8)),'leafB':(88,(1.0,1.05,.82)),'box':(80,(.92,1.06,.78))}
for k,(t,tint) in target.items():
    ims=[]
    for i in range(6): a=np.asarray(Image.open(S+f'ph/card_{k}_{i}.png').convert('RGBA')).astype(float); ims.append((-(a[...,3]>128).mean(),i,a))
    ims.sort(key=lambda q:q[:2]); q=[a for *_,a in ims[:4]]; A=np.vstack([np.hstack(q[:2]),np.hstack(q[2:])]); m=A[...,3]>128
    rgb=A[...,:3]*np.array(tint); rgb*=t/lum(rgb,m); print(k,'cover',[round(-c,2) for c,*_ in ims],'lum',lum(A,m))
    im,L[k]=pack(rgb.clip(0,255),A[...,3]/255,1024,80); im.save(S+f'ph/atlas_{k}.png'); print(len(L[k])//1024,'KB')
# hedge: one closed layer of twigs that repeats
rng=np.random.default_rng(3); H=np.zeros((1024,1024,3))+np.array([14,24,9]); a=Image.open(S+'ph/atlas_box.png')
for i in range(420):
    j=rng.integers(4); z=rng.uniform(.28,.42); c=a.crop((j%2*512,j//2*512,j%2*512+512,j//2*512+512)).resize((int(512*z),)*2).rotate(rng.uniform(0,360)); c=np.asarray(c).astype(float); n=c.shape[0]; x,y=rng.integers(0,1024,2); X=(np.arange(n)+x)%1024; Y=(np.arange(n)+y)%1024; al=(c[...,3:]/255); al=(al>.5)*1.; d=.45+.55*i/420
    H[np.ix_(Y,X)]=H[np.ix_(Y,X)]*(1-al)+c[...,:3]*d*al
im=Image.fromarray(H.clip(0,255).astype('uint8')).resize((512,512),Image.LANCZOS); im.save(S+'ph/atlas_hedge.png'); o=io.BytesIO(); im.save(o,'WEBP',quality=80); L['hedge']='data:image/webp;base64,'+base64.b64encode(o.getvalue()).decode(); print('hedge',len(L['hedge'])//1024)
open('assets/leaves.js','w').write('window.LEAVES='+json.dumps(L)+';\n') # then run twigs.py: the trees use its pictures, and grow in src/grow.js
