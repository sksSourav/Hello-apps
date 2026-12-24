import sys,io,json,base64,time,urllib.request
import numpy as np,h5py,hdf5plugin,pyarrow.parquet as pq
from concurrent.futures import ThreadPoolExecutor
B='https://huggingface.co/datasets/phanerozoic/breakthrough-listen-gbt-waterhole/resolve/main/'
class H(io.RawIOBase):
    def __init__(s,u):
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'Range':'bytes=0-0'}),timeout=60);s.u=u;s.n=int(r.headers['Content-Range'].split('/')[1]);s.p=0;s.c={}
    def readable(s):return True
    def seekable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def get(s,a,b):
        for k in range(3):
            try:return urllib.request.urlopen(urllib.request.Request(s.u,headers={'Range':f'bytes={a}-{b-1}'}),timeout=60).read()
            except Exception as e:err=e;time.sleep(1)
        raise err
    def readinto(s,b):
        n=min(len(b),s.n-s.p)
        if n<=0:return 0
        if n>262144: d=s.get(s.p,s.p+n)
        else:
            i=s.p//262144
            if i not in s.c:s.c[i]=s.get(i*262144,min(s.n,(i+1)*262144))
            d=s.c[i][s.p%262144:s.p%262144+n];n=len(d)
        b[:n]=d;s.p+=n;return n
rows={}
for r in pq.read_table('/tmp/index.parquet').to_pylist():
    if r['line']=='hi':rows.setdefault(r['star'],r)
def one(a):
    star,name=a;r=rows[star];t=time.time()
    with h5py.File(H(B+r['path']),'r') as f:
        d=f['data'];at=dict(d.attrs);f1,fo=float(at['fch1']),float(at['foff']);i0,i1=sorted(int((x-f1)/fo) for x in (1419.8,1421.0))
        if star==sys.argv[1]:print(d.shape,d.chunks,H(B+r['path']).n,{k:str(v)[:40] for k,v in at.items()},flush=True)
        n=160;w=(i1-i0)//n;x=d[:,0,i0:i0+w*n].reshape(d.shape[0],n,w);x=np.median(x,axis=2)
        lohi=(f1+fo*i0,f1+fo*(i0+w*n))
        if fo<0:x=x[:,::-1];lohi=lohi[::-1]
        print(name,lohi,x.shape,float(x.min()),float(x.max()),round(time.time()-t,1),flush=True)
        return dict(name=name,id=star,ra=round(r['ra'],2),dec=round(r['dec'],2),ly=round(r['distance_pc']*3.26156,1),mjd=float(at.get('tstart',0)),f=[round(v,4) for v in lohi],x=x.tolist())
S=[('GJ411','Lalande 21185'),('GJ447','Ross 128'),('GJ273',"Luyten's Star"),('GJ905','Ross 248'),('HIP71253','HN Librae'),('Hip53721','47 Ursae Majoris'),('HIP96901','16 Cygni B'),('HIP3821','Eta Cassiopeiae'),('GJ768','Altair'),('HIP69673','Arcturus'),('HIP37826','Pollux'),('GJ1002','GJ 1002')]
if len(sys.argv)>2:S=S[:1]
with ThreadPoolExecutor(4) as e:out=list(e.map(one,S))
json.dump(out,open('/tmp/hi.json','w'))
json.dump([[round(r['ra'],1),round(r['dec'],1),k] for k,r in rows.items()],open('/tmp/stars.json','w'))
