import json,base64,numpy as np
o=json.load(open('/tmp/hi.json'));r=[]
for s in o:
    x=np.array(s.pop('x'));x=np.concatenate([x[:,5:]],1) if False else x
    base=np.median(np.sort(x,axis=1)[:,:60],axis=1,keepdims=True);y=x/base-1
    hi=np.percentile(y,99.5);s['peak']=round(float(hi*100),1);m=y.mean(0);f=np.linspace(*s['f'],160);k=int(np.argmax(m));print(s['name'],s['ly'],'peak%',s['peak'],'at',round(float(f[k]),3),'min',round(float(y.min()),3))
    s['w']=base64.b64encode((np.clip((y+0.02)/(hi+0.02),0,1)*255).astype('uint8').tobytes()).decode();r.append(s)
st=json.load(open('/tmp/stars.json'));json.dump({'hi':r,'stars':[[a,b] for a,b,_ in st]},open('/home/user/space/src/seti.json','w'),separators=(',',':'))
import os;print(os.path.getsize('/home/user/space/src/seti.json'))
