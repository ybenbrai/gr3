"""Download the models of tools/models2.mjs to work/free/src: python3 -I tools/free.py [name ...]
Amazon Berkeley Objects (CC BY 4.0) and Sketchfab models under CC BY 4.0, which the Objaverse data set offers as files."""
import csv,gzip,io,json,os,sys,urllib.request
ABO=dict(task='B06WVPB4TM',sofa='B07B4M6CN1',binb='B07YPV6SNV',clock='B07B8TGC99',pic1='B073P19TDR',pic2='B073P1H7KQ',pic3='B073P5FLXM',pic4='B07HSM7RHS',pic5='B075HXJ6P4',pic6='B075YNHLD5')
OBJ=dict(toilet='7ea7b60be1a0412b87d330148229b932',mouse='836aa5c61155474fba05ec15a8a29410',bike='692d4d1536f647acb6c7f652a99ecca7',tap='d265074377ae48f0bbe1b97e206ec80f')
A='https://amazon-berkeley-objects.s3.amazonaws.com/3dmodels/'; O='https://huggingface.co/datasets/allenai/objaverse/resolve/main/'; D='work/free/src/'
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=300).read()
os.makedirs(D,exist_ok=True); want=[n for n in (sys.argv[1:] or [*ABO,*OBJ]) if not os.path.exists(D+n+'.glb')]
if any(n in ABO for n in want): P={r['3dmodel_id']:r['path'] for r in csv.DictReader(io.StringIO(gzip.decompress(get(A+'metadata/3dmodels.csv.gz')).decode()))}
if any(n in OBJ for n in want): Q=json.loads(gzip.decompress(get(O+'object-paths.json.gz')))
for n in want: open(D+n+'.glb','wb').write(get(A+'original/'+P[ABO[n]] if n in ABO else O+Q[OBJ[n]])); print(n,flush=True)
