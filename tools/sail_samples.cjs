#!/usr/bin/env node
/* 十六份试读书签。只走正常指令，再用游戏的文件导入器读回，不访问玩家存储。 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
for(const file of ['book/collection','src/preview','src/engine','src/saves'])require('../game/sail/'+file+'.js');
const E=SailEngine.createEngine(SailBook);
Object.defineProperty(globalThis,'localStorage',{value:null,configurable:true});
const store=SailSave.createStore(E);
const routes=require('../game/sail/tests/routes.json');
const data=require('../game/sail/tests/deviations.json');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
const decode=text=>text.match(/A.|[LRPNIC]/gu)||[];
const choices=[
  ['01 再添一班岗','E01f','A047f'],
  ['02 少了一个人','W01D','G01a'],
  ['03 席亚洲落水','home','B006a'],
  ['04 杜雯找羊','YQ05a','K05d'],
  ['05 飞艇撒网','YJ08c','J08a'],
  ['06 督工登艇','YJ08d','J08b'],
  ['07 试映场的影子','YF10c','F10a'],
  ['08 十几个替身','YF10d','F10b'],
  ['09 超重两斤','YQ01a','aside'],
  ['10 过镜面以后','YQ01a','report'],
  ['11 小艇换班','E02a','X02a'],
  ['12 县里来了人','home','B042a'],
  ['13 山路上的人影','home','B053b'],
  ['14 博铺夜警','home','B135a'],
  ['15 头一回进县衙','home','B140g'],
  ['16 下一项议程','home','B183k']
];
for(const [name,finish,face] of choices){
  const d=data[finish];
  const r=routes.find(x=>x.leader===(d?.leader||'maqianzhu')&&x.mode===(d?.mode||'full'));
  const main=decode(r.moves);
  const commands=d?main.slice(0,d.cut).concat(decode(d.rest)):main;
  // 当年写到别传即止。再接一段，让读者也可以从交班这页开始。
  if(face==='report')commands.push(...decode('CRRLRLRLRL'));
  const s=E.prepare(r.leader,r.mode);
  for(const cmd of commands){
    if(E.at(s)?.id===face)break;
    E.execute(s,cmd);
  }
  assert.equal(E.at(s)?.id||s.phase,face);
  assert.equal(s.pace,'full');
  assert.equal(s.ending,face==='aside'?finish:null);
  const text=JSON.stringify({save:E.save(s),unlocked:[]})+'\n';
  const t=store.readFile(text);
  assert.deepEqual(E.save(t),E.save(s));
  if(face==='A047f'){
    assert.equal(t.reserve.防,99);
    assert.deepEqual(E.preview(t,'R').hit,['防']);
  }
  if(face==='X02a'){
    assert.equal(E.preview(t,'L').effect,'repair');
    assert.equal(E.preview(t,'R').effect,'delay');
  }
  if(face==='report'||face==='aside'){
    if(face==='aside'){
      E.execute(t,'C');
      assert.equal(E.at(t).id,'A047f');
      for(const cmd of decode('RRLRLRLRL'))E.execute(t,cmd);
    }
    assert.equal(t.phase,'report');
    assert.equal(t.summary[0].grade,2);
    assert.equal(t.summary[0].handoff.length,1);
    E.execute(t,'N');
    assert.equal(E.scene(t).point,'@02');
    assert.equal(E.currentAct(t).name,'博铺开伙');
  }else{
    for(const cmd of commands.slice(s.actions.length))E.execute(t,cmd);
    assert.equal(t.ending,finish);
  }
  if(out)fs.writeFileSync(path.join(out,name+'.json'),text);
  const title=E.at(s)?.title||E.endings[s.ending]?.title||'幕末交班';
  console.log(name,'·',E.person(s).name,'·',s.history.length,'手后',title);
}
if(out)fs.copyFileSync(path.join(__dirname,'../docs/新编/试读书签.md'),path.join(out,'先看这里.md'));
