#!/usr/bin/env node
/* 生成八个可选的试读书签。与玩家存档无关，只通过本地引擎重演，不写浏览器。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
require('../game/sail/book/collection.js');
require('../game/sail/src/preview.js');
require('../game/sail/src/engine.js');
require('../game/sail/src/saves.js');
const E = SailEngine.createEngine(SailBook);
// 使用与游戏相同的文件导入器，显式隔离 Node 可能已配置的存储。
Object.defineProperty(globalThis, 'localStorage', {value: null, configurable: true});
const store = SailSave.createStore(E);
const routes = require('../game/sail/tests/routes.json');
const data = require('../game/sail/tests/deviations.json');
const out = process.argv[2];
const choices = [
  ['01 瞭望再添一班','E01f','A047f'],
  ['02 谁还在外头','W01D','G01a'],
  ['03 席亚洲落水','home','B006a'],
  ['04 杜雯找羊','YQ05a','K05d'],
  ['05 飞艇撒网','YJ08c','J08a'],
  ['06 督工登艇','YJ08d','J08b'],
  ['07 试映场的影子','YF10c','F10a'],
  ['08 十几个替身','YF10d','F10b']
];
const decode = text => text.match(/A.|[LRPN]/gu) || [];
if (out) fs.mkdirSync(out,{recursive:true});
for (const [name,finish,face] of choices) {
  const d = data[finish];
  const r = d ? routes.find(x => x.leader === d.leader && x.mode === d.mode) :
    routes.find(x => x.leader === 'maqianzhu' && x.mode === 'full');
  const main = decode(r.moves);
  const commands = d ? main.slice(0,d.cut).concat(decode(d.rest)) : main;
  const s = E.prepare(r.leader,r.mode);
  for (const cmd of commands) {
    if (E.at(s)?.id === face) break;
    E.execute(s,cmd);
  }
  assert.equal(E.at(s)?.id,face);
  assert.equal(s.ending,null);
  assert.equal(s.pace,'full');
  const text = JSON.stringify({save:E.save(s),unlocked:[]}) + '\n';
  const t = store.readFile(text);
  assert.equal(E.at(t).id,face);
  assert.deepEqual(E.save(t),E.save(s));
  if (name.startsWith('01')) {
    assert.equal(t.reserve.防,99);
    assert.deepEqual(E.preview(t,'R').hit,['防']);
  }
  for (const cmd of commands.slice(s.actions.length)) E.execute(t,cmd);
  assert.equal(t.ending, finish);
  if (out) fs.writeFileSync(path.join(out,name+'.json'),text);
  console.log(name,'·',E.person(s).name,'·',s.history.length,'手后',E.at(s).title);
}
if (out) fs.copyFileSync(path.join(__dirname,'../docs/新编/试读书签.md'),path.join(out,'先看这里.md'));
