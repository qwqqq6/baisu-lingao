#!/usr/bin/env node
/* 仅用于验算。按幕试走两种速度和五位当值人，在无改值、无读档回滚的情况下重演终局。
   默认只验算，加 --write 才重新生成完整路径测试用的指令。 */
'use strict';
const fs=require('node:fs'), path=require('node:path');
require('../game/sail/book/collection.js');
const B=global.SailBook;
const fixtures=[];
require('../game/sail/src/preview.js')
require('../game/sail/src/engine.js')
const E=global.SailEngine.createEngine(B)
let seed=88128
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function branch(s){
 return {...s,reserve:{...s.reserve},trust:{...s.trust},contacts:{...s.contacts},greeted:{...s.greeted},contactLog:{},picks:Object.create(s.picks),
       history:s.history.slice(),events:s.events.slice(),actions:s.actions.slice(),summary:s.summary.slice()}
}
function tr(s,x,plan={}){
 const c=E.at(s),why=c.special;
 if(['faction','branch','settle'].includes(why))return null
 const possible=[]
 const targets=E.currentAct(s).target
 const next=E.acts[s.act]?.target||''
 function worth(p){
 let result=0
 for(const k of E.factions){
  let n=s.trust[k]+(p.trust[k]||0)
  let val=targets.includes(k)?x[0]:next.includes(k)?x[1]:x[2]
  result+=val*((Math.min(64,n)-Math.min(64,s.trust[k]))+(Math.min(58,n)-Math.min(58,s.trust[k]))*0.9)
 }
 return result
 }
 function strength(net={}){let utility=0
  for (const k of E.reserves){
  const v=s.reserve[k]+(net[k]||0);
  utility-=Math.pow(v-x[3],2)+24*Math.pow(Math.max(0,24-v,v-76),2)+(v>=100||v<=0?1e6:0)
  } return utility
 }
 for(const side of ['L','R']){
   if(c.exit?.[side]||plan[c.id]&&plan[c.id]!==side)continue
   const p=E.preview(s,side),u=strength(p.delta)+worth(p)+rand()*x[4]+(c.restore===side?1e5:0)
   possible.push({cmd:side,u})
 }
 if(!possible.length)return null
 const best=possible.sort((a,b)=>b.u-a.u)[0]
 const primary=strength()
 const aides=[]
 if(E.canUse(s)){let delta=E.person(s).use; aides.push({cmd:'P',u:strength(delta)-primary})}
 for(const k of E.factions){
  if(E.canCall(s,k)){
   let delta={[E.groups[k].stat]:E.relief(s,k)}
   let u=strength(delta)-primary
   if(targets.includes(k)&&s.trust[k]<68)u-=1200
   if(next.includes(k)&&s.trust[k]<68)u-=380
   aides.push({cmd:'A'+k,u})
  }
 }
 const aid=aides.sort((a,b)=>b.u-a.u)[0]
 return aid&&aid.u>x[5]?aid.cmd:best.cmd
}
function loop(leader,mode,limit=64,plan={}){
 let s=E.prepare(leader,mode),progress=[]
 for(let j=0;j<12;j++){
  const wins=[]
  for(let i=0;i<limit;i++){
   let t=branch(s)
   const x=[22+120*rand(),rand()*47,rand()*14,45+22*rand(),rand()*210,30+440*rand()]
   while(t.phase==='play'){
      let cmd=tr(t,x,plan)
      if(cmd===null)break;
      E.execute(t,cmd)
   }
   if((t.phase==='report'||t.phase==='end')&&!t.brink&&!t.trouble&&t.summary.at(-1).grade===3){
    let sc=-Math.max(0,t.trouble)*1200;
    for(const k of E.reserves) sc+=(Math.min(57,t.reserve[k])-45)*6
    for(let n=1;n<=3;n++)for(const k of E.acts[j+n]?.target||'')sc+=(Math.min(70,t.trust[k])-40)*6/n
    wins.push({t,sc})
   }
  }
  if(!wins.some(a=>a.t.trouble===0))return false
  wins.sort((a,b)=>b.sc-a.sc)
  s=wins[0].t
  progress.push(wins.length)
  if(s.phase==='report')E.execute(s,'N')
 }
 const snap=E.save(s),r=E.restore(snap)
 console.log('OK',leader,mode,r.ending,r.history.length,r.summary.reduce((v,a)=>v+a.trouble,0),progress.join('/'))
 if(r.summary.length!==12||new Set(r.history.map(h=>h.id)).size!==r.history.length||r.ending!=='home'||r.summary.some(h=>h.trouble||h.grade!==3||h.asked?.length)||r.history.some(h=>E.source(h.id).special)||r.events.some(h=>h.type==='handover'))throw Error(r.ending)
 fixtures.push({leader,mode,moves:s.actions.join('')});
 return r
}
if(require.main===module){
for(const mode of ['core','full'])for(const p of B.people){let ok=false; for(let k=0;k<8&&!ok;k++)ok=loop(p.id,mode,mode==="core"?100:42); if(!ok)throw Error('未在限次中找到无补救路径'+mode+p.id)}

if(process.argv.includes('--write')){
 fs.writeFileSync(path.resolve(__dirname,'../game/sail/tests/routes.json'),JSON.stringify(fixtures,null,2)+'\n');
}
}
module.exports={B,E,rand,branch,tr,loop};
