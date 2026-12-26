/* 每个书签只记从开局到此的有效指令及核验所需的牌序。分支之前留一份。 */
(function(g) {
  'use strict';
  function createStore(engine) {
    const prefix='lgqm:sail:1:';
    const cache=new Map();
    let local=true;
    try{localStorage.setItem(prefix+'try','1');localStorage.removeItem(prefix+'try')}catch(e){local=false}
    const put=(id,data)=>{
      const str=JSON.stringify(data);
      cache.set(id,str);
      if(local)try{localStorage.setItem(prefix+id,str)}catch(e){local=false}
      return local;
    };
    const raw=(id)=>{
      try{
        const v=!local&&cache.has(id)?cache.get(id):localStorage.getItem(prefix+id);
        if(v)cache.set(id,v);
        return v;
      }catch(e){return null}
    };
    const get=id=>{try{return JSON.parse(raw(id))}catch(e){return null}};
    const rejects=()=>{const a=get('rejects');return Array.isArray(a)?a.filter(r=>typeof r?.text==='string'):[]};
    function quarantine(){
      const text=raw('slotauto');
      if(text==null)return false;
      const saved=rejects();
      if(!saved.some(d=>d.text===text))put('rejects',saved.concat({time:Date.now(),text}));
      return true;
    }
    const empty=(id)=>{
      cache.set(id,null);
      if(local)try{localStorage.removeItem(prefix+id)}catch(e){local=false}
    };
    const slot=id=>get('slot'+id);
    const unlocked=()=>{
      const a=get('endings');
      return Array.isArray(a)?a.filter(id=>id==='home'||id==='return'||Object.hasOwn(engine.endings,id)):[];
    };
    function remember(s){
      const reached=new Set(s.asides);
      if(s.ending&&s.ending!=='preview')reached.add(s.ending);
      if(!reached.size)return;
      const a=unlocked();
      const added=[...reached].filter(id=>!a.includes(id));
      if(added.length)put('endings',a.concat(added));
    }
    function preserve(){
      const data=slot('auto');
      if(data?.save?.version==='1.0.0'&&!slot('preview'))put('slotpreview',data);
    }
    const record=s=>({time:Date.now(),save:engine.save(s)});
    const write=(id,s)=>put('slot'+id,record(s));
    function load(id){
      const data=slot(id);
      return data?engine.restore(data.save):null;
    }
    function readFile(text) {
      const d=JSON.parse(text.replace(/^\uFEFF/,''));
      const s=engine.restore(d?.save||d);
      if(Array.isArray(d?.unlocked)){
        const a=d.unlocked.filter(id=>id==='home'||id==='return'||Object.hasOwn(engine.endings,id));
        Object.defineProperty(s,'imported',{value:[...new Set(a)]});
      }
      return s;
    }
    function exportFile(s){
      const data=JSON.stringify({...record(s),unlocked:unlocked()});
      download(data,`临高启明-启航-${engine.currentAct(s).name}-${engine.person(s).name}.json`);
    }
    function exportRaw(i){
      const record=rejects()[i];
      if(record)download(record.text,`临高启明-原档.json`);
    }
    function download(data,name){
      const blob=new Blob([data],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=name;
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
    const defaults={muted:false,music:44,air:28,fx:55,motion:true,type:'medium',hint:true,review:false,scenes:true};
    const prefs={...defaults};
    const data=get('options')||{};
    for(const [key,value] of Object.entries(defaults)){
      if(typeof data[key]!==typeof value)continue;
      if(typeof value==='number'&&(!Number.isFinite(data[key])||data[key]<0||data[key]>100))continue;
      if(key==='type'&&!['medium','large','small'].includes(data.type))continue;
      prefs[key]=data[key];
    }
    return {slot,write,load,prefs,quarantine,rejects,exportRaw,hasAuto:()=>raw('slotauto')!=null,readFile,exportFile,persisted:()=>local,remember,unlocked,preserve,
      include:s=>{if(s.imported)put('endings',[...new Set([...unlocked(),...s.imported])])},
      erase:id=>empty('slot'+id),savePrefs:()=>put('options',prefs)};
  }
  g.SailSave={createStore};
})(globalThis);
