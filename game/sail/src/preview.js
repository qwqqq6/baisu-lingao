/* 新编卷引擎。唯一输入是内容包和玩家指令，不访问 DOM、时间、网络或浏览器存储。 */
(function (g) {
  'use strict';
  function createEngine(book) {
    const {cards,chapters,acts,people,groups,rules,stats}=book;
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
    function prepare(initial=people[0].id,pace='full') {
      requireThat(positions.has(initial)&&['full','core'].includes(pace),'当值人或玩法不详');
      const s={
        initial,initialPace:pace,leader:initial,pace,act:1,idx:-1,cursor:0,phase:'play',
        reserve:init(reserves,rules.start),trust:init(factions,rules.start),contacts:{},picks:{},
        history:[],events:[],summary:[],actions:[],contactLog:{},origin:null,match:null,
        actStart:0,used:false,called:'',relayed:false,incident:null,changes:0,turns:0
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
      const helped=!!s.contacts[j.group]&&s.trust[j.group]>=threshold;
      return {...j,threshold,helped,bill:helped?Math.ceil(j.cost*.5):j.cost};
    }
    function preview(s,side) {
      requireThat(s.phase==='play'&&['L','R'].includes(side));
      const c=at(s),n=side==='L'?0:1,selected=c.options[n];
      const base={};
      for(const k of reserves)if(selected.fx[k])base[k]=selected.fx[k];
      const job=due(s,c),net={...base};
      if(job)net[job.key]=(net[job.key]||0)-job.bill;
      return {base,net,job,trust:computeTrust(s,c,n),side,id:c.id};
    }
    function update(s,fx) {
      const actual={};
      for(const [k,n] of Object.entries(fx))if(n)actual[k]=change(s.reserve,k,n);
      return actual;
    }
    function canUse(s) {
      return s.phase==='play'&&!s.used&&Object.entries(person(s).use).every(([k,n])=>s.reserve[k]+n>0)
        &&Object.entries(person(s).use).some(([k,n])=>n>0&&s.reserve[k]<100);
    }
    function canCall(s,key) {
      return groupKey(key)&&s.phase==='play'&&!s.called&&!!s.contacts[key]
        &&s.trust[key]>=rules.ally&&s.reserve[groups[key].stat]<100;
    }
    function callSide(s,key,isAuto=false) {
      const group=groups[key];
      const changeVal=applyTrust(s,key,-rules.call,{id:at(s).id,why:isAuto?'relief':'call'});
      const got=update(s,{[group.stat]:rules.relief});
      s.called=key;
      s.events.push({type:isAuto?'relief':'call',key,cost:changeVal,act:s.act,shift:got,who:s.leader,at:s.history.length});
      return key;
    }
    function useSkill(s) {
      requireThat(canUse(s),'本幕已经用过，或余量不够');
      const shift=update(s,person(s).use);
      s.used=true;
      s.events.push({type:'skill',who:s.leader,act:s.act,shift,at:s.history.length});
    }
    function shortage(s,k) {
      const aid=factions.filter(z=>groups[z].stat===k&&canCall(s,z)).sort((a,b)=>s.trust[b]-s.trust[a])[0];
      if(aid)return {stat:k,aid:callSide(s,aid,true)};
      if(!s.relayed&&!s.incident){
        s.incident={stat:k,from:s.leader,id:at(s).id};
        return {stat:k,handover:true};
      }
      // 同幕其余缺口只记在账上，不再拿中断牌或接班窗口挡住情节。
      const donor=reserves.filter(t=>t!==k).sort((a,b)=>s.reserve[b]-s.reserve[a])[0];
      const cost=Math.min(9,Math.max(0,s.reserve[donor]-1));
      const shift=update(s,{[k]:rules.relief,[donor]:-cost});
      s.events.push({type:'transfer',stat:k,act:s.act,shift,who:s.leader,at:s.history.length});
      return {stat:k,donor,cost};
    }
    function turn(s,side) {
      const c=at(s),p=preview(s,side);
      const entry={id:c.id,i:s.idx,side,leader:s.leader,mode:s.pace,match:s.match,origin:s.origin,
        before:{...s.reserve},fx:update(s,p.net),base:p.base,job:p.job,trust:{}};
      for(const [key,n] of Object.entries(p.trust)){
        entry.trust[key]=applyTrust(s,key,n,{id:c.id,why:'choice',side});
      }
      s.picks[c.id]=side;
      s.history.push(entry);
      entry.shortages=reserves.filter(k=>s.reserve[k]===0).map(k=>shortage(s,k));
      // 跑腿、轮班的人办完差归队。库存与执勤每四次做一次小幅调剂，极端值不会抽任何牌。
      const adjustment={};
      const prior=s.history[s.history.length-4];
      if(prior&&prior.base['人']<0)adjustment['人']=Math.max(1,round(-prior.base['人']*.46));
      if(s.history.length%4===0) {
        for(const k of reserves) {
          const balance=round((50-s.reserve[k])*.048);
          if(balance)adjustment[k]=(adjustment[k]||0)+balance;
        }
      }
      entry.adjust=update(s,adjustment);
      s.turns++;
      if(s.incident){s.phase='handover';return;}
      move(s);
    }

    function swap(s,next) {
      requireThat(positions.has(next)&&next!==s.leader,'须换一位值班');
      const {stat,from,id}=s.incident;
      const shift=update(s,{[stat]:Math.max(0,rules.handover-s.reserve[stat])});
      s.changes++; s.leader=next;s.turns=0;
      s.events.push({type:'handover',id,who:from,next,stat,at:s.history.length,act:s.act,shift});
      s.relayed=true;s.incident=null;
      s.phase='play';
      move(s);
    }
    function finishAct(s) {
      const a=currentAct(s);
      const partners=[...a.target],ranks=partners.map(k=>s.trust[k]);
      const level=(ranks[0]>=rules.ally?2:0)+(ranks[1]>=rules.ally?1:0);
      const grade=Number(!s.relayed)+Number(level===3)+Number(Math.min(...Object.values(s.reserve))>=rules.low);
      const since=s.history.length-s.actStart;
      const jobs=s.history.slice(s.actStart).filter(x=>x.job).map(x=>x.job);
      const insight=Object.keys(s.contacts).filter(k=>s.trust[k]>=rules.ally);
      s.summary.push({act:s.act,leader:s.leader,level,grade,since,insight,jobs,changed:s.relayed,
        trust:{...s.trust},reserve:{...s.reserve},until:s.history.length,actionCount:s.actions.length+1});
      s.phase=s.act===acts.length?'end':'report';
      s.idx=-1;
    }
    function nextAct(s) {
      const a=acts[s.act];
      requireThat(!!a);
      s.act++;s.idx=-1;s.phase='play';s.actStart=s.history.length;
      s.called='';s.used=s.relayed=false;
      for(const k of reserves)s.reserve[k]+=round((50-s.reserve[k])*.23);
      // 幕末结转七成往来，极端信任有修复余地，但不会洗成初见。
      for(const k of factions)s.trust[k]=50+round((s.trust[k]-50)*.76);
      s.cursor=a.first;move(s);
    }
    function allowed(s) {
      if(s.phase==='play')return ['L','R'];
      if(s.phase==='report')return ['N'];
      if(s.phase==='handover')return people.filter(p=>p.id!==s.leader).map(p=>'H'+p.id);
      return [];
    }
    function execute(s,cmd) {
      requireThat(typeof cmd==='string'&&cmd.length>0&&cmd.length<30,'记录里有不认识的指令');
      if(s.phase==='play'&&(cmd==='L'||cmd==='R'))turn(s,cmd);
      else if(s.phase==='play'&&cmd==='P')useSkill(s);
      else if(s.phase==='play'&&cmd.length===2&&cmd[0]==='A'&&canCall(s,cmd[1]))callSide(s,cmd[1]);
      else if(s.phase==='handover'&&cmd[0]==='H')swap(s,cmd.slice(1));
      else if(s.phase==='report'&&cmd==='N')nextAct(s);
      else if(cmd[0]==='M'&&['Mfull','Mcore'].includes(cmd)&&s.phase!=='end'){
        // 模式只影响尚未发出的牌，换挡不重判当前面前这一张。
        s.pace=cmd.slice(1);
        if(s.actions.at(-1)?.[0]==='M')s.actions.pop();
      }else throw Error('这条指令与当前进度不符');
      s.actions.push(cmd);
      return s;
    }
    const stamp='lgqm.sail.1';
    function save(s) {
      return {stamp,version:book.version,leader:s.initial,mode:s.initialPace,path:[...s.actions],
        seen:s.history.length,phase:s.phase,last:s.history.at(-1)?.id||'',face:at(s)?.id||'',ids:s.history.map(h=>h.id)};
    }
    function playPath(leader,mode,path) {
      requireThat(Array.isArray(path)&&path.length<4*cards.length+100,'记录长度不符');
      const s=prepare(leader,mode);
      for(const cmd of path)execute(s,cmd);
      return s;
    }
    function restore(data) {
      const d=typeof data==='string'?JSON.parse(data):data;
      requireThat(d&&d.stamp===stamp&&d.version===book.version&&typeof d.mode==='string'&&typeof d.leader==='string','这不是本版《启航》的存档');
      const s=playPath(d.leader,d.mode,d.path);
      requireThat(s.phase===d.phase&&s.history.length===d.seen&&d.last===(s.history.at(-1)?.id||'')&&d.face===(at(s)?.id||'')
       &&Array.isArray(d.ids)&&d.ids.length===d.seen&&d.ids.every((v,i)=>s.history[i].id===v),'书签和行程不一致，原档已保留');
      return s;
    }
    function bookmark(s,act) {
      requireThat(Number.isInteger(act)&&act>0&&act<=s.act);
      if(act===1)return prepare(s.initial,s.initialPace);
      const index=s.summary[act-2].actionCount;
      const point=s.actions.indexOf('N',index);
      requireThat(point>=0,'还没有走到那一幕');
      return playPath(s.initial,s.initialPace,s.actions.slice(0,point+1));
    }
    function atChoice(s,id) {
      let num=s.history.findIndex(h=>h.id===id);
      requireThat(num>=0,'本局尚未走到这里');
      let end=0;
      for(;end<s.actions.length;end++){
        const cmd=s.actions[end];
        if((cmd==='L'||cmd==='R')&&num--===0)break;
      }
      return playPath(s.initial,s.initialPace,s.actions.slice(0,end));
    }
    function cue(s) {
      if(s.phase==='handover')return s.incident.id;
      if(s.phase==='play')return at(s).id;
      return s.history.at(-1)?.id||cards[0].id;
    }
    return {due,prepare,execute,preview,save,restore,at,source,currentAct,allowed,people,person,canCall,canUse,
      bookmark,atChoice,cue,reserves,factions,groups,stats,rules,chapters,cards,acts};
  }
  g.SailPreviewEngine={createEngine};
})(globalThis);
