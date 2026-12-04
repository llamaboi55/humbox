import numpy as np, soundfile as sf, json, importlib.util, sys
sys.argv=['x','5']; spec=importlib.util.spec_from_file_location('mb','mkbeat.py'); mb=importlib.util.module_from_spec(spec)
src=open('mkbeat.py').read().split('train_cls=')[0]; exec(src, mb.__dict__)
sr=48000; rng=np.random.default_rng(3)
def at_peak(x,db): return x/np.max(np.abs(x))*10**(db/20)
T=52; out=np.zeros(sr*T); lab=[]
def put(x,t): i=int(t*sr); out[i:i+len(x)]+=x[:max(0,len(out)-i)]
voc=np.fromfile('vocadito_14.f32',dtype=np.float32)
v=voc[int(sr*0.5):int(sr*8.5)]; v=v/np.sqrt(np.mean(v[np.abs(v)>0.01]**2))*10**(-42/20); put(v,4.0)       # quiet singing ~ -42 dB RMS
for name,gen,t0,pk in [('kick',mb.kick,14,-28),('snare',mb.snare,21,-30),('hat',mb.hat,28,-32)]:
    for k in range(8): put(at_peak(gen(mb.var),pk+rng.uniform(-3,2)),t0+k*0.7)
# live section: 24 hits kick/snare/hat pattern + humming
order=[0,2,1,2]*6; t=35.0
for c in order:
    g=[mb.kick,mb.snare,mb.hat][c]; pk=[-28,-30,-32][c]; put(at_peak(g(mb.var),pk+rng.uniform(-3,2)),t); lab.append([round(t,3),c]); t+=0.33
v2=voc[int(sr*1):int(sr*7)]; v2=v2/np.sqrt(np.mean(v2[np.abs(v2)>0.01]**2))*10**(-42/20); put(v2,44.5)
out+=rng.standard_normal(len(out))*10**(-56/20)       # room noise -56 dB
sf.write('wizmic.wav',np.clip(out,-1,1),sr,subtype='PCM_16'); json.dump(lab,open('wizlab.json','w')); print('ok')
