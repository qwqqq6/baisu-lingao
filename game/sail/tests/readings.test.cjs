/* 界面给分寸，真实余量和信任只进结算。 */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
require('../book/collection.js');
require('../src/readings.js');
const B=SailBook,r=B.rules,dial=SailReadings.create(B);

test('从用尽到满溢、从冷淡到过硬，分档单调且不报点数',()=>{
  for(const k of [...Object.keys(B.stats),...Object.keys(B.groups)]){
    const widths=new Set();
    let last=-1;
    for(let v=0;v<=100;v++){
      const width=dial.width(k,v);
      assert.ok(width>=last&&width<=100);
      last=width;widths.add(width);
      assert.doesNotMatch(dial.word(k,v),/\d|%/);
      for(const n of [-v,v]){
        assert.match(dial.trend(k,n),n>0?/^↑{1,2}$/:n<0?/^↓{1,2}$/:/^—$/);
        assert.doesNotMatch(dial.sense(k,n),/\d/);
      }
    }
    assert.ok(widths.size<16);
  }
});
test('肯搭手和肯出力分开，临界提示与硬结局分开',()=>{
  for(const k of Object.keys(B.groups)){
    assert.equal(dial.word(k,r.ally-3),'肯搭手');
    assert.equal(dial.word(k,r.ally),'肯出力');
    assert.equal(dial.word(k,r.ally+r.call),'相熟');
  }
  for(const k of Object.keys(B.stats)){
    assert.equal(dial.word(k,1),'见底');
    assert.equal(dial.word(k,r.floor),'用尽');
    assert.equal(dial.word(k,r.ceiling-1),'将满');
    assert.equal(dial.word(k,r.ceiling),'满溢');
    assert.notEqual(dial.cause(k,true),dial.cause(k,false));
  }
});
test('防止标题、读屏名称、比较、回话和纪事直接插入绝对数值',()=>{
  const code=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
  assert.doesNotMatch(code,/\$\{(?:s\.trust\[.+?\]|s\.reserve\[.+?\]|[hv]\.(?:trust|reserve)\[.+?\]|rules\.(?:ally|gate|high|low)|j\.(?:bill|threshold)|job\.bill|[sh]\.match\.score|x\.value)\}/);
  assert.doesNotMatch(code,/0 或 100|满 100|到 58|点信任|点交情|点余量|还差 \x27\+/);
  assert.match(code,/dial\.word\(k,s\.reserve\[k\]\)/);
  assert.match(code,/word\(k,x\.value,c\)/);
  assert.match(code,/E\.waiting.+?dial\.word\(k,n\)/);
  assert.match(code,/dial\.cause\(k,e\.high\)/);
});
