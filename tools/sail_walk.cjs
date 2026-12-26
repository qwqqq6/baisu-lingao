#!/usr/bin/env node
/* 在仓库根目录运行 node tools/sail_walk.cjs。如需加大样本量，可在末尾指定局数。
 * 只走正常指令，穿插换篇幅、跳过插画、重读、别传。特意多选带别传的一边。
 * 局势判断沿用验算用的策略，不能据此推算真人胜率。 */
'use strict';
const assert=require('node:assert/strict');
const {E,B,follow}=require('./sail_balance.cjs');
const count=Number(process.argv[2]??425);
assert(Number.isSafeInteger(count)&&count>0,'局数应为正整数');
let seed=949370;
const coin=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const flags={games:0,turns:0,flips:0,pages:0,asides:0,reload:0,maxAct:0,multi:0,finish:0,loss:0};
const picked=new Set(),types=new Set(),resets=new Set();
function reload(s){
 const parsed=E.restore(JSON.stringify(E.save(s)));
 assert.deepEqual(E.save(parsed),E.save(s));
 assert.deepEqual(parsed,{...s,edition:B.version});
 flags.reload++;
 return parsed;
}
for(let i=0;i<count;i++){
 let s=E.prepare(E.people[i%E.people.length].id,i%4===0?'core':'full');
 let lastAct=1;const keys=new Set();
 while(!['lost','end'].includes(s.phase)){
  if(s.phase==='play'){
   assert(s.act>=lastAct);
   lastAct=s.act;
   const c=E.at(s);
   if(c.cond.length>2)assert.equal(s.picks[c.cond.slice(0,-1)],c.cond.slice(-1),c.id+' 前事');
   if(E.scene(s)&&coin()<.53){E.execute(s,'I');flags.pages++;assert.equal(E.at(s).id,c.id)}
   if(coin()<.019){E.execute(s,s.pace==='full'?'Mcore':'Mfull');assert.equal(E.at(s).id,c.id);flags.flips++}
   let cmd=follow(s,1,i%7===0?180:40);
   if(c.exit&&coin()<.66)cmd=Object.keys(c.exit)[0];
   if(coin()<.013)cmd=coin()<.5?'L':'R';
   if(cmd==='L'||cmd==='R'){
    assert(!keys.has(c.id),"同局重发 "+c.id);
    keys.add(c.id);picked.add(c.id);
    const p=E.preview(s,cmd);
    E.execute(s,cmd);
    if(p.hit.length)assert(s.phase==='lost'&&E.endings[s.ending].kind==='risk');
    const h=s.history.at(-1);
    assert(!s.history.slice(-6,-1).some(x=>x.art===h.art));
    if(h.visit&&!h.visit.point.startsWith('@'))assert.equal(h.visit.point,h.id);
    flags.turns++;
   }else E.execute(s,cmd);
  }else if(s.phase==='aside'){
   types.add(s.ending);flags.asides++;
   const n=s.history.length;
   const r=[...Object.values(s.reserve),...Object.values(s.trust)];
   if(coin()<.05||!resets.has(s.ending)){resets.add(s.ending);s=reload(s)}
   E.execute(s,'C');assert.equal(s.history.length,n);
   assert.deepEqual([...Object.values(s.reserve),...Object.values(s.trust)],r);
  }else if(s.phase==='report'){
   const next=s.summary.at(-1);assert.equal(next.handoff.length,3-next.grade);
   E.execute(s,'N');flags.maxAct=Math.max(flags.maxAct,s.act);
   assert(!Object.values(s.reserve).some(n=>n<=0||n>=100));
  }else throw Error(s.phase);
  assert(s.history.length<=E.cards.length);
 }
 if(s.asides.length>1)flags.multi++;
 if(s.phase==='end')flags.finish++;else flags.loss++;
 flags.games++;
 if(i%6===0||s.phase==='end')s=reload(s);
}
console.log("混合行程",flags.games,"局",flags.turns,"手。换篇幅",flags.flips,"次，翻图",flags.pages,"次，重读",flags.reload,"次。");
console.log("不同牌",picked.size,"张，别传",types.size,"篇，合计",flags.asides,"次。读过多篇别传的有",flags.multi,"局。");
console.log("到达第",flags.maxAct,"幕。完卷",flags.finish,"局，中途收场",flags.loss,"局。同局重牌、前五张撞画均为零。");
