"""Soundtrack for the ticket.krd film. Fully synthesised: 120 bpm, D Kurd (phrygian), daf + tembur + club kit, SFX on picture cues."""
import numpy as np, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR=48000; DUR=24.0; N=int(SR*DUR); rng=np.random.default_rng(21)
bus={k:np.zeros((N+SR*4,2)) for k in('drum','mus','sfx','rev')}
T=lambda d:np.arange(int(d*SR))/SR
def filt(x,kind,f,o=2): return sosfilt(butter(o,np.array(f)/(SR/2),kind,output='sos'),x)
def put(b,beat,x,g=1,pan=0,rev=0,raw=False):
    # the picture holds for 4 beats at beat 16 (cursor browsing the row): groove bar 12-16 repeats there, everything later shifts
    if not raw:
        if b!='sfx' and 12<=beat<16: put(b,beat+4,x,g,pan,rev,True)
        if beat>=16-1e-6: beat+=4
    i=int(round(beat*.5*SR)); 
    if i<0: x=x[-i:]; i=0
    a=(pan+1)*np.pi/4; st=np.stack([x*np.cos(a),x*np.sin(a)],1)*g*1.414; n=min(len(x),len(bus[b])-i); bus[b][i:i+n]+=st[:n]
    if rev: bus['rev'][i:i+n]+=st[:n]*rev
noise=lambda d:rng.standard_normal(int(d*SR))
ph=lambda f:2*np.pi*np.cumsum(f)/SR
def kick():
    t=T(.42); return np.tanh(1.8*np.sin(ph(46+150*np.exp(-t*38)))*np.exp(-t*7.5))+filt(noise(.42),'high',3000)*np.exp(-t*300)*.25
def clap():
    t=T(.3); e=sum(np.exp(-np.maximum(t-d,0)*(60 if d<.03 else 16))*(t>=d) for d in(0,.011,.022,.033)); return filt(noise(.3),'band',[900,5200])*e*.35
def hat(o=False):
    d=.22 if o else .05; t=T(d); return filt(noise(d),'high',7500)*np.exp(-t*(16 if o else 90))*.35
def daf(kind):  # dum: deep skin + rings; tek: rim slap; ka: soft
    if kind=='d': t=T(.55); x=np.sin(ph(78+34*np.exp(-t*24)))*np.exp(-t*8)+.35*np.sin(ph(172+0*t))*np.exp(-t*15); r=.10
    elif kind=='t': t=T(.28); x=.5*np.sin(ph(410+90*np.exp(-t*60)))*np.exp(-t*30)+filt(noise(.28),'band',[1800,6000])*np.exp(-t*55)*.55; r=.16
    else: t=T(.18); x=filt(noise(.18),'band',[900,3800])*np.exp(-t*50)*.4; r=.1
    j=filt(noise(len(t)/SR),'band',[5200,11000])[:len(t)]*np.exp(-t*13)*(.6+.4*np.sin(2*np.pi*31*t))*r
    return x[:len(t)]+j
def pluck(f,d=.7,br=.5):  # Karplus-Strong tembur, two detuned courses
    out=np.zeros(int(d*SR))
    for det in(1,1.004):
        p=SR/(f*det); n=int(p); b=filt(rng.uniform(-1,1,n+8),'low',2500+6000*br)[:n]; y=np.zeros(len(out)); y[:n]=b
        for i in range(n,len(y),n-1 if n>1 else 1):
            m=min(n-1,len(y)-i); y[i:i+m]=.4965*(y[i-n:i-n+m]+y[i-n+1:i-n+1+m])
        out+=y
    t=T(d)[:len(out)]; return filt(out,'high',120)*np.minimum(1,(d-t)*30)*.5
def bass(f,d):
    t=T(d); s=2*((f*t)%1)-1; q=np.sin(2*np.pi*f*t); return (filt(s,'low',420)*.5+q*.8)*np.minimum(1,t*200)*np.minimum(1,(d-t)*60)*np.exp(-t*1.5)
def whoosh(d,lo=300,hi=6000,peak=.6,g=1):
    n=int(d*SR); p=np.linspace(0,1,n); x=noise(d)[:n]; a=filt(x,'band',[lo,lo*3]); b=filt(x,'band',[hi*.4,hi]); e=np.where(p<peak,(p/peak)**2.2,((1-p)/(1-peak))**1.6); return (a*(1-e)*1.2+b*e)*e*g
def pop(f): t=T(.12); return np.sin(ph(f*(1+1.1*np.exp(-t*60))))*np.exp(-t*38)
def boom(): t=T(1.4); return np.tanh(1.6*np.sin(ph(36+90*np.exp(-t*14)))*np.exp(-t*3))+filt(noise(1.4),'low',900)*np.exp(-t*9)*.35
def paper(d,rate=26): t=T(d); return filt(noise(d),'band',[1500,8500])*(np.abs(np.sin(np.pi*rate*t+3*np.sin(9*t)))**3)*np.exp(-t*5/d)
def bell(f): t=T(1.3); return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*7))*np.exp(-t*4.5)
def stab(fs,d=.35,cut=2600):
    t=T(d); x=sum(2*((f*k*t+rng.random())%1)-1 for f in fs for k in(1,1.006)); return filt(x,'low',cut)*np.exp(-t*7)*np.minimum(1,t*400)/len(fs)*.5
m=lambda n:440*2**((n-69)/12)
D=62; K=kick(); CL=clap(); Dm,Tk,Ka=daf('d'),daf('t'),daf('k')
# ---------- drums ----------
for b,g in((0,1),(1,1),(2,1.05)): put('drum',b,K,g); put('drum',b,Dm,.8,rev=.2); put('drum',b,CL,.7,rev=.2)
for i,b in enumerate(np.arange(3,3.99,.25)): put('drum',b,Tk,.5+.12*i,pan=(-1)**i*.3,rev=.15)
full=lambda b:(4<=b<19) or (24<=b<31) 
for b in np.arange(4,36,1.0):
    if full(b) or 32<=b<35: put('drum',b,K,.95)
    if full(b) and b%2==1: put('drum',b,CL,.85,rev=.12)
    if full(b) or 32<=b<35: put('drum',b+.5,hat(True),.5,pan=.2)
pat=[(0,'d'),(.75,'k'),(1,'t'),(1.5,'d'),(1.75,'k'),(2,'k'),(2.5,'d'),(3,'t'),(3.5,'t'),(3.75,'k')]
for bar in np.arange(4,36,4):
    for o,k in pat:
        b=bar+o
        if b>=34.9 or 19<=b<20 or 31<=b<32: continue
        put('drum',b,{'d':Dm,'t':Tk,'k':Ka}[k],{'d':.62,'t':.6,'k':.5}[k]*(.75 if 20<=b<24 else 1),pan={'d':0,'t':-.25,'k':.3}[k],rev=.12)
for b in np.arange(4,35,.25):
    if full(b) and b%1!=.5: put('drum',b,hat(),.32*(1 if b%.5 else .6),pan=-.15)
for i,b in enumerate(np.concatenate([np.arange(22,23,.5),np.arange(23,23.5,.25),np.arange(23.5,24,.125)])): put('drum',b,Tk,.3+.05*i,pan=(-1)**i*.3,rev=.1)
for i,b in enumerate(np.concatenate([np.arange(33.5,34.5,.25),np.arange(34.5,35.2,.125)])): put('drum',b,Tk,.32+.05*i,pan=(-1)**i*.35,rev=.1)
# ---------- bass + tembur riff + stabs ----------
root={4:0,8:-4,12:0,16:-2,20:0,24:0,28:-4,32:-2}
for bar,r in root.items():
    for o,d,n in((.5,.4,0),(1.5,.4,0),(2.25,.2,12),(2.5,.4,0),(3.5,.4,1 if r==0 else 0)):
        b=bar+o
        if full(b) or 32<=b<34.9: put('mus',b,bass(m(D-24+r+n),d*.5),.62)
riff=[(0,0),(.5,1),(.75,0),(1,3),(1.5,1),(2,0),(2.5,-2),(2.75,0),(3,1),(3.25,3),(3.5,1),(3.75,0)]
riff2=[(0,7),(.5,8),(.75,7),(1,5),(1.5,3),(2,5),(2.5,3),(2.75,1),(3,3),(3.25,1),(3.5,0),(3.75,1)]
for j,bar in enumerate(range(4,36,4)):
    for o,n in(riff if j%2==0 else riff2):
        b=bar+o
        if b>=34.9 or 19<=b<20 or 31<=b<32: continue
        q=20<=b<24; put('mus',b,pluck(m(D+n),.55),.62 if not q else .5,pan=.12,rev=.22)
        if b>=24: put('mus',b,pluck(m(D+12+n),.4,.9),.26,pan=-.3,rev=.25)
for b,ns in((0,(0,7,12)),(1,(1,8,13)),(2,(0,7,12)),(5,(0,3,7)),(7,(1,5,8)),(9,(0,3,7)),(10,(1,5,8)),(11,(3,7,10)),(24,(0,3,7)),(30,(1,5,8))): put('mus',b,stab([m(D+n) for n in ns]),.75,rev=.3)
for i,n in enumerate((0,1,3,5,7,8,10,12)): put('mus',3+i*.125,pluck(m(D+n),.4,.9),.5,rev=.2)
for k,(b,ns) in enumerate(((36,(-24,-12,-5,0,4,7,12)),)):   # Kurd resolves to a bright major chord on the logo
    for i,n in enumerate(ns): put('mus',b+i*.03,pluck(m(D+n),4.2,.8),.55,pan=(i-3)*.15,rev=.45)
    put('mus',b,stab([m(D+n) for n in(-12,-5,0,4,7)],2.4,3200),.8,rev=.5); put('mus',b,bass(m(D-24),1.7),.8)
for b,n in((36.95,7),(37.17,12),(37.4,16)): put('mus',b,pluck(m(D+n),2.4,1),.5,rev=.5)
for i,(b,n) in enumerate(((38.5,12),(39,16),(39.5,14),(40,12),(40.75,7),(41.5,12))): put('mus',b,pluck(m(D+n),2.4,.7),.42-.03*i,pan=(-1)**i*.25,rev=.55)
pt=T(4.6); put('mus',36.2,filt(sum(np.sin(2*np.pi*m(D+n)*pt*(1+dd)) for n in(-12,-5,0,4) for dd in(-.0015,.0015)),'low',1800)*np.sin(np.pi*np.minimum(1,pt/4.6))**.7*.05,1,rev=.5)
for b,k in((36,Dm),(36.5,Ka),(36.75,Ka),(37,Tk),(37.5,Dm),(38,Tk),(38,Dm),(39,Tk),(39.5,Ka),(40,Dm)): put('drum',b,k,.6,rev=.3)
# ---------- SFX on picture ----------
W=lambda b,d,g=.5,pan=0,**k: put('sfx',b-d*2*k.get('peak',.6),whoosh(d,**k),g,pan,rev=.15)
W(3.7,.9,.55); 
for b in(5,7,9,10,11): W(b,.32,.5,pan=.2); put('sfx',b-.1,paper(.16),.35)
W(12.6,.8,.5); put('sfx',12,boom(),.6,rev=.2)
for i in range(5): put('sfx',13.2+(.1+i*.13 if i<4 else 0),pop(330+70*i),.4,pan=-.5+.25*i,rev=.2)
for b in(14,15): put('sfx',b-.05,pop(880),.3,rev=.2); put('sfx',b-.08,whoosh(.18,600,7000),.25)
for b in(15,18): t=T(.05); put('sfx',b,filt(noise(.05),'band',[1500,6000])*np.exp(-t*140),.9); put('sfx',b,pop(1500),.3)
for i,b in enumerate((16,17,18,19)): put('sfx',b,pop(m(D+12+(0,3,5,7)[i])),.45,pan=.45-.3*i,rev=.25,raw=True)
W(19.35,.8,.7,lo=200); put('sfx',19.5,boom(),.55,rev=.25)
sc=[0,1,3,5,7,8,10]
for r in range(13): put('sfx',19.45+r*.1,pop(m(D+12+sc[r%7]+12*(r//7))),.3,pan=np.sin(r*1.7)*.6,rev=.3)
rt=T(1.1); put('sfx',21.8,filt(noise(1.1),'band',[400,5000])*(rt/1.1)**2.5*.6+np.sin(ph(110+700*(rt/1.1)**2))*(rt/1.1)**2*.25,.6,rev=.15)
put('sfx',24,boom(),.7,rev=.25)
for b,n in((24.5,12),(25,19)): put('sfx',b,bell(m(D+n)),.42,rev=.4); put('sfx',b,pop(520),.4)
W(27.2,.7,.7,lo=250); put('sfx',28,Dm,.7,rev=.2); put('sfx',27.95,paper(.2),.4)
for i in range(18): put('sfx',28.75+i*.055,pop(1400+rng.uniform(-300,900)),.13,pan=rng.uniform(-.2,.6))
st=T(.3); put('sfx',29.95,np.sin(ph(900+2200*st/.3))*np.minimum(1,(.3-st)*20)*np.minimum(1,st*80),.16,pan=.3)
for b,n in((30.5,24),(30.62,31)): put('sfx',b,bell(m(D+n)),.2,rev=.3)
put('sfx',30,boom(),.65,rev=.2)
rp=T(.42); put('sfx',30.85,filt(noise(.42),'band',[1200,9000])*(.35+.65*(np.sin(2*np.pi*48*rp)>0))*(rp/.42)**.6*np.minimum(1,(.42-rp)*25),.85,pan=.3,rev=.1)
W(31.9,.6,.5)
for i in range(21): put('sfx',32.15+1.35*(i/21)**.9,paper(.07,14),.55,pan=np.sin(i*.3)*.7,rev=.08)     # card riffle
for i in range(21): put('sfx',33.85+i*.035,pop(m(D+12+[0,4,7][i%3]+12*(i//9))),.17,pan=np.cos(i*.3)*.6,rev=.3)   # 21 rays
W(35.75,.7,.8,lo=250,peak=.85); put('sfx',36,boom(),.95,rev=.35); put('sfx',36,K,.9)
# ---------- mix ----------
env=np.ones(N+SR*4); kb=[b if b<16 else b+4 for b in np.arange(4,36) if full(b) or 32<=b<35]+[0,1,2,40,16,17,18,19]
for b in kb: i=int(b*.5*SR); t=T(.24); env[i:i+len(t)]=np.minimum(env[i:i+len(t)],.45+.55*(t/.24)**.7)
ir=np.stack([noise(1.6),noise(1.6)],1)*np.exp(-T(1.6)*4.2)[:,None]; ir=np.stack([filt(ir[:,c],'band',[250,7000]) for c in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
rev=np.stack([fftconvolve(bus['rev'][:,c],ir[:,c])[:N+SR*4] for c in(0,1)],1)
mix=(bus['drum']*.8+(bus['mus']*.78+rev*.55)*env[:,None]+bus['sfx']*.62)[:N]
mix=np.stack([filt(mix[:,c],'high',28) for c in(0,1)],1); mix=np.tanh(mix*1.05); f=int(1.4*SR); mix[-f:]*=(np.cos(np.linspace(0,np.pi,f))*.5+.5)[:,None]
mix*=.89/np.abs(mix).max(); wavfile.write(sys.argv[1],SR,(mix*32767).astype(np.int16))
for a in range(0,24,2): print(f'{a:2d}-{a+2}s rms {20*np.log10(np.sqrt((mix[a*SR:(a+2)*SR]**2).mean())+1e-9):.1f} dB')
