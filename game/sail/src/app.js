/* 《启航》书桌。页面和浮页统一走动作入口，存档内没有可执行代码。 */
(function(){
  'use strict';
  const B=globalThis.SailBook,E=SailEngine.createEngine(B),S=SailSave.createStore(E);
  const {chapters,acts,people,groups,rules,stats,cards,threads}=B;
  const icon=engrave,pic=SailAssets.print,pref=S.prefs,ids=new Map(cards.map((c,i)=>[c.id,i]));
  const by=id=>document.getElementById(id),board=by('table'),dialog=by('folio'),leaf=by('leaf'),notice=by('notice');
  const $=(sel,root=document)=>root.querySelector(sel);
  const $all=(sel,root=document)=>[...root.querySelectorAll(sel)];
  const chars='〇一二三四五六七八九十';
  const han=n=>n<=10?chars[n]:(n>=20?chars[Math.floor(n/10)]:'')+'十'+(n%10?chars[n%10]:'');
  const dial=SailReadings.create(B);
  const word=(k,n,card)=>s&&groups[k]&&E.waiting(s,k,card?.act,card?.id)?.label||dial.word(k,n);
  const standing=(k,n,card)=>cg(k)+' · '+word(k,n,card);
  const voice=(k,n)=>dial.sense(k,n);
  const hint=(k,n)=>dial.trend(k,n);
  const soundLevel=v=>!v?'关':v<34?'轻':v<70?'中':'响';
  const cg=k=>groups[k]?.name||stats[k]||'';
  const art=(name,alt='',extra='')=>`<img src="${pic(name)}" alt="${alt}" draggable="false" ${extra}>`;
  const option=(c,side)=>c.options[side==='L'?0:1];
  const cnAct=n=>'第'+han(n)+'幕';
  const fullAct=n=>cnAct(n)+'　'+acts[n-1].name;
  const chapterName=c=>c?'《'+B.volumes[c.vol]+'》':'';
  const chapterTitle=c=>c.name==='400料广船'?'四百料广船':c.name;
  const sourceLink=ch=>`<a class="ref" target="_blank" rel="noopener noreferrer" href="${ch.url}">${chapterName(ch)}　${chapterTitle(ch)} ${icon('external',15)}</a>`;
  const pos=id=>people.find(p=>p.id===id);
  const item=id=>E.source(id);
  const iconBtn=(cmd,glyph,title,cls='')=>`<button type="button" class="iconBtn ${cls}" data-cmd="${cmd}" aria-label="${title}" title="${title}">${icon(glyph,21)}</button>`;
  const tabBtn=(cmd,label,cls='',ex='')=>`<button type="button" class="${cls}" data-cmd="${cmd}" ${ex}>${label}</button>`;
  const btn=(cmd,txt,glyph='',cls='paperBtn',ex='')=>tabBtn(cmd,(glyph?icon(glyph,18):'')+txt,cls,ex);
  const cap=(title,glyph='mark')=>`<h3 class="subheading">${icon(glyph,17)}${title}</h3>`;
  const line=(key,n,head='')=>`<span class="amount ${n>0?'up':n<0?'loss':'flat'}">${head}${cg(key)}<b aria-label="${voice(key,n)}" title="${voice(key,n)}">${hint(key,n)}</b></span>`;
  const costs=o=>Object.entries(o||{}).map(([k,v])=>line(k,v)).join('');
  const meter=(key,n)=>`<span class="meter" aria-hidden="true"><i style="width:${n==null?0:dial.width(key,n)}%"></i></span>`;
  const tag=(t,cls='')=>`<span class="tag ${cls}">${t}</span>`;
  const invite='https://qm.qq.com/q/KmuwMgAzse';
  const community=(front=false)=>`<a class="${front?'navBtn':'paperBtn'} qqJoin" href="${invite}" target="_blank" rel="noopener noreferrer" aria-label="加入 QQ 群" title="加入 QQ 群，打开群聊邀请">${icon('chat',19)}<span>${front?'<i>加入 </i>QQ 群':'加入 QQ 群'}</span>${front?'':icon('external',14)}</a>`;
  const nav=(cmd,glyph,txt,cls='')=>tabBtn(cmd,`${icon(glyph,19)}<span>${txt}</span>`,'navBtn '+cls);
  const hearts=(g=3)=>`<span class="laurel" aria-label="${g===3?'顺利过关':g===2?'尚有周折':'勉强过关'}">${[1,2,3].map(i=>`<i class="${i<=g?'filled':''}"></i>`).join('')}</span>`;
  const INDEX=Object.values(threads);
  const mainLeft=(a,ch)=>cards.slice(a.first,a.endIndex+1).filter(c=>c.cond==='*'&&(!ch||chapters[c.ch]===ch)
    &&(!s?.legacy||viewed(c.id)||ids.get(c.id)>=s.legacyCursor)).length;
  const recentNote=(h)=>option(item(h.id),h.side).note;
  const sideName=(s)=>s==='L'?'左':'右';
  const face=(who,cls='')=>Object.hasOwn(B.portraits,who)?art(B.portraits[who],'','class="likeness '+cls+'"'):'';
  const badge=c=>c.special==='risk'?(stats[c.key]+(c.high?'过盛':'告急')):c.special==='faction'?cg(c.key)+'来问':c.special==='settle'?'最后一着':c.special==='branch'?'岔史 · 另一路':'';
  const statusBadge=c=>{
    if(c.special==='faction')return badge(c)+'　'+dial.word(c.key,s.trust[c.key]);
    if(c.special==='settle'){
      const gaps=[...E.debtors(s).map(cg),...E.unstable(s).map(cg)];
      return '最后一着　'+(s.debt?'还有难处':gaps.length?gaps.slice(0,2).join('、')+'未稳':'可以补救');
    }
    return badge(c);
  };
  const altFlag=c=>c.special?tag('同人推演 · '+badge(c),'scarlet'):c.thread?tag('同人支线'):c.aside?tag('同人插话'):'';
  const cite=c=>c.special||c.thread||c.aside?altFlag(c):sourceLink(chapters[c.ch]);
  const partnerNames=a=>[...a.target].map(cg).join('、');
  const terminal=()=>s?.phase==='end'||s?.phase==='lost';
  const fatal=p=>p.hit.map(k=>cg(k)+(s.reserve[k]+p.net[k]>0?'将满溢':'将用尽')).join('、');
  const consequence=p=>p.hit.length?fatal(p)+'，此局即止':E.endings[p.effect]?.kind==='aside'?'收录一篇别传，读完还能继续':({delay:'暂且搁下，过关时还得办',short:'补救不及，将转入岔史',leave:'此后转入岔史'}[p.effect]||'');
  const paceTitle=k=>k==='full'?'全卷':'精简';
  let s=null,home=true,modal=[],draft,confirmAction,fetchError='',toastTimer,busy=false,drag=null,lock=0,undoData=null,noticeFocus=null;
  const reduced=()=>!pref.motion||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now=()=>s?.phase==='play'?E.at(s):null;
  const here=()=>!s?-1:s.phase==='report'||s.phase==='end'?act().endIndex+1:
    s.phase==='handover'?s.legacyCursor:s.phase==='play'&&now()&&!now().special?ids.get(now().id):
    s.legacy&&s.actions.length===s.legacy?s.legacyCursor:s.cursor;
  const history=id=>s?.history.find(h=>h.id===id);
  const act=()=>E.currentAct(s);
  // 翻过图页才看得到的文字和题图，不要在翻页前收入笺注和图录。
  const pending=state=>pref.scenes&&state?.phase==='play'&&E.scene(state);
  const viewed=id=>!!s?.picks[id]||now()?.id===id&&!pending(s);
  const place=id=>chapters[item(id).ch];
  const logNumber=h=>s.history.indexOf(h)+1;
  const tab=()=>modal.at(-1)||{};
  const pageName=state=>['lost','aside'].includes(state.phase)?E.endings[state.ending].title:
    state.phase==='end'?lastTitle(state.ending):state.phase==='handover'?'交班':
    state.phase==='report'?'本幕收场':B.passages[pending(state)?.point]?.title||E.at(state).title;
  const collected=(seen,total)=>!seen?'未见':seen>=total?'收齐':'已收录';
  const ribbon=key=>({1:'海棠',2:'松青',3:'鹅黄'})[key];
  const glossary=()=>B.gloss.filter(g=>viewed(g.id));
  const termsAt=id=>B.gloss.filter(g=>g.id===id);
  const threadEnd=t=>t.steps.at(-1).ids.find(id=>!!s?.picks[id]);
  const timbre=SailAudio.create(pref,code=>{
    const title=timbre.library[code]?.[0];
    $all('[data-current-song]').forEach(el=>el.textContent=pref.muted&&!timbre.solo()?'静音':timbre.failed()?'本次未能出声':title||'配乐已关');
  });
  function shout(text,ms=2850) {
    clearTimeout(toastTimer);
    (dialog.open?dialog:document.body).append(notice);
    notice.textContent=text;
    notice.classList.toggle('show',!!text);
    toastTimer=setTimeout(()=>notice.classList.remove('show'),ms);
  }
  function syncPrefs(){
    document.documentElement.dataset.type=pref.type;
    document.documentElement.classList.toggle('reduced',reduced());
    document.documentElement.classList.toggle('nohint',!pref.hint);
    $all('[data-cmd="mute"]').forEach(el=>{
      const name=pref.muted?'开启声音':'静音';
      el.title=name;el.setAttribute('aria-label',name);
      el.innerHTML=icon(pref.muted?'mute':'sound',21);
    });
    S.savePrefs();
  }
  function persist(){
    if(!s)return;
    S.remember(s);S.write('auto',s);
    if(!S.persisted()&&s.history.length%50===0)shout('浏览器没有保留存档的空间。请到存档页导出文件。',5000);
  }
  function music(){
    const track=home?'cover':s.phase==='aside'?'counter':s.phase==='lost'?'stone':s.phase==='end'?'return':now()?.ch===chapters.findIndex(c=>c.id==='B121')?'stone':act().music;
    timbre.set(track);
  }
  function goHome(){
    closePane(false);home=true;render();window.scrollTo(0,0);
  }
  function resume(){
    if(!s)return;
    closePane(false);home=false;render();window.scrollTo(0,0);
  }
  function travel(next,backup=true){
    if(!next){shout('这份书签已变动，请重新打开存档页。');return}
    if(backup&&s&&s.actions.length&&JSON.stringify(E.save(s))!==JSON.stringify(E.save(next)))S.write('return',s);
    s=next;S.include(s);undoData=null;fetchError='';
    persist();resume();
    timbre.fx(showScene()?'fold':B.sounds[now()?.id]||'fold',.81);
  }
  function change(cmd){
    E.execute(s,cmd);persist();
  }
  function promptCopy(next,title,desc){
    if(!next){if(dialog.open)paint(true);shout('该书签已变动，请重新选择。');return}
    if(!s||!s.actions.length||JSON.stringify(E.save(s))===JSON.stringify(E.save(next))){travel(next,false);return}
    ask(title,desc+'当前这一局会留在「存档 · 上一条路线」。',()=>travel(next),'确认转去');
  }
  const headingArt=(a)=>a.print||a.art;
  function seal(text,cls=''){return `<span class="seal ${cls}">${text}</span>`}
  function soundControls(){
    return `<div class="rimTools">${iconBtn('mute',pref.muted?'mute':'sound',pref.muted?'开启声音':'静音')}${iconBtn('options','sliders','设置')}</div>`;
  }
  function front(){
    const saved=s?fullAct(s.act)+' · '+pageName(s):'';
    return `<section class="cover" aria-label="封面">
      <header class="frontTop"><span class="edition"><i></i>同人游戏<span></span>新编本</span>${soundControls()}</header>
      <div class="coverMain">
        <h1>${art('name','临高启明')}${seal('执政者','largeSeal')}</h1>
        <div class="volume"><i></i><span>第一卷</span><em>启航</em><i></i></div>
        <div class="startSet">
          ${btn(s?'continue':'new',s?(s.phase==='end'?'重看卷末':s.phase==='lost'?'重看结局':'继续当值'):'启程',s?'save':'boat','start redBtn')}
          ${s?btn('new','另起一局','','startAgain'):''}
        </div>
        <div class="coverNote">${saved||fetchError||''}</div>
      </div>
      <nav class="frontFoot" aria-label="卷首选单">
        ${nav('catalog','book','卷目')}${nav('slots','save','存档')}${nav('endings','medal','结局')}${nav('help','help','玩法')}${nav('about','compass','题记')}${community(true)}
      </nav>
    </section>`;
  }
  function header(){
    return `<header class="playTop">${iconBtn('menu','menu','菜单')}</header>`;
  }
  function targets(){
    if(terminal())return `<h3>此局已收场</h3><p>${[...act().target].map(k=>standing(k,s.trust[k])).join('　')}</p>`;
    if(s.cleared||s.phase==='report')return `<h3>本幕关口已过</h3><p>${[...act().target].map(k=>standing(k,s.trust[k])).join('　')}。${s.act<acts.length?'交班时的余量和各方交情都带到下一幕。':''}</p>`;
    return `<h3>${[...act().target].some(k=>E.waiting(s,k))?'先同两家打通往来':'让两家都肯出力'}</h3>
      ${[...act().target].map(k=>{
        const ready=!E.waiting(s,k)&&s.trust[k]>=rules.ally;
        return `<button class="target" data-cmd="group:${k}"><span>${cg(k)}</span><b class="${ready?'up':''}">${s.contacts[k]?word(k,s.trust[k]):'尚未打交道'}</b>${ready?icon('check',13):icon('chev',13)}</button>`;
      }).join('')}
      <p>${E.unstable(s).length?E.unstable(s).map(k=>standing(k,s.reserve[k])).join('，')+'。':'四项都稳当。'}${s.debt?'还有旧账要收拾。':''}</p>`;
  }
  function monitor(){
    return `<div class="reserves" aria-label="四项余量">${E.reserves.map(k=>{
      const n=s.reserve[k],cls=n<rules.low?'low':n>rules.high?'high':'';
      return tabBtn('goal',`<span class="statIcon">${icon(k,25)}</span><span class="stName">${stats[k]}</span>${meter(k,n)}<em></em>`,'measure '+cls,`data-k="${k}" title="${standing(k,n)}。${B.statNotes[k]}" aria-label="${standing(k,n)}，查看余量"`);
    }).join('')}</div>`;
  }
  function prior(onPage=false){
    const h=s.history.at(-1);
    if(s.history.length===s.actStart&&incoming().length){
      return tabBtn('goal',`上幕留下的麻烦　${incoming().map(x=>line(x.key,x.delta)).join('')} ${icon('chev',15)}`,'prior incoming');
    }
    if(!h||s.history.length===s.actStart)return `<div class="openingHint">${s.history.length?cnAct(s.act)+'　·　'+act().name:'左右滑动选一边，按住选项看得失'}</div>`;
    if(E.endings[h.effect]?.kind==='aside')return tabBtn('ending:'+h.effect,'回看别传　'+E.endings[h.effect].title,'prior rewind');
    if(!onPage&&now()?.id===s.opened)return tabBtn('decision:'+h.id,'回看上回　'+item(h.id).title,'prior rewind');
    return tabBtn('decision:'+h.id,`<span><b class="echo">上回</b>${recentNote(h)}</span>`,'prior',`title="上回 · ${item(h.id).title}" aria-label="上回，${recentNote(h)}"`);
  }
  function choice(side) {
    const c=now(),l=side==='L',arr=icon(l?'left':'right',21);
    return tabBtn('play:'+side,`<span class="choiceWords">${l?arr:''}<strong>${option(c,side).label}</strong>${l?'':arr}</span>`,'choice '+(l?'lhs':'rhs'),`data-side="${side}" aria-label="${sideName(side)}，${option(c,side).label}"`);
  }
  function card(){
    const c=now();
    return `<div class="press">
      <article id="card" class="card paper" data-card="${c.id}">
        <div class="plate" id="grip">
          ${art(E.illustration(s),c.title,'fetchpriority="high"')}${c.special?`<b class="badge">${statusBadge(c)}</b>`:c.exit?'<b class="badge twist">别传</b>':''}
          <span class="innerFrame"></span>
          <strong class="dragCaption"></strong>
        </div>
        <div class="inkBlock">
          <div class="titleLine"><h2>${c.title}</h2><span class="byline">${face(c.who,'cameo')}${c.who}</span></div>
          <p class="text">${c.body}</p>
        </div>
        <div class="choices">${choice('L')}${choice('R')}</div>
      </article>
    </div>
    <div id="trial" class="trial" aria-live="polite">${prior()}</div>`;
  }
  function deck(){
    return `<section class="desk"><div class="middle">${monitor()}${card()}</div></section>`;
  }

  function chosenEffects(h,sum=false){
    const fx={...h.fx};
    if(sum)for(const [key,v] of Object.entries(h.adjust))fx[key]=(fx[key]||0)+v;
    return `<div class="changes">${costs(fx)}${costs(h.trust)}</div>`;
  }
  function handover(){
    const {stat,from,id}=s.incident,h=s.history.at(-1),name=stats[stat];
    return `<div class="spread paper"><div class="eyebrow">${cnAct(s.act)} · 交接</div>
      <h1>${name}用尽，谁来接班？</h1>
      <p>${recentNote(h)}</p>${chosenEffects(h)}
      <p class="grey">${pos(from).name}交班，${name}暂且周转过来。余下各项、各方信任和做过的事都跟着你走。交完这一班，下一手实行新规。哪一项用尽或满溢，当场收卷。</p>
      <div class="names hand">${people.filter(p=>p.id!==from).map(p=>leaderButton(p,true)).join('')}</div>
      ${btn('decision:'+id,'看看这一笔','log','bare')}${btn('backone','回上一步','turn','bare')}
    </div>`;
  }
  const incoming=()=>s.summary[s.act-2]?.handoff||[];
  function burden(items,label){
    if(!items?.length)return '';
    return `<div class="burden"><h4>${label}</h4>${items.map(x=>`<p>${line(x.key,x.delta)}${x.text}</p>`).join('')}</div>`;
  }
  function account(r,detail=false){
    const a=acts[r.act-1],v=r.pass||r,help=r.jobs.filter(j=>j.helped);
    return `<div class="account"><h3>${a.name} ${hearts(r.grade)}</h3>
      <p>${a.reports[r.level]}</p>
      <div class="dataPair">
        <div>${tag('关口交情','green')}${[...a.target].map(k=>standing(k,v.trust[k])).join('　')}</div>
        <div>${tag('收场余量')}${E.reserves.map(k=>standing(k,r.reserve[k])).join('　')}</div>
        ${r.brink?`<div>${tag('曾告急','scarlet')}${item(r.brink).title}</div>`:''}
        <div>${tag(pos(r.leader).name)}${r.jobs.length?(help.length===r.jobs.length?'每件事都有人搭手':help.length?'有人来帮过忙':'这回全由自己办'):'本幕无额外差事'}</div>
      </div>
      ${burden(r.handoff,'带到下一幕的麻烦')}
      ${detail?help.map(j=>`<p class="slip"><b>${j.name}</b>　${j.reply}</p>`).join('')+(r.asked||[]).map(id=>trace(history(id))).join(''):''}
      </div>`;
  }
  function report(){
    const last=s.phase==='end',a=act(),h=s.history.at(-1),next=acts[s.act],r=s.summary.at(-1);
    const mark=last?s.ending==='preview'?'早期试玩 · 卷末':s.ending==='home'?'原书终卷':'重回正轨 · 卷末':cnAct(s.act)+'　·　收场';
    return `<section class="spread paper report"><div class="wideArt">${art(headingArt(a),a.name)}</div>
      <div class="eyebrow">${mark}</div><h1>${last?lastTitle(s.ending):a.name}${last?'':hearts(r.grade)}</h1>
      ${h?tabBtn('decision:'+h.id,`<span>${recentNote(h)}</span>`,'lastWord'):''}<p>${a.reports[r.level]}</p><p class="finale">${last?lastStory(s.ending):a.end}</p>
      ${last?`<div class="endSummary">${INDEX.every(threadEnd)?'一路遇到的故人，都有了下文。':'打开支线，可以回去看看错过的故事。'}</div>`:burden(r.handoff,'带到下一幕的麻烦')||`<p class="grey nextMeet">下一幕要请${partnerNames(next)}两家出力。</p>`}
      <footer>${btn('reports','分幕回看','log','bare')}${last?btn('endings','结局簿','medal')+btn('home','合卷','home','redBtn'):btn('next','下一幕　'+next.name,'right','redBtn')}</footer>
      ${last?`<footer>${btn('slots','存档','save','bare')}${btn('diary','重走旧路','turn','bare')}${btn('new','另起一局','boat','bare')}</footer>`:''}
    </section>`;
  }
  const lastTitle=id=>id==='preview'?'早期试玩卷末':id==='return'?'散会以后':'第一个五年计划';
  const lastStory=id=>id==='return'?'散了会，邬德才告诉马千瞩，门口还有几个人在等他。老马一听就知道，都是前一阵子请来救急的。那时候他说，等忙过了这一阵，有什么要求尽管来找他。“老邬，你倒教教我，我哪天才算忙过了这一阵？”':id==='home'?'文德嗣合上笔记本，照例问了一声，“还有没有别的事？”他自己是觉得今天可以早些散会了。“还有一项。”马千瞩说。反正是最后一项，文德嗣连本子也懒得再打开了。“咱们议一议临高的第一个五年计划。”':acts.at(-1).end;
  function endingInfo(id){
    return E.endings[id]||{act:acts.length,kind:'end',art:'session',title:lastTitle(id),body:lastStory(id)};
  }
  function endingTag(e){
    return e.kind==='risk'?stats[e.key]+(e.high?'满溢':'用尽')+'　·　坏结局':e.kind==='aside'?'同人别传　·　彩蛋':e.kind==='branch'?'岔史　·　特别结局':'第一卷　·　终';
  }
  function aside(){
    const e=endingInfo(s.ending),h=s.history.at(-1);
    return `<section class="spread paper report keepsake">
      <div class="wideArt">${art(e.art,e.title)}</div>
      <div class="eyebrow">${cnAct(s.act)}　·　同人别传</div>
      <h1>${e.title}</h1>
      <p class="leadIn">${recentNote(h)}</p>
      <p class="alternate">${e.body}</p>
      <p class="grey nextMeet">${icon('save',15)} 已收进结局簿。${s.ending==='YQ01a'?'船还没过镜面，蒙德在驾驶台上等着呢。':'读完这段闲话，还接着「'+act().name+'」往下办。'}</p>
      <footer>${btn('decision:'+h.id,'看上一手','log','bare')}${btn('carryon','继续本幕','right','redBtn')}</footer>
    </section>`;
  }
  function lost(){
    const e=endingInfo(s.ending),h=s.history.at(-1),k=e.key;
    const why=k?dial.cause(k,e.high)+'。':s.branch?.reason==='short'?'有人还不肯出力，或是手里的余量不够补救。':'从「'+item(s.branch.id).title+'」起，走上了另一条路。';
    const headline=endingTag(e);
    return `<section class="spread paper report lossSheet">
      <div class="wideArt">${art(e.art,e.title)}</div>
      <div class="eyebrow">${cnAct(s.act)}　·　${headline}</div>
      <h1>${e.title}</h1><p class="alternate">${e.body}</p>
      <div class="causeLine"><span>${why}</span>${h?btn('decision:'+h.id,'回看最后一手','log','bare'):''}</div>
      <footer>${btn('retryact','本幕重来','turn')}${s.branch?btn('correct','回到岔口','','redBtn'):btn('retry','退一手','left','redBtn')}</footer>
      <footer class="under">${s.branch?btn('retry','退一手','left','bare'):''}${btn('endings','结局簿','medal','bare')}${btn('new','另起一局','boat','bare')}${btn('home','合卷','home','bare')}</footer>
    </section>`;
  }
  function endingList(){
    const seen=S.unlocked(),total=Object.keys(E.endings).length+2;
    const seenHere=(n)=>seen.filter(k=>endingInfo(k).act===n);
    return `<p>${seen.length===total?'诸篇收齐':seen.length?'已读的结局和别传':'结局和别传都收在这里'}</p><p class="grey">用尽或满溢会坏事，关口办砸了另有岔史。别传是路上的笑话，读完还能接着当值。退回重选，已经读过的篇目照旧留在这里。</p>
      ${acts.map(a=>{
        const found=seenHere(a.id);
        return `<div class="endRow"><span>${cnAct(a.id)}　${a.name}</span><small>${collected(found.length,Object.values(E.endings).filter(e=>e.act===a.id).length+(a.id===acts.length?2:0))}</small></div>
          ${found.length?`<div class="finishKeys">${found.map(k=>btn('ending:'+k,endingInfo(k).title,'save','paperBtn')).join('')}</div>`:''}`;
      }).join('')}<footer>${btn('catalog','卷目','book')}${btn('dismiss','回到桌上','check','redBtn')}</footer>`;
  }
  function endingPage(id){
    if(!S.unlocked().includes(id))return '';
    const e=endingInfo(id);
    return `<div class="picture">${art(e.art,e.title)}</div><div class="eyebrow">${fullAct(e.act)}　·　${endingTag(e)}</div>
      <h2>${e.title}</h2><p class="alternate">${e.body}</p>
      <footer>${btn('back','结局簿','medal')}${s?.phase==='aside'&&s.ending===id?btn('carryon','继续本幕','right','redBtn'):btn('dismiss','回到桌上','check','redBtn')}</footer>`;
  }
  // 图页只说明眼前这件事。正文的选项还没出现，按方向键不会替玩家落笔。
  const showScene=()=>!home&&pending(s);
  const introNames=keys=>[...keys].map(cg).join('、');
  const sceneData=visit=>({...B.passages[visit.point],keys:visit.first});
  function sceneWords(p){
    const meet=p.keys&&p.title!==introNames(p.keys);
    return `<div class="passagePlace">${icon('compass',17)} ${p.place}</div>
      <h1>${p.title}</h1>
      ${meet?`<div class="newFaces">初识　${introNames(p.keys)}</div>`:''}
      <p>${p.body}</p>`;
  }
  function sceneSheet(v){
    const p=sceneData(v);
    const kind=v.point[0]==='@'?cnAct(s.act)+'　'+act().name:'';
    const last=kind?'':`<div class="previousChoice">${prior(true)}</div>`;
    return `<div class="passageStage"><div class="passageFold">${last}<article class="passage paper" id="passage">
      <div class="landscape">${art(p.art,p.title,'fetchpriority="high"')}</div>
      <div class="passageWords">${kind?`<div class="passageKind">${kind}</div>`:''}
        ${sceneWords(p)}
        <footer>${btn('turnpage',p.button+icon('right',18),'','redBtn')}</footer>
      </div>
    </article></div></div>`;
  }
  function visits(){
    if(!s)return [];
    const found=s.history.filter(h=>h.visit).map(h=>[h.id,h.visit]);
    const v=E.arrival(s);
    if(v)found.push([now().id,v]);
    return found;
  }
  function sceneList(){
    const rows=visits().reverse();
    return `<p class="grey">${rows.length?'这一局走过的地方、遇见的人，点开可重看。':'启程以后，走过的地方和沿途遇见的人，都能在这里重看。'}</p>
      <div class="album landscapes">${rows.map(([id,v])=>{
        const p=sceneData(v);
        return tabBtn('landscape:'+id,art(p.art,p.title,'loading="lazy"')+`<span>${cnAct(p.act)}　${p.title}</span>`);
      }).join('')}</div>`;
  }
  function sceneAgain(id){
    const row=visits().find(([k])=>id===k);
    if(!row)return ['沿途图记','<p>还没有到这里。</p>'];
    const p=sceneData(row[1]);
    return [p.title,`<div class="picture">${art(p.art,p.title)}</div>
      <div class="passagePlace">${cnAct(p.act)}　·　${p.place}</div>
      <p>${p.body}</p>${[...p.keys].map(k=>`<p class="slip"><b>${cg(k)}</b>　${B.meetings[k].body}</p>`).join('')}
      <footer>${[...p.keys].map(k=>btn('group:'+k,cg(k),'trust')).join('')}
      ${btn('scenes','沿途图记','view','bare')}${btn('dismiss','回去','check','redBtn')}</footer>`];
  }
  function render(){
    trialOld='';lastSide='';
    const v=showScene();
    document.body.classList.toggle('onCover',home);
    document.body.dataset.page=home?'home':v?'scene':s.phase;
    board.innerHTML=home?front():header()+(v?sceneSheet(v):s.phase==='play'?deck():s.phase==='handover'?handover():s.phase==='aside'?aside():s.phase==='lost'?lost():report());
    music();
    if(v){
      const p=sceneData(v),h=s.history.at(-1);
      const before=s.history.length>s.actStart?(E.endings[h.effect]?.kind==='aside'?'上回别传，'+E.endings[h.effect].title:'上回，'+recentNote(h)):'';
      by('reader').textContent=[before,p.place,p.title,p.keys?introNames(p.keys):'',p.body,p.button].filter(Boolean).join('。').replace(/([。！？]”?)。/gu,'$1');
      return;
    }
    if(!home&&s.phase==='aside'){
      const e=endingInfo(s.ending);
      by('reader').textContent='同人别传。'+e.title+'。'+recentNote(s.history.at(-1))+' '+e.body+' 继续本幕';return;
    }
    const c=home?null:now();
    const headline=home?'临高启明，第一卷，启航。':
      s.phase==='lost'?'结局，'+endingInfo(s.ending).title:
      s.phase==='end'?'卷末，'+lastTitle(s.ending):
      fullAct(s.act)+'。'+(s.phase==='report'?'本幕收场':$('h1',board)?.textContent||'');
    by('reader').textContent=c?(badge(c)||'')+c.who+'。'+c.title+'。'+c.body:headline;
  }
  function leaderButton(p,hand=false){
    const perk=hand?`<small>${p.perk}</small>`:`<small>${p.seat}</small>`;
    return tabBtn((hand?'replace:':'leader:')+p.id,`${face(p.name,'pick')}<span>${p.name}${perk}</span>`,'leader'+(!hand&&draft.leader===p.id?' selected':''),hand?'':`aria-pressed="${draft.leader===p.id}"`);
  }
  function starting(){
    const p=pos(draft.leader);
    return `<div class="names">${people.map(x=>leaderButton(x)).join('')}</div>
      <div class="voice"><q>${p.line}</q><small>${p.perk} · 跟${cg(p.home)}熟</small></div>
      <div class="paces">${['full','core'].map(x=>tabBtn('pace:'+x,`<b>${x==='full'?'全卷':'精简'}</b><small>${x==='full'?'含见闻和支线':'略过沿途见闻'}</small>`,'pace '+(draft.pace===x?'selected':''),`aria-pressed="${draft.pace===x}"`)).join('')}</div>
      <p class="firstRule">左右滑动，替当值的人拿个主意。<b>人手、物资、戒备和士气，耗尽或满溢都会输。</b>开船前，得让穿越众和船员都肯出力。</p>
      <footer>${btn('help','玩法','help','bare')}${btn('begin','从磅秤边开始','right','redBtn')}</footer>`;
  }
  function goals(){
    return `<p>${act().intro}</p>${targets()}
      ${burden(incoming(),'上幕交班时的情形')}
      ${terminal()?'':`<p class="grey">哪一项用尽或满溢，这局就结束了。${s.cleared||s.phase==='report'?'':'到关口还有人不肯出力，或是先前的难处没解决，你得设法补救。若是谈不拢，就要走入岔史。'}</p>`}
      ${E.reserves.map(k=>`<div class="reserveDetail">${icon(k,25)}<b>${stats[k]}<small>${dial.word(k,s.reserve[k])}</small></b><span>${B.statNotes[k]}</span></div>`).join('')}
      <footer>${btn('contacts','各方信任','trust')}${btn('duty','当值本领','stamp')}</footer>`;
  }
  function duty(){
    const p=E.person(s);
    return `<div class="leaderLine"><q>${p.line}</q>
      <p>${face(p.name,'noteFace')}　${p.name} · ${p.seat}</p>
      <p>${p.perk}　${costs(p.use)}</p>
      <p class="grey">本领每幕能用一次，用完还能照常选牌。${p.name}跟${cg(p.home)}熟，替他们办事更容易赢得信任。${s.used?'本幕的本领已经用过。':!E.canUse(s)?'眼下不能用这项本领。':''}</p></div>
      <footer>${btn('contacts','向人求援','trust')}${btn('skill',p.perk,'stamp','redBtn',E.canUse(s)?'':'disabled')}</footer>`;
  }
  function compare(){
    const c=now(),j=E.due(s);
    return `<h3>${c.title}</h3><p>${c.body}</p>
      ${j?`<p class="slip"><b>${j.name}</b>　无论选哪边，这趟差事都要另扣${stats[j.key]}。${j.helped?j.reply:cg(j.group)+'这回还不肯搭手。'}</p>`:''}
      <div class="versus">${['L','R'].map(side=>{
        const f=E.preview(s,side),warn=consequence(f);
        return `<section class="caseFile"><h3>${option(c,side).label}</h3>
          <div>${costs(f.shown)}</div><div>${costs(f.trust)||'各方信任不变'}</div>
          ${warn.length?`<b class="loss">${warn}</b>`:''}
          ${btn('play:'+side,'选'+sideName(side)+'边',side==='L'?'left':'right')}
        </section>`;
      }).join('')}</div><p class="grey">↑ 表示增加，↓ 表示减少。双箭头表示变化较大。上面已算进差事的消耗和收工归队的人手。</p>`;
  }
  function relations(){
    const active=E.factions.filter(k=>s.contacts[k]);
    return `<p class="grey">你可以向「肯出力」的朋友求援。缺什么，他们能帮你补上。手里太多，他们也能接过去一部分。求援会消耗信任。${s.called?'这一幕已经请'+cg(s.called)+'帮过忙。':'每幕只能求援一次。别等到用尽或满溢才开口。'}</p>
      <div class="groups">${[...active,...E.factions.filter(k=>!active.includes(k))].map(k=>{
        const live=!!s.contacts[k],v=s.trust[k],help=E.canCall(s,k),wait=E.waiting(s,k);
        return tabBtn('group:'+k,`<span class="glyph">${k}</span><div><b>${cg(k)}</b><small>${help?'可求援 · ':''}${live?(wait?'尚不能求援':groups[k].call+' · '+stats[groups[k].stat]):'尚未打交道'}</small>${meter(k,live&&!wait?v:null)}</div><strong>${live?word(k,v):'—'}</strong>`,
          'groupLink '+(live?help?'here':v<40?'cold':'':'unsaid'));
      }).join('')}</div>
      <p class="grey">对方「肯搭手」，遇上相应的差事就会帮你分担。过关要找的两家，都得至少「肯出力」。到了下一幕，以前打过的交道还算数。</p>`;
  }
  function group(k){
    const logs=s.contactLog[k]||[],g=groups[k];
    const why=(x)=>x.why==='relief'?'见底时周转':x.why==='call'?'请人相帮':option(item(x.id),x.side).label;
    let prev=null;
    const entries=logs.map(x=>{
      const c=item(x.id),head=prev!==c.act?`<h4>${cnAct(c.act)} · ${acts[c.act-1].name}</h4>`:'';
      prev=c.act;
      const connected=x.why==='choice'&&g.firstHelp?.after===x.id;
      return head+tabBtn(history(x.id)?'decision:'+x.id:'back',`<span>${why(x)}<small>${viewed(c.id)?c.title:pageName(s)}</small></span>${line(k,x.delta)}<strong>${connected?dial.word(k,x.value):word(k,x.value,c)}</strong>`,'payRow');
    });
    const avail=E.canCall(s,k),wait=E.waiting(s,k);
    const first=s.greeted[k]||(E.arrival(s)?.first.includes(k)?now().id:'');
    const detail=!s.contacts[k]?'还没打过交道':s.called?'本幕已求援':s.trust[k]<rules.ally?'交情还不到':'眼下已不能求援';
    return `<div class="callBox"><div>${seal(k,'personal')}<strong>${cg(k)}　${s.contacts[k]?word(k,s.trust[k]):'尚未打交道'}</strong></div>
      ${!first&&!s.contacts[k]?'<p>这一路还没有遇见他们。</p>':wait?`<p>${wait.why}</p>`:`<p>${g.text}</p><div><b>${E.relief(s,k)>0?g.call:'请他们接手'}</b>　${line(g.stat,E.relief(s,k))} ${line(k,-rules.call)}</div>
      ${btn('call:'+k,avail?'请'+cg(k)+'帮忙':detail,'trust','redBtn',avail?'':'disabled')}`}</div>
      ${first?`<p class="slip">${B.meetings[k].body}</p>`+btn('landscape:'+first,'重看初见','view','bare'):''}
      ${cap('往来明细，按幕结转','log')}
      <div class="payments">${entries.join('')||'<p>这一局还没跟他们打过交道。</p>'}</div>`;
  }
  function catalog(){
    return `<p class="grey">从《启航》末尾出发，接《新世界》全卷。打开每一幕可查原章，走过的路可以重来。</p>
    <div class="catalog">${acts.map((a,i)=>{
      const at=s?.act===a.id&&!terminal(),r=s?.summary[i];
      return tabBtn('act:'+a.id,`<div class="indexPic">${art(a.art,'','loading="lazy"')}</div>
        <span><small>${cnAct(a.id)}</small><b>${a.name}</b></span>
        ${at?tag('当值','green'):r?hearts(r.grade):icon('chev',15)}`,'actRow '+(at?'here':''));
    }).join('')}</div>
    <footer>${btn('threads','支线','fork')}${btn('glossary','人物名物','tag')}${btn('album','图录','view')}${btn('scenes','沿途图记','compass')}</footer>`;
  }
  function actPage(n){
    const a=acts[n-1],r=s?.summary[n-1],open=s&&s.act>=n;
    return `<div class="beginHead">${art(a.art,a.name)}<span>${a.place}</span></div>
      <p>${a.intro}</p>
      ${open?`<footer>${btn('rewind:'+n,'回到这一幕开头','turn')}${r?btn('reports','分幕回看','log'):''}</footer>`:''}
      <div class="chapters">${chapters.slice(a.start,a.stop+1).map(ch=>{
        const hist=s?.history.filter(h=>item(h.id).ch===chapters.indexOf(ch))||[];
        const current=now()&&place(now().id)===ch;
        const complete=hist.length>0&&hist.filter(h=>item(h.id).cond==='*').length===mainLeft(a,ch);
        return `<section class="chapter ${current?'on':''}"><div>
          <b>${chapterTitle(ch)}</b>${current?tag('眼下','green'):complete?icon('check',15):''}</div>
          <div>${hist.length?btn('decision:'+hist[0].id,'看批复','log','bare'):`<small>未读</small>`}
          <a href="${ch.url}" rel="noopener noreferrer" target="_blank">原章 ${icon('external',13)}</a></div></section>`;
      }).join('')}</div>
      <p class="grey">“原章”会联网打开临高启明公开图书馆的《${B.volumes[a.vol]}》。需要按原节次序走完才能用书签回看。</p>`;
  }
  function threadStatus(t){
    if(threadEnd(t))return '有了结局';
    if(viewed(t.ids[0]))return here()>t.last?'错过尾声':'在途';
    if(s&&here()>t.first)return '本局错过';
    return '未遇';
  }
  function storyList(){
    return `<p class="grey">这些都是沿途的同人小事。只在全卷模式出现，收尾各有两种。有的隔着几幕才听得到回音。</p>
      <div class="threadList">${INDEX.map(t=>{
        const seen=viewed(t.ids[0]),end=threadEnd(t);
        return tabBtn('thread:'+t.id,`<div class="thumb">${art(item(t.ids[0]).art,'','loading="lazy"')}</div>
          <span><b>${t.title} ${tag(threadStatus(t),end?'green':'')}</b>
          <small>${seen?t.intro:'始于'+cnAct(item(t.ids[0]).act)+'　·　'+chapterTitle(place(t.ids[0]))}</small></span>${icon('chev',16)}`,'storyRow');
      }).join('')}</div>
      ${s?.pace==='core'&&['play','report'].includes(s.phase)?btn('options','切到全卷','sliders'):''}`;
  }
  function trace(h){
    const c=item(h.id);
    return tabBtn('decision:'+h.id,`${icon('log',16)}<span><b>${c.title}</b><small>${sideName(h.side)} · ${option(c,h.side).label}</small></span>${icon('chev',15)}`,'traceRow');
  }
  function threadPage(t){
    const seen=viewed(t.ids[0]),end=threadEnd(t),links=t.refs.filter(history),first=item(t.ids[0]);
    const missed=s&&!seen&&here()>t.first;
    const route=t.steps.flatMap(z=>z.ids.filter(viewed).map(id=>{
      const h=history(id);
      if(h)return trace(h);
      return btn('dismiss','眼下 · '+item(id).title,'book','traceRow');
    }));
    return `<div class="beginHead">${art(first.art,t.title)}<span>${threadStatus(t)} · ${cnAct(first.act)}至${cnAct(item(t.ids.at(-1)).act)}</span></div>
      <p>${seen?t.intro:'从'+chapterTitle(place(first.id))+'一节起头。选全卷，遇见他们以后，后面的故事才会接着发生。'}</p>
      ${missed?`<p class="slip">这次你错过了他们，可以从支线开头再走一趟。</p>`:''}
      <div class="traces">${route.join('')}</div>
      ${end?`<p class="slip"><b>此路收束 · ${item(end).title}</b><br>${recentNote(history(end))}</p>`:''}
      ${links.length?cap('这件事还牵连着','fork')+links.map(id=>trace(history(id))).join(''):''}
      <footer>${btn('threads','全部支线','fork')}
      ${(history(t.ids[0])||missed)?btn('retell:'+t.id,'再走一趟','turn'):''}
      ${history(t.hinge)&&end?btn('again:'+t.hinge,'回到分岔处','turn','redBtn'):''}</footer>`;
  }
  function diary(n=s?.act||1){
    if(!s||!s.history.length)return '<p>还没有落笔。第一张卡选完，就能来找上一回的来龙去脉。</p>';
    const h=s.history.filter(h=>item(h.id).act===n);
    return `<div class="pageTabs">${acts.slice(0,s.act).map(a=>btn('dates:'+a.id,han(a.id),'','tab '+(a.id===n?'active':''))).join('')}</div>
      <div class="chapterHead"><span>${fullAct(n)}</span>${btn('reports','历幕交接','book','bare')}</div>
      <p class="grey">从最近的一次读起。点开可查当时的余量、回话和后续。</p>
      <div class="traces">${h.reverse().map(trace).join('')}</div>`;
  }
  function capsule(t){
    if(t.type==='handover')return pos(t.who).name+'将班交给'+pos(t.next).name;
    if(t.type==='transfer')return '临时调拨，补足'+stats[t.stat];
    if(t.type==='skill')return pos(t.who).name+' · '+pos(t.who).perk;
    if(t.key)return (t.type==='relief'?'自动周转 · ':'求援 · ')+cg(t.key);
    return '';
  }
  function encounter(m,c){
    if(!groups[m.key])return '这一手取决于当时的余量。'+standing(m.key,m.score,c)+'。';
    if(E.waiting(s,m.key,c.act,c.id)){
      return m.key==='黎'?'一路上跟向导们打的交道，影响了他们这回的答复。':'你先前怎样对待'+cg(m.key)+'，他们还记得。';
    }
    return '这一手取决于当时的交情。'+standing(m.key,m.score,c)+'。';
  }
  function decision(id){
    const h=history(id);
    if(!h)return '<p>尚未批到这里。</p>';
    const c=item(id),n=logNumber(h),j=h.job;
    const before=s.events.filter(t=>['call','skill'].includes(t.type)&&t.at===n-1);
    const after=s.events.filter(t=>!['call','skill'].includes(t.type)&&t.at===n);
    const cause=s.history.filter(x=>x.origin===id);
    const chosen=option(c,h.side);
    const prev=s.history[n-2],next=s.history[n];
    const event=x=>`<p class="tiny">${capsule(x)}　${costs(x.shift)}${x.key?line(x.key,x.cost):''}</p>`;
    return `<div class="eyebrow">${cnAct(c.act)} · ${pos(h.leader).name}当值</div>
       ${face(c.who,'noteFace')}<p>${c.who}　${c.body}</p>
       ${h.visit?btn('landscape:'+id,'重看过场','view','bare'):''}
       ${c.thread?btn('thread:'+c.thread,threads[c.thread].title,'fork','bare'):''}
       ${before.map(event).join('')}
       ${h.origin?btn('decision:'+h.origin,'接上回 · '+item(h.origin).title,'turn','bare'):h.match?`<p class="grey">${encounter(h.match,c)}后来即便有变化，也不会重发这张牌。</p>`:''}
       <div class="slip"><b>${sideName(h.side)} · ${chosen.label}</b><p>${chosen.note}</p>${chosenEffects(h)}</div>
       <p class="tiny beforeChoice">落笔前 <span>${Object.entries(h.before).map(([k,n])=>`<span>${standing(k,n)}</span>`).join(' ')}</span></p>
       ${j?`<p class="tiny">差事「${j.name}」另扣${stats[j.key]}。${j.helped?j.reply:''}</p>`:''}
       ${after.map(event).join('')}${Object.keys(h.adjust).length?`<p class="tiny">收工及调剂　${costs(h.adjust)}</p>`:''}
       ${cause.length?cap('后来又提起','log')+cause.map(trace).join(''):''}
       <div class="entry-foot">${cite(c)}${btn('again:'+id,'回这里重选','turn','bare')}</div>
       <footer>${prev?btn('adjacent:'+prev.id,'上一张','left'):''}${btn('diary','纪事','log')}${next?btn('adjacent:'+next.id,'下一张','right'):''}</footer>`;
  }
  function notesPanel(which=0){
    const known=glossary(),keys=[],map=new Map();
    B.gloss.forEach(x=>{
      if(x.kind!==which)return;
      if(!map.has(x.name))map.set(x.name,[]);
      if(known.includes(x)){
        if(!keys.includes(x.name))keys.push(x.name);
        map.get(x.name).push(x);
      }
    });
    return `<div class="pageTabs">${['人物','名物'].map((label,i)=>btn('notes:'+i,label,'','tab '+(which===i?'active':''))).join('')}</div>
      <div class="chapterHead"><h3>${which?'沿途见闻':'旧相识'}</h3>
      <label class="search">${icon('search',16)}<input type="search" placeholder="按名字查找" id="find" aria-label="按名字查找" maxlength="25" autocomplete="off"></label></div>
      <div class="keys">${keys.reverse().map(k=>{
         const g=map.get(k).at(-1);
         return tabBtn('entry:'+B.gloss.indexOf(g),`<b>${k}</b><small>${cnAct(item(g.id).act)}${map.get(k).length>1?' · 另有后话':''}</small>`,'key');
      }).join('')}</div>
      <p class="grey" id="noTerm" ${keys.length?'hidden':''}>${keys.length?'没找到符合的条目。':'卷里的名字随故事出现。遇到新人物或物件，从菜单打开本卡详情即可。'}</p>`;
  }
  function singleWord(g){
    return `<section class="noteBlock">${g.kind===0?face(g.name,'noteFace'):''}<div class="chapterHead"><h3>${g.name}</h3>${tag(cnAct(item(g.id).act)+' · '+chapterTitle(place(g.id)))}</div>
      <p>${g.body}</p>
      ${history(g.id)?btn('decision:'+g.id,'当时 · '+item(g.id).title,'log','bare'):sourceLink(place(g.id))}
      </section>`;
  }
  function glossChips(x){
    return x.map(singleWord).join('')+`<footer>${btn('glossary','全部笺注','tag')}</footer>`;
  }
  function artList(){
    const seen=new Map();
    for(const h of s?.history||[])seen.set(h.art,h.id);
    if(now()&&!pending(s))seen.set(E.illustration(s),now().id);
    return `${btn('scenes','沿途图记 · 重看过场和初见','compass')}<p class="grey">${seen.size?'本局翻过的画，点开可看大图。':'翻过的画会收在这里。'}</p>
      <div class="album">${[...seen].reverse().map(([name,id])=>tabBtn('picture:'+id,art(name,item(id).title,'loading="lazy"')+'<span>'+item(id).title+'</span>')).join('')}</div>`;
  }
  function picture(id){
    const c=item(id);
    return `<div class="picture">${art(history(c.id)?.art||(now()?.id===c.id?E.illustration(s):c.art),c.title)}</div><p class="caption">${c.who}　·　${c.body}</p>
      <footer>${btn('album','图录','view','bare')}${c.thread?btn('thread:'+c.thread,threads[c.thread].title,'fork'):cite(c)}</footer>`;
  }
  function reports(){
    const list=[...(s?.summary||[])].reverse();
    return (list.map(r=>{
      const last=r.act===acts.length&&s.phase==='end';
      const closing=last?`<h4>${lastTitle(s.ending)}</h4><p>${lastStory(s.ending)}</p>`:`<p>${acts[r.act-1].end}</p>`;
      return `<section class="caseFile">${account(r,true)}${closing}${btn('rewind:'+r.act,'回到这一幕','turn','bare')}</section>`;
    }).join('')||'<p class="slip">到每幕收尾时，这里会留下交班的记录。</p>')+`<footer>${btn('diary','逐张回看','log')}${btn('threads','查支线','fork')}</footer>`;
  }
  function slots(){
    const status=S.persisted()?'自动保存每次批复。还可另存到手动书签。':'浏览器阻止了本地存储，当前记录仅在本页有效。请导出文件。';
    return `<p class="grey">${status}移动文件、换浏览器或换设备前，请先导出。</p>
      ${['auto','1','2','3','return',...(S.slot('preview')?['preview']:[])].map((key,i)=>{
        const manual=i>0&&i<4,head=manual?ribbon(key)+'书签':i===0?'自动存档':key==='preview'?'试玩原档':'上一条路线';
        const data=S.slot(key);
        let state,invalid=false;
        try {if(data)state=S.load(key)}catch(e){invalid=true}
        const desc=state?[fullAct(state.act),E.person(state).name,paceTitle(state.pace)].join(' · '):invalid?'记录与本版不符':'空';
        return `<section class="slot"><div><b>${head}</b><small>${desc}</small><small>${state?pageName(state):''}</small></div>
          <div class="slotOps">${manual&&s?btn('write:'+key,'存入','','paperBtn'):''}${state?btn('load:'+key,'读档','','paperBtn'):''}${data&&i>0?btn('clear:'+key,'清除','','bare'):''}</div></section>`;
      }).join('')}
      ${S.rejects().map((r,i)=>`<section class="slot"><div><b>未识别的原档</b><small>原件另存，可下载留底。</small></div>${btn('raw:'+i,'下载原档','download')}</section>`).join('')}
      <footer>${btn('import','导入存档','upload')}${btn('export','导出当前进度','download','redBtn',s?'':'disabled')}</footer>`;
  }
  function soundPanel(){
    const playing=timbre.code(),muted=pref.muted&&!timbre.solo();
    return `<div class="nowPlaying">${icon('music',22)}<span data-current-song>${pref.muted&&!timbre.solo()?'静音':timbre.failed()?'本次未能出声':timbre.library[playing]?.[0]||'配乐已关'}</span>
      ${iconBtn('mute',muted?'mute':'sound',muted?'开启声音':'静音')}</div>
      <p class="grey">点曲名试听，离开这页就恢复原来的音量。海风、虫鸣、集市的嘈杂声可在设置里另调。</p>
      <div class="scores">${Object.entries(timbre.library).map(([code,[name]],i)=>{
        const on=timbre.solo()===code;
        return btn('listen:'+code,`<b>${name}</b><small>${i===0?'卷首':i===13?'第八幕 · 葬礼':cnAct(i)}</small>`,
            on?'sound':'music','track'+(on?' active':''));
      }).join('')}</div>
      <footer>${btn('options','调音量','sliders')}${btn('listen','随幕播放','sound')}</footer>`;
  }
  function options(){
    const row=(key,label)=>`<label class="switch"><span>${label}</span><input type="checkbox" data-pref="${key}" ${pref[key]?'checked':''}></label>`;
    return `${cap('声音','music')}
      <div class="soundMix">${row('muted','全部静音')}
      ${[['music','配乐'],['air','环境'],['fx','动作']].map(([key,label])=>`<label class="tuner"><span>${label}</span><input aria-label="${label}" aria-valuetext="${soundLevel(pref[key])}" type="range" data-pref="${key}" min="0" max="100" value="${pref[key]}"><output>${soundLevel(pref[key])}</output></label>`).join('')}</div>
      <footer>${btn('soundtrack','原声馆','music')}${document.fullscreenEnabled?btn('full',document.fullscreenElement?'退出全屏':'全屏',document.fullscreenElement?'shrink':'full'):''}</footer>
      ${cap('翻阅','book')}
      <div class="switch"><span>卡面字号</span><div class="pageTabs">${['small','medium','large'].map((k,i)=>btn('type:'+k,['小','中','大'][i],'','tab'+(pref.type===k?' active':''))).join('')}</div></div>
      ${row('scenes','换地方、初识各方时看大图')+row('motion','翻牌动效')+row('hint','按住或拖动时看得失')+row('review','每张停下，读完结果再翻牌')}
      ${s&&['play','report'].includes(s.phase)?`<div class="switch"><span>本局篇幅</span><div class="pageTabs">${['full','core'].map(k=>btn('mode:'+k,paceTitle(k),'','tab'+(s.pace===k?' active':''))).join('')}</div></div>
        <p class="grey">从下一张生效。精简略过见闻和支线，仍要过关。换回全卷时，不会补发先前跳过的牌。错过的支线可从支线页重走。</p>`:''}
      <footer>${btn('about','题记','compass','bare')}${btn('help','玩法','help','bare')}${btn('dismiss','回去','check','redBtn')}</footer>`;
  }
  function more(){
    const c=now(),thisAct=act();
    const overview=`<button class="menuIntro" data-cmd="act:${thisAct.id}"><span>${fullAct(s.act)}</span><small>${paceTitle(s.pace)}　·　查看卷目　${icon('chev',14)}</small></button>`;
    const tools=[['goal','compass','余量与差事'],['contacts','trust','各方信任'],['duty','stamp',E.person(s).name+'当值'],['diary','log','纪事'],['catalog','book','卷目'],['glossary','tag','人物名物'],['endings','medal','结局簿'],['slots','save','存档'],['options','sliders','设置'],['help','help','玩法说明']];
    if(c&&!showScene())tools.unshift(['versus','left','比较两案'],['current','note','本卡详情']);
    else tools.unshift(['scenes','view','沿途图记']);
    return overview+`<div class="quick">${tools.map(([cmd,i,t])=>nav(cmd,i,t)).join('')}</div>
      <footer>${btn('home','封面','home','bare')}${btn('backone','撤回','turn','bare',s.history.length?'':'disabled')}${btn('dismiss','继续','right','redBtn')}</footer>`;
  }
  function currentPanel(){
    const c=now(),words=termsAt(c.id);
    return `<div class="picture">${art(history(c.id)?.art||(now()?.id===c.id?E.illustration(s):c.art),c.title)}</div>
      ${face(c.who,'noteFace')}<p class="grey">${cnAct(s.act)}　·　${c.special?badge(c):chapterTitle(place(c.id))}　·　${c.special?'同人推演':c.aside?'同人插话':c.cond==='*'?'主线':c.thread?'同人支线':s.origin?'前事回音':s.match?'信任与余量':'沿途见闻'}</p>
      ${c.thread?btn('thread:'+c.thread,'支线 · '+threads[c.thread].title,'fork'):''}
      ${s.origin?btn('decision:'+s.origin,'接上回 · '+item(s.origin).title,'turn','bare'):''}
      ${s.match?`<p>${encounter(s.match,c)}</p>`:''}
      ${words.map(singleWord).join('')}
      <footer>${btn('picture:'+c.id,'看大图','full')}${btn('album','图录','view')}${cite(c)}</footer>`;
  }

  function help(){
    return `<div class="guides">
      ${cap('每张牌，选一边','book')}
      <p>左右滑动卡牌，或轻点选项。用键盘可以按 ← 或 →。长按只看得失，松开后再点才作数。点上面的图标查本幕目标，菜单里也能比较两案。</p>
      ${cap('太少和太多都会输','inbox')}
      <p><b>人手、物资、戒备、士气，任何一项用尽或满溢，这局就结束了。</b>图标下的短线一变橙，就该留心。按住选项，↑ 表示增加，↓ 表示减少。双箭头表示变化较大。</p>
      ${cap('怎样走到原书结尾','compass')}
      <p>第一道关口就在船队穿过镜面之前。穿越众和船员都得「肯出力」，各项余量也都得稳当。往后每幕要说服的人都会换。遇上险情可以当场解决，也可以暂且搁下，等过关时再付代价。</p>
      <p>新开一局，每幕都避开险境、直接过关，才会读到原书里的最后一项议程。中途补救过，另有一篇收尾。若是没能补救，就顺着岔史往下走。遇见「别传」，读完点「继续本幕」，还接着刚才的事往下办。别传收在结局簿里。</p>
      ${cap('过了关，下一幕怎么办','boat')}
      <p>每幕收场，点「下一幕」就能接着走。余量和交情都带过去。临时求人过关，下一幕会多一桩麻烦。闹过险情或到了关口还周转不灵，也会带过去一桩。</p>
      <p>过场图上点红钮或左右滑都能继续，不算出牌。想重看就从「卷目」打开「沿途图记」，也能在「设置」里关掉大图。</p>
      ${cap('各方交情','trust')}
      <p>替谁办事，谁会记着。另一家要你办的事落了空，也可能跟你生分。每幕能求援一次，另有一次当值本领，都在菜单里。求援会消耗信任。乡里、县衙、商户和黎峒有人顺手帮忙，还得等两边正式有了往来，才能上门求援。</p>
      ${cap('想重走一段','turn')}
      <p>点卡牌下方的回话，可以重看或重选。精简模式保留主线、险情和岔史，过关条件相同。存档和结局簿保存在本浏览器。换设备之前，请导出存档。Esc 菜单，M 静音，J 纪事，B 卷目，S 存档。</p>
      </div><footer>${btn('about','题记和出处','compass') }${btn('back','晓得了','check','redBtn')}</footer>`;
  }
  function about(){
    const old=!SailAssets.packed&&/^https?:$/.test(location.protocol);
    return `<div class="beginHead">${art('gate','琼州海峡')}<span>临高启明 · 执政者</span></div>
      <p>据吹牛者等创作的《临高启明》改编的非官方同人游戏。小说及相关权利归原权利人。请勿商用。</p>
      <p>新编第一卷自《启航》“准备出发”起，经“最后的插曲”“前夜”，接《新世界》全卷，止于“建立新体系”。书名、章名、次序可从卷目核对。</p>
      <p>主线依照读者维护的临高启明公开图书馆编排。对话和抉择经过改写，插话、支线和岔史是同人创作。比如北炜确实没让熊卜佑穿锁子甲。至于后来谁在船上试穿，书里可没说。</p>
      <p>席亚洲落水见《新世界》“${chapterTitle(place('B006a'))}”，采访和补拍是同人插话。“送督工上飞艇”借用读者的玩笑，只在图纸与梦里。小像据人物职务设计，部分小像也参考了公开活动照和署名头像。</p>
      <div class="inviteRow">${community()}<span>聊剧情、报错、一起做新牌</span></div>
      <p class="grey">套色版画与生成辅助插画，题字取自马善政毛笔楷书（SIL OFL）。原创配乐与声音设计。新编沿用原来的进度，经典版另存。</p>
      <p>${sourceLink(chapters[0])}　${sourceLink(chapters.at(-1))}</p>
      <footer>${old?'<a class="paperBtn" href="classic.html" target="_blank" rel="noopener">打开经典版</a>':''}${btn('catalog','查阅卷目','book')+btn('soundtrack','原声馆','music')}</footer>`;
  }
  function resultPanel(id){
    const h=history(id),c=item(id);
    return `<p class="grey">${c.title}　·　${option(c,h.side).label}</p>
          <p class="result">${recentNote(h)}</p>${chosenEffects(h,true)}
          ${h.job?.helped?`<p>${h.job.reply}</p>`:''}
          ${h.shortages.map(x=>`<p>${stats[x.stat]}见底。${x.aid?groups[x.aid].rescue:x.handover?'该交班了。':'已从'+stats[x.donor]+'临时调拨。'}</p>`).join('')}
          <footer>${btn('decision:'+id,'看经过','log')}${btn('dismiss','往下读','right','redBtn','autofocus')}</footer>`;
  }
  function panel(key,arg){
    switch(key){
      case 'new':return ['当值人',starting()];
      case 'help':return ['怎样批复',help()];
      case 'options':return ['设置',options()];
      case 'menu':return ['菜单',more()];
      case 'endings':return ['结局簿',endingList()];
      case 'ending':return [E.endings[arg]?.kind==='aside'?'重读别传':'重读结局',endingPage(arg)];
      case 'current':return [now().title,currentPanel()];
      case 'about':return ['题记与出处',about()];
      case 'soundtrack':return ['原声馆',soundPanel()];
      case 'album':return ['版画图录',artList()];
      case 'scenes':return ['沿途图记',sceneList()];
      case 'landscape':return sceneAgain(arg);
      case 'glossary':return ['人物与名物',notesPanel(Number(arg)||0)];
      case 'entry':{
        const g=B.gloss[+arg];
        return [g.name,glossChips(glossary().filter(x=>x.name===g.name&&x.kind===g.kind))];
      }
      case 'words':return ['随文笺注',glossChips(termsAt(arg))];
      case 'slots':return ['存档与书签',slots()];
      case 'goal':return ['本幕差事',goals()];
      case 'job':case 'versus':return ['两边比较',compare()];
      case 'picture':return [item(arg).title,picture(arg)];
      case 'catalog':return ['全卷目录',catalog()];
      case 'act':return [fullAct(+arg),actPage(+arg)];
      case 'contacts':return ['各方信任',relations()];
      case 'group':return [cg(arg),group(arg)];
      case 'duty':return ['今日当值',duty()];
      case 'diary':return ['本局纪事',diary(+arg||s?.act||1)];
      case 'decision':return [item(arg).title,decision(arg)];
      case 'reports':return ['各幕交接',reports()];
      case 'threads':return ['支线 · 人情往来',storyList()];
      case 'thread':return [threads[arg].title,threadPage(threads[arg])];
      case 'result':return ['回音',resultPanel(arg)];
      case 'question':return [confirmAction.title,`<p>${confirmAction.text}</p><footer>${btn('back','罢了')}${btn('ok',confirmAction.label,'check','redBtn')}</footer>`];
      default:throw Error('没有这页');
    }
  }
  function ask(title,text,run,label='确定'){
    confirmAction={title,text,run,label};
    openPane('question');
  }
  function paint(keep=false){
    const {key,arg,scroll=0}=tab();
    const where=keep?$('.scroll',leaf)?.scrollTop||0:scroll;
    const [title,body]=panel(key,arg);
    dialog.className='p-'+key;
    leaf.innerHTML=`<header class="paneHead">${modal.length>1?iconBtn('back','left','上一页'):icon('mark',22)}<h2 id="paneTitle">${title}</h2>${iconBtn('dismiss','close','合上')}</header>
    <div class="scroll"><div class="paneBody">${body}</div></div>`;
    if(!dialog.open)dialog.showModal();
    if(!keep)($('[autofocus]',leaf)||$('.paneHead .iconBtn:last-child',leaf))?.focus({preventScroll:true});
    $('.scroll',leaf).scrollTop=where;
  }
  function openPane(key,arg='',replace=false){
    if(!dialog.open){noticeFocus=document.activeElement;modal=[]}
    if(tab().key==='soundtrack'&&key!=='soundtrack')timbre.listen();
    if(modal.length){
      tab().scroll=$('.scroll',leaf)?.scrollTop||0;
      if(replace||tab().key===key)modal.pop();
    }
    const index=modal.findIndex(p=>p.key===key&&p.arg===arg);
    if(index>=0)modal.length=index;
    modal.push({key,arg,scroll:0});
    paint();
  }
  function backPane(){
    if(modal.length<=1){closePane();return}
    if(tab().key==='soundtrack')timbre.listen();
    modal.pop();
    paint();
  }
  function closePane(refocus=true){
    if(timbre.solo())timbre.listen();
    modal=[];
    if(dialog.open)dialog.close();
    if(notice.parentNode!==document.body)document.body.append(notice);
    if(refocus&&noticeFocus?.isConnected)noticeFocus.focus({preventScroll:true});
    noticeFocus=null;
    leaf.innerHTML='';
  }
  function revisit(id,full,title,desc,advance=false){
    let next=E.atChoice(s,id);
    if(next.phase!=='play'){
      if(next.phase!=='lost')return shout('请从这一幕开头重走。');
      next=E.undo(next);
      title='退回到能挽回的一手？';
      desc='试玩档走到这里时，已有余量触线，得从前面接起。';
    }else if(E.at(next).id!==id){
      title='先过这一关？';
      desc='旧书签接到这里，眼下得先处置「'+E.at(next).title+'」。';
    }else if(advance){
      if(E.preview(next,s.picks[id]).hit.length){
        desc='照上次选法会触线。回到「'+item(id).title+'」再选一次。';
      }else{
        if(next.pace==='core')E.execute(next,'Mfull');
        E.execute(next,s.picks[id]);
      }
    }
    if(full&&next.phase==='play'&&next.pace!=='full')E.execute(next,'Mfull');
    promptCopy(next,title,desc);
  }
  function toDecision(id,all=false){
    revisit(id,all,'回到「'+item(id).title+'」？','这一次及之后的决定可以重做。');
  }
  function retell(t){
    const open=t.ids[0],id=item(open).anchor;
    if(history(open)){toDecision(open,true);return}
    revisit(id,true,'补读「'+t.title+'」？','从开头那一段接回全卷。',true);
  }
  function cueIntro(n){
    const a=acts[n-1];
    return n===1?'当前的选择全都放下，从头挑两案。':'回到「'+a.name+'」刚开场时，连同当时的余量和往来。';
  }
  function startOver(){
    promptCopy(E.prepare(draft.leader,draft.pace),'另起一局？','重新从第一幕出发。');
  }
  function manualWrite(id){
    const save=()=>{S.write(id,s);if(tab().key==='question')backPane();else paint(true);shout(S.persisted()?'已经存到'+ribbon(id)+'书签':'仅本页可用，请导出文件。')};
    if(S.slot(id))ask('替换'+ribbon(id)+'书签？','这一格原来的路线会被替换。其他书签照旧。',save,'存入');
    else save();
  }
  function rotate(el){
    const evt=el?.type==='range'?'input':'change';
    if(!el?.dataset.pref)return;
    const k=el.dataset.pref;
    pref[k]=el.type==='checkbox'?el.checked:+el.value;
    if(evt==='input'){
      const level=soundLevel(pref[k]);
      el.nextElementSibling.textContent=level;el.setAttribute('aria-valuetext',level);
    }
    syncPrefs();timbre.mixNow();
    if((k==='hint'||k==='scenes')&&!home)render();
  }
  async function imported(event){
    const input=event.target,file=input.files?.[0];input.value='';
    if(!file)return;
    try{
      if(file.size>600000)throw Error('文件过大');
      const next=S.readFile(await file.text());
      promptCopy(next,'接续导入的进度？',fullAct(next.act)+'，停在「'+pageName(next)+'」。');
    }catch(error){shout('未能读进这份存档，请核对文件和版本。原档还在。',4200)}
  }
  function actOnBoard(cmd,message,fx='stamp'){
    closePane(false);change(cmd);render();
    timbre.fx(fx);
    if(message)shout(message,3500);
  }
  function click(cmd){
    if(busy)return;
    const [key,arg]=cmd.split(':');
    timbre.enable();
    if(!['play','mute','listen','skill','call','next','replace','turnpage','carryon'].includes(key))timbre.fx('tap',.58);
    switch(key){
      case 'home':goHome();break;
      case 'continue':resume();break;
      case 'new':draft={leader:s?.initial||'maqianzhu',pace:'full'};openPane('new');break;
      case 'dismiss':closePane();break;
      case 'back':backPane();break;
      case 'ok':confirmAction.run();break;
      case 'leader':draft.leader=arg;paint(true);break;
      case 'pace':draft.pace=arg;paint(true);break;
      case 'begin':startOver();break;
      case 'mode':
        if(['play','report'].includes(s.phase)&&s.pace!==arg){change('M'+arg);render();paint(true);shout('下一张起走'+paceTitle(arg))}
        break;
      case 'play':flip(arg);break;
      case 'turnpage':
        if(showScene()){
          actOnBoard('I','',B.sounds[now().id]||'rustle');
          lock=performance.now()+200;window.scrollTo(0,0);
        }
        break;
      case 'carryon':
        if(s?.phase==='aside'){
          home=false;closePane(false);change('C');render();
          timbre.fx(now()?.special==='risk'?'bell':showScene()?'fold':B.sounds[now()?.id]||'rustle');
          lock=performance.now()+200;window.scrollTo(0,0);
        }
        break;
      case 'next':
        if(s?.phase==='report'){actOnBoard('N','','send');lock=performance.now()+200;window.scrollTo(0,0)}
        break;
      case 'replace':actOnBoard('H'+arg,pos(arg).name+'接班。','knot');window.scrollTo(0,0);break;
      case 'call':actOnBoard('A'+arg,E.relief(s,arg)<0?cg(arg)+'接手一部分，眼下能缓一缓了。':groups[arg].rescue,'well');break;
      case 'skill':actOnBoard('P',E.person(s).result,'well');break;
      case 'load':promptCopy(S.load(arg),'接着这份存档走？','');break;
      case 'write':manualWrite(arg);break;
      case 'clear':
        ask('清除这个书签？','删除存档后无法找回。这一局不受影响。',()=>{S.erase(arg);backPane()},'清除');break;
      case 'import':by('fromFile').click();break;
      case 'export':S.exportFile(s);break;
      case 'raw':S.exportRaw(+arg);break;
      case 'rewind':promptCopy(E.bookmark(s,+arg),'从这里再来？',cueIntro(+arg));break;
      case 'again':toDecision(arg,tab().key==='thread');break;
      case 'retell':retell(threads[arg]);break;
      case 'retry':travel(E.undo(s));break;
      case 'retryact':travel(E.bookmark(s,s.act));break;
      case 'correct':travel(E.atChoice(s,s.branch.id));break;
      case 'backone':if(s.history.length)promptCopy(E.undo(s),'撤回上一步？','回到上次可以批复的地方。');else shout('还没有落笔。');break;
      case 'adjacent':openPane('decision',arg,true);break;
      case 'dates':openPane('diary',arg,true);break;
      case 'notes':openPane('glossary',arg,true);break;
      case 'type':pref.type=arg;syncPrefs();paint(true);break;
      case 'mute':
        if(timbre.solo()&&pref.muted){timbre.listen();paint(true);break}
        if(timbre.solo())timbre.listen();
        pref.muted=!pref.muted;syncPrefs();timbre.mixNow();
        if(dialog.open)paint(true);
        else shout(pref.muted?'静音':'已开启声音',1350);
        break;
      case 'listen':
        timbre.listen(arg===timbre.solo()?'':arg);paint(true);break;
      case 'full':{
        if(!document.fullscreenEnabled){shout('当前窗口不支持全屏。');break}
        const a=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
        a?.then(()=>paint(true)).catch(()=>shout('当前窗口不支持全屏。'));
        break;
      }
      default:openPane(key,arg);
    }
  }
  function handle(fn){
    try{fn()}catch(e){console.error(e);shout('这一页没能翻开。可从存档回到最近一笔。');busy=false}
  }
  let trialOld='',lastSide='',hidePeek=0;
  function mark(side=''){
    const trial=by('trial'),c=now();
    if(!trial||!c)return;
    if(side===lastSide&&!drag)return;
    lastSide=side;
    for(const v of $all('.choice'))v.classList.toggle('testing',v.dataset.side===side);
    const bar=$('.reserves');
    bar.classList.toggle('testing',!!side);
    const p=side?E.preview(s,side):null;
    for(const el of $all('.measure')){
      const n=pref.hint?(p?.shown[el.dataset.k]||0):0;
      el.classList.toggle('risky',!!p?.hit.includes(el.dataset.k));el.classList.toggle('plus',n>0);el.classList.toggle('minus',n<0);
      $('em',el).textContent=n?hint(el.dataset.k,n):'';
      const k=el.dataset.k;
      el.setAttribute('aria-label',standing(k,s.reserve[k])+(n?'，'+voice(k,n):'')+'，查看余量');
    }
    if(!trialOld)trialOld=trial.innerHTML;
    if(!p){trial.innerHTML=trialOld;trial.classList.remove('active');return}
    const job=p.job;
    const danger=consequence(p);
    trial.classList.add('active');
    trial.innerHTML=`<span>${danger.length?'<b class="warn">'+danger+'</b> ':''}${pref.hint?(costs(p.trust)||'各方信任不变'):option(c,side).label}${job?'<i>'+job.name+'，另扣'+cg(job.key)+(job.helped?'，有人分担':'')+'</i>':''}</span>`;
  }
  function flip(side){
    if(!now()||busy||home||showScene()||performance.now()<lock)return;
    busy=true;
    closePane(false);drag=null;lastSide='';trialOld='';
    const c=now(),id=c.id,el=by('card');
    const wasY=window.scrollY;
    const dur=reduced()?0:180;
    timbre.fx(side==='L'?'turn-left':'turn-right',.76);
    el.style.setProperty('--dir',side==='L'?-1:1);
    el.classList.remove('pulling');
    el.classList.add('out');
    const clicked=performance.now();
    setTimeout(()=>handle(()=>{
      change(side);render();
      busy=false;lock=clicked+Math.max(235,dur);
      const next=by('card');
      if(next){
        if(!reduced())next.classList.add('in');
        if(wasY>10)window.scrollTo(0,Math.min(wasY,Math.max(0,board.scrollHeight-window.innerHeight)));
      }else window.scrollTo(0,0);
      const h=s.history.at(-1);
      if(s.phase==='lost'||s.phase==='aside'){timbre.fx(s.phase==='aside'?'comic':'knot',.87)}
      else if(showScene()){timbre.fx('fold',.72)}
      else if(now()?.special==='risk'){timbre.fx('bell',.86)}
      else if(now()?.special==='branch'&&!c.special?.startsWith('branch')){timbre.fx('stamp',1)}
      else if(B.sounds[now()?.id])timbre.fx(B.sounds[now().id],.81);
      else if(h.shortages.length){
        const x=h.shortages[0];
        shout(stats[x.stat]+'见底，'+(x.aid?cg(x.aid)+'帮忙周转。':x.handover?'需交班。':'临时从'+stats[x.donor]+'调拨。'),3200);
      }else if(s.phase==='report'||s.phase==='end'){timbre.fx('send',.7)}
      if(pref.review&&!['lost','aside'].includes(s.phase))openPane('result',id);
    }),dur);
  }
  function down(e){
    if(e.button!==0||!e.isPrimary||dialog.open||!now()||home||busy)return;
    if(showScene()){
      const el=e.target.closest('#passage');
      if(!el||e.target.closest('button'))return;
      drag={page:true,el,pointer:e.pointerId,x:e.clientX,y:e.clientY};
      el.setPointerCapture(e.pointerId);
      return;
    }
    const el=e.target.closest('#card');
    if(!el)return;
    const start=e.target.closest('button');
    if(start&&!start.dataset.side)return;
    const p={el,target:start,x:e.clientX,y:e.clientY,pointer:e.pointerId,delta:0,pull:false,cancel:false,started:performance.now()};
    drag=p;
    if(start){hidePeek=0;mark(start.dataset.side)}
    else el.setPointerCapture(e.pointerId);
  }
  function move(e){
    const p=drag;
    if(!p||p.pointer!==e.pointerId||busy)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(p.page){
      if(Math.abs(dy)>18&&Math.abs(dy)>Math.abs(dx))p.cancel=true;
      p.cross=!p.cancel&&Math.abs(dx)>Math.min(94,p.el.offsetWidth*.18)&&Math.abs(dx)>Math.abs(dy)*1.4;
      return;
    }
    if(p.target){
      const cancel=!p.target.contains(document.elementFromPoint(e.clientX,e.clientY));
      if(cancel!==p.cancel){p.cancel=cancel;mark(cancel?'':p.target.dataset.side)}
      return;
    }
    if(!p.pull&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){p.cancel=true;mark();return}
    if(p.cancel)return;
    if(!p.pull&&Math.abs(dx)<8)return;
    if(!p.pull){p.pull=true;timbre.fx('lift',.5)}
    p.delta=dx;p.cross=Math.abs(dx)>Math.min(p.el.offsetWidth*.22,115);
    const side=dx>0?'R':'L';
    p.el.classList.add('pulling');
    p.el.classList.toggle('ready',p.cross);
    p.el.style.setProperty('--dx',Math.max(-190,Math.min(dx,190)));
    $('.dragCaption',p.el).textContent=(p.cross?'松手批复　':'')+option(now(),side).label;
    if(lastSide!==side)mark(side);
  }
  function stop(e,cancel=false){
    const p=drag;if(!p||e&&p.pointer!==e.pointerId)return;
    drag=null;
    if(p.el.hasPointerCapture(p.pointer))p.el.releasePointerCapture(p.pointer);
    if(p.page){
      if(!cancel&&p.cross&&!dialog.open&&p.el.isConnected&&showScene())click('turnpage');
      return;
    }
    if(p.target&&!p.pull){
      // 长按是预览。触屏松开后还会补发一次 click，别把它当成第二次选择。
      // 新一次按下会清掉拦截，键盘和辅助技术触发的 click 不受影响。
      if(cancel||p.cancel||performance.now()-p.started>=400||!p.target.contains(document.elementFromPoint(e.clientX,e.clientY))){
        hidePeek=performance.now()+700;
      }
      mark();return;
    }
    p.el.classList.remove('pulling','ready');p.el.style.removeProperty('--dx');
    if(!cancel&&p.pull&&p.cross&&performance.now()>=lock)flip(p.delta<0?'L':'R');
    else mark();
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-cmd]');
    if(!el||el.disabled)return;
    if(el.dataset.side&&performance.now()<hidePeek&&e.detail)return;
    handle(()=>click(el.dataset.cmd));
  });
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.repeat)return;
    if(!['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))timbre.enable();
    if(dialog.open||busy||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
    if(drag)return;
    const key=e.key.toLowerCase();
    const op={m:'mute',j:'diary',b:'catalog',s:'slots','?':'help'}[key];
    if(op){e.preventDefault();click(op);return}
    if(home)return;
    const forward=showScene()?'turnpage':s.phase==='aside'?'carryon':s.phase==='report'?'next':'';
    const arrow=['ArrowLeft','ArrowRight'].includes(e.key);
    if(forward&&((e.key==='Enter'||e.code==='Space')&&!e.target.closest('button')||arrow&&forward!=='next')){
      e.preventDefault();click(forward);
    }else if(now()&&arrow){
      e.preventDefault();flip(e.key==='ArrowLeft'?'L':'R');
    }else if(e.key==='Escape')openPane('menu');
  });
  board.addEventListener('pointerdown',down);
  board.addEventListener('focusin',e=>{if(e.target.dataset.side&&!drag&&!busy&&e.target.matches(':focus-visible'))mark(e.target.dataset.side)});
  board.addEventListener('focusout',e=>{if(e.target.dataset.side&&!drag&&!busy)mark()});
  document.addEventListener('pointermove',move);
  document.addEventListener('pointerup',e=>stop(e));
  document.addEventListener('pointercancel',e=>stop(e,true));
  document.addEventListener('pointerdown',()=>timbre.enable(),{passive:true});
  window.addEventListener('blur',()=>{stop(null,true);mark()});
  dialog.addEventListener('cancel',e=>{e.preventDefault();backPane()});
  dialog.addEventListener('click',e=>{if(e.target===dialog)closePane()});
  dialog.addEventListener('input',e=>{
    if(e.target.id==='find'){
      const q=e.target.value.trim();let n=0;
      $all('.key',leaf).forEach(el=>{el.hidden=!$('b',el).textContent.includes(q);if(!el.hidden)n++});
      by('noTerm').hidden=n!==0;
    }else if(e.target.type==='range')rotate(e.target);
  });
  dialog.addEventListener('change',e=>{if(e.target.type==='checkbox')rotate(e.target)});
  by('fromFile').addEventListener('change',imported);
  try{
    S.preserve();s=S.load('auto');
    if(s)S.remember(s);
    else if(S.hasAuto())throw Error('无法读取');
  }catch(error){
    S.quarantine();fetchError='原档未能接续，可到存档页下载原件。';
  }
  syncPrefs();render();
})();
