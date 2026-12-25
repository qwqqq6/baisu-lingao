/* 用内存书签和最少的页面节点驱动正式入口，不访问浏览器、网络或本机存储。
 * 断言只看排给玩家的字、悬停提示和辅助说明。文件地址、图形坐标及按钮指令不在其中。 */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const routes=require('./routes.json');
const forks=require('./deviations.json');
for(const f of ['book/collection','src/preview','src/engine','src/saves','src/icons','src/readings','src/audio'])require('../'+f+'.js');
const B=SailBook,E=SailEngine.createEngine(B);
const noop=()=>{};
function element(){
  return {dataset:{},textContent:'',innerHTML:'',classList:{toggle:noop,remove:noop,add:noop},
    append:noop,addEventListener:noop,querySelector:()=>null,focus:noop,scrollTop:0,
    close(){this.open=false},showModal(){this.open=true}};
}
const nodes={},events={},body=element();
const get=id=>nodes[id]??=element();
globalThis.document={
  body,documentElement:element(),getElementById:get,querySelectorAll:()=>[],
  addEventListener:(name,fn)=>{events[name]=fn}
};
get('leaf').querySelector=sel=>sel==='.scroll'?get('scroll'):null;
globalThis.window={matchMedia:()=>({matches:true}),scrollTo:noop,addEventListener:noop};
globalThis.location={protocol:'https:'};
globalThis.SailAssets={packed:false,print:name=>'prints/'+name+'.webp'};
Object.defineProperty(globalThis,'localStorage',{value:null,configurable:true});
const store=SailSave.createStore(E), state=E.prepare();
const load=store.load;
store.load=k=>k==='auto'?state:load(k);
SailSave.createStore=()=>store;
const music=SailAudio.create(store.prefs);
SailAudio.create=()=>({...music,enable:noop,fx:noop,set:noop});
require('../src/app.js');

function text(html) {
  const labels=Array.from(html.matchAll(/\b(?:title|alt|aria-label|aria-valuetext|placeholder)="([^"]*)"/gu),m=>m[1]);
  return [html.replace(/<[^>]*>/gu,''),...labels].join('\n');
}
function check(html,where){
  const actual=text(html);
  const error=actual.match(/.{0,22}(?:\p{Nd}|NaN|undefined|\[object Object\]).{0,22}/u);
  assert.equal(error?.[0],undefined,where+' 有未处理的显示文字 '+error?.[0]);
  return actual;
}
function open(cmd){
  get('notice').textContent='';
  events.click({target:{closest:()=>({dataset:{cmd}})}});
  assert.doesNotMatch(get('notice').textContent,/没能翻开/u,cmd);
  const content=get('folio').open?get('leaf').innerHTML:get('table').innerHTML;
  assert.ok(content.length>0,cmd);
  check(get('reader').textContent,'读屏');
  check(get('notice').textContent,'提示');
  return check(content,cmd);
}
const steps=code=>code.match(/A.|[LRPN]/gu)||[];
function start(leader,mode='full'){
  Object.assign(state,E.prepare(leader,mode));
  return steps(routes.find(r=>r.leader===leader&&r.mode===mode).moves);
}
test('球场支线的得失、落笔前、回音与后续只给方向和分寸',()=>{
  for(const cmd of start('wunanhai')){
    const card=E.at(state);
    E.execute(state,cmd);
    if(card?.id==='S02j'&&cmd==='R')break;
  }
  const h=state.history.at(-1);
  assert.equal(h.id,'S02j');
  const summary=open('decision:S02j');
  assert.match(summary,/请你来断这一场/u);
  assert.match(summary,/物资↓+士气↑+临高乡里↑+军事与警备↓+/u);
  assert.match(summary,/落笔前\s+人手 · \S+\s+物资 · \S+\s+戒备 · \S+\s+士气 · \S+/u);
  assert.match(open('result:S02j'),/出界！/u);
  for(const key of ['menu','goal','contacts','group:乡','group:军','duty','diary','threads','thread:S02','reports','album','glossary','notes:1','catalog','act:9','picture:S02j','current','versus','help','about','options','soundtrack','slots','endings','new','home','continue']) open(key);
});
test('每一幕的结算、当值、批复和读屏名称都不报数',()=>{
  const commands=start('maqianzhu');
  open('continue');
  for(const cmd of commands){
    if(state.phase==='play'){
      open('continue');open('versus');
      if(E.at(state).special||state.match)open('current');
    }
    E.execute(state,cmd);
    if(cmd==='L'||cmd==='R'){
      const {id}=state.history.at(-1);
      open('decision:'+id);open('result:'+id);
    }
    if(state.phase==='report'){open('continue');open('reports');open('slots')}
  }
  assert.equal(state.ending,'home');
  open('continue');open('reports');
});
test('用尽、满溢、别传、岔史和回航结局的正文、成因与重读页不报数',()=>{
  for(const [id,d] of Object.entries(forks)){
    const cmds=start(d.leader,d.mode).slice(0,d.cut).concat(steps(d.rest));
    for(const cmd of cmds)E.execute(state,cmd);
    assert.equal(state.ending,id);
    store.remember(state);
    const sheet=open('continue');
    if(id==='E08c'){
      assert.match(sheet,/物资用尽/u);
      assert.match(sheet,/铁打的百仞城/u);
      assert.match(sheet,/手里再没有东西可拨/u);
    }
    open('ending:'+id);open('decision:'+state.history.at(-1).id);
  }
  open('endings');
});
test('经典版的旧开局加成、调试纪事与阶段报告也不直出点数',async()=>{
  const {displayText,reading}=await import('../../src/app/dom.js');
  assert.equal(displayText('开局元老院 +2，生计 -2，合法性 +3。'),'开局元老院 ↑，生计 ↓，合法性 ↑。');
  assert.equal(displayText('阶段报告（第 20 日）'),'阶段报告');
  assert.equal(displayText('物资−5士气+5临高乡里+5军事与警备−3'),'物资↓士气↑临高乡里↑军事与警备↓');
  for(let i=0;i<=100;i++)assert.doesNotMatch(reading(i),/\p{Nd}/u);
});

test('全卷所有卡面、两种批复、回话、笺注和原章索引都没有数码',()=>{
  for(const c of E.cards){
    check([c.who,c.title,c.body,...c.options.flatMap(o=>[o.label,o.note])].join('\n'),c.id);
  }
  for(const g of B.gloss)check(g.name+g.body,g.id);
  for(const a of B.acts)open('act:'+a.id);
  assert.match(open('about'),/席亚洲落水见《新世界》“港口建设（三）”/u);
  assert.match(open('act:9'),/四百料广船/u);
});

test('经典版按姓名复用小像，无名说话人不请求缺失文件',async()=>{
  const {portraitSrc}=await import('../../src/app/dom.js');
  for(const [name,file] of Object.entries(B.portraits)){
    assert.equal(portraitSrc(null,name),'./sail/assets/prints/'+file+'.webp');
  }
  for(const p of B.people)assert.ok(portraitSrc(p.id,p.name).endsWith('.webp'));
  assert.equal(portraitSrc(null,'值班秘书'),null);
  assert.equal(portraitSrc('custom','自定人物'),'./assets/portraits/custom.png');
});
