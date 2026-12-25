#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""《启航》游戏原声。全部旋律、和声、配器及波形在下方，合成时不读任何外部采样。
需求 Python 3.10+、numpy、lameenc。默认构建整套，也可以在命令行写曲目代号。
"""
from pathlib import Path
import sys, math
import numpy as np
import lameenc

HERE=Path(__file__).resolve().parents[1]
DEST=HERE/'game'/'sail'/'assets'/'audio'
DEST.mkdir(parents=True,exist_ok=True)
SR=32000
P=math.tau
rng=None

# 一小节分成六个或八个等长格，横线为延音，点为休止。
# 大写是上一组八度，数字是低八度，曲首说明旋法与起音。
# 每段包含八小节。重现部保留主题轮廓，另换音区、声部和经过音。
modes={
 '羽':(0,2,3,5,7,8,10),
 '商':(0,2,3,5,7,9,10),
 '宫':(0,2,4,5,7,9,11),
 '徵':(0,2,4,5,7,9,10)
}
letter='1234567abcdefgABCDEFG'
class Score:
    def __init__(self,code,title,key,mode,speed,meter,color,bed,rhythm,form,lines):
        self.code,self.title,self.key,self.mode,self.speed,self.meter,self.color,self.bed,self.rhythm,self.form=code,title,key,mode,speed,meter,color,bed,rhythm,form
        self.lines=[]
        for part in lines:
            parts=part.strip().split()
            assert len(parts)==10,(code,parts)
            voice,roots,*song=parts
            assert len(roots)==8 and all(x in letter for x in roots),(code,roots)
            for notes in song:
                assert len(notes)==meter and set(notes)<=set(letter+'.-'),(code,notes,len(notes))
            self.lines.append((voice,roots,song))
    def pitch(self,degree):
        o,d=divmod(degree,7)
        return self.key+12*o+modes[self.mode][d]
scores=[]
def cue(*a):
    scores.append(Score(*a))

# 题画及启航。钟声、阮与箫的三次应答留出大片静处给海浪。
cue('cover','潮自北来',62,'商',77,8,'harbor','sea',1,'0120',[
 'reeds  adegcdba   ..5-a-c- b---.ad- e--d-c-a g---e-.. .ac-e-A- g--e-db- d--ca-5- a-----..',
 'zither caegdfba   e-.cg-c- A--B-A-e g---.geb d-.b-5.. .ad-e-d- f-g-A-f- e-.dc-b- a-----..',
 'flute  fgdacdea   .A-B-C-- B-g-e--- d-e-g-A- e---.de- c-A-B-C- A--ge-db e-.dc-5- a-------'
])
cue('cross','箱子里的海图',60,'宫',84,6,'keel','sea',1,'0102',[
 'lute   acdfegba   .c-e-b a--.5a d-e-f- c-A-ge .b-d-g A--e-. c-b-5- a---..',
 'reeds  facegdba   e--c-a B--A-g e---.c g-f-e- d--bc- a--b-d .ec-b- a-----',
 'zither dgacfeaa   d-5-ab .g-e-c e-fA-c B--A-e f--.ec .b-e-d c--b5- a-----'
])
cue('quay','早潮',63,'徵',96,8,'wood','dock',2,'0121',[
 'lute   adebgdea   ab-c-e.. .df-a-.. e--.geb- d-.bc-5- .bg-d-g- f--.d-ca b--e-cb- a----...',
 'flute  fgacdbga   .ce-f--e g--b-d-- e.a-c-A- B---A-.. .A-d-f-g b--dc-e- g--b-5-7 a-------',
 'bells  edgafdea   5..e-b-g A---f-d- .bg-d-b- c..e-A-- .ec-f--A g-f-d-a- b.e-.dc- a---....'
])
cue('earth','河床见石',56,'商',72,8,'long','river',1,'0120',[
 'zither aagcdega   .5...a-c e----... d--7-ab- c---a-.. .dc-d-g- e-.be--d b-7--5.. a-------',
 'bow    dafgcade   ..d-e-.a c--.bc-- f--A-f-e d---b--- c--.e-b- a-5-.ac- d--c-7-a b--.5---',
 'reeds  fgdacega   f-A-B--- g-.de--b d--ea--f e---c... c-A--ec- g--.e-b- d--b-7-- a-------'
])
cue('rim','城根更鼓',58,'羽',89,8,'march','wind',3,'0102',[
 'bow    aegafeda   5-a---b- .e-5..c- d--7..da c-.a--.. .fc-f-ed b-5--eb- d--c--b- a---5-..',
 'lute   cdgefade   .a-c-eg- d..fc--a 7--.g-d- e---b-.. ca-f-ec- e--a--.. d-b-ca7- 5-------',
 'reeds  fagdbega   C---A--f e-.a---c g----eb- d.ef-d-- b--5-7-- .b-cb--e d-7.-5.. a-------'
])
cue('slope','谷色',62,'宫',77,6,'green','birds',0,'0121',[
 'zither adafceba   a.c-.5 .d-af- e--a-b c.e-f- .ec-A- g---ed .cb-5- a-----',
 'flute  fcagdbda   .f--ec e-.cg- A--.Ae g--.B- A--fe- d--b-a f-ec-b a---..',
 'reeds  defabcga   d-e-a- b---.e .f-A-c e--b-. .bd--f g-e-c- db-7-5 a-----'
])
cue('counter','柜前铜响',60,'徵',103,8,'wood','market',2,'0102',[
 'bells  acdbefga   .c..5-c- e-..eg-e .f-ad..a b--.db.. g..e-d-b c-f-.f-A b-g-d.b- a-----..',
 'lute   dgeaefba   .a-f--Ad b-.7-d.g e-.c--be a.5-a--- e-g-A-B- A-.fc--a d-.b-5-- a----...',
 'flute  fgacbgda   .f--A--f d--.bg-- e-.e-c-a .ce-A-BA d---b--a g-.de--g f--da.-b a-------'
])
cue('strait','洋面来信',58,'商',88,6,'keel','dock',2,'0120',[
 'bow    aedgcaea   e--c-b 5--.ab d-.f-e 7--.d- .be-c- a-.ca- e--b-5 a-----',
 'zither aecfdbga   .5a-be g---.b c-g-A- f--A-e d--.fa b-e-db 7--d-b a---..',
 'flute  fcagdfba   A-.C-A g-e-d- a--e-g .d-bg- f--A-. C-A-f- e-c-a5 a---..'
])
cue('yard','滑道与钢花',59,'羽',95,8,'forge','wind',3,'0121',[
 'lute   aedagbda   5--a.a-c e-5.-b-d .d.ad--e c-----.. 7-.db-7- b-d-e-f- d--c.7-b a----..5',
 'bow    cgbafeda   e-c---g- d--bg-.. .b-e-fd- c--a.5-- f---A--f e-b.d-b- d.c-a-7- a-------',
 'bells  dbgefcba   ..fa-dca b..de--f g-..db7- e--b-5.. f-A-c-f- e--.ca-- b-5---7- a-------'
])
cue('squall','博铺灯号',61,'商',105,8,'dark','sea',4,'0120',[
 'bow    adeacgbd   a--.5-a- d-.f-e-a .eb--5-7 c-a--5-- c--.e--g 7---d-be b--5-7-- d---a-..',
 'reeds  faegdbca   ..f-A-f- e-a--..c g---b--e d-7--b-d .fa-d-a- b-.e-c-- g--ec-b- a----5..',
 'lute   cfagdbga   .e.g-A-- f-c..fe- a..ce-5- d--b---7 .fa-e-d- e--b-5.. 7-d--7-a a-------'
])
cue('night','年关一盏灯',65,'宫',82,6,'green','night',1,'0120',[
 'bells  acefagda   ..ac-e g--.e- .b-eg- A--c-. .ea-bc d-7-.g f--da- c---..',
 'reeds  dbgecfea   f--d-e b--.d- g-db-. e--g-b .c-e-g f-A-e- d-b-c5 a-----',
 'lute   agcdfbea   a.5-ae b-.gd- e--ca- .af--d A-fc-- b-.de- g--e-b a---..'
])
cue('tender','两处平码',60,'商',87,8,'harbor','market',1,'0121',[
 'zither badgfeca   ..b5-7ab e--a.5.. d-c-A-.f g-b-d--- c--.f--A e-d--b5- c..eb.-7 a-------',
 'bow    gfdaecba   d--7-d-- f--.eca- ..d-g-f- e--a-5.. .eg-b--g c-A--e-c b-.d-b7- a---5-..',
 'flute  acgedfba   .ce-A-g- e-.c.-b- 7d-g--Ae b---.e-- d-af-dba c--.f-A- b--ce-d- a-----..'
])
cue('return','初一再来',62,'徵',80,8,'long','birds',1,'0120',[
 'reeds  adgfceba   5---a-c- f---d--a g--e-b-- c-.f--.. .e-A--c- g-e---b- d--b5--7 a-----..',
 'bells  cgdabfea   .c-e--A- b-7-.bd- f---ad.. e-.b--a- b--d-e-. A-c--fe- g--b--e- a-------',
 'bow    fcadgaea   ..f-A-b- g----ec- e---a--- d-.fc--e g-d--b-- c-.ae-c- b--5-7-- a-------'
])
cue('stone','翠岗',55,'羽',63,6,'hush','wind',0,'012',[
 'piano  adgaecfa   5---a- d----- .b-7-5 a--... e---b- c---7- 6-c--- a-----',
 'bow    cfdgaeda   e----c f--c-- d----a 7----- .c-a-- b---5- d-a--7 a-----',
 'reeds  aafcdgea   ..a--- e---b- f----d c--.a- d--f-- 7-b-d- e--b-5 a-----'
])

def timebase(length):
    return np.arange(max(2,round(length*SR)),dtype=np.float32)/SR

def smooth(t,a,b):
    x=np.clip((t-a)/(b-a),0,1)
    return x*x*(3-2*x)

def air(t,interval):
    n=len(t)
    step=max(1,int(SR*interval))
    return np.interp(np.arange(n,dtype=np.float32),np.arange(0,n+step,step),rng.normal(0,1,1+(n-1)//step+1)).astype(np.float32)

def struck(kind,mid,hold):
    """拨弦、低音弦、击弦。高次泛音先收，拨弦处形成梳状频谱。"""
    f=440*2**((mid-69)/12)
    attack,tail,decay,place,B={
        'zither':(.002,2.8,1.26,.183,.000102),'lute':(.003,1.2,.5,.126,.000171),
        'bells':(.004,3.6,1.47,.222,.00025),'piano':(.004,2.3,1.6,.146,.00016),
        'bass':(.012,1.4,.94,.285,.000036),
    }[kind]
    t=timebase(hold+tail)
    damp=np.exp(-np.maximum(0,t-hold)*(8.3/tail))
    env=(1-np.exp(-t/attack))*np.exp(-t/decay)*damp
    theta=f*P*t
    v=np.zeros_like(t)
    if kind=='bells':
        for ratio,gain,k in [(1,.8,1),(2.003,.36,1.5),(2.746,.078,3),(3.996,.14,1.8),(5.418,.12,4.2),(7.31,.041,6)]:
            if ratio*f<13200:
                v+=gain*np.sin(theta*ratio)*np.exp(-t*k*.67)
        v*=.8
    else:
        base=1.00 if kind=='lute' else 1.17
        maxj=min(18,int(11700/f))
        for j in range(1,maxj+1):
            r=j*math.sqrt(1+B*j*j)
            tone=math.sin(P*.5*j*place)/math.sin(.5*P*place)*j**(-base)
            tone*=math.exp(-(j*f/5800)**1.3)
            freq=r*theta
            v+=tone*np.sin(freq+rng.uniform(-.18,.1))*np.exp(-t*(.05*j**1.57+.000042*j*f))
        if kind in ('zither','piano'):
            # 合弦压在同一个琴码上，留一点不完全同步的余振
            v+=.32*np.sin(theta*1.00135)+.14*np.sin(theta*1.9986+.37)*np.exp(-t*.83)
            v*=.73
        if kind=='bass':v*=.93
    v+=.088*air(t,.000137)*np.exp(-t*79)
    v+=.03*air(t,.000058)*np.exp(-t*54)
    return v*env

def sing(kind,mid,hold):
    """风管、拉弦。每次起弓或换气重新给滑音、气声和揉弦定相。"""
    a,rel,detune,depth,vol={
        'bow':(.128,.32,4.1,3.3,.88),'strings':(.52,.84,6.0,1.6,.53),
        'flute':(.046,.16,1.0,3.9,.74),'reeds':(.094,.2,2.2,3.5,.88)
    }[kind]
    a=min(a,hold*.33)
    v0=rng.uniform(4.6,5.45)
    t=timebase(hold+rel)
    p=440*2**((mid-69)/12)
    env=smooth(t,0,a)*(1-smooth(t,hold-.02,hold+rel))
    env*=.94+.029*air(t,.17)+.047*np.sin(4.1*t+rng.uniform(-2,2))
    vib=np.sin(P*v0*t+.22*np.sin(3.6*t)+rng.uniform(0,6))*smooth(t,a,2*a+.13)
    trem=(1+.028*vib)
    # 以音分控制滑音与重奏偏差。低音区回避合成器常有的每音同相。
    cents=depth*vib+1.39*air(t,.104)-rng.uniform(6,23)*np.exp(-t*.96/a)
    ph=np.cumsum((P*p/SR)*(1+cents*.00057762),dtype=np.float64).astype(np.float32)
    y=np.zeros_like(t)
    if kind in ('reeds','flute'):
        strengths=[1,.186,.087,.032,.068,.04,.014,.008] if kind=='reeds' else [1,.208,.139,.022,.072,.032,.018,.014,.01]
        for j,k in enumerate(strengths,1):
            y+=k*np.sin(ph*j+(j%4)*.6)
        breath=(air(t,.00018)-.32*air(t,.00055))*(.035+.112*np.exp(-t*18))
        y+=breath*1.02
        y+=.026*np.sin(ph*2.0013+.2*np.sin(t*7.2))
        return y*env*vol*trem
    det=detune*p*.00057762*P*t
    voices=[1,-.71,.08] if kind=='strings' else [0,.91]
    for k,j in enumerate(voices):
        ratio=(.51,.49,.5)[k] if kind=='strings' else (.8,.21)[k]
        cur=ph+j*det+.17*np.sin(t*(4+k))+rng.uniform(-2.4,2.4)
        for n in range(1,min(14,1+int(9400/p))):
            strength=ratio*math.exp(-p*n/4300)*n**(-1.16)
            if n==2:strength*=1.29
            if n==4:strength*=1.28
            if n==6:strength*=1.1
            y+=strength*np.sin(n*cur+rng.uniform(0,4))
    y+=.029*air(t,.00012)
    return y*env*vol*trem

def beat(kind):
    if kind in ('drum','tom'):
        f=69 if kind=='drum' else 119
        t=timebase(1.15)
        th=P*f*(t+.0038*(1-np.exp(-61*t)))
        s=np.sin(th)*np.exp(-6*t)+.42*np.sin(th*1.51)*np.exp(-10*t)+.21*np.sin(th*2.73)*np.exp(-15*t)
        return (.38*air(t,.00027)*np.exp(-48*t)+s)*smooth(t,0,.0014)
    if kind=='wood':
        t=timebase(.26)
        return (air(t,.00012)*.51*np.exp(-185*t)+np.sin(t*P*623)*np.exp(-38*t)+.56*np.sin(t*P*1072)*np.exp(-51*t))*smooth(t,0,.0005)
    t=timebase(.35)
    noise=rng.normal(0,.48,len(t)).astype(np.float32)
    return (noise-np.roll(noise,2)*.71)*smooth(t,0,.02)*np.exp(-t*24)

def space(audio,scale):
    """双通道早期反射和短脉冲混响。"""
    n=len(audio)
    t=timebase(2.75)
    result=audio.copy()
    for channel in range(2):
        kernel=air(t,.00029)*np.exp(-2.64*t)*smooth(t,0,.084)*(1-smooth(t,1.98,2.7))
        kernel/=np.sqrt(np.square(kernel).sum())
        for d,level in [(.023,.31),(.041,.24),(.051,.18),(.078,.15),(.123,.12),(.147,.08),(.192,.06)]:
            kernel[int(SR*(d+rng.uniform(-.006,.006)))]+=level
        frame=131072
        size=2*frame
        impulse=np.fft.rfft(kernel,n=size)
        mono=audio[:,channel]*.73+audio[:,1-channel]*.27
        for i in range(0,n,frame):
            x=np.fft.rfft(mono[i:i+frame],n=size)
            out=np.fft.irfft(x*impulse,n=size)
            k=min(size,n-i)
            result[i:i+k,channel]+=scale*out[:k]
    return result

def encode(code,sound,level=.119,bit_rate=112):
    if not np.isfinite(sound).all() or np.max(abs(sound))<1e-7:
        raise ValueError('音频缺失或出现无穷值 '+code)
    sound-=sound.mean(axis=0)
    peak=lambda x:np.max(abs(x))
    sound*=level/max(.0001,float(np.mean(sound**2)**.5))
    sound=np.tanh(sound*1.02)*.96
    pcm=np.rint(sound*32766).astype('<i2')
    enc=lameenc.Encoder()
    enc.set_bit_rate(bit_rate)
    enc.set_in_sample_rate(SR)
    enc.set_channels(2)
    enc.set_quality(2)
    enc.silence()
    data=enc.encode(pcm.tobytes())+enc.flush()
    (DEST/(code+'.mp3')).write_bytes(data)
    rms=np.mean(sound**2)**.5
    print(f'{code:<10} {len(sound)/SR:.2f}s  峰值 {20*math.log10(peak(sound)):.1f} dB  均方根 {20*math.log10(rms):.1f} dB  {len(data)//1024} KiB',flush=True)

# 节拍位置、和声相对级、门长。各色分别保留慢弦、错落拨弦与空拍。
patterns={
 'harbor':('piano',[(0,0,2),(1,4,1),(3,8,2),(5,4,2),(6,2,1.3)]),
 'keel':('zither',[(0,0,2),(1,4,1.1),(2,7,1.5),(4,4,2)]),
 'wood':('lute',[(0,4,.9),(2,7,1),(3,2,.68),(5,7,.7),(6,4,1)]),
 'long':('piano',[(0,0,3),(2,7,2),(3,8,2),(5,4,2.25)]),
 'march':('lute',[(0,0,1.1),(1,7,.6),(3,4,.98),(4,0,1.6),(6,4,1)]),
 'green':('zither',[(0,0,1.5),(1,4,1.1),(2,9,.9),(4,7,1.6)]),
 'forge':('piano',[(0,0,1.5),(1,4,.8),(3,0,1),(4,7,1.8),(6,4,1.4),(7,7,1)]),
 'dark':('lute',[(0,0,1),(1,7,1),(2,4,1),(4,0,1),(5,4,1),(7,7,1)]),
 'hush':('piano',[(0,0,3),(2,4,2),(3,7,2)])
}
def arrange(score,seq):
    global rng
    rng=np.random.default_rng(24111+seq*339)
    meter=score.meter
    unit=30/score.speed
    velocity=[.82,1,.93,.72]
    guitar,pattern=patterns[score.color]
    stems=len(score.form)*8
    tick=np.arange(stems*meter+1)*unit
    for i in range(1,len(tick)):
        tick[i]=tick[i-1]+unit*(1.0+.018*math.sin(i*.28)+(.113 if i>stems*meter-6 else 0)+(.04 if i%(meter*8)==0 else 0))
    length=tick[-1]+4.2
    y=np.zeros((round(length*SR),2),np.float32)
    bank={}
    def play(kind,deg,t,dur,amp,pos=0,off=0):
        start=.38+np.interp(t,np.arange(len(tick)),tick)+rng.normal(0,.009)+off
        i=max(0,round(start*SR))
        if kind in ('wood','tom','drum','shaker'):
            buf=beat(kind)
        else:
            mid=score.pitch(deg)
            if kind in ('reeds','flute','strings','bow'):buf=sing(kind,mid,dur*unit)
            else:
                label=(kind,mid,round(dur*4))
                if label not in bank:bank[label]=struck(kind,mid,dur*unit)
                buf=bank[label]
        n=min(len(buf),len(y)-i)
        x=buf[:n]*amp*rng.uniform(.94,1.05)
        y[i:i+n,0]+=x*math.sqrt(.5-.5*pos)
        y[i:i+n,1]+=x*math.sqrt(.5+.5*pos)
    for section,ch in enumerate(score.form):
        voice,roots,bars=score.lines[int(ch)]
        r=velocity[section]
        last=section==len(score.form)-1
        if last and score.code!='stone':
            voice={'reeds':'zither','zither':'reeds','lute':'bow','bells':'piano','bow':'piano','flute':'reeds'}[voice]
        for bar,(letterRoot,notes) in enumerate(zip(roots,bars)):
            begin=(section*8+bar)*meter
            root=letter.index(letterRoot)-7
            down=root-14
            cadence=bar==7
            finishing=last and bar>=6
            sparse=score.color=='hush' or finishing or (section==0 and bar<2)
            level=r*(1-.08*math.cos(math.pi*bar*.44))
            if score.code=='stone':level*=.85
            # 主旋律，装饰音只在有喘息的空当加入。
            for i,tok in enumerate(notes):
                if tok in '.-':continue
                span=1
                while i+span<len(notes) and notes[i+span]=='-':span+=1
                degree=letter.index(tok)-7
                vol=.35 if voice in ('lute','zither','piano') else .30
                if voice=='bells':vol=.32
                if voice=='bow':degree-=7;vol=.34
                if voice=='flute' and degree<0:degree+=7
                timing=begin+i
                if voice in ('flute','reeds') and i>=1 and notes[i-1]=='.' and bar in (1,4,6):
                    play(voice,degree-1,timing-.19,.22,.119*level,.08)
                expressive=(1.06 if i==0 else .89 if i%2==1 else .97)*(1.05 if span>=2 else .92)
                play(voice,degree,timing,span*.93,level*vol*expressive,.14 if not last else -.10)
                if section==2 and span>=3 and i%2==0:
                    play('zither',degree-(0 if voice=='bow' else 7),timing,span*.96,.135,.42,.033)
                if last and i==0 and score.code!='stone':
                    play('bells',degree+(7 if voice=='bow' else 0),timing,1.3,.061,-.43,.068)
            # 每小节低音主干和换气间隙里的短反拍。
            play('bass',down,begin,meter*.8,.29*level,.019)
            if not sparse and not cadence and (score.rhythm>=2 or bar%3==0):
                play('bass',down+(4 if bar%2==0 else 7),begin+meter*.5,meter*.35,.17*level,-.096)
            # 和弦铺底。三度在紧张段落尽量空出来，给中声部留狭窄的不协和。
            strings=(0,4) if score.rhythm>=3 or score.color=='hush' else (0,4,9)
            if sparse and bar%2==0:strings=(4,)
            for j,d in enumerate(strings):
                pitch=root-10+d
                if pitch>=0:pitch-=7
                while (pitch-root)%7 not in (0,2,4):
                    pitch-=1
                if j==1:pitch=root-7
                if j==2:pitch=root-5
                play('strings',pitch,begin,meter+.24,.14*level if j!=2 else .079*level,(-.54,.47,-.36)[j])
            for k,(i,item,dur) in enumerate(pattern):
                if i>=meter or (sparse and k%2) or (cadence and i>=meter-3):continue
                if i>0 and ((bar+k+seq*2)%7==2):continue
                degree=root-7+item
                if (k>=2 and section==2 and bar%2 and item>4):degree-=7
                play(guitar,degree,begin+i,dur,(.135 if k==0 else .099)*level,-.4,rng.uniform(.012,.037))
            if not sparse and (bar in (1,3,6)):
                for j,d in enumerate((4,7,9) if bar!=3 else (9,7,4)):
                    play('zither',root+d-7,begin+meter-1.52+j*.49,.72,.078*level,.51)
            if not sparse and not cadence and score.rhythm:
                if score.rhythm>=2:
                    play('drum',0,begin,1,.20*level,.03)
                    if bar%2 and score.rhythm!=2:play('tom',0,begin+meter-1,1,.112*level,.21)
                if score.rhythm in (1,2) and bar%2:
                    play('wood',0,begin+meter*.5,1,.049,.35)
                if score.rhythm>=3:
                    play('tom',0,begin+3,1,.108,-.29)
                    play('drum',0,begin+4,1,.133,.09)
                    if score.rhythm==4:
                        play('tom',0,begin+6.5,1,.107,.29)
                        play('wood',0,begin+6,1,.062,-.23)
                if score.rhythm==2 or (score.rhythm and section==1):
                    for i in range(1,meter,2):
                        play('shaker',0,begin+i,.5,.055*(1-.13*(i%3)),.42)
            if section>0 and bar==0:play('bells',root+7,begin,2,.095,-.2,.08)
    y=space(y,.185 if score.rhythm>=3 else .23)
    # 限制极低频和尖锐瞬态，留出纸声空间。换曲的静处有独立环境层衔接。
    y*=smooth(timebase(length),0,.25)[:,None]*(1-smooth(timebase(length),length-3.5,length))[:,None]
    encode(score.code,y,.085 if score.color=='hush' else .112)

if __name__=='__main__':
    for seq,music in enumerate(scores):
        if len(sys.argv)==1 or music.code in sys.argv:
            arrange(music,seq)

def background(kind,seed):
    """分轨环境。以带限噪声做风、水、虫鸣与码头的木响，和乐曲分开调音。"""
    global rng
    rng=np.random.default_rng(4067+seed)
    t=timebase(23)
    mix=np.empty((len(t),2),dtype=np.float32)
    def add(pos,values,vol,pan):
        i=int(pos*SR)
        n=min(len(values),len(t)-i)
        if n>0:
            mix[i:i+n,0]+=values[:n]*(1-pan)*vol
            mix[i:i+n,1]+=values[:n]*(1+pan)*vol
    for k in range(2):
        sw=air(t,.00087)
        distance=air(t,.0069)
        f=air(t,.00011)
        motion=.65+.14*np.sin(.65*t)+.066*air(t,.6)+.056*air(t,.23)
        if kind in ('sea','dock','river'):
            wash=(.5+.5*np.sin(t*1.25-.22*k+1.28*np.sin(.43*t)))**2.23
            mix[:,k]=(distance*1.42+sw*.57+f*.126)*motion+wash*(distance*.36+sw*.5+f*.7)
        elif kind=='wind':
            mix[:,k]=(distance+sw*.23+f*.055)*motion*(.95+.34*np.sin(t*1.4+1.85*np.sin(.61*t)))
        else:
            mix[:,k]=(distance+.36*sw+f*.14)*motion
        mix[:,k]-=np.roll(mix[:,k],310)*.43
    if kind in ('dock','market'):
        for pos in [1.14,3.55,6.83,9.74,10.55,13.24,16.38,20.82]:
            x=timebase(.88); f0=rng.uniform(163,228)
            wood=(np.sin(P*f0*x)+.62*np.sin(P*2.52*f0*x)+.22*np.sin(P*4.2*f0*x))*np.exp(-8*x)
            add(pos,wood*smooth(x,0,.001),rng.uniform(1.3,3.84),rng.uniform(-.54,.54))
            if kind=='market':add(pos+.153,beat('wood'),.92,-.42)
        if kind=='dock':
            x=timebase(3.1)
            add(4.7,(np.sin(P*x*146)+.28*np.sin(P*x*292.3)+.27*np.sin(P*x*151))*(1-smooth(x,1.27,2.79))*smooth(x,0,.83),.22,-.3)
    if kind in ('birds','river'):
        for pos in [1.5,1.83,2.22,7.54,7.8,13.56,14.24,20.17]:
            x=timebase(rng.uniform(.141,.294));s=x/x[-1]
            f0=rng.uniform(1930,3110);tone=np.sin(np.cumsum(P/SR*f0*(.84+.11*np.sin(s*5)+.05*np.sin(12*s))))
            add(pos,tone*np.sin(3.1416*s)**2,rng.uniform(.085,.19),rng.uniform(-.72,.72))
    if kind in ('night','birds'):
        for phase in (0,1.22,2.84):
            chirp=(.5+.5*np.sin(t*P*(13+phase)))**3
            env=(.5+.5*np.sin(t*P*(.82+.21*phase)+phase))**3
            add(0,np.sin(P*(3760+267*phase)*t)*chirp*env*(.5+.5*np.sin(t*.5+phase)),.124 if kind=='night' else .037,.29-phase/5)
    mix*=(smooth(t,0,.76)*(1-smooth(t,22.2,23)))[:,None]
    encode('air-'+kind,mix,.047,80)

def effects():
    global rng
    for k,fn in enumerate(('turn-left','turn-right','stamp','lift','knot','rustle','tap','well','send','fold')):
        rng=np.random.default_rng(2246+k)
        t=timebase([.46,.45,.59,.28,.69,.53,.19,1.76,1.48,.42][k])
        x=t/t[-1]
        if fn in ('turn-left','turn-right','lift','rustle','fold'):
            shape=np.exp(-((x-.43)/.217)**2)+.41*np.exp(-((x-.75)/.13)**2)
            if fn=='lift':shape=np.exp(-((x-.34)/.19)**2)
            tex=.51*air(t,.00023)+.38*air(t,.000091)+.148*air(t,.00058)
            y=tex*shape*(.5+.1*air(t,.0047)+.073*air(t,.034))
            for j in range(9):
                tab=rng.uniform(.115,.821)
                y+=.31*tex*np.exp(-np.abs(x-tab)*134)
            if fn=='fold':y+=np.sin(t*P*111)*np.maximum(0,1-np.abs(x-.62)*12)
        elif fn=='stamp':
            y=(np.sin(P*111*t)+.42*np.sin(P*259*t)+.31*air(t,.00029))*np.exp(-28*t)
            q=np.maximum(0,t-.067);y+=smooth(q,0,.0018)*(.22*np.sin(q*P*354)+.17*air(t,.00041))*np.exp(-52*q)
        elif fn=='knot':
            y=(air(t,.0009)*.56*np.exp(-7*t)+np.sin(P*t*216)*.16*np.exp(-6*t))*(.8+.24*np.sin(t*P*16))
        elif fn=='tap': y=beat('wood')[:len(x)]*.46+.3*np.sin(P*296*t)*np.exp(-46*t)
        elif fn=='well':y=struck('zither',62,1.06)[:len(x)]+.43*struck('bells',69,1.7)[:len(x)]
        else:y=struck('bells',74,.9)[:len(x)]+.48*struck('piano',50,.96)[:len(x)]
        y*=smooth(t,0,.0013)*(1-smooth(x,.83,1))
        pan=(.55 if k==1 else -.55)*(x-.35) if k in (0,1) else 0
        s=np.column_stack((y*(1-pan),y*(1+pan)))
        encode('fx-'+fn,s,.086 if k not in (7,8) else .107,112)
if __name__=='__main__':
    if len(sys.argv)==1 or 'fx' in sys.argv:effects()
    for j,kind in enumerate(('sea','dock','river','birds','wind','market','night')):
        if len(sys.argv)==1 or 'air' in sys.argv:
            background(kind,j)

def story_sounds():
    """小戏的声响。水滴、螺旋桨、齿轮、金属圈、警钟均由噪声和振子合成。"""
    global rng
    for j,(name,length) in enumerate((('splash',1.84),('flight',2.44),('projector',1.49),
                                     ('rings',1.14),('bell',1.32),('comic',1.55),('chatter',1.05))):
        rng=np.random.default_rng(8224+j)
        t=timebase(length)
        x=t/t[-1]
        out=np.zeros((len(t),2),dtype=np.float32)
        def layer(y,pan=0):
            out[:,0]+=y*(1-pan)
            out[:,1]+=y*(1+pan)
        def burst(k,freq,amount,rate,pan,fall=0):
            a=np.maximum(t-k,0.)
            layer(np.sin(P*(freq*a+fall*a*a))*smooth(a,0,.0017)*np.exp(-rate*a)*amount,pan)
        if name=='splash':
            burst(.028,114,.71,16,0,-175)
            burst(.056,81,.52,8,-.1,-52)
            for side in (-.48,.48):
                layer((.44*air(t,.00056)+.1*air(t,.000086))*
                      (smooth(t,.06,.135)*np.exp(-4*t)+.23*np.exp(-((t-.53)/.21)**2)),side)
            for _ in range(105):
                at=.12+rng.uniform(0,1.15)**1.8
                burst(at,rng.uniform(260,1770),rng.uniform(.035,.132)*np.exp(-.62*at),
                      rng.uniform(28,95),rng.uniform(-.67,.67),rng.uniform(150,7300))
        elif name=='flight':
            cycle=P*(22*t+2.3*t*t-.98*t**3)
            hiss=.092*air(t,.00098)+.033*air(t,.00031)
            fly=.018*np.cos(3*cycle)+.058*np.sin(4*cycle)+.028*np.sin(10*cycle)
            layer((fly+hiss)*(.66+.36*np.sin(cycle))*np.maximum(0,np.sin(np.pi*x))**1.7,(x-.5)*1.04)
            layer(.011*air(t,.0033)*np.exp(-((x-.45)/.37)**2))
        elif name=='projector':
            cyc=P*(19*t+.8*np.sin(4*t))
            clicks=np.maximum(0,np.sin(cyc))**10
            layer((.05*np.sin(3*cyc)+.028*np.sin(6*cyc)+
                  (.067*air(t,.00013)+.21*np.sin(cyc*13))*clicks)*
                  (.8+air(t,.04)*.08)*smooth(t,0,.13),.16)
            for at in (.012,.064,1.26):
                burst(at,379,.168,55,-.26)
                burst(at+.012,191,.193,33,.16)
        elif name=='rings':
            for _ in range(24):
                at=.04+rng.uniform(0,.34)+rng.choice([.0,.0,.48])
                f=rng.uniform(1280,2240)
                pan=rng.uniform(-.46,.46)
                burst(at,f,.113,rng.uniform(18,46),pan)
                burst(at+.004,2.35*f,.054,41,pan)
                burst(at+.002,f*.34,.142,48,pan)
        elif name=='bell':
            for at in (.025,.34):
                for ratio,amount in ((.51,.32),(1,.43),(1.59,.196),(2.37,.067),(3.53,.047)):
                    burst(at,ratio*355,amount,2.96+ratio*2.83,-.1 if at<.1 else .1)
        elif name=='comic':
            for n,(at,f) in enumerate(((.014,71),(.125,66),(.251,62),(.48,74))):
                y=struck('lute' if n<3 else 'zither',f,.26 if n<3 else .72)
                k=int(at*SR)
                buf=t*0;buf[k:k+len(y)]=y[:len(t)-k];layer(buf,.27 if n%2 else -.25)
            burst(.485,190,.174,17,0)
        elif name=='chatter':
            for at,d in ((.014,.051),(.135,.14),(.37,.12),(.54,.053),(.81,.11)):
                e=smooth(t,at,at+.025)*(1-smooth(t,at+d,at+d+.035))
                layer((.24*air(t,.00023)+.1*air(t,.00087)+np.sin(P*915*t)*.047)*e)
            for at in (.064,.944):burst(at,221,.18,49,.11)
        out*=np.expand_dims(smooth(t,0,.004)*(1-smooth(x,.76,1)),1)
        encode('fx-'+name,out,.075 if name not in ('flight','rings') else .055,128)

if __name__=='__main__' and (len(sys.argv)==1 or 'story' in sys.argv):
    story_sounds()
