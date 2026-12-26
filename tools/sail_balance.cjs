#!/usr/bin/env node
/* 固定种子的策略压力测试，不能推算玩家胜率。根目录执行 node tools/sail_balance.cjs 120
 * L、R 从马千瞩开始连续同向选择，只跑一次。greed防 尽量抬高戒备，同额随机。
 * rnd 随机。bal 重在余量。ok 兼看两家交情，带扰动。smart 固定取分高的一边。
 * 每轮第一局固定马千瞩，后续抽取五名当值人。方法与顺序影响随机数位置。
 * ECHO=1 输出开局、特殊节点及换幕前的选择和余量。 */
'use strict';
require('../game/sail/book/collection.js');
require('../game/sail/src/preview.js');
require('../game/sail/src/engine.js');
const B=global.SailBook,E=SailEngine.createEngine(B);
let seed=19931220;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const pick=arr=>arr[Math.floor(random()*arr.length)];
const list=s=>E.reserves.map(k=>s.reserve[k]);
const grp=s=>[...E.currentAct(s).target].map(k=>s.trust[k]);
function follow(s,intel=1,noise=0,assist=true){
 if(s.phase!=='play')return E.allowed(s)[0];
 let c=E.at(s);
 const strength=(r)=>r.reduce((a,n)=>a-(n-50)**2-(Math.min(0,Math.min(100-n,n)-23))**2*16-((n<=0||n>=100)?1e5:0),0);
 function score(side){
  let p=E.preview(s,side);
  if(c.exit?.[side])return -1e8;
  let value=strength(E.reserves.map(k=>s.reserve[k]+(p.delta[k]||0)));
  if(c.restore===side)value+=460;
  if(p.effect==='delay')value-=400;
  if(['short','leave'].includes(p.effect))value-=1e5;
  let w=0;
  for(let k of E.currentAct(s).target){
   const v=s.trust[k],a=p.trust[k]||0;
   w+=Math.min(67,v+a)-Math.min(67,v);
   w+=2*(Math.min(36,v+a)-Math.min(36,v));
  }
  return value+w*intel*30+random()*noise
 }
 const val=score('L'),val2=score('R'),res=val>val2?'L':'R';
 if(assist&&(!s.used||!s.called)){
   let cmds=E.factions.filter(k=>E.canCall(s,k)).map(k=>['A'+k,{[E.groups[k].stat]:E.relief(s,k)}]);
   if(E.canUse(s))cmds.push(['P',E.person(s).use]);
   const current=strength(list(s));
   let best,improvement=0;
   for (let [cmd,fx] of cmds){
    let diff=strength(E.reserves.map(k=>s.reserve[k]+(fx[k]||0)))-current;
    if(cmd[0]==='A'&&E.currentAct(s).target.includes(cmd[1])&&s.trust[cmd[1]]<68)diff-=300;
    if(diff>improvement){improvement=diff;best=cmd}
   }
   if(improvement>660)return best;
 }
 return res;
}
function test(kind,n,pace,echo=false){
 let endings={},acts=Array(13).fill(0),durations=[],at=0,reason=[];
 for(let i=0;i<n;i++){
  let s=E.prepare(i===0?'maqianzhu':pick(E.people).id,pace);
  while(['play','report','aside'].includes(s.phase)){
    let c=E.at(s),cmd,oc;
    if(!c)cmd=E.allowed(s)[0];
    else if(kind==='rnd')cmd=pick(['L','R']);
    else if(['L','R'].includes(kind))cmd=kind;
    else if(kind.startsWith('greed')){
     let k=kind.slice(-1),l=E.preview(s,'L').delta[k]||0,r=E.preview(s,'R').delta[k]||0;
     cmd=l===r?pick(['L','R']):l>r?'L':'R';
    }
    else cmd=follow(s,kind==='bal'?0:1,kind==='smart'?0:kind==='ok'?450:190,true);
    if(echo&&c)oc=[s.act,c.id,cmd,c.title,list(s).join('/'),grp(s).join('/'),cmd.length===1&&cmd!=='P'?JSON.stringify(E.preview(s,cmd).delta):''].join(' ');
    E.execute(s,cmd);
    if(echo&&(!c||c.special||s.phase!=='play'||s.act===1))console.log(oc||'----',s.phase,s.ending||'');
    if(s.actions.length>2000)throw Error('Loop')
  }
  acts[s.act]++;endings[s.ending]=(endings[s.ending]||0)+1;
  if(s.phase==='end')at++;
  if(s.branch)reason.push(s.branch.reason);
  durations.push(s.history.length);
 }
 const top=Object.entries(endings).sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x.join(':'));
 console.log(kind,pace,n,'完卷',at,'无补救',(endings.home||0),'平均张',Math.round(durations.reduce((a,b)=>a+b)/n),'分幕',acts.slice(1).join('/'),'走岔',reason.length,'高频',...top);
}
if(require.main===module){
 const n=Number(process.argv[2])||120;
 for(let pace of ['core','full'])for(let method of process.argv.slice(3).length?process.argv.slice(3):['L','R','greed防','rnd','bal','ok','smart'])test(method,['L','R'].includes(method)?1:n,pace,!!process.env.ECHO);
}else module.exports={E,B,follow,test,random,pick,list,grp};
