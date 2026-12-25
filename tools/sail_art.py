"""《启航》套色木刻画稿。绘图区按版心坐标，成品不依赖绘图工具。"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
import math, random, sys, os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT/'game'/'sail'/'assets'/'prints'
FONT = Path(os.getenv('LG_FONT',ROOT/'tools/fonts/MaShanZheng-Regular.ttf'))
DEST.mkdir(parents=True,exist_ok=True)
S=2
ink='#10282d'; deep='#0c242b'; dark='#173b40'; jade='#326365'; sea='#427d77'
blue='#72978a'; smokeBlue='#7d9683'; cream='#f6e4b7'; lit='#fff0c6'; gold='#daae67'
orange='#d66c3e'; red='#b43521'; red2='#e4502e'; amber='#e9b767'; wood='#915129'
sand='#dcb579'; grey='#aab39a'; black='#071b22'; pale='#edd5a1'; green='#52644b'
rng=random.Random(123)
r=rng.uniform; ri=rng.randint; pick=rng.choice
sin=math.sin; cos=math.cos; pi=math.pi
class Plate:
    def __init__(self,w,h,base=cream,k=2,seed=1):
        global img,draw, W,H,S,seed0,tf
        W,H=w,h
        S=k
        seed0=seed
        rng.seed(seed)
        tf=(0,0,1,1)
        img=Image.new('RGB',(W*S,H*S),base)
        draw=ImageDraw.Draw(img)
def coords(pts):
    x0,y0,kx,ky=tf
    return [(round((x*kx+x0)*S), round((y*ky+y0)*S)) for x,y in pts]
def poly(c,*pts):
    draw.polygon(coords(pts),fill=c)
def rect(x,y,w,h,c):
    poly(c,(x,y),(x+w,y),(x+w,y+h),(x,y+h))
def line(c,w,*pts):
    draw.line(coords(pts),fill=c,width=max(1,round(abs(tf[2])*w*S)),joint='curve')
def circle(x,y,rx,c,ry=None):
    if ry is None:ry=rx
    p,q=coords([(x-rx,y-ry),(x+rx,y+ry)])
    draw.ellipse((min(p[0],q[0]),min(p[1],q[1]),max(p[0],q[0]),max(p[1],q[1])),fill=c)
def ring(x,y,rx,c,w=1,ry=None):
    if ry is None:ry=rx
    p,q=coords([(x-rx,y-ry),(x+rx,y+ry)])
    draw.ellipse((min(p[0],q[0]),min(p[1],q[1]),max(p[0],q[0]),max(p[1],q[1])),outline=c,width=max(1,int(abs(tf[2])*w*S)))
def txt(x,y,text,size,c,angle=0,anchor='mm'):
    f=ImageFont.truetype(str(FONT),max(2,round(abs(tf[2])*size*S)))
    (xx,yy),=coords([(x,y)])
    if angle==0:
        draw.text((xx,yy),text,font=f,fill=c,anchor=anchor)
    else:
        s=max(1,int(size*abs(tf[2])*S))
        buf=Image.new('RGBA',(s*(len(text)+2),s*3))
        ImageDraw.Draw(buf).text((buf.width/2,buf.height/2),text,font=f,fill=c,anchor='mm')
        buf=buf.rotate(angle,Image.Resampling.BICUBIC,expand=True)
        img.paste(buf,(xx-buf.width//2,yy-buf.height//2),buf)
def local(x,y,k=1,sy=None):
    global tf
    old=tf
    tf=old[0]+x*old[2],old[1]+y*old[3],old[2]*k,old[3]*(sy if sy is not None else k)
    return old
def restore(old):
    global tf
    tf=old
def rgb(c):
    return [int(c[i:i+2],16) for i in (1,3,5)]
def blend(c1,c2,t):
    return tuple(max(0,min(255,round(a*(1-t)+b*t))) for a,b in zip(rgb(c1),rgb(c2)))
def gradient(y0,y1,c1,c2):
    a=int(y0*S); b=int(y1*S)
    for y in range(a,b+1):
        draw.line((0,y,W*S,y),fill=blend(c1,c2,(y-a)/(b-a)))
def noise(N,x,y,w,h):
    return np.asarray(Image.fromarray(N.normal(0.,1.,(max(y,2),max(x,2))).astype(np.float32)).resize((w,h),Image.Resampling.BILINEAR))
def finish(name,w=None,quality=92,grain=1,warp=.86):
    ww=int(w or W);hh=round(H*ww/W)
    base=img.resize((ww,hh),Image.Resampling.LANCZOS)
    N=np.random.default_rng(879+seed0)
    A=np.array(base)
    # 套版时木纹、刻刀与纸纤维留下的断线
    Y,X=np.indices((hh,ww),dtype=np.int32)
    n=noise(N,ww//4,hh//4,ww,hh)
    k=N.normal(0,1,(hh,ww)).astype(np.float32)
    u=np.rint(warp*(.43*k+.6*n+.43*noise(N,ww//26,hh//22,ww,hh))).astype(np.int32)
    v=np.rint(warp*(.25*k+.6*noise(N,ww//5,hh//4,ww,hh)+.36*noise(N,ww//22,hh//20,ww,hh))).astype(np.int32)
    m=A[np.clip(Y+v,0,hh-1), np.clip(X+u,0,ww-1)].astype(np.float32)
    light=(m[:,:,1]*.63+m[:,:,0]*.37)/255
    grainnoise=(k*8+n*4+noise(N,ww//45,hh//43,ww,hh)*4+noise(N,ww//12,hh,ww,hh)*4+noise(N,ww//440,hh//60,ww,hh)*3)
    flecks=(k+1.1*noise(N,ww//3,hh//3,ww,hh)+.6*noise(N,ww//18,hh//18,ww,hh))
    gb=grainnoise*grain+np.clip((flecks-2.92)*1.8,0,1)*(1-light)*64*grain-np.clip((-flecks-3.1)*1.85,0,1)*light*40*grain
    m+=gb[:,:,None]
    out=Image.fromarray(np.clip(m,0,255).astype('uint8'))
    out.save(DEST/(name+'.webp'),quality=quality,method=5)
    return out
def rope(x,y,a,b,slack=12,width=1.2,c=ink):
    points=[(x+(a-x)*i/16, y+(b-y)*i/16+slack*sin(i*pi/16))for i in range(17)]
    line(c,width,*points)
def marks(x,y,dx,dy,n,c,w=1.2):
    for i in range(n):
        a,b=x+r(0,dx),y+r(0,dy)
        line(c,r(w*.4,w*1.25),(a,b),(a+r(3,17),b+r(-1,1)))
def varnish(x,y,length,c,th=1):
    poly(c,(x,y),(x+length*.42,y-th*r(.2,1.1)),(x+length,y+r(-.3,.3)),(x+length*.67,y+th*r(.2,1.1)),(x+length*.14,y+th*.18))
def clouds(x,y,w,h,c,accent=None):
    for i in range(33):
        d=r(-.88,.92);cx=x+d*w*.42; cy=y+r(-1,1)*h*(1-d*d)*.3
        rr=r(.05,.21)*w
        circle(cx,cy,rr,c,r(.03,.24)*h)
        varnish(cx-rr-r(0,w*.16),cy,rr*2+r(0,w*.24),c,r(.4,2.8))
    for i in range(31):
        u=r(-.6,.45)
        varnish(x+w*u,y+r(-.38,.38)*h*(1-abs(u)),w*r(.05,.35),pick([c,c,accent or c]),r(.3,1.55))
def ridgeline(y,scale,off,top=None):
    return [(x, y+scale*(.25*sin(x/102+off)+.14*sin(x/45+off)+.07*sin(x/25-off*.7)+.04*sin(x/9+off)+r(-.02,.02))-(top(x) if top else 0)) for x in range(-10,W+20,4)]
def mountain(y,scale,c,off,base=None,top=None,trees=False,accent=None):
    pts=ridgeline(y,scale,off,top)
    bottom=base or H
    poly(c,*pts,(W+8,bottom),(-8,bottom))
    if accent:
        for i,(x,yy) in enumerate(pts[:-2]):
            if pts[i+2][1]<yy and r(0,1)<.82:
                for j in range(ri(1,3)):
                    a=yy+r(1,12); ww=r(.7,3.6); dx=r(.04,.33)*scale
                    poly(accent,(x,a),(x-dx,a+dx*.98),(x-dx*.4+ww,a+dx*.42))
    if trees:
        for x,yy in pts:
            rr=r(2,7)
            circle(x,yy-rr*.18,rr,c,r(2,9))
            for j in range(3):
                circle(x+r(-4,4),yy-rr*r(.7,1.7),r(1.2,3.4),c)
def bird(x,y,s,c=ink,tilt=0):
    t=local(x,y,s)
    poly(c,(-12,-3+tilt),(-7,-3.7+tilt),(-2,-2.2+tilt*.4),(0,.2),(5,-4-tilt*.65),(13,-5-tilt),(7,-2.6-tilt),(1,1.3),(-.5,3),(-1.1,1.5),(-5,-1+tilt*.7))
    restore(t)
def sun(x,y,rad,c=red2):
    circle(x,y,rad,c)
    for i in range(70):
        f=r(-.9,.98)
        w=rad*(1-f*f)**.5
        a=r(-w,w*.78)
        varnish(x+a,y+f*rad,min(w-a,r(1,.54*rad)),pick([red,'#e97739','#e45f36']),r(.5,1.1))
    for i in range(5):
        f=r(.58,.98);wid=rad*(1-f*f)**.5
        varnish(x-wid*1.25,y+f*rad,wid*2.6,pale,r(.55,2.4))
def waves(top,bot,c1,c2,sunX=None,white=cream,depth=1):
    gradient(top,bot,c1,c2)
    size=(bot-top)
    for i in range(int(W*size/63*depth)):
        p=r(0,1); y=top+p*size
        x=r(-90,W+50)
        leng=r(.8,6)+r(8,99)*(p+.16)
        col=pick([jade,sea,c1,c2,blue,grey,dark,ink] if i%8 else [white,blue,pale])
        if sunX and 0<=abs(x-sunX)<W*(.007+.12*p)*r(.45,1.2)+r(3,32): col=pick([white,gold,amber,'#f4b269',cream,orange])
        a=r(.4,4.8)*(.15+p)
        poly(col,(x,y),(x+leng*.51,y-a*.4),(x+leng,y-.8),(x+leng*.28,y+a),(x+leng*.13,y+a*.3))
    for i in range(int(W/16)):
        x=r(-100,W); yy=r(top+size*.3,bot+10);d=(yy-top)/size;w=r(50,190)*d
        col=pick([c1,c2,ink,jade,blue,cream])
        for j in range(ri(1,4)):
            line(col,r(.4,1.4),*[(x+k*w/15,yy+sin(k/14*pi*2+x)*3*d+j*3*d) for k in range(16)])
def flags(x,y,s=1,c=red2,side=1):
    t=local(x,y,side*s,s)
    poly(c,(0,0),(12,-2),(27,2),(49,-.6),(36,6),(25,8),(12,5),(0,8))
    poly(red,(10,4),(18,4),(30,8),(18,8))
    restore(t)
def handrail(x1,y1,x2,y2,n,h=10,c=ink):
    for i in range(n+1):
        x=x1+(x2-x1)*i/n; y=y1+(y2-y1)*i/n
        line(c,1.45,(x,y),(x,y-h))
    for i in [.46,1]:
        line(c,1,(x1,y1-h*i),(x2,y2-h*i))
def wharfMan(x,y,s,c=ink,shift=1,pack=False):
    t=local(x,y,s*shift,s)
    circle(0,-22,2.35,c,2.7)
    poly(c,(-3,-23.3),(-.5,-25.4),(4,-23.4),(1,-22.9))
    poly(c,(-1,-20),(1,-20),(3,-17),(2,-11),(3.5,-3),(5,0),(2,0),(-.2,-9),(-2,-1),(-4,0),(-3,-5),(-3,-11),(-4,-16))
    line(c,1.5,(2,-18),(4,-14),(6,-11))
    if pack:rect(-7,-18,5,9,c)
    restore(t)
def junk(x,y,k=1,c=ink,sail=wood,rev=False):
    t=local(x,y,-k if rev else k,k)
    # 近海中式帆船，横向帆骨
    poly(c,(-85,-29),(-50,-20),(46,-18),(86,-33),(70,-10),(51,-2),(-59,0),(-75,-8))
    line(gold,1.5,(-76,-18),(-38,-10),(49,-10),(77,-23))
    rect(-69,-35,28,13,c);rect(-74,-36,35,3,c)
    for i in range(4):rect(-66+6*i,-33,3,4,gold)
    for a,b,sc in [(-48,-110,.68),(0,-153,1),(47,-100,.54)]:
        ss=local(a,b,sc)
        line(c,3,(0,0),(-6,133))
        flags(0,1,.54,red,-1)
        poly(sail,(-3,11),(31,26),(42,54),(46,104),(-41,112),(-37,64),(-26,28))
        for i in range(9):
            z=i/8
            l=-18-24*z**.6; m=22+24*z**.47
            line(c,1.4,(l,20+92*z),(m,21+83*z))
            if i:line(gold,.6,(l+4,18+92*z),(m-3,19+83*z))
        line(c,1.1,(-38,110),(-2,130),(44,104));line(c,1.35,(-3,10),(30,26),(42,54),(46,104))
        restore(ss)
    rope(0,-145,80,-26,8,1,c);rope(47,-94,92,-31,1,1,c)
    restore(t)
def skiff(x,y,s=1,c=ink):
    t=local(x,y,s)
    poly(c,(-65,-20),(-35,-13),(42,-13),(69,-25),(55,-10),(32,-1),(-44,-2),(-58,-9))
    line(sand,1.35,(-53,-13),(-24,-9),(42,-10),(62,-17))
    circle(-10,-13,24,c,15)
    for i in range(7):
        a=-31+7*i; line(wood,1,(a,-13),(a+1,-13-math.sqrt(max(0,1-((a+10)/24)**2))*14))
    wharfMan(29,-13,1,c);line(c,1.7,(22,-31),(53,2))
    restore(t)
def wake(x,y,w,h,bright=cream,mid=blue):
    for i in range(int(w*h/115)):
        dx=r(0,1); a=x+dx*w; b=y+sin(dx*5)*h*.2+r(-1,1)*h*(.35+.62*dx)
        col=pick([bright,bright,mid,mid,sea,ink])
        varnish(a,b,r(4,38),col,r(.4,2.7))


def derrick(x,y,k=1,full=True):
    t=local(x,y,k)
    # 桅杆、起货杆、滑车与斜张索
    poly(ink,(-6,0),(-3,-153),(3,-153),(8,0));line(sand,1.45,(-3,-150),(-5,-14))
    for a in [-149,-127,-106]:
        rect(-9,a,18,3,ink)
    line(ink,3,(0,-136),(0,-183))
    line(black,1.2,(-12,-158),(13,-158))
    line(ink,1,(-3,-181),(-24,-102))
    if full:flags(1,-181,.91,red2)
    for j in range(15):
        line(dark if j%2 else ink,1.8,(0,-16-j*7),(-9,-16-j*7))
    line(ink,1,(-8,-10),(-8,-125))
    for x1,y1 in ([(103,-98),(-99,-76)] if full else [(96,-74),(-45,-54)]):
        line(black,5,(0,-9),(x1,y1))
        line(gold,1,(0,-12),(x1,y1-2))
        for off in [0,-4]: rope(0,-145+off,x1,y1+off,5,1.25,ink)
        circle(x1,y1,4.3,ink)
        line(ink,1.1,(x1,y1),(x1,y1+26));line(ink,1.1,(x1+3,y1),(x1+2,y1+26))
        circle(x1,y1+27,2.7,ink)
        rope(x1,y1+12,x1*1.18,-2,2,1.1,ink)
    restore(t)
def freighter(x,y,k,smoke=True,litSide=cream):
    # 丰城轮。以艉楼、五舱、吊杆和装运设备呈现海峡里的杂货轮。
    t=local(x,y,k)
    if smoke:
        for i in range(45):
            u=i/45
            a=582+300*u; b=-203-u*91+sin(u*8)*12
            co=pick(['#5a6760','#59645d','#928871','#8e8776','#a18d75','#b19173']) if u>.28 else pick([dark,'#49514a','#575b51'])
            circle(a+r(-8,8),b+r(-7,8),r(8,17)+u*31,co,r(7,14)+u*16)
        for i in range(50):
            a=r(560,894);u=(a-560)/330
            varnish(a,-198-u*86+sin(u*8)*12+r(-30,28),r(10,68),pick(['#806e53','#b69d79','#636756','#dcad6f']),r(.7,2.5))
    # 桥楼天线
    line(ink,3.1,(499,-184),(499,-290));line(ink,2.1,(512,-185),(512,-275))
    line(ink,2,(474,-255),(534,-255));line(ink,2,(478,-276),(509,-276))
    line(ink,1,(474,-255),(499,-285),(534,-255))
    circle(499,-291,3,black);flags(500,-288,.88,red2)
    for a in [475,489,527,554,614]:line(ink,1.3,(a,-171),(a,-ri(216,258)))
    rope(132,-285,499,-277,39,1.1);rope(347,-256,499,-254,17,1)
    rope(499,-288,675,-111,4,1.1)
    # 烟囱和船尾救生艇
    poly(ink,(547,-133),(558,-208),(604,-209),(599,-132))
    poly(red,(555,-179),(559,-196),(602,-196),(599,-174))
    poly(orange,(555,-179),(559,-196),(571,-196),(569,-179))
    rect(556,-212,50,5,ink)
    for j in range(6):
        line(wood,.85,(572+j*4,-194),(570+j*4,-177))
    line(cream,2,(564,-168),(560,-148))
    for d in range(2):
        a=586+d*49
        line(ink,3,(a,-80),(a,-141),(a+9,-145),(a+15,-145))
        line(ink,1.15,(a+12,-146),(a+11,-120))
    poly(ink,(576,-123),(657,-125),(642,-102),(594,-106))
    poly(orange,(579,-120),(652,-122),(642,-111),(596,-112))
    line(lit,2,(580,-123),(653,-125))
    for a in [595,636]:line(black,1.6,(a,-123),(a+2,-107))
    for d in range(3):
        xx=464+d*7;yy=-135-d*29
        poly(ink,(xx-5,yy),(xx+59,yy-6),(xx+116,yy-4),(xx+114,yy+37),(xx-4,yy+40))
        poly(litSide,(xx,yy+3),(xx+56,yy-3),(xx+56,yy+30),(xx,yy+37))
        poly(pale,(xx+57,yy-3),(xx+110,yy),(xx+108,yy+25),(xx+57,yy+30))
        for i in range(6):rect(xx+4+i*8.65,yy+7-i,5.9,8 if d==2 else 5,ink)
        for i in range(5):rect(xx+61+i*10,yy+4+i*.5,7 if d==2 else 5,8 if d==2 else 5,ink)
        line(black,4,(xx-9,yy+1),(xx+55,yy-6),(xx+119,yy-4))
        handrail(xx+56,yy-5,xx+116,yy-3,9,7.5)
        if d!=2:
            line(ink,2,(xx+106,yy-3),(xx+85,yy+24))
            line(ink,1.2,(xx+101,yy-5),(xx+80,yy+22))
            for j in range(5):line(ink,1,(xx+86+4*j,yy+20-j*5),(xx+80+4*j,yy+20-j*5))
    rect(500,-211,31,11,ink);rect(505,-209,22,6,litSide)
    handrail(468,-192,535,-199,8,8)
    for a in [459,454,449]:
        rect(a,-134+(459-a)*4,18,3,ink)
    # 集装箱的吊耳与筋板
    for i in range(8):
        a=73+i*49; b=-106+i*2
        n=2 if i in [1,3,4,6,7] else 1
        for j in range(n):
            top=b-j*25
            rect(a-2,top-1,53,28,ink);rect(a,top+2,46,22,pick([red,wood,jade,'#a45831','#2c5652']))
            for z in range(7):line(ink,1.55,(a+z*6+4,top+3),(a+z*6+4,top+20))
            line(amber,1,(a,top+2),(a+44,top+2))
            rect(a+4,top+4,6,4,sand)
    # 前甲板和舷梯
    derrick(140,-100,1.14)
    derrick(339,-91,.97,False)
    line(ink,3.8,(38,-117),(35,-222))
    line(ink,2,(20,-197),(53,-197));line(ink,1.2,(35,-224),(6,-128))
    flags(36,-222,.52,red)
    for a,b,c,d,m in [(35,-218,140,-302,14),(35,-215,140,-266,7),(140,-305,339,-253,21),(339,-253,482,-198,9),(140,-305,5,-130,5),(339,-253,256,-93,5),(143,-264,212,-89,4),(36,-218,82,-125,4),(489,-267,401,-94,6)]:
        rope(a,b,c,d,m,1.15)
    for x1 in (392,407,442,543,638,657,661):
        wharfMan(x1,-92 if x1<470 else -85,r(.49,.77))
    handrail(4,-130,108,-116,14,10)
    handrail(108,-116,252,-91,15,8)
    handrail(252,-92,455,-83,26,8)
    handrail(573,-83,686,-85,18,9)
    line(ink,3,(664,-85),(665,-150));flags(665,-149,.73,red2)
    # 船壳，左舷分色；防锈吃水带
    poly(black,(-12,-137),(73,-132),(110,-121),(114,-110),(182,-97),(399,-89),(571,-86),(691,-89),(684,-36),(658,-19),(614,-14),(528,-9),(124,5),(26,2),(16,-53))
    poly('#1d4142',(-7,-133),(64,-127),(106,-117),(111,-106),(186,-96),(488,-84),(678,-85),(674,-63),(464,-67),(202,-69),(72,-74),(29,-61))
    poly('#152f32',(70,-126),(106,-117),(111,-106),(280,-91),(678,-82),(646,-36),(252,-44),(96,-59))
    poly('#59291f',(25,-20),(130,-22),(410,-30),(677,-35),(657,-19),(516,-11),(97,2),(29,4))
    poly(red,(28,-16),(104,-18),(425,-27),(668,-32),(656,-21),(500,-14),(145,0),(31,1))
    poly(orange,(28,-15),(60,-16),(32,0));line(gold,1.8,(-8,-134),(73,-128),(107,-118))
    line('#96a38b',1.25,(26,-49),(80,-54),(333,-53),(666,-52))
    line('#ecba72',1.85,(109,-109),(180,-97),(350,-90),(682,-86))
    for i in range(85):
        a=r(45,650);y=r(-68,-40)
        line(pick([ink,deep,'#244344',black]),1,(a,y),(a+r(4,38),y+r(-.6,.6)))
    for a in range(71,646,24):
        line('#254044',1,(a,-78),(a+1,-30))
        if a<115:continue
        b=-87+(a-170)*.027
        circle(a,b,2.3,black,1.7)
        if ri(0,3)==0:line('#93573a',1.6,(a,b+1),(a+1,b+r(4,12)))
    for a in [35,58,83,597,629,649,665]:
        b=-111 if a<95 else -77
        circle(a,b,5.7,gold,3.7);circle(a,b,4.6,black,3)
    # 船锚、船名
    circle(31,-79,8,black);line(sand,1.5,(27,-80),(31,-84),(35,-80))
    line(black,4,(31,-80),(34,-62));line(black,4,(26,-69),(34,-60),(44,-65))
    line('#98a794',1.1,(25,-67),(33,-60),(43,-64))
    txt(77,-87,'丰 城',21,cream,angle=-4)
    for a in [55,552]:
        for i in range(8):rect(a,-18-i*3.8,3 if i%2 else 6,1,pale)
    # 船首水花与船尾尾流
    wake(12,0,685,12,cream,sea)
    for i in range(130):
        a=r(-15,150);b=r(-14,9)-16*math.exp(-(a-34)**2/270)
        circle(a,b,r(.35,2.3),pick([cream,cream,blue,grey]))
    for z in range(11):
        a=r(15,53);b=r(-13,4)
        poly(cream,(a,b),(a-7,b-r(7,19)),(a+4,b-r(4,15)),(a+r(33,127),b+10))
    restore(t)
def swell(y,x,w,h,c,accent,bg):
    outline=[]
    for i in range(42):
        f=i/40; z=f**1.25*(1-f)**2 if f<=1 else 0
        outline.append((x+f*w,y-z*h*8.3+sin(14*f)*h*.045))
    poly(c,*outline,(x+w,y+h*.5),(x,y+h*.3))
    for i in range(20):
        j=ri(0,14);k=ri(18,40);d=r(-.05,.64)*h; cc=pick([accent,bg,accent,c])
        line(cc,r(.6,2.6),*[(a+d*.18,b+d) for a,b in outline[j:k]])
    for i in range(18):
        a,b=pick(outline[10:23])
        varnish(a,b-r(-1,2),r(2,w*.18),pick([cream,bg,accent]),r(1,5))
def cover(mobile=False):
    Plate(900 if mobile else 1600,1500 if mobile else 900,cream,2,431)
    horizon=1020 if mobile else 581
    gradient(0,horizon,'#e2bd82','#f9e9b6')
    gradient(horizon*.63,horizon,'#efca88','#f29751')
    # 海天间的细木纹与夕照
    for i in range(1850):
        x=r(-160,W); y=r(0,horizon)
        varnish(x,y,r(4,170),pick(['#dfad6d','#f9df9f','#f4d89e','#efc685','#f6dfb5']),r(.13,.75))
    if mobile:
        sun(594,766,205,'#db4b29');clouds(118,576,355,102,'#fde7ad','#e2a866');clouds(706,450,301,70,cream)
    else:
        sun(1182,307,203,'#dc4a26')
        clouds(1498,149,417,86,'#fae7b6','#dfaf76')
        clouds(700,66,470,65,'#eed5a2','#f6e3b5')
        clouds(750,320,387,67,'#f9e3a9','#c89b57')
        clouds(106,435,314,42,'#f6dd9e','#ddaf67')
        clouds(83,68,169,55,'#e8c98e','#f1d393')
    for i in range(48):
        y=horizon-r(18,175);x=r(0,W);varnish(x,y,r(30,330),pick(['#f8dda1','#e9be7f','#e3a25c']),r(1,3))
    mountain(horizon-93,82,'#c08e59',9,top=lambda x:max(0,x/W-.76)*218,accent='#d59d5b')
    for i in range(24):
        varnish(r(0,W),horizon-r(26,82),r(45,425),'#e6b475',r(.5,2))
    mountain(horizon-56,62,'#948665',1.9,top=lambda x:max(0,.19-x/W)*160,accent='#ae9561')
    mountain(horizon-21,44,'#526d62',1.65,trees=True,accent='#7e8265')
    for i in range(int(W/24)):
        x=r(0,W);y=horizon-r(1,15)
        if x/W>.45:continue
        rect(x,y,16,12,'#405b52')
        poly(dark,(x-5,y),(x+18,y),(x+13,y-5),(x+2,y-5))
    waves(horizon,H,'#679084','#103642',W*.69)
    for x0,s in [(.04,.18),(.361,.32),(.425,.21),(.186,.44),(.54,.2),(.969,.46)]:
        if mobile and x0<.86:continue
        junk(x0*W,horizon+14+s*30,s,dark,'#386158',True)
    if not mobile:
        freighter(674,664,1.17)
        skiff(377,703,1.25);wake(293,708,243,12)
    else:
        freighter(70,1123,1.07)
    for i in range(27):
        y=r(horizon+130,H+43); x=r(-210,W+55)
        swell(y,x,r(153,482),r(17,70),pick([deep,dark,ink]),pick([sea,jade,blue]),pick([jade,sea,cream,dark]))
    if not mobile:
        junk(72,749,.95,deep,'#764634');wake(4,749,148,18)
        skiff(1371,810,1.6,deep);wake(1244,813,263,22)
    else:
        skiff(643,1275,1.7,deep);wake(516,1279,264,23)
    for i in range(12):
        swell(r(H-41,H+53),r(-270,W+15),r(280,510),r(24,69),deep,jade,ink)
    for x,y,k in [(721,239,.8),(772,193,1.8),(821,173,.9),(800,238,.78),(857,149,1.02),(910,183,.59),(1358,78,.66),(1392,66,.5),(455,471,.51),(482,460,.73)]:
        if mobile:bird(x*.79,y+446,k,ink,r(-4,4))
        else:bird(x,y,k,ink,r(-4,4))
    return finish('cover-tall' if mobile else 'cover',1260 if mobile else 2320,92,1.03,.78)
def wordmark():
    # 手写标题做成独立透明版，分辨率不依赖玩家的本机字库
    for name,words,size,colors in [('name','临高启明',310,[deep]),('name-light','临高启明',310,[cream])]:
        word=Image.new('RGBA',(1200,380))
        for i,ch in enumerate(words):
            s=[330,312,318,322][i]
            a=Image.new('L',(460,460))
            ImageDraw.Draw(a).text((222,222),ch,font=ImageFont.truetype(str(FONT),s),fill=255,stroke_width=2,anchor='mm')
            a=a.rotate([6,-4,3,-3][i],Image.Resampling.BICUBIC)
            box=a.getbbox();a=a.crop(box)
            a=a.resize(([273,259,277,286][i],[302,306,271,290][i]),Image.Resampling.LANCZOS)
            mask=np.asarray(a,dtype=np.float32)
            n=np.random.default_rng(i)
            f=noise(n,85,140,a.width,a.height)
            mask=np.clip(mask-((f>1.75)*90+np.clip(n.normal(size=f.shape)-1.76,0,1)*232),0,255).astype(np.uint8)
            word.paste(colors[0],([9,302,589,886][i],[53,12,72,27][i],[9,302,589,886][i]+a.width,[53,12,72,27][i]+a.height),Image.fromarray(mask))
        # 以 alpha 通道控制飞白，避免投影渗入边缘
        aa=word.getchannel('A')
        solid=Image.new('RGBA',word.size,colors[0]);solid.putalpha(aa)
        solid.save(DEST/(name+'.webp'),lossless=True)
def checkcover():
    cover()
    cover(True)
    wordmark()
if __name__=='__main__' and ('cover' in sys.argv or 'all' in sys.argv):checkcover()

# 横幅插画约 2.57:1，叠印层按场景安排，不拿封面裁一块充作各章。
def palm(x,y,k=1,c=ink,slant=1):
    t=local(x,y,k*slant,k)
    poly(c,(-9,4),(8,2),(-2,-58),(-2,-102),(11,-158),(6,-161),(-9,-109),(-14,-63))
    for j in range(17):
        a=(-7+((j-7)/8)**2*12);b=-8-j*8
        line(dark,1,(a-3,b),(a+2,b+1.3))
    for i,(a,b,lft) in enumerate([(89,-146,31),(74,-111,44),(49,-92,61),(54,-190,26),(4,-211,8),(-54,-194,21),(-72,-160,36),(-68,-123,46),(-35,-97,36),(-6,-105,25)]):
        dx=a-10;dy=b+156
        for j in range(20):
            z=j/20;z2=(j+1)/20
            ax=10+z*dx;ay=-156+dy*z-sin(pi*z)*lft
            bx=10+z2*dx;by=-156+dy*z2-sin(pi*z2)*lft
            line(c,2.5,(ax,ay),(bx,by))
            h=sin(pi*z)**.6*r(10,24)
            if ri(0,8)>0:poly(c,(ax,ay),(bx+dx*.105,by+h),(bx,by-2))
            if i in [3,4,5]:
                poly(c,(ax,ay),(ax+h*.44,ay-h*.37),(bx,by))
    for _ in range(4):
        circle(8+r(-4,4),-151+r(-4,5),3.7,c)
    restore(t)
def house(x,y,s=1,c=cream,roof=ink,storey=1,tile=True,lights=False):
    t=local(x,y,s)
    for i in range(storey):
        a=-46-51*i
        rect(-56,a,113,48,c)
        rect(-58,a+1,116,11,wood)
        rect(-60,a+2,120,5,roof)
        for j in range(5):
            k=-53+j*26
            rect(k,a,3,48,red if lights else wood)
            if j!=4:
                rect(k+6,a+14,16,28,ink)
                for v in range(3):
                    rect(k+6+v*5,a+15,3.3,17,amber if lights else blue)
                line(dark,2,(k+6,a+23),(k+22,a+23))
        if i:handrail(-58,a+46,58,a+46,12,14,wood)
        rect(-62,a+44,124,4,roof)
        poly(roof,(-76,a-13),(-62,a-8),(-40,a-14),(-28,a-26),(28,a-26),(40,a-14),(62,a-8),(76,a-13),(69,a-2),(51,a+3),(-51,a+3),(-68,a-2))
        if tile:
            for j in range(-10,11):
                line(jade,1.4,(j*3.4,a-23),(j*5.2,a-8),(j*6.6,a-4))
        line(gold,1.8,(-72,a-7),(-57,a-1),(52,a-1),(72,a-8))
        line(roof,3.5,(-39,a-29),(-32,a-25),(32,a-25),(39,a-29))
    restore(t)
def pagoda(x,y,s,c=ink):
    t=local(x,y,s)
    for i in range(6):
        size=31-i*3;y1=-i*19
        rect(-size*.69,y1-20,size*1.38,20,c)
        poly(c,(-size*1.13,y1-25),(-size*.91,y1-20),(-size*.5,y1-27),(0,y1-37),(size*.53,y1-27),(size*.97,y1-20),(size*1.15,y1-25),(size*.98,y1-17),(-size*.98,y1-17))
        for j in range(-1,2):rect(j*size*.37-1,y1-12,3,5,amber)
    line(c,2,(0,-129),(0,-145));circle(0,-139,2,c)
    restore(t)
def tent(x,y,s=1,fab='#c6955d',edge=dark):
    t=local(x,y,s)
    for a in [-88,-57,14]:line(edge,1,(a,0),(a+38,-69))
    poly(edge,(-68,0),(-39,-73),(45,-66),(78,-4),(56,1))
    poly(fab,(-62,-6),(-38,-69),(43,-64),(66,-5))
    poly('#966439',(-63,-3),(-38,-69),(-6,-2))
    poly(ink,(-52,-4),(-38,-61),(-20,-3))
    for i in range(4):
        a=-37+i*20;line('#795839',1.25,(a,-65),(a+26,-7));line(pale,1.4,(a+5,-62),(a+31,-8))
    for a in [-15,16,43]:line(edge,.86,(a,-63),(a+45,0))
    restore(t)
def pole(x,y,s=1,c=ink):
    t=local(x,y,s)
    rect(-3,-128,7,128,c)
    for b in [-122,-104]:
        rect(-27,b,53,4,c)
        for a in [-22,-13,14,22]:
            rect(a-1,b-5,4,6,c);circle(a,b-6,3,c)
    restore(t)
def lantern(x,y,s=1):
    t=local(x,y,s)
    rect(-2,-26,4,55,ink)
    rect(-10,-20,20,7,red)
    circle(0,0,18,red2,14)
    circle(-2,0,11,orange,14);circle(-2,-1,7,amber,12)
    for i in range(-2,3):
        line(red,1.1,(i*4,-13),(i*7,0),(i*4,14))
    rect(-10,13,20,5,wood)
    for i in range(-2,3):line(red,1,(i*2,16),(i*2,28))
    restore(t)
def grove(x,y,sz,c=dark,b=green):
    t=local(x,y,sz)
    poly(c,(-7,1),(-4,-44),(-19,-76),(-1,-54),(19,-84),(4,-49),(6,0))
    for _ in range(50):
        a=r(-36,36);d=r(6,17)
        f=-61-r(1,29)*(1-abs(a)/41)
        circle(a,f,d,pick([b,c,c]),d*.71)
    restore(t)
def rushes(x,y,w,h,c=ink):
    for i in range(int(w/2)):
        a=x+r(0,w);b=y+r(-1,4); u=r(-.4,.6)*h;v=r(.12,1)*h
        poly(c,(a,b),(a+u,b-v),(a+u*.3+1.85,b-v*.41),(a+4,b))
        if ri(0,2)==0:line(c,1.6,(a+u,b-v),(a+u+3,b-v-4))
def sceneSky(night=False,tint=None):
    gradient(0,240,('#10323e' if night else tint or '#edbe7a'),('#558487' if night else '#fbe7ae'))
    xx=pick([130,190,225,627,682])
    if night:circle(xx,86,42,'#f4dc95')
    else:sun(xx,97,57,red2)
    for j in range(6):
        clouds(r(0,W),r(26,164),r(74,245),r(15,59),('#527371' if night else '#fff1c4'))
    for i in range(6):bird(r(197,530),r(28,87),r(.34,.79),dark,r(-2,3))
    mountain(156,78,('#3a6061' if night else '#b39d68'),r(0,6.26),232,accent=('#486e70' if night else '#cfb67c'))
    mountain(189,74,('#28515a' if night else '#657d68'),r(0,6.26),252,trees=True,accent=('#396061' if night else '#829578'))
    mountain(216,24,dark,r(0,6.26),269,trees=True)
def openAir(name,idx):
    Plate(820,320,cream,3,100+idx)
    night=name in ['gate','rain','feast','film']
    sceneSky(night, '#98b1a1' if name in ['field','pier','beach','road','drill','river'] else None)
    if name in ['ship','gate','junk','pier','canton','macao','yard','anchor','beach','river','dam','rain']:
        waves(221,320,'#446e6f' if night else '#73a28b',ink if night else dark,535,amber,1)
    if name=='ship':
        junk(77,234,.39,dark,wood)
        freighter(160,256,.77)
        skiff(70,291,.6)
        wake(195,262,534,13)
        for i in range(6):swell(ri(296,336),r(-55,770),r(207,310),r(16,32),dark,blue,jade)
    if name=='gate':
        for w in range(150,0,-2):
            co=blend('#98d2b1','#163943',min(1,((154-w)/47)))
            circle(372,156,w,co,w*.947)
        for i in range(300):
            a=r(0,2*pi);d=r(131,163)
            x=372+d*cos(a);y=156+d*.947*sin(a)
            line(pick([cream,amber,grey,sea,orange]),r(.3,2),(x,y),(x+r(2,35)*cos(a),y+r(2,39)*sin(a)))
        for i in range(6):ring(372,156,ri(133,156),pick([cream,lit,sea,blue]),r(.45,1.8),r(131,145))
        for j in range(11):varnish(250+r(0,100),r(57,223),r(30,165),sea,r(.6,2))
        freighter(269,245,.65,False,blue);wake(191,266,493,24)
        for i in range(5):swell(ri(288,346),r(-155,740),r(207,350),r(33,80),ink,sea,blue)
    if name=='junk':
        pagoda(140,210,.8,dark);junk(138,258,.84,dark,wood);junk(437,286,1.72,ink,'#c1562b',True);junk(718,244,.72,dark,'#bf9559')
        wake(294,287,307,10);skiff(685,290,.58)
    if name in ['canton','macao']:
        if name=='canton':
            pagoda(249,148,.89,dark);pagoda(630,162,.8,dark)
            for a in range(-41,875,74):
                house(a,213,r(.6,.88),pick([sand,pale,grey]),dark,ri(1,2))
        else:
            for a in range(10,875,61):
                x=a-40; y=ri(137,184)
                rect(x,y,85,221-y,pick([cream,sand,grey]))
                poly(wood,(x-6,y+1),(x+44,y-23),(x+93,y),(x+35,y+3))
                for xx in range(6,83,18):rect(x+xx,y+8,10,23,dark)
            for a in [207,295]:
                rect(a-18,77,36,132,cream);circle(a,72,20,wood)
                rect(a-20,73,40,5,ink);line(ink,2,(a,35),(a,54));line(ink,2,(a-6,42),(a+6,42))
                circle(a,94,7,dark);rect(a-7,94,14,12,dark)
            rect(224,110,53,94,cream)
            poly(gold,(222,111),(253,82),(279,111))
            circle(251,129,10,dark)
            rect(240,166,24,50,dark);circle(252,166,12,dark)
        rect(0,210,W,13,ink); handrail(0,212,W,212,80,9)
        for a in range(7):junk(ri(60,750),ri(233,256),r(.22,.56),dark,pick([sand,wood,orange]))
        junk(554,277,1.25,ink,wood,True)
        skiff(235,272,1);skiff(375,307,.68)
        for x0 in [52,779]:
            line(ink,12,(x0,-11),(x0+11,330));rope(x0,24,854-x0,7,84,2.7)
            lantern(x0+51 if x0==52 else x0-60,66,1.3)
    if name=='pier' or name=='beach':
        freighter(226 if name=='pier' else 360,232,.4 if name=='pier' else .31,False)
        if name=='pier':
            poly(wood,(85,320),(555,223),(604,221),(385,320));poly(ink,(378,320),(605,223),(603,233),(414,320))
            for i in range(14):
                p=(i/14)**1.72;a=553-p*474; y1=222+p*98
                line(ink,2.45,(a,y1),(604-p*233,y1))
            for p in [.11,.22,.43,.79]:
                x=607-p*237;y=222+p*98
                rect(x,y-23*p-16,5+10*p,54*p+26,deep)
            for x,y,s in [(327,290,1.84),(366,266,1.12),(493,241,.86),(472,251,1.2)]:wharfMan(x,y,s,ink,-1,True)
            rect(161,270,107,62,wood);rect(56,251,105,71,dark);rect(117,204,97,50,orange)
            for x,y in [(161,270),(56,251),(117,204)]:
                line(ink,5,(x,y+56),(x,y),(x+99,y),(x+99,y+54),(x,y+54),(x+99,y))
            derrick(65,254,1.28)
        else:
            poly(sand,(-60,237),(80,239),(136,257),(327,265),(493,302),(910,330),(-10,350))
            for a in range(300):
                x=r(0,500);y=r(242+x*.16,335)
                if y<320:varnish(x,y,r(1,13),pick([wood,cream,gold]),r(.5,2))
            tent(138,237,.6);tent(233,251,.64)
            for j in range(5):wharfMan(ri(165,340),ri(255,272),r(.58,1.05))
            palm(70,310,1.55,ink);palm(125,293,1.04,dark,-1)
        skiff(641,274,.81);palm(796,296,1.39,ink,-1);rushes(713,321,151,38)
    if name=='river' or name=='dam':
        for j in range(4):
            a=100+j*146;b=201+4*j
            grove(a,b,.53,jade,dark)
        if name=='dam':
            rect(117,146,514,80,'#8c7961');rect(117,140,526,8,dark)
            for i in range(8):
                x=168+56*i
                rect(x,151,44,80,ink)
                for j in range(13):
                    line(pick([cream,blue,grey]),r(1,5),(x+j*3,157),(x+j*3+5,196),(x+j*3+20,242))
            house(648,228,.95,pale,deep,1)
            for x,y,s in [(59,275,1.9),(326,147,.65),(623,146,.58)]:pole(x,y,s)
            for yy in [0,16,28]:
                rope(42,41+yy,321,71+yy*.43,39,1)
                rope(321,71+yy*.43,617,76+yy*.38,29,1)
                rope(617,76+yy*.38,825,44+yy*.61,13,1)
            wake(187,243,467,17)
        else:
            poly(blue,(0,139),(150,179),(245,195),(471,205),(825,159),(840,293),(-23,264))
            for i in range(5):
                y=198+i*15
                for j in range(9):
                    a=r(-70,800); w=r(41,163)
                    poly(pick([dark,green,jade]),(a,y),(a+w*.8,y-3),(a+w,y+.7),(a+w-2,y+11),(a+4,y+7))
                for k in range(29):
                    a=r(116,678)
                    line(pick([cream,grey,pale]),r(.6,4.3),(a,y-3),(a+13,y+12))
            for i in range(13):grove(r(0,165) if i<7 else r(633,838),r(176,230),r(.33,1.1),dark,green)
        for j in range(36):
            x=r(0,W);y=r(277,347);k=r(.18,.8)
            t=local(x,y,k)
            poly(ink,(-87,0),(-55,-33),(16,-48),(73,-22),(85,-1),(13,4))
            poly(jade,(-85,-1),(-55,-33),(15,-47),(-36,-15))
            restore(t)
        palm(746,238,1.0);rushes(-8,319,188,51);rushes(697,318,149,39)
    if name=='yard':
        for x in range(9,874,67):
            line(ink,7,(x,166),(x+2,297));line(dark,4,(x,183),(x+63,254))
        for y in (168,214,235):line(deep,5,(34,y),(741,y))
        poly(wood,(106,118),(340,154),(604,136),(679,112),(627,188),(511,213),(180,216))
        for n in range(7):
            line(ink,1.7,(117+10*n,126+12*n),(282,166+n*8),(514,154+n*8),(678-8*n,115+n*11))
        for j in range(17):
            x=171+j*26; line(ink,7,(x,96+13*sin(j/5)),(x+11,216))
        for x in [48,584]:
            line(black,6,(x,230),(x+91,36),(x+153,222));line(ink,3,(x+19,63),(x+166,37))
            rope(x+89,48,x+193,146,12,2)
        for x in [156,259,417,475,623]:wharfMan(x,228,1.63)
        skiff(306,281,1.4);wake(225,294,210,8)
    if name in ['field','camp','tent','road','school','drill','smoke','flag','yamen','street','hall','feast','film','forge']:
        gradient(204,320,'#a39a64' if not night else jade,'#d5a557' if not night else dark)
        for _ in range(320):
            x=r(0,W);y=r(212,320);varnish(x,y,r(1,54),pick([gold,wood,jade]) if not night else pick([sea,jade]),r(.4,2))
    if name=='field' or name=='road':
        house(528,199,.56,cream,dark);house(440,206,.44,pale,dark)
        for j in range(14):grove(r(83,440),ri(180,199),r(.31,.52),green,jade)
        if name=='field':
            for j in range(6):
                for z in range(2):
                    a=197+j*26
                    poly([green,'#b5af5e'][z],(-7,a+z*4),(837,a+13+z*4),(834,a+25),(-7,a+7))
            for j in range(30):
                x=ri(-20,870); y=ri(220,321);rushes(x,y,ri(8,54),ri(5,25),pick([green,wood,dark]))
            for x in [220,365,565]:
                y=ri(235,265); wharfMan(x,y,1.44)
                poly(orange,(x-18,y-33),(x,y-45),(x+16,y-33))
                line(ink,2,(x+9,y-16),(x+30,y+2))
        else:
            poly(pale,(358,196),(389,196),(548,227),(366,251),(639,322),(-4,323),(423,226))
            line(wood,3,(27,320),(445,226),(367,197))
            for p in range(4):
                x=485+p*82;pole(x,227+p*24,.55+p*.32)
                if p<3:rope(x,160-p*15,x+82,146-p*15,26,1)
            for j in range(11):wharfMan(ri(341,463),ri(229,262),r(.48,.86),ink,-1,True)
            truck(216,293,1.2)
        palm(101,304,1.32,ink);palm(724,278,1.07,dark,-1)
        rushes(3,320,144,52);rushes(630,321,199,60)
    if name in ['camp','tent','drill','smoke','flag','rain']:
        if night:rect(0,245,820,75,'#284b4c')
        for j in range(11):
            tent(ri(64,737),ri(190,227),r(.37,.69),pick([gold,sand,blue]))
        if name in ('camp','rain','smoke'):
            watch(588,213,.95);watch(114,221,.84)
            for j in range(70):
                rect(7+j*12,175,9,48,wood)
                poly(wood,(7+j*12,177),(12+j*12,166),(16+j*12,177))
            line(ink,4,(10,184),(817,184));line(ink,4,(10,210),(817,210))
            rect(318,171,119,54,ink)
            for i in range(14):wharfMan(ri(267,538),ri(224,300),r(.68,1.93),deep,-1,ri(0,3)==1)
        if name in ['tent','camp','rain']:
            if name=='tent':
                tent(114,234,1.52);tent(326,258,1.85);tent(616,236,1.44);pole(432,254,1.78)
                rope(436,36,830,76,51,1.7);lantern(498,114,.88)
            else:tent(707,242,1.08)
            for x1 in [108,209,560,663]:wharfMan(x1,ri(246,294),r(1.32,2.43),ink,1,True)
            palm(45,282,1.24,ink);palm(786,248,1.05,dark,-1)
        if name in ['drill','flag','smoke']:
            for a in [130,243,711]:pole(a,218,1)
            for i in range(4):
                for j in range(11):
                    k=.78+i*.27
                    x=252+j*42-i*32;y=218+i*21
                    wharfMan(x,y,k,ink,1,True)
                    line(deep,2.3,(x+5,y-4),(x+1,y-34*k))
            if name=='smoke':
                for i in range(75):
                    d=r(0,1);x=470+226*d+r(-96,87);y=177-141*d+r(-22,24)
                    circle(x,y,r(4,48),pick(['#4a534c','#786e55','#826c4b','#57615c']))
                for j in range(26):
                    x=ri(416,627);poly(pick([orange,red,amber]),(x-17,201),(x+8,ri(130,177)),(x+8,199))
            line(ink,7,(133,310),(129,28))
            flags(130,36,4.1,red2,1)
        if night:
            for j in range(630):
                x=ri(0,820);y=ri(0,320);line(pick([blue,jade,grey]),r(.3,.89),(x,y),(x-6,y+21))
        rushes(617,325,206,31,ink);rushes(-9,323,184,36,deep)
    if name in ('yamen','street','school','hall','feast','film'):
        if name in ('yamen','street','school'):
            pagoda(684,160,.83,dark)
            for x in range(33,850,91):house(x,205,.87,sand,ink,1)
            for a in range(15):wharfMan(ri(64,770),ri(218,258),r(.85,1.32))
            if name=='street':
                for x,y,sc in [(37,264,1.55),(201,231,1.18),(568,225,1.08),(735,274,1.68)]:
                    house(x,y,sc,pale,ink,2,True,True)
                for x in [85,153,659,799]:lantern(x,188,1.23)
                for x,c,dl in [(211,red,'茶'),(582,dark,'米')]:
                    rect(x,103,47,67,c);txt(x+24,133,dl,37,cream)
                for j in range(30):wharfMan(ri(0,840),ri(257,306),r(.94,2.38),ink,pick([1,-1]),ri(0,2)==1)
            else:
                house(400,236,2.26,cream,ink,2 if name=='yamen' else 1)
                rect(332,114,138,35,ink)
                txt(401,127,'临 高 县' if name=='yamen' else '学 堂',23,cream)
                for a in [196,224,538,576,620]:
                    wharfMan(a,ri(246,275),r(1.24,1.92),ink)
                for x in [-5,724,820]:grove(x,249,1.83)
                rushes(-3,330,221,46);rushes(611,333,271,33)
        else:
            for x in range(12,850,112):
                tent(x,207,.78)
                line(ink,2,(x,192),(x,89))
                flags(x,89,r(.57,1.15),red2)
            if name=='film':
                rect(216,46,391,188,ink);rect(225,55,373,170,'#fcebbd')
                t=local(345,202,.76)
                junk(19,0,1.1,dark,sea)
                skiff(201,0,1.41,ink)
                restore(t)
            elif name=='hall':
                rect(162,187,490,72,wood);rect(188,116,447,73,red);rect(183,103,457,17,ink)
                for i in range(8):wharfMan(249+44*i,186,1.12)
                rect(206,173,399,22,ink);rect(196,241,441,16,ink)
                for x in [144,672]:
                    line(ink,4.3,(x,193),(x,26));flags(x,29,2.10,red2)
            else:
                for x in [93,400,715]:
                    for i in range(34):
                        u=2*pi*i/34;ds=r(36,94)
                        h=86+x%41
                        col=pick([cream,orange,amber,lit])
                        line(col,1.5,(x+7*sin(u),h+7*cos(u)),(x+ds*sin(u),h+ds*cos(u)+10))
                        circle(x+(ds+6)*sin(u),h+(ds+6)*cos(u)+13,2.4,col)
                rope(-30,65,854,63,84,2)
                for x in range(0,881,60):
                    lantern(x,82+sin(x/820*pi)*82,r(.4,.9))
            for i in range(90):
                x=r(-4,830);k=r(1.7,3.1);y=r(256,356)
                circle(x,y-19*k,k*4,pick([dark,ink,deep]),k*4.9)
                circle(x,y-4*k,k*9,deep,k*11)
    return finish(name,952,86,.92,.63)
def truck(x,y,s):
    t=local(x,y,s)
    for a in [-53,59]:
        circle(a,-11,17,ink);circle(a,-11,8,grey);circle(a,-11,4,ink)
    rect(-83,-36,167,19,deep);rect(-90,-73,106,46,green)
    for i in range(7):rect(-85+i*15,-71,2,34,ink)
    poly(jade,(19,-73),(54,-73),(68,-51),(87,-47),(87,-28),(19,-28))
    poly(ink,(27,-70),(51,-70),(63,-51),(27,-51))
    rect(76,-45,8,6,lit);rect(18,-73,3,58,ink)
    restore(t)
def watch(x,y,s):
    t=local(x,y,s)
    for a in [-31,31]:
        line(ink,5,(a,0),(a*.67,-123));line(ink,3,(a,-32),(-a*.67,-116))
    rect(-35,-154,70,34,wood)
    rect(-36,-148,72,16,ink)
    poly(ink,(-45,-154),(0,-180),(44,-154))
    line(ink,3,(0,-175),(0,-209));flags(0,-207,.93,red2)
    restore(t)
outdoors='ship gate junk pier beach field river camp yamen street canton macao hall yard tent rain smoke drill dam road feast film school flag'.split()
if __name__=='__main__' and ('land' in sys.argv or 'all' in sys.argv):
    for j,f in enumerate(outdoors):openAir(f,j)


def plane(x,y,k=1,up=0):
    t=local(x,y,k)
    poly(ink,(-135,-54),(100,-68),(132,-34),(135,53),(-105,68),(-136,33))
    poly(pale,(-133,-52),(99,-65),(129,-35),(131,48),(-102,64),(-133,30))
    for i in range(5):line(wood,.85,(-114,-39+16*i),(87,-48+16*i))
    restore(t)
def ledger(x,y,k=1,c=dark,cap='记事'):
    t=local(x,y,k)
    poly(ink,(-99,-50),(38,-78),(107,41),(104,56),(-33,89),(-97,-35))
    poly(cream,(-93,-46),(39,-71),(105,39),(101,53),(-33,85),(-93,-34))
    for i in range(5):line(wood,1,(-31,72+2.35*i),(105,41+2.29*i))
    poly(c,(-102,-52),(39,-80),(106,41),(-36,75))
    line(black,2,(-87,-54),(-24,70))
    for j in range(7):
        dx=j*9;ay=-46+j*17
        line(pale,2,(-98+dx,ay),(-86+dx,ay-2))
        circle(-86+dx,ay-2,2,black)
    if cap:
        poly(cream,(-11,-57),(24,-66),(65,3),(28,12))
        line(red,1,(-7,-55),(22,-62),(59,1),(30,8),(-7,-55))
        for i,word in enumerate(cap):
            txt(14+i*17,-44+i*29,word,26,ink,18)
    restore(t)
def stampRect(x,y,s,txts,c=red):
    t=local(x,y,s)
    line(c,2,(-22,-22),(22,-22),(22,22),(-22,22),(-22,-22))
    for i,ch in enumerate(txts[:4]):txt(-10+i%2*20,-10+i//2*20,ch,18,c,0)
    restore(t)
def shadow(x,y,rx,ry):
    circle(x,y,rx,black,ry)
    for _ in range(38):
        a=x+r(-rx,rx*.6);v=y+r(-ry,ry)
        varnish(a,v,r(rx*.1,rx*.48),pick([ink,wood,dark]),r(.7,2))
def cot(x,y,k,c=cream,tea=False):
    t=local(x,y,k)
    shadow(9,0,85,11)
    circle(0,-6,33,ink,8);circle(0,-10,32,c,7)
    circle(0,-45,63,ink,37);poly(ink,(-65,-58),(65,-58),(59,-36),(-55,-36))
    circle(0,-46,60,c,34);rect(-62,-61,124,19,c)
    for j in range(8):
        a=-50+j*14
        if tea:circle(a,-32+6*sin(j/8*pi),4,blue,7)
        else:line(sand,2,(a,-58),(a*.7,-18))
    ring(0,-44,61,sea,2,19)
    circle(0,-61,66,ink,20);circle(0,-61,63,c,17)
    circle(0,-61,57,wood if tea else gold,13.8)
    if not tea:
        circle(0,-64,55,pale,20)
        for j in range(98):
            a=r(-48,48);b=r(-79,-59)+.004*a*a
            line(pick([gold,lit,cream,lit]),2,(a,b),(a+6,b+1))
    restore(t)
def jar(x,y,k=1,c=lit,lotus=False):
    t=local(x,y,k)
    shadow(4,0,84,13);circle(0,-7,42,ink,9);circle(0,-9,39,c,6)
    poly(ink,(-38,-7),(-60,-82),(-16,-99),(-19,-136),(20,-136),(16,-99),(61,-82),(38,-7))
    circle(0,-62,66,ink,54);circle(0,-61,62,c,51)
    poly(c,(-37,-11),(-48,-58),(-13,-93),(-16,-133),(16,-133),(13,-93),(53,-57),(37,-11))
    poly(blue,(41,-96),(56,-76),(60,-52),(40,-20),(29,-15),(38,-32),(46,-62))
    for b in [-134,-129,-106,-101]:rect(-22,b,44,3,ink)
    for b in [-100,-95,-33,-26]:ring(0,b,49 if b>-50 else 47,jade if lotus else wood,2,8)
    if lotus:
        for i in range(8):
            a=-59+i*16;b=-65+12*sin(i*.88)
            for j in range(5):
                d=j*1.27;circle(a+5*cos(d),b+6*sin(d),4,dark,4.8)
            circle(a,b,2.2,cream)
            line(sea,2,(a,b+8),(a+7,-44))
    else:
        poly(red,(-29,-62),(-1,-89),(26,-65),(1,-39));txt(0,-63,'酒',31,ink)
    restore(t)
def coinstack(x,y,k=1,n=7,c=gold):
    t=local(x,y,k)
    shadow(3,0,34,9)
    for i in range(n):
        yy=-i*4
        circle(0,yy-4,28,ink,9);circle(0,yy-6,27,c,8)
        for j in range(6):line(ink,.74,(j*8-19,yy-4),(j*8-18,yy-2))
    rect(-7,-n*4-4,14,4,ink);ring(0,-n*4-2,22,wood,1,6)
    restore(t)
def sack(x,y,k=1,name='米',c='#deaf6d'):
    t=local(x,y,k)
    shadow(7,0,99,18)
    pp=[(-62,-2),(-76,-17),(-72,-82),(-34,-125),(-26,-135),(-36,-169),(-15,-159),(-2,-171),(8,-160),(31,-166),(20,-125),(54,-105),(70,-74),(74,-24),(69,-6),(0,0)]
    poly(c,*pp);line(ink,4,*pp,pp[0])
    poly(wood,(20,-125),(52,-101),(69,-71),(71,-25),(68,-7),(10,-4),(41,-14),(55,-41),(51,-96))
    for j in range(28):
        a=r(-55,4);y=r(-92,-27)
        line('#ac7848',1,(a,y),(a+13,y+6))
    for i in range(4):line(ink,2,(-31,-129+i*3),(28,-132+i*3))
    for i in [-1,1]:
        for j in range(5):line(wood,2,(i*j*4,-120),(i*r(15,40),-r(89,125)))
    ring(0,-60,44,dark,2,40);ring(0,-60,40,dark,1,37)
    txt(0,-60,name,51,dark)
    restore(t)
def box(x,y,k,c=jade,medical=False):
    t=local(x,y,k)
    shadow(13,0,192,21)
    poly(ink,(-141,-143),(-98,-166),(140,-151),(156,-131),(143,-6),(99,6),(-135,-10))
    poly(c,(-136,-141),(102,-125),(100,1),(-132,-15))
    poly('#7a4529' if not medical else dark,(104,-126),(151,-139),(140,-8),(103,1))
    poly(amber if not medical else blue,(-135,-143),(-97,-162),(143,-147),(101,-128))
    line(ink,4,(-137,-116),(103,-99),(150,-113))
    line(pale,1,(-134,-112),(100,-96),(147,-110))
    line(ink,8,(-43,-152),(-38,-184),(22,-180),(27,-148))
    line(gold,1,(-45,-173),(-40,-188),(24,-183),(28,-164))
    for a in [-98,64]:
        b=(a+98)*.07
        poly(dark,(a,-138+b),(a+35,-162+b),(a+53,-161+b),(a+18,-137+b),(a+19,-12+b),(a,-13+b))
        line(black,2,(a,-139+b),(a,-11+b))
        for j in [3,16]:line(gold,.9,(a+j,-137+b),(a+j,-16+b))
        rect(a-3,-108+b,24,28,black);rect(a,-106+b,18,24,gold);rect(a+4,-100+b,10,14,wood);circle(a+9,-95+b,2,ink)
    for i in range(55):
        a=r(-79,35);b=r(-87,-27)
        line(wood if not medical else sea,.95,(a,b),(a+r(4,17),b+.7))
    if medical:
        circle(-9,-59,37,pale)
        rect(-18,-85,18,53,red);rect(-36,-69,53,18,red)
    else:
        txt(-10,-61,'二〇〇',28,ink,angle=-3)
        line(black,2,(-49,-44),(26,-39))
        poly(cream,(52,-82),(98,-73),(80,-22),(42,-33))
        line(red,2,(54,-78),(94,-70),(78,-27),(45,-35),(54,-78))
        txt(69,-52,'行',22,ink,-12)
        rope(74,-82,72,-105,2,2)
    for i in range(4):line(black,1.5,(113,-86+16*i),(145,-95+16*i))
    restore(t)
def teapot(x,y,s=.93):
    t=local(x,y,s)
    shadow(1,0,113,13)
    ring(71,-67,46,ink,16,43);ring(71,-67,46,orange,10,43)
    poly(ink,(-70,-72),(-98,-79),(-137,-130),(-159,-130),(-150,-112),(-131,-70),(-76,-23),(0,-18))
    poly(wood,(-69,-67),(-103,-75),(-137,-126),(-151,-126),(-133,-82),(-84,-31),(-48,-30))
    circle(0,-64,89,ink,61);circle(0,-64,85,wood,57);circle(-7,-68,75,'#b55f36',51)
    circle(0,-110,67,ink,19);circle(0,-113,65,orange,15)
    circle(0,-132,13,ink,11);circle(0,-134,10,orange,7)
    line(sand,3,(-135,-121),(-111,-79),(-78,-65));ring(0,-89,79,gold,2,33)
    for j in range(9):
        line(wood,1,(-70+j*16,-75),(-66+j*14,-34))
    restore(t)
def kerosene(x,y,s=1):
    t=local(x,y,s)
    shadow(2,0,65,11)
    ring(0,-169,51,ink,3,58)
    ring(0,-93,49,ink,9,72)
    rect(-39,-138,77,95,dark);circle(0,-90,37,amber,63)
    circle(0,-78,21,lit,37);poly(lit,(0,-84),(-9,-105),(7,-132),(5,-95))
    for a in [-1,1]:
        line(ink,3.5,(a*33,-141),(-a*33,-41))
        line(cream,2,(a*23,-131),(a*26,-98))
    poly(ink,(-54,-144),(-23,-170),(-23,-186),(20,-186),(22,-170),(56,-145))
    rect(-33,-188,66,6,ink);line(amber,2,(-44,-150),(28,-151))
    poly(ink,(-60,-4),(-58,-26),(-37,-52),(38,-52),(55,-30),(61,-4))
    for i in [-41,-36,-14,-8]:line(wood,3,(-38,i),(51,i))
    restore(t)
def ropeRing(x,y,rad,c=gold):
    for k in range(5):
        ring(x+k*2,y-k*4,rad+k*2,ink,11,rad*.5)
        ring(x+k*2,y-k*4,rad+k*2,c,8,rad*.5)
        for i in range(40):
            a=2*pi*i/40
            tx=x+k*2+(rad+k*2-6)*cos(a);ty=y-k*4+(rad*.5-5)*sin(a)
            line(wood,1.36,(tx-3,ty-5),(tx+3,ty+5))
def prop(name,j):
    Plate(820,320,cream,3,849+j)
    warm=name in ('coin','scale','wine','book','tea','rice','letter','bowl','china','brick')
    night=name in ('lamp','forge','radio')
    if night:
        gradient(0,242,deep,jade)
        circle(466,141,180,dark);circle(466,137,126,'#5c6551')
    else:
        gradient(0,255,('#a86b3c' if warm else '#325763'),('#eeb267' if warm else '#80a290'))
    for i in range(18):
        a=i*56-69;b=ri(2,36)
        line(wood if warm else dark,r(1,5),(a,-2),(a-2,211))
        for q in range(3):
            line('#9f7548' if warm else jade,1,(a+b+q*2,r(0,50)),(a+b+q*2-2,r(83,188)))
    if name in ('case','scope','map','coat','anchor','glass','ticket'):
        rect(55,0,694,181,ink)
        rect(66,0,672,169,pale)
        sun(526,60,50)
        clouds(143,70,136,26,cream)
        mountain(125,45,'#858868',1.3,154)
        rect(0,140,820,39,sea)
        marks(66,143,677,24,125,cream)
        if name in ('case','map','ticket','scope'):freighter(119,158,.34,False)
        else:junk(624,157,.88,ink,wood)
        for x1 in (0,751):rect(x1,0,69,205,dark);rect(x1+18,0,6,205,black)
        for x1 in (56,176,638,737):rect(x1,0,10,187,ink)
        rect(0,169,820,27,ink);rect(0,174,820,3,wood)
    elif not night:
        for a in [51,698]:
            rect(a-5,-9,112,176,dark);rect(a,0,101,163,amber if warm else grey)
            for b in range(4):rect(a+3+b*29,-5,6,177,ink)
            for b in range(3):rect(a,14+b*51,105,4,ink)
        line(ink,12,(197,0),(197,200));line(ink,12,(652,0),(652,200))
    gradient(182,320,('#91623d' if warm else '#93643e') if not night else dark,('#553f2a' if warm else '#533c2a') if not night else ink)
    for b in [184,209,248,303]:
        line(black,2,(-9,b),(W+7,b-3));line(wood,2,(0,b+4),(W+6,b))
    for i in range(755):
        a=r(-10,W);y=r(183,320)
        varnish(a,y,r(3,97),pick([wood,black,dark,sand if not night else sea]),r(.4,1.25))
    if name=='case' or name=='med':
        if name=='case':
            box(230,233,.77,wood);box(456,273,1.21,'#bc7539')
            ropeRing(139,282,77)
            ledger(685,273,.57,dark,'')
            stampRect(683,265,.56,'行李托收',red2)
        else:
            box(347,265,1.17,sea,True)
            for x in (587,655):
                rect(x,150,49,112,ink);circle(x+24,157,25,ink)
                rect(x+10,114,29,34,ink);rect(x+5,114,38,9,red2);rect(x+3,169,42,70,cream)
                rect(x+14,194,20,5,red);rect(x+21,186,6,21,red)
            cot(134,260,.84,lit,True)
            for k in range(2):
                rect(382+74*k,247,93,34,pale);circle(380+74*k,264,22,cream,18);ring(380+74*k,264,17,wood,2,13)
    if name=='tea':
        ledger(674,222,.8,jade,'');teapot(416,257,1.48)
        for i in range(3):cot([173,252,595][i],[235,278,284][i],[.83,1.03,1.12][i],cream,True)
    if name=='wine' or name=='china':
        if name=='wine':
            jar(266,242,1.5,wood,False);jar(534,251,1.22,amber,False)
            cot(382,282,.9,cream,True);cot(642,254,.6,blue,True)
        else:
            jar(331,245,1.58,lit,True)
            jar(541,223,1.18,cream,True)
            for i in range(3):cot(190+163*i,281,.92,lit,True)
    if name=='bowl':
        sack(637,233,1.11);jar(168,237,1,dark)
        cot(415,283,2.05,cream);cot(233,277,1.01,blue)
        for dx in (0,14):
            line(ink,8,(430,171),(631+dx*1.31,31+dx))
            line(orange,4,(432,170),(630+dx*1.31,30+dx))
    if name=='rice':
        sack(216,218,1.05,'粮');sack(571,241,1.27,'米',sand);sack(390,281,1.44,'米')
        cot(663,281,.96)
        for i in range(38):
            x=r(182,510);y=r(289,308)
            line(pick([cream,gold,amber]),r(1,3),(x,y),(x+6,y+r(-4,4)))
    if name=='scale':
        sack(638,245,.91);sack(147,245,.81,'粮');coinstack(309,277,1.49,5)
        rect(390,47,14,206,ink);rect(335,257,135,18,black);rect(359,250,83,8,dark)
        line(ink,10,(160,53),(606,87))
        circle(397,71,19,ink);circle(397,71,12,amber);circle(397,71,7,black)
        for a,b in [(222,58),(565,84)]:
            for u in [-67,5,67]:line(ink,2,(a,b),(a+u,b+117))
            poly(ink,(a-73,b+113),(a+71,b+113),(a+45,b+137),(a-47,b+137))
            line(gold,3,(a-62,b+119),(a+62,b+119))
        circle(271,61,8,ink);coinstack(217,173,.89,6)
        for j in range(16):
            x=ri(513,604);yy=ri(169,194);circle(x,yy,10,gold,5)
        coinstack(482,268,1.1,8)
    if name=='letter' or name=='book':
        kerosene(177,248,.92);ledger(552,213,1.14,green,'公牍')
        if name=='letter':
            plane(384,224,1.3)
            poly(cream,(211,161),(518,138),(372,228))
            line(wood,2.3,(213,162),(372,228),(518,138))
            circle(370,221,22,red);ring(370,221,17,orange,1.75);txt(370,218,'封',24,gold)
        else:
            ledger(397,197,1.28,dark,'簿册')
            stampRect(447,239,1, '验讫存查',red2)
        for i in range(3):
            line([ink,wood,gold][i],[13,9,2][i],(486,290-i*2),(741,197-i*2))
        poly(ink,(482,282),(455,296),(486,295))


    if name=='lamp':
        ledger(236,246,.66,green,'');plane(560,257,1.1)
        kerosene(402,284,1.16)
        for i in range(200):
            angle=r(0,2*pi);l=r(90,220); a=410+cos(angle)*l;b=139+sin(angle)*l*.62
            if b<207:line(pick([gold,jade,wood]),.8,(a,b),(a+12*cos(angle),b+8*sin(angle)))
    if name=='ticket':
        plane(212,230,.88);plane(571,222,.8)
        rect(191,65,443,211,deep);rect(195,68,435,203,cream)
        for x,y in [(201,76),(206,81),(214,87)]:
            line(jade,2,(x,y),(827-x,y),(827-x,343-y),(x,343-y),(x,y))
        for x in range(213,620,10):
            ring(x,83,6,jade,1);ring(x,259,6,jade,1)
        for i in range(64):
            a=i*2*pi/64
            line(blue,1,(412+63*cos(a),174+38*sin(a)),(412+138*cos(a),174+72*sin(a)))
        circle(412,165,90,cream,67);ring(412,165,90,jade,3,67)
        sun(429,157,45,orange);rect(350,189,124,6,blue)
        t=local(420,202,.63)
        poly(dark,(-103,-34),(-43,-17),(79,-17),(107,-31),(87,-5),(50,0),(-89,0))
        line(dark,3,(-30,-116),(-30,-11));line(dark,3,(14,-128),(14,-12))
        for xx,yy in [(-33,-97),(19,-131)]:
            poly(sea,(xx,yy),(xx+45,yy+33),(xx+41,-33),(xx,-32))
            line(ink,1.5,(xx,yy),(xx+45,yy+33),(xx+41,-33),(xx,-32))
        restore(t)
        for x in [257,564]:
            for i in range(4):ring(x,165,25+i*2,jade,1,39+i*3)
        txt(256,161,'股',45,dark);txt(564,161,'票',45,dark)
        stampRect(542,224,.83,'穿越公司')
        for i in range(45):rect(340+i*3,232,ri(1,3),14,ink)
    if name=='map':
        rect(128,56,559,211,ink);rect(131,59,553,205,pale)
        for i in range(13):line(gold,1,(139+i*45,69),(139+i*45,262))
        for i in range(6):line(gold,1,(135,64+i*39),(680,64+i*39))
        poly(green,(132,78),(232,61),(329,68),(367,96),(358,116),(386,125),(367,141),(326,131),(291,111),(271,97),(255,111),(200,130),(147,105))
        poly(green,(226,266),(259,207),(283,189),(330,181),(351,182),(364,172),(400,166),(454,176),(479,189),(523,203),(552,262))
        for i in range(13):
            a=r(297,499);b=r(210,260)
            poly(jade,(a-9,b),(a,b-9),(a+14,b))
        for i in range(21):
            t=i/21;x=538-168*t;y=93+79*t*t
            circle(x,y,1.85,red)
        for xx,yy in [(487,149),(338,107),(381,225)]:ring(xx,yy,6,red2,2)
        txt(493,157,'琼 州 海 峡',18,ink,angle=2)
        txt(371,204,'临 高',19,black)
        line(ink,35,(130,54),(130,264));line(gold,29,(130,57),(130,268))
        line(ink,35,(687,54),(687,264));line(sand,29,(687,57),(687,268))
        compass(604,213,.85);ropeRing(149,279,50)
    if name=='scope':
        plane(333,238,1.1)
        compass(579,229,1.28)
        for b in [0,52]:
            t=local(314+b,225+b*.43,1.12)
            poly(ink,(-137,-9),(-88,-38),(105,-70),(129,-16),(-112,31))
            circle(-118,11,19,black,24);circle(-119,11,14,sea,17)
            poly(dark,(-65,-38),(57,-60),(73,-24),(-47,4))
            for x in [-68,41,75]:
                y=-23-x*.18;line(amber,9,(x,y-20),(x+11,y+23))
            circle(112,-42,33,ink,35);ring(112,-42,27,gold,2,29);circle(113,-42,22,sea,23);circle(110,-49,12,grey,8)
            restore(t)
    if name=='radio':
        shadow(391,252,264,31)
        poly(ink,(192,86),(239,55),(590,52),(625,72),(620,246),(584,268),(183,271))
        poly(dark,(200,84),(239,59),(589,57),(615,70),(581,84))
        rect(190,88,390,177,'#587467');rect(196,94,377,165,ink)
        rect(209,103,218,57,wood);rect(215,109,205,45,amber)
        for i in range(31):
            a=220+i*6.4;rect(a,112,1,14 if i%5==0 else 8,ink)
        line(red,3,(326,107),(333,157));line(ink,1,(218,136),(415,136))
        for i in range(18):rect(454,103+i*4,94,2,jade)
        for a,s in [(269,38),(367,21),(446,22),(528,26)]:
            circle(a,208,s+3,black);ring(a,204,s,sand,2);circle(a,204,s-5,dark)
            line(cream,2,(a,204),(a+6,207-s))
        for a in (215,562):circle(a,250,4,gold)
        line(ink,5,(246,59),(142,-32));line(cream,1,(244,59),(140,-32))
        ring(619,183,84,ink,12,94);ring(619,183,76,gold,2,87)
        for x in (556,691):
            circle(x,230,29,black,47);circle(x+8,229,21,jade,38);circle(x+11,228,17,ink,29)
        rope(563,245,765,270,51,4)
    if name=='coin':
        ledger(318,180,1.27,green,'银钱')
        sack(590,223,.88,'银',pale)
        for x,y,s,n in [(170,244,.94,7),(269,270,1.2,6),(405,255,1.4,13),(510,292,1.05,9),(620,261,1.1,6),(327,286,.9,2)]:
            coinstack(x,y,s,n,pick([grey,amber,gold]))
        for x,y in [(201,170),(453,122)]:
            poly(ink,(x,y),(x+86,y-6),(x+67,y+26),(x+21,y+29));poly(cream,(x+4,y+3),(x+82,y-1),(x+63,y+23),(x+23,y+26))
            circle(x+43,y-1,26,grey,16);circle(x+36,y-8,14,lit,6)
    if name=='anchor':
        ropeRing(224,249,99);ropeRing(270,264,107)
        line(ink,21,(488,68),(481,260));ring(490,64,22,black,11)
        line(ink,17,(413,106),(558,113));line(wood,3,(486,92),(480,251))
        line(ink,19,(371,198),(421,239),(481,265),(550,241),(595,191))
        for x,s in [(371,-1),(595,1)]:
            poly(ink,(x+s*29,160),(x-s*32,203),(x+s*18,218))
        rope(492,68,698,13,185,7,wood);rope(492,68,696,13,189,3,sand)
        rope(194,261,456,260,53,6,gold)
    if name=='glass':
        for x,y,k in [(199,260,.83),(491,239,.98),(348,275,1.25),(635,266,.67)]:
            t=local(x,y,k)
            shadow(4,0,63,11);poly(dark,(-55,-160),(-48,-1),(48,-1),(54,-160))
            poly('#6aab9a',(-51,-159),(-45,-6),(42,-6),(51,-158))
            poly('#a3c2a4',(-45,-159),(-41,-50),(24,-22),(43,-158))
            circle(0,-157,56,ink,19);circle(0,-157,54,lit,17);circle(0,-158,50,jade,13)
            line(cream,5,(-42,-143),(-35,-48));line(lit,2,(39,-138),(31,-28))
            circle(0,-8,48,ink,14);circle(0,-10,44,blue,11);ring(0,-12,39,cream,2,8)
            restore(t)
    if name=='coat':
        ledger(592,218,1,green,'军需')
        shadow(340,267,204,22)
        poly(ink,(117,227),(154,122),(248,72),(321,127),(439,197),(394,280),(172,278))
        poly(green,(121,225),(160,124),(244,77),(309,130),(429,196),(391,273),(172,273))
        for y in [198,216,249]:line(dark,5,(132,y),(382,y+11))
        circle(407,191,151,ink,40);circle(405,187,145,'#798059',36)
        circle(406,154,93,ink,85);circle(406,154,88,'#7c895f',80)
        rect(314,149,185,38,dark)
        for i in range(10):rect(318+18*i,153,11,22,green)
        line(sand,2,(340,119),(370,90),(405,79))
        rope(351,201,510,196,88,3,black)
        for a in [531,604]:
            poly(ink,(a,111),(a+58,111),(a+61,203),(a+109,234),(a+108,262),(a+4,263))
            line(wood,6,(a+7,121),(a+10,227),(a+28,245),(a+95,247))
            for i in range(6):line(sand,2,(a+31,132+i*12),(a+55,134+i*12))
    if name in ('gear','forge','brick'):
        if name=='brick' or name=='forge':
            for h in range(6):
                for a in range(-1,7):
                    x=a*139+h%2*70; y=214-h*44
                    c=pick([wood,'#a55934','#af6236','#aa4227']) if name=='brick' else pick([ink,dark,'#502f24'])
                    rect(x,y,136,41,c)
                    line(pick([orange,red]) if name=='brick' else wood,2,(x+3,y+2),(x+130,y+2))
                    marks(x+6,y+1,112,35,15,deep if name=='forge' else wood,1.4)
            if name=='brick':
                for a,y in [(105,224),(335,224),(271,158),(487,181)]:
                    poly(ink,(a,y),(a+48,y-36),(a+237,y-35),(a+235,y+29),(a+186,y+63),(a,y+65))
                    rect(a+3,y+2,177,58,'#ad4e2b')
                    poly(wood,(a+183,y),(a+233,y-33),(a+232,y+26),(a+182,y+61))
                    poly(orange,(a+3,y),(a+50,y-33),(a+226,y-31),(a+180,y))
                    marks(a+3,y+5,157,45,50,wood)
                    stampRect(a+51,y+31,.94,'百仞砖窑',ink)
            else:
                circle(412,188,164,black,161);rect(250,183,324,76,black);circle(410,201,135,'#7f3219',123)
                for i in range(90):
                    x=r(290,513);hh=r(40,152)
                    poly(pick([red,orange,red2,amber]),(x-17,245),(x+r(0,22),245-hh),(x+23,225))
                for i in range(60):
                    x=r(353,475);hh=r(40,127)
                    poly(pick([cream,amber,gold]),(x-18,245),(x+r(-20,0),274-hh),(x+19,236))
                for i in range(138):
                    a=r(270,580);b=r(3,231);line(pick([orange,amber,lit]),r(.3,2),(a,b),(a+4,b-10))
                rect(141,239,552,19,ink);rect(153,242,534,3,orange)
                line(black,14,(94,306),(367,216));line(wood,2,(100,309),(372,218))
        else:
            plane(386,226,1.45)
            for x,y,rad in [(309,164,99),(476,217,62),(562,102,57),(668,238,32)]:
                for i in range(14):
                    a=i*2*pi/14
                    line(ink,.29*rad,(x+.93*rad*cos(a),y+.93*rad*sin(a)),(x+1.17*rad*cos(a),y+1.17*rad*sin(a)))
                circle(x,y,rad,ink)
                ring(x,y,.87*rad,blue,2)
                for i in range(6):
                    a=i*2*pi/6
                    circle(x+rad*.56*cos(a),y+rad*.56*sin(a),rad*.2,sand)
                circle(x,y,rad*.29,wood);circle(x,y,rad*.18,deep)
                ring(x,y,rad*.3,amber,2)
            line(black,19,(109,94),(327,276));line(jade,6,(110,90),(326,272));ring(325,275,22,ink,11)
    return finish(name,952,86,.9,.62)
def compass(x,y,s):
    t=local(x,y,s)
    shadow(7,22,78,40)
    circle(0,0,72,ink);circle(0,-4,67,gold);circle(0,-4,61,ink);circle(0,-4,57,cream)
    for i in range(36):
        a=i*pi/18;d=42 if i%3==0 else 48
        line(ink,1.7,(d*cos(a),d*sin(a)-4),(54*cos(a),54*sin(a)-4))
    poly(red2,(29,-52),(-10,-6),(6,3));poly(ink,(-10,-6),(6,3),(-30,41))
    circle(0,-3,6,ink)
    restore(t)
props='case letter book radio map lamp scale coin bowl scope gear ticket tea china forge glass wine coat rice med anchor brick'.split()
if __name__=='__main__' and ('props' in sys.argv or 'all' in sys.argv):
    for j,f in enumerate(props):prop(f,j)
    for k,c in [('paper','#f4e5be'),('cloth','#182e32')]:
        Plate(431,421,c,1,407)
        for i in range(1300):
            a=r(0,W);b=r(0,H)
            line(pick(['#eedeb9','#e7dab9','#f6eccf'] if k=='paper' else ['#10272d','#1e353a','#1b3133']),1,(a,b),(a+r(-18,16),b+r(-10,11)))
        finish(k,474,80,.7,0)
