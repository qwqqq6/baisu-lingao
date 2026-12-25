/* 只负责玩家看到的分寸。结算与存档仍用引擎原值。
   余量条按档位显示，按钮、提示、读屏名称与纪事共用同一套说法。 */
(function(g){
  'use strict';
  function create(book){
    const r=book.rules;
    const levels=[
      [r.floor,'用尽',0],[9,'见底',6],[r.riskLow,'告急',14],[r.low-1,'吃紧',21],
      [36,'尚少',31],[45,'够用',41],[54,'适中',50],[65,'充裕',60],
      [r.high,'宽裕',71],[r.riskHigh-1,'偏多',79],[90,'过盛',86],[r.ceiling-1,'将满',94],
      [r.ceiling,'满溢',100]
    ];
    const attitudes=[
      [26,'冷淡',12],[39,'疏远',29],[r.gate-1,'生分',41],
      [r.ally-4,'观望',50],[r.ally-1,'肯搭手',56],[r.ally+r.call-1,'肯出力',64],
      [79,'相熟',76],[r.ceiling,'过硬',91]
    ];
    const band=(key,n)=>(Object.hasOwn(book.groups,key)?attitudes:levels).find(([max])=>n<=max);
    const word=(key,n)=>band(key,n)[1];
    const width=(key,n)=>band(key,n)[2];
    const weight=(k,n)=>Math.abs(n)>=(Object.hasOwn(book.groups,k)?5:10);
    const trend=(k,n)=>!n?'—':(n>0?'↑':'↓').repeat(weight(k,n)?2:1);
    const sense=(k,n)=>!n?'不变':(weight(k,n)?'大幅':'')+(n>0?'上升':'下降');
    const cause=(k,high)=>({
      人:high?'别处已无人当班':'再找不出人来换班',
      物:high?'库里连下脚的地方也没了':'手里再没有东西可拨',
      防:high?'自己人也过不去岗哨':'再没有人看守要害',
      气:high?'众人起了哄，谁也拦不住':'再没人肯动手'
    })[k];
    return {word,width,trend,sense,cause};
  }
  g.SailReadings={create};
})(globalThis);
