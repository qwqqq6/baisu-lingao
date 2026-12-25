/* 乐曲、环境、纸声彼此独立。单文件版只解码正在用的曲子。 */
(function(g){
  'use strict';
  const library={
    cover:['潮自北来','sea','cross'],cross:['箱子里的海图','sea','cover','strait'],
    quay:['早潮','dock','yard','earth'],earth:['河床见石','river','slope','quay'],
    rim:['城根更鼓','wind','earth','squall'],slope:['谷色','birds','earth','counter'],
    counter:['柜前铜响','market','slope','quay'],strait:['洋面来信','dock','tender','cross'],
    yard:['滑道与钢花','wind','quay','rim'],squall:['博铺灯号','sea','rim','yard'],
    night:['年关一盏灯','night','slope','earth'],tender:['两处平码','market','strait','counter'],
    return:['初一再来','birds','cover','earth'],stone:['翠岗','wind']
  };
  function create(prefs,onSong=()=>{}){
    let playing=null,air=null,ctx=null,active=false,theme='cover',solo='',part=0,suspended=false;
    let miss=false;
    // 长曲解码后远大于 MP3。只留最近两首、两种环境声，翻牌等短声另放。
    const caches={music:new Map(),air:new Map(),fx:new Map()},tracks=new Set(),mix={};
    const web=!!(window.AudioContext||window.webkitAudioContext)&&(g.SailAssets.packed||/^https?:/.test(location.protocol));
    const level=k=>document.hidden?0:solo&&k==='music'?(prefs.music||40)/100:prefs.muted?0:prefs[k]/100;
    function refresh(){
      if(ctx){
        for(const key in mix)mix[key].gain.setTargetAtTime(level(key),ctx.currentTime,.05);
      }else for(const t of tracks)if(t.el)t.el.volume=Math.min(1,level(t.bus)*t.gain);
    }
    async function obtain(id,bus){
      const bytes=caches[bus];
      if(bytes.has(id)){
        const ready=bytes.get(id);
        bytes.delete(id);bytes.set(id,ready);
        return ready;
      }
      const load=(async()=>{
        const data=g.SailAssets.packed?g.SailAssets.bytes('audio/'+id+'.mp3').buffer:await fetch(g.SailAssets.sound(id)).then(r=>r.arrayBuffer());
        return ctx.decodeAudioData(data);
      })();
      if(bytes.size>=(bus==='fx'?17:2))bytes.delete(bytes.keys().next().value);
      bytes.set(id,load);
      try{return await load}catch(error){if(bytes.get(id)===load)bytes.delete(id);throw error}
    }
    function ramp(t,val,len){
      const to=val*t.max;
      if(ctx&&t.node){
        const v=t.node.gain,now=ctx.currentTime;
        v.cancelScheduledValues(now);
        v.setValueAtTime(v.value,now);v.linearRampToValueAtTime(to,now+len);
      }else if(t.el){
        clearInterval(t.job);
        const start=performance.now(),from=t.gain;
        const animate=()=>{
          const a=Math.min(1,(performance.now()-start)/(len*1000||1));
          t.gain=from+(to-from)*a;
          t.el.volume=Math.min(1,t.gain*level(t.bus));
          if(a===1)clearInterval(t.job);
        };
        t.job=setInterval(animate,40);animate();
      }
    }
    function release(t){
      if(!t)return;
      tracks.delete(t);clearInterval(t.job);
      if(t.el){t.el.pause();t.el.onended=t.el.onerror=null;t.el.removeAttribute('src');t.el.load()}
      if(t.src){t.src.onended=null;try{t.src.stop()}catch(e){}t.src.disconnect();t.node.disconnect()}
    }
    function fade(t,len=.84){
      if(!t||t.dead)return;
      t.dead=true;
      ramp(t,0,len);setTimeout(()=>release(t),len*1000+50);
    }
    function start(code,bus,loop=false,max=1,len=.5,ended=null) {
      const t={code,bus,gain:0,max,dead:false};
      tracks.add(t);
      const done=()=>{
        if(!t.dead&&ended)ended();
        release(t);
      };
      const fail=()=>{
        if(!t.dead&&bus!=='fx'){miss=true;onSong('')}
        t.dead=true;release(t);
      };
      if(ctx){
        obtain(code,bus).then(data=>{
          if(t.dead)return;
          t.src=ctx.createBufferSource();t.src.buffer=data;t.src.loop=loop;
          t.node=ctx.createGain();t.node.gain.value=0;
          t.src.connect(t.node).connect(mix[bus]);t.src.onended=done;t.src.start();
          ramp(t,1,len);
        }).catch(fail);
      }else{
        t.el=new Audio(g.SailAssets.sound(code));
        t.el.volume=0;t.el.loop=loop;t.el.onended=done;t.el.onerror=fail;
        t.el.play().then(()=>{if(!t.dead)ramp(t,1,len)}).catch(fail);
      }
      return t;
    }
    function score(){
      if(!active||prefs.muted&&!solo||document.hidden)return;
      const cue=solo||theme,arr=library[cue],sequence=[cue,...arr.slice(2)];
      const desired=sequence[part%sequence.length];
      if(prefs.music===0&&!solo){fade(playing,.1);playing=null}
      else if(!playing||playing.code!==desired||playing.dead){
        fade(playing);
        playing=start(desired,'music',false,.83,.85,()=>{
          playing=null;part=(part+1)%sequence.length;
          if(solo)part=0;
          score();
        });
      }
      const env='air-'+arr[1];
      if(prefs.air===0||solo){fade(air,.2);air=null}
      else if(!air||air.code!==env||air.dead){fade(air,1.25);air=start(env,'air',true,.63,1.35)}
      onSong(playing?.code||'');
    }
    function enable(){
      if(document.hidden||prefs.muted&&!solo)return;
      if(!active){
        if(web)try{
          ctx=new (window.AudioContext||window.webkitAudioContext)();
          for(const key of ['music','air','fx']){
            const f=ctx.createGain();f.connect(ctx.destination);mix[key]=f;f.gain.value=level(key);
          }
        }catch(e){ctx=null}
        active=true;
      }
      if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
      if(!playing||miss||suspended){suspended=false;miss=false;score()}
    }
    function mixNow(){
      refresh();
      if(prefs.muted){
        fade(playing,.25);fade(air,.25);playing=air=null;onSong('');
      } else {enable();score()}
    }
    function set(cue){
      if(!library[cue])return;
      if(theme!==cue){theme=cue;part=0}
      score();
    }
    function listen(v=''){
      if(!v&&!solo)return;
      solo=v;part=0;
      if(v){enable();refresh();score()}
      else mixNow();
    }
    function fx(name,max=.8){
      if(!active||prefs.muted||!prefs.fx||document.hidden)return;
      start('fx-'+name,'fx',false,max,.005);
    }
    document.addEventListener('visibilitychange',()=>{
      if(!active)return;
      if(document.hidden){
        suspended=true;
        if(ctx)ctx.suspend().catch(()=>{});
        else for(const t of tracks)if(t.el)t.el.pause();
      }else if(!prefs.muted||solo){
        if(!ctx)for(const t of tracks)if(t.el&&!t.dead)t.el.play().catch(()=>{miss=true});
        enable(); refresh();
      }
    });
    return {library,set,fx,mixNow,listen,enable,solo:()=>solo,code:()=>playing?.code||'',failed:()=>miss};
  }
  g.SailAudio={create};
})(globalThis);
