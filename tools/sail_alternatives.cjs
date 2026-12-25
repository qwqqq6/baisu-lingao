#!/usr/bin/env node
/* 遍历分歧。只发正常玩家能发出的指令，不写余量或交情。
 * 先用无险路线走到幕首。在这幕偏顾一项、冷落一家或刻意接一串插话。
 * 路径始终从头复盘。失败会报出缺失的结局名，不以搜索超时断言无解。 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {E,B,branch,rand,loop}=require('./sail_routes.cjs');
const routes=require('../game/sail/tests/routes.json');
const decode=code=>code.match(/A.|[LRPN]/gu)||[];
const chapters=Array.from(E.acts,()=>[]);
const data={}, visited=new Set(), forks=new Set();
function grow(route){
 const s=E.prepare(route.leader,route.mode);
 chapters[0].push(structuredClone(s));
 for(const cmd of decode(route.moves)){
  E.execute(s,cmd);
  if(cmd==='N')chapters[s.act-1].push(structuredClone(s));
 }
 if(s.ending!=='home')throw Error('须先更新 routes.json');
 s.history.forEach(h=>visited.add(h.id));
}
const final={};
function keep(s){
 const id=s.ending;
 if(!id||data[id])return;
 const t=E.restore(E.save(s));
 if(t.ending!==id||t.phase!==s.phase||t.history.length!==new Set(t.history.map(h=>h.id)).size)throw Error('复校 '+id);
 const route=routes.find(r=>r.leader===s.initial&&r.mode===s.initialPace);
 const source=decode(route.moves);
 let cut=0;
 while(cut<s.actions.length&&source[cut]===s.actions[cut])cut++;
 data[id]={leader:s.initial,mode:s.initialPace,cut,rest:s.actions.slice(cut).join('')};
 t.history.forEach(h=>visited.add(h.id));
 final[id]=t.history.length;
}
function draw(s,key,dir,avoid,weight){
 const c=E.at(s);
 if(c.special==='branch')return null;
 const jobs=[];
 if(!avoid&&dir===1&&E.canUse(s)&&E.person(s).use[key]>0&&s.reserve[key]<81&&rand()<.78)return 'P';
 if(!avoid&&dir===1&&s.reserve[key]<=65&&rand()<.9)
  for(const k of E.factions)if(E.groups[k].stat===key&&E.canCall(s,k))return 'A'+k;
 for(const side of ['L','R']){
  if(c.exit?.[side])continue;
  const p=E.preview(s,side);
  let score=rand()*weight;
  for(const k of E.reserves){
   const before=s.reserve[k],after=before+(p.delta[k]||0);
   if(k===key&&!avoid){
    score+=(after-before)*dir*110;
    if(p.hit.includes(k)&&(after-50)*dir>0)score+=1e7;
    if(c.special==='risk'&&c.key===k&&side!==c.restore)score+=500;
   }else{
    score-=Math.pow((after-50)*.41,2)+20*Math.pow(Math.max(0,16-after,after-84),2);
    if(p.hit.includes(k))score-=1e6;
   }
  }
  if(avoid){
   score-=(p.trust[avoid]||0)*47;
   if(p.effect==='leave')score+=1e5;
   if(c.special==='risk'&&side===c.restore)score+=375;
  }
  jobs.push({side,score});
 }
 return jobs.sort((a,b)=>b.score-a.score)[0].side;
}
function walkBranch(s){
 const end=E.at(s);
 if(!end){keep(s);return}
 if(end.special!=='branch')return;
 for(const side of ['L','R']){
  const n=branch(s);
  E.execute(n,side);walkBranch(n);
 }
}
function attempt(goal,j){
 const a=goal.act-1,heads=chapters[a],s=branch(heads[5+(j%5)]);
 const avoid=goal.kind==='branch'?B.acts[a].target[j%2]:'';
 const weight=30+(j%11)*25;
 while(s.phase==='play'){
  const c=E.at(s);
  if(c.special)forks.add(c.id);
  const cmd=draw(s,goal.key,goal.high?1:-1,avoid,weight);
  if(!cmd){walkBranch(s);return}
  E.execute(s,cmd);
 }
 keep(s);
}
function tales(){
 const wanted=Object.values(E.endings).filter(v=>v.kind==='aside');
 const plans=wanted.map(goal=>{
  const p={};
  let c=E.source(goal.id.slice(1));
  while(c.cond.length>2){
   p[c.cond.slice(0,-1)]=c.cond.slice(-1);
   c=E.source(c.cond.slice(0,-1));
  }
  return p;
 });
 const batches=[];
 for(const plan of plans){
  let use=batches.find(x=>Object.entries(plan).every(([id,d])=>!x[id]||x[id]===d));
  if(!use){use={};batches.push(use)}
  Object.assign(use,plan);
 }
 for(const [i,plan] of batches.entries()){
  let s;
  for(let j=0;j<10&&!s;j++)s=loop(B.people[(j+i)%5].id,'full',40,plan);
  if(!s)throw Error('插话未走完');
  for(const h of s.history){
   const c=E.source(h.id);
   if(c.exit){
    const t=E.atChoice(s,h.id);
    E.execute(t,Object.keys(c.exit)[0]);keep(t);
   }
  }
 }
}
function returnTrip(){
 for(const r of routes){
  const original=E.prepare(r.leader,r.mode);
  for(const cmd of decode(r.moves)){
   if(original.phase==='play'&&original.act===E.acts.length&&['L','R'].includes(cmd)){
    const t=branch(original);
    if(t.checkpoint) t.checkpoint=structuredClone(t.checkpoint);
    E.execute(t,cmd==='L'?'R':'L');
    while(t.phase==='play'){
     const c=E.at(t);
     if(c.exit||c.special==='branch')break;
     const score=d=>E.reserves.reduce((v,k)=>v+(t.reserve[k]+(E.preview(t,d).delta[k]||0)-50)**2,0);
     const d=c.restore||(score('L')<score('R')?'L':'R');
     E.execute(t,d);
    }
    if(t.ending==='return'){keep(t);return}
   }
   E.execute(original,cmd);
  }
 }
}
routes.forEach(grow);
for(const goal of Object.values(E.endings).filter(v=>v.kind!=='aside')){
 for(let i=0;i<2500&&!data[goal.id];i++)attempt(goal,i);
}
console.log('险情、岔史已复演',Object.keys(data).length,'未达',Object.values(E.endings).filter(v=>v.kind!=='aside'&&!data[v.id]).map(v=>v.id));
tales();returnTrip();
const missing=[...Object.keys(E.endings),'return'].filter(k=>!data[k]);
console.log('已验证',Object.keys(data).length,'个结局，另有主线结尾。未遇到',missing);
console.log('抽牌种类',visited.size,'缺少',E.cards.filter(c=>!visited.has(c.id)).map(c=>c.id).join(' '));
if(missing.length)process.exitCode=1;
if(!missing.length&&process.argv.includes('--write'))
 fs.writeFileSync(path.resolve(__dirname,'../game/sail/tests/deviations.json'),JSON.stringify(Object.fromEntries(Object.entries(data).sort()),null,2)+'\n');
