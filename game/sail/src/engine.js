/* 新编卷引擎。唯一输入是内容包和玩家指令，不访问 DOM、时间、网络或浏览器存储。 */
(function (g) {
  'use strict';
  function createEngine(book) {
    const {chapters,acts,people,groups,rules,stats,special,endings}=book;
    const cards=book.cards.concat(Object.values(special));
    const reserves=Object.keys(stats), factions=Object.keys(groups);
    const index=new Map(cards.map((c,i)=>[c.id,i]));
    const positions=new Map(people.map(p=>[p.id,p]));
    const between=(n,min=rules.floor,max=rules.ceiling)=>Math.max(min,Math.min(max,n));
    const round=n=>Math.sign(n)*Math.round(Math.abs(n));
    const init=(keys,n)=>Object.fromEntries(keys.map(key=>[key,n]));
    const requireThat=(v,t='无法识别这份记录')=>{if(!v)throw new Error(t)};
    const groupKey=k=>Object.hasOwn(groups,k);
    const at=(state,n=state.idx)=>cards[n]||null;
    const person=s=>positions.get(s.leader);
    const currentAct=s=>acts[s.act-1];
    const change=(obj,key,inc,min,max)=>{
      const old=obj[key];
      obj[key]=between(old+inc,min,max);
      return obj[key]-old;
    };
    const source=id=>cards[index.get(id)];
    // 前五张里用过的画都让开。同题画已用尽，就取书桌细节，避免在别处画出本幕的地标。
    const stills=['dispatch','book','letter','map','lamp','case'];
    function illustration(s,c=at(s),i=s.history.length){
      if(!c)return null;
      const used=[];
      for(let j=i-1;j>=0&&j>=i-5;j--)used.push(s.history[j].art);
      if(!used.includes(c.art))return c.art;
      const fresh=name=>!used.includes(name);
      return book.alternates?.[c.art]?.find(fresh)||stills.find(fresh);
    }
    function prepare(initial=people[0].id,pace='full') {
      requireThat(positions.has(initial)&&['full','core'].includes(pace),'当值人或玩法不详');
      const s={
        initial,initialPace:pace,leader:initial,pace,act:1,idx:-1,cursor:0,phase:'play',
        reserve:init(reserves,rules.start),trust:init(factions,rules.start),contacts:{},picks:{},
        history:[],events:[],summary:[],actions:[],contactLog:{},origin:null,match:null,
        actStart:0,legacy:0,brink:'',earlier:0,opened:'',greeted:{},asides:[],ending:null,loss:null,debt:0,trouble:0,lastRisk:-100,cleared:false,branch:null,checkpoint:null,used:false,called:'',relayed:false,incident:null,changes:0,turns:0
      };
      for(const [key,n] of Object.entries(person(s).start))change(s.reserve,key,n);
      move(s);
      return s;
    }
    // 忽略的牌与已见的牌一起留在身后。+/-共用一次快照，同时越过整对。
    function move(s) {
      s.origin=s.match=null;
      const range=currentAct(s);
      while(s.cursor<=range.endIndex) {
        if(!s.cleared&&range.testBefore===cards[s.cursor].id&&checkpoint(s))return;
        const i=s.cursor++,c=cards[i],q=c.cond;
        if(q==='*'){s.idx=i;return;}
        if(s.pace==='core')continue;
        if(c.thread && c.id!==c.thread+'a' && !s.picks[c.thread+'a'])continue;
        if(q==='?'){s.idx=i;return;}
        if(q.length>2) {
          const prev=q.slice(0,-1);
          if(s.picks[prev]===q.slice(-1)){s.idx=i;s.origin=prev;return;}
        } else if(q[0]==='+') {
          const key=q[1],score=groupKey(key)?s.trust[key]:s.reserve[key],high=score>=rules.gate;
          s.idx=high?i:c.mate;
          s.cursor=c.mate+1;
          s.match={key,score,high};
          return;
        }
      }
      if(!s.cleared&&checkpoint(s))return;
      finishAct(s);
    }
    // 先看落实了什么，再看被搁下的请求。两种做法都照顾同一方时只计小部分人情。
    function computeTrust(s,c,n) {
      const chosen=c.options[n].fx,other=c.options[1-n].fx;
      const fx={};
      for(const key of new Set([...Object.keys(chosen),...Object.keys(other)])) {
        if(!groupKey(key))continue;
        const yes=chosen[key]||0,no=other[key]||0;
        let part=yes;
        if(!yes&&no>0)part=-Math.ceil(no*.65);
        if(yes>0&&no>0)part=between(yes-no+1,-3,3);
        if(!yes&&no<0)part=0;
        if(yes>0&&person(s).home===key)part+=1;
        if(part)fx[key]=part;
      }
      return fx;
    }
    function applyTrust(s,key,inc,why) {
      const actual=change(s.trust,key,inc,5,95);
      if(!s.contacts[key])s.contacts[key]=why.id;
      const log=s.contactLog[key] ||= [];
      log.push({...why,delta:actual,value:s.trust[key]});
      return actual;
    }
    function due(s,c=at(s)){
      if(!c?.job)return null;
      const j=c.job, threshold=rules.ally-3;
      const same=s.called===j.group&&s.events.find(e=>e.type==='call'&&e.at===s.history.length&&e.key===j.group);
      const helped=!!s.contacts[j.group]&&(s.trust[j.group]-(same?.cost||0))>=threshold;
      return {...j,threshold,helped,bill:helped?Math.ceil(j.cost*.5):j.cost};
    }

    const out=n=>n<=rules.floor||n>=rules.ceiling;
    const edge=n=>n<=rules.riskLow||n>=rules.riskHigh;
    const unsteady=n=>n<rules.low||n>rules.high;
    const total=(record,net,k)=>record[k]+(net[k]||0);
    const beyond=(s,net={})=>reserves.filter(k=>out(total(s.reserve,net,k)));
    const debtors=(s,fx={})=>[...currentAct(s).target].filter(k=>total(s.trust,fx,k)<rules.ally);
    const unstable=(s,net={})=>reserves.filter(k=>unsteady(total(s.reserve,net,k)));
    const specialName=(s,id)=>currentAct(s).risk[id];
    function replace(s,id,from=s.history.at(-1)?.id||null) {
      requireThat(Object.hasOwn(special,id)&&!s.picks[id]&&special[id].act===s.act,'岔路编号不符，或此事已经发生');
      s.idx=index.get(id);s.origin=from;s.match=null;
    }
    function conclude(s,id,loss) {
      requireThat(Object.hasOwn(endings,id),'未知结局');
      s.ending=id;s.loss=loss;s.phase='lost';s.idx=-1;
    }
    function collapse(s,hit) {
      if(!hit.length)return false;
      const first=hit[0],key=first+(s.reserve[first]===rules.ceiling?'+':'-');
      conclude(s,'E'+specialName(s,key).slice(1),{hit,mark:s.history.at(-1)?.id});
      return true;
    }
    function caution(s) {
      if(s.cleared||s.checkpoint||s.trouble>=rules.maxRisks||s.history.length-s.lastRisk<=rules.rest)return false;
      // 同种险情每幕只收一次。离边缘最近的先到，其他要等足够多的新牌。
      const possible=reserves.filter(k=>edge(s.reserve[k])).sort((a,b)=>Math.abs(s.reserve[b]-50)-Math.abs(s.reserve[a]-50));
      for(const k of possible){
        const id=specialName(s,k+(s.reserve[k]>50?'+':'-'));
        if(s.picks[id])continue;
        replace(s,id);return true;
      }
      return false;
    }
    function depart(s,reason) {
      const h=s.history.at(-1);
      s.branch={reason,id:h.id,at:s.history.length};
      replace(s,currentAct(s).detour);
    }
    // 到了分水岭，依次请两家说话，再给尚能周转的一次收拾机会。
    function checkpoint(s) {
      const a=currentAct(s),[first,second,settle]=a.tests;
      if(!s.checkpoint){
        s.checkpoint={trust:{...s.trust},reserve:{...s.reserve},debt:s.debt,asked:[],here:s.history.length};
      }
      for(const id of [first,second]){
        const k=special[id].key;
        if(!s.picks[id]&&s.trust[k]<rules.ally){
          s.checkpoint.asked.push(id);
          replace(s,id);return true;
        }
      }
      if(s.debt||unstable(s).length||debtors(s).length) {
        if(!s.picks[settle]){
          s.checkpoint.asked.push(settle);
          replace(s,settle);return true;
        }
        depart(s,'short');return true;
      }
      s.checkpoint.passed={reserve:{...s.reserve},trust:{...s.trust}};
      s.cleared=true;
      return false;
    }
    function settlement(s,net,trust) {
      // 先把压在火线上的各项送回安全区，再从最宽裕的余量支出。无处可拨就不能复归。
      for(const k of unstable(s)){
        const v=s.reserve[k];
        net[k]=(v<50?rules.low+2:rules.high-2)-v;
      }
      const keys=[...reserves].sort((a,b)=>total(s.reserve,net,b)-total(s.reserve,net,a));
      let price=rules.finalCost+s.debt*3+debtors(s).length*3;
      for(const k of keys){
        if(!price)break;
        const cost=Math.min(price,Math.max(0,total(s.reserve,net,k)-rules.low));
        if(cost){net[k]=(net[k]||0)-cost;price-=cost}
      }
      for(const k of [...currentAct(s).target]){
        const need=rules.ally-s.trust[k];
        if(need>0)trust[k]=Math.min(rules.turnback,need);
        else if(trust[k]<0)trust[k]=Math.max(trust[k],need);
      }
      return price===0&&!debtors(s,trust).length;
    }
    function preview(s,side) {
      requireThat(s.phase==='play'&&['L','R'].includes(side));
      const c=at(s),n=side==='L'?0:1,selected=c.options[n];
      const base={},trust=computeTrust(s,c,n),restore=c.restore===side;
      const weight=c.special?1:rules.weight;
      for(const k of reserves)if(selected.fx[k])base[k]=round(selected.fx[k]*weight);
      const job=due(s,c),net={...base};
      if(job)net[job.key]=(net[job.key]||0)-job.bill;
      let effect='';
      if(c.special==='risk'){
        net[c.key]=(c.high?-1:1)*(restore?rules.repair:rules.fast);
        effect=restore?'repair':'delay';
      }
      if(c.special==='faction'){
        trust[c.key]=restore?rules.makeUp:-5;
        effect=restore?'seek':'leave';
      }
      if(c.special==='settle'){
        effect=!restore?'leave':settlement(s,net,trust)?'clear':'short';
      }
      if(c.special==='branch')effect=c.links[n];
      if(c.exit?.[side])effect=c.exit[side];
      const hit=beyond(s,net);
      // 差事当场结清。先判越界，已经触线不得靠收工、借人等抵消。
      const prior=s.history.at(-3),adjust={};
      if(!hit.length&&!c.special&&prior&&prior.base['人']<0&&!source(prior.id).special){
        const amount=round(-prior.base['人']*rules.returnShare);
        const back=Math.min(amount,Math.max(0,rules.high-total(s.reserve,net,'人')));
        if(back)adjust['人']=back;
      }
      const delta={...net};
      for(const [k,v] of Object.entries(adjust))delta[k]=(delta[k]||0)+v;
      for(const k in trust)trust[k]=between(total(s.trust,trust,k),5,95)-s.trust[k];
      // 展示时只报实际能增减的数。判定仍按未截断的净需求。
      const shown={...delta};
      for(const k of hit)shown[k]=between(total(s.reserve,net,k))-s.reserve[k];
      return {base,net,job,trust,adjust,delta,shown,side,id:c.id,hit,effect};
    }
    function update(s,fx) {
      const actual={};
      for(const [k,n] of Object.entries(fx))if(n)actual[k]=change(s.reserve,k,n);
      return actual;
    }
    function canUse(s) {
      return s.phase==='play'&&!s.used&&!beyond(s,person(s).use).length;
    }
    function relief(s,key) {
      const k=groups[key].stat;
      return s.reserve[k]>65?-rules.relief:rules.relief;
    }
    // 互有耳闻、见过面和可以托人办事是三件事。旧档已发生的求援仅在重演原路时保留。
    function waiting(s,key,atAct=s.act,atId=null) {
      const gate=groups[key]?.firstHelp;
      if(!gate)return null;
      const anchor=source(gate.after);
      if(atAct!==anchor.act)return atAct<anchor.act?gate:null;
      if(!atId)return s.picks[anchor.id]?null:gate;
      // 险局和岔史在牌库里另编在卷尾。回看要按当局的先后，不能用牌库下标。
      if(source(atId)?.special){
        const cut=s.history.findIndex(h=>h.id===anchor.id);
        const step=s.history.findIndex(h=>h.id===atId);
        return cut>=0&&(step<0||step>cut)?null:gate;
      }
      return index.get(atId)>index.get(anchor.id)?null:gate;
    }
    function eligible(s,key){
      return groupKey(key)&&s.phase==='play'&&!s.called&&!!s.contacts[key]&&s.trust[key]>=rules.ally;
    }
    function canCall(s,key) {
      return eligible(s,key)&&!waiting(s,key);
    }
    function callSide(s,key) {
      const k=groups[key].stat;
      const cost=applyTrust(s,key,-rules.call,{id:at(s).id,why:'call'});
      const shift=update(s,{[k]:relief(s,key)});
      if(!s.brink&&reserves.some(k=>edge(s.reserve[k])))s.brink=at(s).id;
      s.called=key;
      s.events.push({type:'call',key,cost,act:s.act,shift,who:s.leader,at:s.history.length});
    }
    function useSkill(s) {
      requireThat(canUse(s),'本幕已经用过，或使用后会触线');
      const shift=update(s,person(s).use);
      if(!s.brink&&reserves.some(k=>edge(s.reserve[k])))s.brink=at(s).id;
      s.used=true;
      s.events.push({type:'skill',who:s.leader,act:s.act,shift,at:s.history.length});
    }
    // 烽火、传闻也会影响往来，只有走到双方见面的那一页才介绍来人。
    // 幕首按本幕实到的第一张牌记，其余插页都在精简和全卷共有的必经牌上。
    function visitAt(s,c,firstInAct){
      const point=firstInAct?'@'+String(c.act).padStart(2,'0'):c.id;
      if(!book.passages?.[point])return null;
      const first=factions.filter(k=>!s.greeted[k]&&book.meetings[k].point===point);
      return {point,first:first.join('')};
    }
    function arrival(s,c=at(s)){
      return c&&s.phase==='play'?visitAt(s,c,s.history.length===s.actStart):null;
    }
    function scene(s){
      return at(s)?.id===s.opened?null:arrival(s);
    }
    function recordVisit(s,entry,visit=arrival(s)){
      if(!visit)return;
      entry.visit=visit;
      for(const k of visit.first)s.greeted[k]=entry.id;
    }
    function turn(s,side) {
      const c=at(s),p=preview(s,side);
      requireThat(!s.picks[c.id],'本局不得重复发同一张牌');
      const entry={id:c.id,i:s.idx,art:illustration(s,c),side,leader:s.leader,mode:s.pace,match:s.match,origin:s.origin,
        before:{...s.reserve},fx:update(s,p.net),base:p.base,job:p.job,trust:{},shortages:[],adjust:{},effect:p.effect};
      for(const [key,n] of Object.entries(p.trust)){
        entry.trust[key]=applyTrust(s,key,n,{id:c.id,why:'choice',side});
      }
      recordVisit(s,entry);
      s.picks[c.id]=side;
      s.history.push(entry);s.turns++;
      if(collapse(s,p.hit))return;
      entry.adjust=update(s,p.adjust);
      if(c.exit?.[side]){
        // 两案已经结算。别传只插一页，继续时不得再扣一回。
        s.asides=s.asides.concat(p.effect);
        s.phase='aside';s.ending=p.effect;s.idx=-1;return;
      }
      switch(c.special){
        case 'risk':
          s.trouble++;s.lastRisk=s.history.length;
          if(p.effect==='delay')s.debt++;
          break;
        case 'faction':case 'settle':
          if(['short','leave'].includes(p.effect)){depart(s,p.effect);return}
          if(c.special==='settle')s.debt=0;
          break;
        case 'branch':
          if(Object.hasOwn(endings,p.effect))conclude(s,p.effect,{mark:s.branch.id});
          else replace(s,p.effect);
          return;
      }
      afterChoice(s);
    }
    function afterChoice(s){
      // 正文和别传共用这一段，恢复后仍可能先出险情或到关口。
      if(!s.brink&&reserves.some(k=>edge(s.reserve[k])))s.brink=s.history.at(-1).id;
      if(!caution(s))move(s);
    }
    // 余量在中线哪一边，就往哪一边再偏一点。留足下幕第一手的周转余地。
    function handoff(s,level,unsettled){
      if(s.act<=s.earlier||s.act===acts.length)return [];
      const plan=currentAct(s).handoff;
      return plan.filter((_,i)=>i===0?level!==3:unsettled).map(({key,low,high})=>{
        const carry=50+round((s.reserve[key]-50)*rules.carry);
        const dir=carry>50?1:-1;
        const value=between(carry+dir*rules.setback,rules.floor+rules.setback,rules.ceiling-rules.setback);
        return {key,delta:value-carry,text:dir>0?high:low};
      });
    }
    function finishAct(s) {
      const a=currentAct(s),pass=s.checkpoint.passed;
      const ranks=[...a.target].map(k=>s.checkpoint.trust[k]);
      const level=(ranks[0]>=rules.ally?2:0)+(ranks[1]>=rules.ally?1:0);
      const unsettled=!!(s.brink||s.trouble||s.checkpoint.debt||reserves.some(k=>unsteady(s.checkpoint.reserve[k])));
      const grade=1+Number(level===3)+Number(!unsettled);
      const since=s.history.length-s.actStart;
      const jobs=s.history.slice(s.actStart).filter(x=>x.job).map(x=>x.job);
      const insight=Object.keys(s.contacts).filter(k=>s.trust[k]>=rules.ally);
      s.summary.push({act:s.act,leader:s.leader,level,grade,since,insight,jobs,changed:s.relayed,
        trust:{...s.trust},reserve:{...s.reserve},until:s.history.length,actionCount:s.actions.length+1,
        pass,asked:s.checkpoint.asked,brink:s.brink||'',trouble:s.trouble,handoff:handoff(s,level,unsettled)});
      s.phase=s.act===acts.length?'end':'report';
      if(s.phase==='end')s.ending=!s.legacy&&s.summary.every(r=>r.asked?.length===0&&!r.trouble&&r.grade===3)&&!s.events.some(e=>['handover','transfer','relief'].includes(e.type))?'home':'return';
      s.idx=-1;
    }
    function nextAct(s) {
      const a=acts[s.act];
      requireThat(!!a);
      s.act++;s.idx=-1;s.phase='play';s.actStart=s.history.length;
      s.called='';s.used=s.relayed=s.cleared=false;
      s.debt=s.trouble=0;s.brink='';s.lastRisk=-100;s.checkpoint=null;
      for(const k of reserves)s.reserve[k]=50+round((s.reserve[k]-50)*rules.carry);
      for(const change of s.summary.at(-1).handoff||[])s.reserve[change.key]+=change.delta;
      for(const k of factions)s.trust[k]=50+round((s.trust[k]-50)*rules.trustCarry);
      s.cursor=a.first;move(s);
    }
    function allowed(s) {
      if(s.phase==='play')return ['L','R'];
      if(s.phase==='aside')return ['C'];
      if(s.phase==='report')return ['N'];
      if(s.phase==='handover')return people.filter(p=>p.id!==s.leader).map(p=>'H'+p.id);
      return [];
    }

    function execute(s,cmd) {return perform(s,cmd,false)}
    function perform(s,cmd,replay) {
      requireThat(typeof cmd==='string'&&cmd.length>0&&cmd.length<30,'记录里有不认识的指令');
      if(s.phase==='play'&&(cmd==='L'||cmd==='R'))turn(s,cmd);
      // 图页仅记已读。没有出牌、扣费或挪动游标，纯逻辑验算可以略读。
      else if(cmd==='I'&&scene(s))s.opened=at(s).id;
      else if(s.phase==='play'&&cmd==='P')useSkill(s);
      else if(cmd.length===2&&cmd[0]==='A'&&(replay?eligible(s,cmd[1]):canCall(s,cmd[1])))callSide(s,cmd[1]);
      else if(s.phase==='handover'&&cmd[0]==='H'){
        const old=oldGame(s.initial,s.initialPace,s.actions);
        previewEdition().execute(old,cmd);
        return Object.assign(s,upgrade(old));
      }
      else if(s.phase==='aside'&&cmd==='C'){
        s.ending=null;s.phase='play';afterChoice(s);
      }
      else if(s.phase==='report'&&cmd==='N')nextAct(s);
      else if(['Mfull','Mcore'].includes(cmd)&&['play','report'].includes(s.phase)){
        s.pace=cmd.slice(1);
        if(s.actions.length>s.legacy&&s.actions.at(-1)?.[0]==='M')s.actions.pop();
      }else throw Error('这条指令与当前进度不符');
      s.actions.push(cmd);
      return s;
    }
    const stamp='lgqm.sail.1';
    function save(s) {
      return {stamp,version:book.version,leader:s.initial,mode:s.initialPace,path:[...s.actions],prefix:s.legacy,earlier:s.earlier,priorMoves:s.priorMoves||0,
        seen:s.history.length,phase:s.phase,last:s.history.at(-1)?.id||'',face:at(s)?.id||'',ids:s.history.map(h=>h.id),
        outcome:s.ending,edition:s.edition||book.version};
    }
    let oldEngine;
    function previewEdition(){
      if(!oldEngine){
        const v=book.legacy;
        const list=v.cards.map(([id,cond,left,right,mate,thread,job])=>({id,cond,mate,thread,job,options:[{fx:left},{fx:right}]}));
        oldEngine=g.SailPreviewEngine.createEngine({...book,...v,cards:list,version:'1.0.0'});
      }
      return oldEngine;
    }
    function oldGame(leader,mode,path) {
      const old=previewEdition(),s=old.prepare(leader,mode);
      for(const cmd of path)old.execute(s,cmd);
      return s;
    }
    function upgrade(s,earlier=0) {
      // 旧书签按当年的顺序和算法完整重走，之后才适用新判定，不倒改前面任何一手。
      const old=previewEdition(),a=currentAct(s),face=old.at(s);
      if(s.actions.length)s.legacyCursor=face?index.get(face.id):s.phase==='handover'?index.get(s.incident.id)+1:a.endIndex+1;
      Object.assign(s,{legacy:s.actions.length,brink:'',earlier,opened:'',greeted:{},asides:[],ending:null,loss:null,debt:0,trouble:0,lastRisk:-100,
        branch:null,checkpoint:null,cleared:false,edition:book.version});
      s.history.forEach((h,i)=>{
        const c=source(h.id);
        h.i=index.get(h.id);h.art=illustration(s,c,i);
        // 旧差事的账照原样保留，纪事和交接单共用本次校订过的事由。
        if(h.job&&c.job)Object.assign(h.job,{name:c.job.name,reply:c.job.reply});
        recordVisit(s,h,visitAt(s,c,!i||source(s.history[i-1].id).act!==c.act));
      });
      if(s.phase==='handover'){s.idx=index.get(s.incident.id);return s}
      if(s.phase==='end'){s.ending='preview';return s}
      if(collapse(s,beyond(s)))return s;
      if(s.phase==='report'){
        const r=s.summary.at(-1);
        // 试玩的交接单没有过关快照。已经过幕按旧规，仍在交班页的用原评语判断余波。
        r.handoff=handoff(s,r.level,r.grade<2+Number(r.level===3));
        return s;
      }
      requireThat(face&&index.has(face.id),'无法接续本张牌');
      s.idx=index.get(face.id);
      s.cursor=index.get(old.cards[s.cursor-1].id)+1;
      if(a.testBefore&&s.picks[a.testBefore]){
        s.cleared=true;
        s.checkpoint={trust:{...s.trust},reserve:{...s.reserve},asked:[],debt:0,passed:{trust:{...s.trust},reserve:{...s.reserve}}};
      }else if(a.testBefore===face.id){
        s.cursor=s.idx;move(s);
      }
      return s;
    }
    // 旧版已经交过的班照旧重演。停在交接页还未点“下一幕”的，从本次起算。
    const crossings=path=>path.filter(cmd=>cmd==='N').length;
    function playPath(leader,mode,path,prefix=0,edition=book.version,earlier=0,priorMoves=0) {
      requireThat(Array.isArray(path)&&path.length<4*cards.length+100,'记录长度不符');
      requireThat(Number.isInteger(prefix)&&prefix>=0&&prefix<=path.length,'旧档长度不符');
      const s=prefix?upgrade(oldGame(leader,mode,path.slice(0,prefix)),earlier):prepare(leader,mode);
      requireThat(Number.isInteger(earlier)&&earlier>=0&&earlier<acts.length&&earlier<=crossings(path),'过幕记录不符');
      s.edition=edition;s.earlier=earlier;
      requireThat(Number.isInteger(priorMoves)&&priorMoves>=0&&priorMoves<=path.length,'旧版行程长度不符');
      if(priorMoves)s.priorMoves=priorMoves;
      for(let i=prefix;i<path.length;i++)perform(s,path[i],i<priorMoves);
      return s;
    }
    function restore(data) {
      const d=typeof data==='string'?JSON.parse(data):data;
      requireThat(d&&d.stamp===stamp&&typeof d.mode==='string'&&typeof d.leader==='string','这不是本版《启航》的存档');
      if(d.version==='1.0.0')return upgrade(previewEdition().restore(d));
      const prior=d.version==='1.1.0';
      requireThat(prior||d.version===book.version,'未支持的存档版本');
      requireThat(Array.isArray(d.path)&&d.path.length<4*cards.length+100,'记录长度不符');
      if(prior)requireThat(!d.path.some(c=>c==='C'||c==='I'),'旧档含新指令');
      const s=playPath(d.leader,d.mode,d.path,d.prefix,d.edition,prior?crossings(d.path):d.earlier,prior?d.path.length:d.priorMoves);
      const phase=prior&&d.phase==='lost'&&endings[d.outcome]?.kind==='aside'?'aside':d.phase;
      requireThat(s.phase===phase&&s.history.length===d.seen&&d.last===(s.history.at(-1)?.id||'')&&d.face===(at(s)?.id||'')&&s.ending===d.outcome
       &&Array.isArray(d.ids)&&d.ids.length===d.seen&&d.ids.every((v,i)=>s.history[i].id===v),'书签和行程不一致，原档已保留');
      return s;
    }
    function retrace(s,end){
      const path=s.actions.slice(0,end);
      return playPath(s.initial,s.initialPace,path,Math.min(s.legacy,end),s.edition,Math.min(s.earlier,crossings(path)),Math.min(s.priorMoves||0,path.length));
    }
    function bookmark(s,act) {
      requireThat(Number.isInteger(act)&&act>0&&act<=s.act);
      if(act===1)return prepare(s.initial,s.initialPace);
      const index=s.summary[act-2].actionCount;
      const point=s.actions.indexOf('N',index);
      requireThat(point>=0,'还没有走到那一幕');
      return retrace(s,point+1);
    }
    function atChoice(s,id) {
      let num=s.history.findIndex(h=>h.id===id);
      requireThat(num>=0,'本局尚未走到这里');
      let end=0;
      for(;end<s.actions.length;end++){
        const cmd=s.actions[end];
        if((cmd==='L'||cmd==='R')&&num--===0)break;
      }
      return retrace(s,end);
    }
    function undo(s) {
      // 在试玩档中可能已有多张连续处于 100。必须退到能实际下决定的第一处。
      for(let i=s.actions.length-1;i>=0;i--){
        const cmd=s.actions[i];
        if(cmd==='L'||cmd==='R'||(s.phase==='lost'&&i<s.legacy)){
          const r=retrace(s,i);
          if(r.phase==='play')return r;
        }
      }
      return prepare(s.initial,s.initialPace);
    }
    function cue(s) {
      if(s.phase==='handover')return s.incident.id;
      if(s.phase==='play'&&!at(s)?.special)return at(s).id;
      for(let i=s.history.length-1;i>=0;--i)if(!source(s.history[i].id).special)return s.history[i].id;
      return cards[0].id;
    }
    return {illustration,due,prepare,execute,preview,save,restore,at,source,currentAct,allowed,people,person,canCall,canUse,relief,undo,scene,arrival,waiting,
      bookmark,atChoice,cue,reserves,factions,groups,stats,rules,chapters,cards,acts,endings,unstable,debtors};
  }
  g.SailEngine={createEngine};
})(globalThis);
