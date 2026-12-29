# adds the bed plants and the lawn to assets/leaves.js. Run from the repo folder, after plants.mjs, with ambientCG Grass005 (1K JPG) in work/acg/Grass005
src=open('tools/trees/atlas.py').read(); exec(src[:src.index('L={}')])
P=[(88,(1,1.04,.85)),(88,(1,1.04,.85)),(96,(1,1,.9)),(88,(.86,1.12,.62))]; q=[]
for i,(t,ti) in enumerate(P):
    a=np.asarray(Image.open(S+f'ph/card_plants_{i}.png').convert('RGBA')).astype(float).copy(); m=a[...,3]>128; r=a[...,:3]*np.array(ti); a[...,:3]=(r*t/lum(r,m)).clip(0,255); print(m.mean(),lum(a,m)); q.append(a)
A=np.vstack([np.hstack(q[:2]),np.hstack(q[2:])]); im,u=pack(A[...,:3],A[...,3]/255,1024,80); im.save(S+'ph/atlas_plants.png'); print(len(u)//1024)
def web(f,px,q):
    o=io.BytesIO(); Image.open(f).convert('RGB').resize((px,px),Image.LANCZOS).save(o,'WEBP',quality=q,method=6); return 'data:image/webp;base64,'+base64.b64encode(o.getvalue()).decode()
d=web(S+'acg/Grass005/Grass005_1K-JPG_Color.jpg',1024,72); n=web(S+'acg/Grass005/Grass005_1K-JPG_NormalGL.jpg',512,80); print(len(d)//1024,len(n)//1024)
f='assets/leaves.js'; s=open(f).read(); e=s.rindex(';\n'); L=json.loads(s[len('window.LEAVES='):e]); L.update(plants=u,lawn=d,lawnN=n); open(f,'w').write('window.LEAVES='+json.dumps(L)+s[e:])
