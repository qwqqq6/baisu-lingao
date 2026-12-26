#!/usr/bin/env python3
"""新编卷校书。源稿为 docs/新编/幕稿 ，离线网页读同一份静态数据。"""
import argparse
import collections
import json
from pathlib import Path
import re
import sys

HOME = Path(__file__).resolve().parents[1]
GAME = HOME / 'game' / 'sail'
DOC = HOME / 'docs' / '新编'
PRINT = GAME / 'assets' / 'prints'
BOOK = GAME / 'book' / 'collection.js'
CHINESE = '一二三四五六七八九十'
VOLS = {1:'启航', 2:'新世界'}

def check(test, text):
    if not test:
        raise ValueError(text)

def read(p):
    return p.read_text('utf-8')

def load_json(p):
    return json.loads(read(p))

def stringify(a):
    return json.dumps(a, ensure_ascii=False, separators=(',', ':')).replace('<',r'\u003c').replace('>',r'\u003e')

def threads_source():
    threads={}
    after=collections.defaultdict(list)
    for i in range(1,13):
        sid=f'S{i:02}'
        path=DOC/'支线'/(sid+'.txt')
        src=[s.strip() for s in read(path).splitlines() if s.strip()]
        head=src.pop(0)
        title,intro,refs=head[1:].split('|')
        check(head.startswith('#') and title and len(intro)<=40, '引题有误 '+sid)
        thread=threads[sid]=dict(id=sid,title=title,intro=intro,refs=refs.split(),ids=[],steps=[])
        track=collections.defaultdict(list)
        for j,row in enumerate(src):
            parts=row.split('|')
            cid,cond=parts[:2]
            anchor=parts[-1]
            check(len(parts)==13 and cid==sid+chr(97+j) and anchor!='B183k','支线编号或栏数有误 '+cid)
            check((cond=='?' or len(cond)>2) and (j or cond=='?'),cid+' 缺支线开篇')
            check(not cond.startswith('S') or cond.startswith(sid),cid+' 不能依赖别的支线')
            track[anchor].append(cid)
            thread['ids'].append(cid)
            after[anchor].append(('|'.join(parts[:-1]),sid))
        check(list(track)==sorted(track),sid+' 线索次序颠倒')
        check(list(track)==thread['refs'],sid+' 引题的相关牌须与实际挂接点一致')
        thread['steps']=[dict(anchor=k,ids=ids) for k,ids in track.items()]
        a,b=src[-2].split('|')[1],src[-1].split('|')[1]
        check(len(thread['steps'][-1]['ids'])==2 and a[:-1]==b[:-1] and a[-1]+b[-1]=='LR',sid+' 尾声应有两个去处')
        thread['hinge']=a[:-1]
    return threads,after

def asides_source(after):
    """同人插话依附于具体的必经场面。编号独立，可跨幕承接前面的抉择。"""
    ids=set()
    for path in sorted((DOC/'插话').glob('*.txt')):
        for row in read(path).splitlines():
            if not row.strip() or row.startswith('#'):continue
            p=row.strip().split('|')
            key,cond,anchor=p[0],p[1],p[-1]
            check(len(p)==13 and re.fullmatch(r'[CFKJQ][0-9]{2}[a-z]',key),path.name+' 插话需13栏和独立编号 '+key)
            check(anchor!='B183k' and key not in ids and (cond in ('*','?') or cond.endswith(('L','R'))),key+' 插话条件或编号不合')
            after[anchor].append(('|'.join(p[:-1]),'aside'))
            ids.add(key)
    return ids

def manuscript(path,after):
    for j,line in enumerate(read(path).splitlines(),1):
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        cid,cond=line.split('|')[:2]
        yield j,line,None,None
        if cid in after:
            check(cond=='*',cid+' 支线应接主线')
            for extra,sid in after[cid]:
                yield j,extra,sid,cid

def sidebook(w, cards, titles, scenes, art_map):
    """书后另订险情、关口、岔史。不可由卷中顺序游标直接摸出。"""
    stats,groups=set(w['stats']),set(w['groups'])
    cases={}
    endings={}
    def lines(kind, n):
        rows=read(DOC/kind/f'{n:02}.txt').splitlines()
        return [[s.strip() for s in row.split('|')] for row in rows if row.strip() and not row.startswith('#')]

    def addpicture(id,art):
        art=art_map.get(id,art)
        check(re.fullmatch(r'[\w-]+',art) and (PRINT/(art+'.webp')).is_file(),id+' 缺插图 '+art)
        return art
    def unique(key,title,body,hi):
        check(title not in titles and 3<=len(title)<=10,key+' 重题或长度不合 '+title)
        check(30<=len(body)<=hi and body not in scenes,key+' 场景不合 '+body)
        titles.add(title)
        scenes.add(body)
    def ending(eid,act,art,title,body,**kwargs):
        unique(eid,title,body,125)
        check(len(body)>=50 and eid not in endings and not any(c in body+title for c in '<>{}'),eid+' 结局有误')
        endings[eid]=dict(id=eid,act=act['id'],title=title,body=body,art=addpicture(eid,art),**kwargs)
    def add(cid,act,row,kind,**kwargs):
        check(cid not in cases and not any(c in ''.join(row) for c in '<>{}'),cid+' 符号有误')
        art,who,title,body,*options=row
        check(len(options)==6 and len(who)<=8 and all(row),cid+' 栏数或署名有误')
        unique(cid,title,body,90)
        sides=[]
        for label,raw,reply in (options[:3],options[3:]):
            check(3<=len(label)<=14 and 6<=len(reply)<=40,cid+' 批复或反馈长度不符 '+label+' '+reply)
            delta={}
            for v in raw.split():
                check(re.fullmatch(r'.[+-](?:[1-9]|1[0-2])',v) and v[0] in stats|groups and v[0] not in delta,cid+' 影响错误 '+v)
                delta[v[0]]=int(v[1:])
            check(1<=len(delta)<=4,cid+' 影响过多 '+raw)
            if 'key' in kwargs:
                check(kwargs['key'] not in delta,cid+' 不能重复计入主项')
            sides.append(dict(label=label,fx=delta,note=reply))
        check((set(sides[0]['fx'])|set(sides[1]['fx'])) & groups,cid+' 没有涉及任何一方')
        check(sides[0]['label']!=sides[1]['label'] and sides[0]['note']!=sides[1]['note'],cid+' 两案相同')
        check(kwargs.get('restore','L') in ['L','R'],cid+' 补救方向错误')
        cases[cid]=dict(id=cid,cond='!',special=kind,act=act['id'],art=addpicture(cid,art),who=who,title=title,
                        body=body,options=sides,**kwargs)
    for act in w['acts']:
        n=act['id']
        dangers=lines('险局',n)
        check([r[0] for r in dangers]==[k+x for k in w['stats'] for x in '-+'],f'第{n}幕险情次序不合')
        risk={}
        for i,r in enumerate(dangers):
            cid=f'X{n:02}'+chr(97+i)
            check(len(r)==14,cid+' 险局须14栏')
            key,high=r[0][0],r[0][1]=='+'
            risk[r[0]]=cid
            add(cid,act,r[1:11],'risk',key=key,high=high,restore=r[-1])
            ending('E'+cid[1:],act,r[1],r[11],r[12],kind='risk',key=key,high=high)
        path=lines('岔史',n)
        check([r[0] for r in path]==list('abcdefghABCD'),f'第{n}幕岔史行数次序不合')
        prefix=f'G{n:02}'
        suffix=f'W{n:02}'
        route={'d':['e','f'],'e':['g','h'],'f':['g','h'],'g':['A','B'],'h':['C','D']}
        act.update(risk=risk,tests=[prefix+k for k in 'abc'],detour=prefix+'d')
        for r in path:
            step=r[0]
            if step.isupper():
                check(len(r)==4,suffix+step+' 结局须四栏')
                ending(suffix+step,act,*r[1:],kind='branch')
                continue
            cid=prefix+step
            check(len(r)==12,cid+' 岔史须12栏')
            if step in 'ab':
                add(cid,act,r[1:11],'faction',key=act['target']['ab'.index(step)],restore=r[-1])
            elif step=='c':
                add(cid,act,r[1:11],'settle',restore=r[-1])
            else:
                check(r[-1]=='*',cid+' 岔史不再补救')
                add(cid,act,r[1:11],'branch',links=[(prefix if k.islower() else suffix)+k for k in route[step]])
    by_id={c['id']: c for c in cards}
    for s in read(DOC/'别传.txt').splitlines():
        if not s.strip() or s.startswith('#'):continue
        move,art,title,body=s.split('|')
        cid,side=move[:-1],move[-1]
        c=by_id.get(cid)
        check(c and c.get('aside') and side in 'LR' and 'exit' not in c,cid+' 别传必须从一次插话分出')
        eid='Y'+cid
        ending(eid,w['acts'][c['act']-1],art,title,body,kind='aside')
        c['exit']={side:eid}
    w.update(special=cases,endings=endings)


def passages(world,cards,id_map,titles,scenes):
    def rows(name,size):
        for i,line in enumerate(read(DOC/(name+'.txt')).splitlines(),1):
            if not line.strip() or line.startswith('#'):continue
            parts=[v.strip() for v in line.split('|')]
            check(len(parts)==size and all(parts) and not re.search(r'[<>{}"]',line),f'{name} 第{i}行缺字或格式不对')
            yield parts
    acts=world['acts']
    for group in world['groups'].values():
        gate=group.get('firstHelp')
        if not gate:continue
        name=gate['after']
        check(name in id_map and cards[id_map[name]]['cond']=='*',name+' 求援须在必经事件后开放')
        check(gate['why'] and gate['label'] and not re.search(r'[\d<>{}]',gate['why']+gate['label']),name+' 求援小引有误')
    records=list(rows('交班',7))
    check(len(records)==len(acts)-1,'卷末不用交班，其余各幕都须有交接记载')
    for a,(num,k,low,high,m,less,more) in zip(acts,records):
        check(num==f'{a["id"]:02}' and k!=m and {k,m}<=world['stats'].keys(),num+' 交班项目不合')
        check(all(15<=len(t)<=58 and not re.search(r'\d',t) for t in (low,high,less,more)),num+' 交班文字不合')
        a['handoff']=[dict(key=k,low=low,high=high),dict(key=m,low=less,high=more)]

    gallery={}
    def artwork(name):
        check(re.fullmatch('[a-z]+',name),'过场题图有误 '+name)
        art='pass-'+name
        check((PRINT/(art+'.webp')).is_file(),'缺过场题图 '+art)
        return art
    previous=-1
    for point,name,place,title,body,button in rows('转场',6):
        if point.startswith('@'):
            check(re.fullmatch(r'@(?:0[1-9]|1[0-2])',point),'幕首有误 '+point)
            anchor=acts[int(point[1:])-1]['first']
        else:
            check(point in id_map and cards[id_map[point]]['cond']=='*',point+' 过场须接必经牌')
            anchor=id_map[point]
        check(previous<anchor,point+' 过场重复或次序颠倒')
        previous=anchor
        check(3<=len(title)<=10 and 32<=len(body)<=88 and 3<=len(button)<=8 and len(place)<=22,point+' 小引篇幅不合')
        check(not re.search(r'\d',title+body+place+button) and body not in scenes and title not in titles,point+' 数码、重题或重文 '+title)
        art=artwork(name)
        check(all(x['art']!=art for x in gallery.values()),'过场用图重复 '+name)
        titles.add(title)
        scenes.add(body)
        gallery[point]=dict(title=title,body=body,art=art,place=place,button=button,act=cards[anchor]['act'])
    check(all(f'@{a["id"]:02}' in gallery for a in acts),'幕首缺图')
    introductions={}
    for key,point,title,body in rows('初见',4):
        check(key in world['groups'] and key not in introductions and point in gallery,'初见锚点或阵营有误 '+key)
        check(title==world['groups'][key]['name'] and 25<=len(body)<=88 and not re.search(r'\d',title+body),key+' 初见文字不合')
        gate=world['groups'][key].get('firstHelp')
        if gate:
            check(point in id_map and id_map[point]<=id_map[gate['after']],key+' 初见不得晚于求援')
        introductions[key]=dict(point=point,art=gallery[point]['art'],title=title,body=body)
    check(world['groups'].keys()==introductions.keys(),'有未写小引的势力')
    world.update(passages=gallery,meetings=introductions)


def read_source(partial=False):
    world = load_json(DOC/'局势.json')
    prefix = {1:'A', 2:'B'}
    names = read(DOC/'目录.txt').strip().splitlines()
    check(len(names)==2 and [len(t.split('|')) for t in names]==[3,183], '原节目录应有3+183节')
    index = []
    for v,n in enumerate(names,1):
        for k,title in enumerate(n.split('|'),45 if v==1 else 1):
            index.append(dict(id=f'{prefix[v]}{k:03}',name=title,vol=v,num=k,
                url=f'https://lgqm.halu.lu/{v:04}/{k:04}/'))
    stats = set(world['stats'])
    groups = set(world['groups'])
    check(len(world['acts'])==12 and len(groups)==12 and len(world['people'])==5,'阵营、幕数或角色数量错误')
    for p in world['people']:
        check(p['home'] in groups and set(p['use'])|set(p['start']) <= stats,p['name'])
    rank = {c['id']:i for i,c in enumerate(index)}
    art_map = (load_json(DOC/'题图.json') if (DOC/'题图.json').exists() else {})
    threads,after=threads_source()
    asides=asides_source(after)
    cards = []
    titles = set()
    scenes = set()
    id_map = {}
    for actno,act in enumerate(world['acts'],1):
        path=DOC/'幕稿'/f'{actno:02}.txt'
        check(set(act['target'])<=groups and len(act['reports'])==4,act['name']+'交接错误')
        span=[f'{prefix[act["vol"]]}{k:03}' for k in range(act['from'],act['to']+1)]
        for s in span:
            ch=index[rank[s]]
            check('act' not in ch, s+' 跨幕了')
            ch['act']=actno
        act.update(id=actno,first=len(cards),start=rank[span[0]],stop=rank[span[-1]])
        if not path.exists() and partial:
            act['endIndex']=len(cards)-1
            continue
        seen = collections.Counter()
        previous=''
        for j,line,sid,anchor in manuscript(path,after):
            parts = [s.strip() for s in line.strip().split('|')]
            loc=f'{path.name}:{j} {parts[0]} '
            check(len(parts)==12 and all(parts),loc+'必须有12栏')
            cid,branch,art,actor,title,scene=parts[:6]
            check(cid not in id_map,loc+'编号冲突')
            sec=(anchor or cid)[:4]
            if not sid:
                check(re.fullmatch(r'[AB]\d{3}[a-z]',cid),loc+'编号错误')
                check(sec in span and cid[-1]==chr(97+seen[sec]),loc+'节号或牌序不符')
                check(previous<cid,loc+'编号需要递增')
                previous=cid
                seen[sec]+=1
            check(3<=len(title)<=10 and title not in titles,loc+'题名有误或重名 '+title)
            check(12<=len(scene)<=90 and scene not in scenes and len(actor)<=8,loc+'正文长度、署名或场景重复')
            titles.add(title)
            scenes.add(scene)
            art=art_map.get(cid,art)
            check(re.fullmatch(r'[\w-]+',art) and (PRINT/(art+'.webp')).is_file(),loc+'缺插图 '+art)
            if len(branch)==2:
                check(branch[0] in '+-' and branch[1] in groups|stats,loc+'岔口未识别')
            elif branch not in ('*','?'):
                check(branch[-1] in 'LR' and branch[:-1] in id_map,loc+'先行卡不存在 '+branch)
            check(not any(x in line for x in '<>{}'),loc+'不可用标记')
            opts=[]
            for label,raw,reply in (parts[6:9],parts[9:12]):
                check(3<=len(label)<=14 and 6<=len(reply)<=40,loc+'批复或反馈长度不符')
                delta={}
                for bit in raw.split():
                    check(re.fullmatch(r'.[+-][1-9]',bit) and bit[0] in stats|groups and bit[0] not in delta,loc+'影响错误 '+bit)
                    delta[bit[0]]=int(bit[1:])
                check(1<=len(delta)<=4,loc+'影响数量不对')
                opts.append(dict(label=label,fx=delta,note=reply))
            check(opts[0]['label']!=opts[1]['label'] and opts[0]['note']!=opts[1]['note'],loc+'两案相同')
            check((set(opts[0]['fx'])|set(opts[1]['fx'])) & groups,loc+'没有相关的阵营')
            card=dict(id=cid,cond=branch,art=art,who=actor,title=title,body=scene,options=opts,ch=rank[sec],act=actno)
            if sid=='aside':
                card.update(aside=True,anchor=anchor)
            elif sid:
                card.update(thread=sid,anchor=anchor)
            id_map[cid]=len(cards)
            cards.append(card)
        act.update(endIndex=len(cards)-1)
        if not partial:
            check(set(seen)==set(span),str(actno)+' 幕缺节')
            check((DOC/'幕稿'/f'{actno:02}.md').exists(),'缺幕纲')
    if not partial:
        check(asides<=id_map.keys(),'插话未接上 '+str(asides-id_map.keys()))
        check(all((PRINT/(name+'.webp')).is_file() for name in world['portraits'].values()),'小像不全')
        sidebook(world,cards,titles,scenes,art_map)
        passages(world,cards,id_map,titles,scenes)
        # 连险局、岔史也一起查，防止补牌时把给别人的回话又抄一遍。
        replies={}
        for card in [*cards,*world['special'].values()]:
            cid=card['id']
            check(not re.search('吴明[晋进]|刘大[霖林]|冯教谕|吴知县|县尊',card['who']),cid+' 应从在场的本方人物叙述')
            visible=[card['who'],card['title'],card['body']]
            for side,opt in zip('LR',card['options']):
                reply=opt['note']
                check(reply not in replies,cid+side+' 与 '+replies.get(reply,'')+' 回话完全相同')
                replies[reply]=cid+side
                visible.extend([opt['label'],reply])
            check(not re.search(r'\d',''.join(visible)),cid+' 卡面、选项和回话不报点数，故事里的计量用汉字')
        check(set(art_map)<=set(id_map)|set(world['special'])|set(world['endings']), '题图中有多余编号')
    check(all('act' in ch for ch in index),'章节没有幕次')
    for i,c in enumerate(cards):
        cond=c['cond']
        if len(cond)==2:
            # 每个关系岔口一对牌。排牌时在同一次读取中就选定其一，移动至下一对之后。
            k = i+(1 if cond[0]=='+' else -1)
            check(0<=k<len(cards) and cards[k]['ch']==c['ch'] and cards[k]['cond']==('-' if cond[0]=='+' else '+')+cond[1],c['id']+' 信任岔口没有相邻的另一张')
            c['mate']=k
    for k,ch in enumerate(index):
        entries = [c for c in cards if c['ch']==k]
        if not partial:
            check(entries and any(c['cond']=='*' for c in entries),ch['name']+'没有主线卡')
        ch['total']=len(entries)
        ch['core']=sum(c['cond']=='*' for c in entries)
    if not partial:
        for t in threads.values():
            ids=t['ids']
            check(set(ids+t['refs'])<=set(id_map),t['id']+' 引用缺页')
            check([id_map[x] for x in ids]==sorted(id_map[x] for x in ids),t['id']+' 支线次序颠倒')
            t['first']=id_map[ids[0]]
            t['last']=id_map[ids[-1]]
        threads=dict(sorted(threads.items(),key=lambda item:item[1]['first']))
    jobs={}
    for ln in read(DOC/'差事.txt').splitlines():
        if ln and not ln.startswith('#'):
            cid,name,key,n,group,helped=ln.split('|')
            check(cid in id_map and cards[id_map[cid]]['cond']=='*' and cid not in jobs,'差事须在必经场景 '+cid)
            check(key in stats and group in groups and 0<int(n)<40, '差事字段有误 '+name)
            jobs[cid]=dict(name=name,key=key,cost=int(n),group=group,reply=helped)
            cards[id_map[cid]]['job']=jobs[cid]
    notes=[]
    for kind,filename in enumerate(['人物','名物']):
        path=DOC / (filename+'.txt')
        if path.exists():
            for line in read(path).splitlines():
                if not line or line.startswith('#'):continue
                key,cid,body=line.split('|')
                check(cid in id_map and cards[id_map[cid]]['cond']=='*','非主线解锁 '+key+' / '+cid)
                check(key and body and not any(c in line for c in '<>{}'),key+' 缺字')
                notes.append(dict(name=key,id=cid,body=body,kind=kind))
    notes.sort(key=lambda z:id_map[z['id']])
    world.update(cards=cards,chapters=index,volumes=VOLS,gloss=notes,threads=threads,legacy=load_json(DOC/'试玩底稿.json'))
    if not partial:
        for cid, sound in world['sounds'].items():
            check(cid in id_map and (GAME/'assets'/'audio'/('fx-'+sound+'.mp3')).is_file(), '配音场次有误 '+cid)
    variants=load_json(DOC/'配图备选.json')
    for key, seq in variants.items():
        check(seq and key not in seq and len(seq)==len(set(seq)),key+' 备选图名有误')
        for name in [key,*seq]:
            check(re.fullmatch(r'[\w-]+',name) and (PRINT/(name+'.webp')).is_file(),'缺备选插图 '+name)
    world['alternates']=variants
    return world

def assemble(w):
    header = '/* 由 tools/sail_book.py 从幕稿生成。请在源稿改字。 */\n'
    return header+'globalThis.SailBook='+stringify(w)+';\n'

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--check',action='store_true',help='校验源文件与打包版一致')
    cli.add_argument('--partial',action='store_true',help='校阅未齐的草稿，不能用于交付')
    args=cli.parse_args()
    w=read_source(args.partial)
    code=assemble(w)
    if args.check:
        check(read(BOOK)==code,'卡包与幕稿不符，先运行 python3 tools/sail_book.py')
    else:
        BOOK.parent.mkdir(exist_ok=True,parents=True)
        BOOK.write_text(code,encoding='utf-8')
    cards=w['cards']
    counter=collections.Counter(c['cond'] for c in cards)
    print(f'校书完成　{len(w["acts"])} 幕 / {sum(c["total"]>0 for c in w["chapters"])} 节，{len(cards)} 张，主线 {counter["*"]}，常叙 {counter["?"]}，'
          f'旧事回声 {sum(len(c["cond"])>2 for c in cards)}，互斥岔口 {sum(c["cond"].startswith("+") for c in cards)} 对')
    if not args.partial:
        print('另有',len(w['special']),'张险局与岔史，',len(w['endings']),'篇险局、岔史结局和别传')
        print('全卷',len(w['passages']),'处过场，',len(w['groups']),'方初见')
    print('各幕总张数　'+' / '.join(str(a['endIndex']-a['first']+1) for a in w['acts']))

if __name__=='__main__':
    main()
