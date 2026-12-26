/* 以发行时旧书签和游戏能走出的路径验证别传续幕、插页、交班、往来和回读。 */
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('../book/collection.js');
require('../src/preview.js');
require('../src/engine.js');
require('../src/saves.js');
Object.defineProperty(globalThis,'localStorage',{value:null,configurable:true});
const B=globalThis.SailBook,E=SailEngine.createEngine(B);
const routes=require('./routes.json');
const moves=code=>code.match(/A.|[LRPNIC]/gu)||[];
function play(s,code){
  for(const cmd of moves(code))E.execute(s,cmd);
  return s;
}
function restore(s){
  const d=E.save(s);
  const r=E.restore(JSON.stringify(d));
  assert.deepEqual(E.save(r),d);
  assert.deepEqual(r,{...s,edition:s.edition||B.version});
  return r;
}
// 旧版发行号 1.2.0，书签版本 1.1.0。这一手当时会按“结局”保存。
const stamp={
  stamp:'lgqm.sail.1',version:'1.1.0',leader:'wude',mode:'full',prefix:0,seen:22,
  phase:'lost',last:'Q01a',face:'',outcome:'YQ01a',edition:'1.1.0',
  path:moves('RRRLRLRLA众RRLLLLRRLRLLLPR'),
  ids:'A045a C01b A045b A045c A045e A045f S11a C01c A045g A046a C01d A046c A046d C01e A046f A046g A046h A047a C01g A047c A047e Q01a'.split(' ')
};
test('从旧版「超重两斤」接回甲板，穿过镜面后进入博铺，书签和结局簿各记一次',()=>{
  const store=SailSave.createStore(E);
  const s=store.readFile(JSON.stringify({save:stamp}));
  assert.equal(s.phase,'aside');
  assert.equal(s.loss,null);
  assert.equal(E.endings[s.ending].title,'超重两斤');
  assert.equal(s.history.filter(h=>h.id==='Q01a').length,1);
  assert.deepEqual(s.reserve,{人:44,物:22,防:62,气:74});
  store.remember(s);store.write('1',s);
  const r=store.load('1');
  E.execute(r,'C');
  assert.equal(E.at(r).id,'A047f');
  assert.equal(E.at(r).title,'认一认博铺');
  assert.deepEqual(s.reserve,r.reserve);
  assert.deepEqual(s.trust,r.trust);
  assert.deepEqual(s.history,r.history);
  assert.throws(()=>E.execute(r,'C'));
  for(const cmd of moves('RRLRLRLRL')){
    if(E.scene(r))E.execute(r,'I');
    E.execute(r,cmd);
  }
  assert.ok(r.picks.A047j&&r.picks.A047m);
  assert.equal(r.phase,'report');assert.equal(r.summary[0].grade,2);
  assert.equal(r.summary[0].handoff.length,1);
  E.execute(r,'N');
  assert.equal(E.currentAct(r).name,'博铺开伙');
  assert.equal(E.scene(r).point,'@02');
  store.remember(r);store.write('auto',r);
  assert.deepEqual(store.unlocked(),['YQ01a']);
  assert.deepEqual(store.load('auto'),restore(r));
  assert.equal(store.load('1').phase,'aside');
  assert.equal(E.at(E.atChoice(r,'Q01a')).id,'Q01a');
  assert.equal(stamp.phase,'lost');
});
test('精简和全卷插页同序，开关不改判定，不翻页也收进图记，初见和求援分开',()=>{
  const gallery=Object.keys(B.passages);
  assert.equal(gallery.length,66);
  assert.equal(new Set(Object.values(B.passages).map(p=>p.art)).size,gallery.length);
  for(const p of Object.values(B.passages)){
    assert.ok(fs.existsSync(path.join(__dirname,'../assets/prints',p.art+'.webp')));
    assert.doesNotMatch([p.title,p.body,p.place,p.button].join(''),/\p{Nd}|[<>]/u);
  }
  const meet={执:'@01',众:'@01',工:'A045f',卫:'A046g',民:'B015e',农:'B007d',
    军:'A045g',海:'A046h',商:'B051g',乡:'B023a',县:'B042a',黎:'B053b'};
  for(const k of E.factions){
    assert.equal(B.meetings[k].point,meet[k]);
    assert.equal(B.meetings[k].art,B.passages[meet[k]].art);
    assert.doesNotMatch(B.meetings[k].body,/\p{Nd}|[<>]/u);
  }
  const locked=new Set(),usable=new Set();
  for(const r of routes){
    const a=E.prepare(r.leader,r.mode),b=E.prepare(r.leader,r.mode),seen=[],found={};
    for(const cmd of moves(r.moves)){
      const v=E.scene(a);
      if(v){
        const c=E.at(a),before=E.save(a);
        assert(!c.special);
        assert.equal(c.act,B.passages[v.point].act);
        seen.push(v.point);
        for(const k of v.first){
          assert(!found[k]);found[k]=v.point;
        }
        E.execute(a,'I');
        assert.equal(E.at(a),c);assert.equal(E.scene(a),null);
        assert.deepEqual(E.arrival(a),v);
        assert.deepEqual(E.save(a),{...before,path:[...before.path,'I']});
        assert.throws(()=>E.execute(a,'I'));
        if(c.id==='B042a'||c.id==='A047j')restore(a);
      }
      for(const k of '乡县商黎'){
        if(a.phase!=='play')continue;
        const ready=!!a.picks[B.groups[k].firstHelp.after];
        assert.equal(!E.waiting(a,k),ready);
        if(!ready&&a.trust[k]>=B.rules.ally&&a.contacts[k]&&!a.called){
          locked.add(k);assert(!E.canCall(a,k));
          assert.throws(()=>E.execute(a,'A'+k));
        }else if(E.canCall(a,k)){assert(ready);usable.add(k)}
      }
      E.execute(a,cmd);E.execute(b,cmd);
    }
    assert.deepEqual(seen,gallery);
    assert.deepEqual(found,meet);
    assert.equal(a.ending,'home');
    assert.deepEqual(a.history,b.history);assert.deepEqual(a.events,b.events);
    assert.deepEqual(a.trust,b.trust);assert.deepEqual(a.reserve,b.reserve);
    assert.deepEqual(a.greeted,b.greeted);
    assert.deepEqual(b.history.filter(h=>h.visit).map(h=>h.visit.point),gallery);
    assert(a.summary.every(r=>r.grade===3&&!r.handoff.length));
    assert.equal(E.scene(E.bookmark(a,5)).point,'@05');
    restore(a);
  }
  for(const k of '乡县黎')assert(locked.has(k),k);
  for(const k of '乡县商黎')assert(usable.has(k),k);
});
test('未能顺利交班的余波只算一次，重读旧档时已经跨过的各幕保持原样',()=>{
  const legs=[['wude','RLLRRRRRRLRRLLRRRRLLRLLRLRLRRRLRL'],['wunanhai','RRRRRRRRLRRLLLRRRRLRLLRRLRLRLLL'],['wendsi','RRRLRLRRLRRRLLRRRLRLRLRRLRRLR']];
  for(const [i,[leader,seq]] of legs.entries()){
    const s=play(E.prepare(leader),seq);
    const r=s.summary[0];
    assert.equal(s.phase,'report');assert.equal(r.grade,i+1);
    assert.equal(r.handoff.length,2-i);
    const prev={...E.save(s),version:'1.1.0',edition:'1.1.0'};
    const report=E.restore(prev);
    assert.deepEqual(report.summary[0].handoff,r.handoff);
    E.execute(report,'N');
    const t=restore(report);
    const old=E.restore({...E.save(t),version:'1.1.0'});
    assert.equal(old.earlier,1);assert.equal(old.summary[0].handoff.length,0);
    for(const k of E.reserves){
      const item=r.handoff.find(o=>o.key===k),n=r.reserve[k]-50;
      const carried=50+Math.sign(n)*Math.round(Math.abs(n)*B.rules.carry);
      assert.equal(old.reserve[k],carried);
      assert.equal(t.reserve[k],carried+(item?.delta||0));
      if(item)assert(Math.abs(t.reserve[k]-50)>Math.abs(carried-50)&&item.text.length>0);
      assert(t.reserve[k]>0&&t.reserve[k]<100);
    }
    restore(old);
    assert.deepEqual(E.bookmark(t,2),t);
    assert.equal(E.undo(old).earlier,0);
  }
});
test('老书签里已发生的县衙求援可以重演，退回去重选须等议和，插画不会替玩家作决定',()=>{
  const route=routes.find(r=>r.leader==='wunanhai'&&r.mode==='full');
  const s=E.prepare(route.leader,route.mode);
  for(const cmd of moves(route.moves)){
    if(E.at(s)?.id==='B031e')break;
    E.execute(s,cmd);
  }
  assert.equal(E.at(s).id,'B031e');assert(s.trust.县>=B.rules.ally);
  assert.equal(E.canCall(s,'县'),false);assert.throws(()=>E.execute(s,'A县'));
  const d=E.save(s);
  const old=E.restore({...d,version:'1.1.0',path:d.path.concat('A县')});
  assert.equal(old.called,'县');assert(old.trust.县<s.trust.县);
  restore(old);
  const back=E.undo(old);
  assert.equal(back.called,'');assert(!E.canCall(back,'县'));
  E.execute(back,s.history.at(-1).side);
  assert.throws(()=>E.execute(back,'A县'));
  assert.throws(()=>E.restore({...d,path:d.path.concat('A县')}));
  assert.throws(()=>E.restore({...d,version:'1.1.0',path:d.path.concat('I')}));
  assert.throws(()=>E.restore({...d,priorMoves:d.path.length+1}));
  assert.throws(()=>E.restore({...d,earlier:99}));
  const q=E.prepare('wude','core');
  E.execute(q,'I');E.execute(q,'Mfull');E.execute(q,'Mcore');
  assert.equal(q.history.length,0);assert.deepEqual(q.actions,['I','Mcore']);
  assert.equal(E.at(restore(q)).id,'A045a');
  assert.equal(E.scene(E.restore(E.save(q))),null);
});

test('精简局保留失枪和冒名的前因，全卷统一两位厨师的名字',()=>{
  const main=id=>{
    const c=E.source(id);
    assert.equal(c.cond,'*',id+' 不应只在沿途见闻中交代');
    return c.body;
  };
  // 两处后文在精简局也会出现，不能只靠选读的中间牌解释。
  assert.match(main('B015e'),/手枪.*郭逸/u);
  assert.match(main('B017c'),/枪.*(中枪|打死|尸)/u);
  assert.match(main('B138g'),/白天.*诸彩老/u);
  assert.match(main('B139a'),/刘香.*借诸彩老/u);
  // 厨子和伙食办的老胡在底本中各有异写。同人卡面应始终认作同一人。
  for(const c of E.cards){
    const text=[c.who,c.title,c.body,...c.options.flatMap(o=>[o.label,o.note])].join(' ');
    assert.doesNotMatch(text,/苟布理|胡仪成/u,c.id);
  }
});
