"""Download Poly Haven models (CC0) as 1k glTF to work/ph/src: python3 tools/polyhaven.py shrub_01 fern_02 ..."""
import json,sys,os,urllib.request
from concurrent.futures import ThreadPoolExecutor as T
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=120).read()
def one(a):
    d=json.loads(get('https://api.polyhaven.com/files/'+a))['gltf']['1k']['gltf']; b='work/ph/src/'+a; os.makedirs(b,exist_ok=True)
    root=os.path.realpath(b)
    for n,u in [(a+'.gltf',d['url'])]+[(k,v['url']) for k,v in d['include'].items()]:
        p=os.path.realpath(os.path.join(b,n)); assert p.startswith(root)
        os.makedirs(os.path.dirname(p),exist_ok=True)
        if not os.path.exists(p): open(p,'wb').write(get(u))
    return a
with T(6) as t:
    for r in t.map(one,sys.argv[1:]): print(r,end=' ',flush=True)
