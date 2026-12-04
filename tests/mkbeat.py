import numpy as np, json, sys
from scipy.signal import butter, lfilter
sr=48000; rng=np.random.default_rng(int(sys.argv[1]) if len(sys.argv)>1 else 1)
def bp(x,lo,hi,o=2):
    b,a=butter(o,[lo/(sr/2),min(hi,sr/2*0.98)/(sr/2)],'band'); return lfilter(b,a,x)
def hp(x,f,o=2): b,a=butter(o,f/(sr/2),'high'); return lfilter(b,a,x)
def lp(x,f,o=2): b,a=butter(o,f/(sr/2),'low'); return lfilter(b,a,x)
P=dict(kf=rng.uniform(55,95),kb=rng.uniform(600,1400),sc=rng.uniform(1600,3200),hc=rng.uniform(5500,9000),rc=rng.uniform(1800,3000))
def env(n,dec,att=0.001):
    t=np.arange(n)/sr; return np.minimum(1,t/att)*np.exp(-t/dec)
def kick(v):
    n=int(sr*0.15); t=np.arange(n)/sr; f=P['kf']*v(0.8,1.2)*(1+2*np.exp(-t*60)); ph=2*np.pi*np.cumsum(f)/sr
    body=np.sin(ph)*env(n,v(0.04,0.08)); burst=lp(rng.standard_normal(n),P['kb']*v(0.8,1.2))*env(n,0.006)*v(1.5,3)
    return body+burst
def snare(v):
    n=int(sr*0.15); c=P['sc']*v(0.85,1.15); return bp(rng.standard_normal(n),c*0.6,c*1.6)*env(n,v(0.03,0.06))*2.5+np.sin(2*np.pi*v(180,240)*np.arange(n)/sr)*env(n,0.02)*0.3
def hat(v):
    n=int(sr*0.08); return hp(rng.standard_normal(n),P['hc']*v(0.85,1.15),4)*env(n,v(0.015,0.035))*2.5
def ohat(v):
    n=int(sr*0.3); return hp(rng.standard_normal(n),P['hc']*0.85*v(0.85,1.15),4)*env(n,v(0.12,0.2),0.004)*1.8
def rim(v):
    n=int(sr*0.06); t=np.arange(n)/sr; c=P['rc']*v(0.9,1.1); return np.sin(2*np.pi*c*t)*env(n,v(0.006,0.012))*2+bp(rng.standard_normal(n),c*0.8,c*1.3)*env(n,0.004)
GEN=[kick,snare,hat,ohat,rim]
def var(a,b): return rng.uniform(a,b)
def make(classes,count,gap=(0.12,0.35),lead=0.6):
    out=[np.zeros(int(sr*lead))]; lab=[]; t=lead
    for i in range(count):
        c=classes[i] if i<len(classes) else rng.integers(0,len(GEN))
        s=GEN[c](var)*10**(rng.uniform(-10,0)/20)*0.25
        lab.append([round(t,5),int(c)]); out.append(s); t+=len(s)/sr
        g=int(sr*rng.uniform(*gap)); out.append(np.zeros(g)); t+=g/sr
    x=np.concatenate(out)+rng.standard_normal(sum(len(o) for o in out))*10**(-62/20)
    ir=rng.standard_normal(int(sr*0.15))*np.exp(-np.arange(int(sr*0.15))/(sr*0.03))*0.05; ir[0]=1
    x=np.convolve(x,ir)[:len(x)]
    return x.astype(np.float32),lab
train_cls=[c for c in range(5) for _ in range(10)]
xt,lt=make(train_cls,len(train_cls),gap=(0.35,0.5))
xs,ls=make([],250)
xt.tofile('bb_train.f32'); xs.tofile('bb_test.f32'); json.dump({'train':lt,'test':ls},open('bb_lab.json','w'))
print('ok',len(xt)/sr,len(xs)/sr)
