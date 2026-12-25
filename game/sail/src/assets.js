/* 散装工程使用相对资源，单文件版按需取内嵌资源。 */
(function(g){
  'use strict';
  const files = null; /* PACK_DATA */
  const made=new Map();
  function bytes(path){
    if(!files||!Object.hasOwn(files,path))return null;
    const raw=atob(files[path]);
    const value=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)value[i]=raw.charCodeAt(i);
    return value;
  }
  function get(path){
    if(!files)return new URL('sail/assets/'+path,document.baseURI).href;
    if(!made.has(path)){
      const buf=bytes(path);
      if(!buf)throw Error('缺少素材 '+path);
      const type=path.endsWith('.mp3')?'audio/mpeg':path.endsWith('.svg')?'image/svg+xml':'image/webp';
      made.set(path,URL.createObjectURL(new Blob([buf],{type})));
    }
    return made.get(path);
  }
  g.SailAssets={packed:!!files,bytes,print:n=>get('prints/'+n+'.webp'),sound:n=>get('audio/'+n+'.mp3')};
  const root=document.documentElement.style;
  for(const name of ['paper','cloth','cover','cover-tall']){
    root.setProperty('--'+name,`url("${g.SailAssets.print(name)}")`);
  }
})(globalThis);
