/* 只从起局执行真实输入，既不从中间注入快照，也不改余量或交情。
 * 在根目录运行 node --test game/sail/tests/*.cjs */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../book/collection.js');
require('../src/preview.js');
require('../src/engine.js');
require('../src/saves.js');
const book = globalThis.SailBook;
const E = globalThis.SailEngine.createEngine(book);
const routes = require('./routes.json');
const deviations = require('./deviations.json');
const decode = text => {
  const steps = text.match(/A.|[LRNP]/gu) || [];
  assert.equal(steps.join(''), text);
  return steps;
};
const standard = (who, mode) => decode(routes.find(r => r.leader === who && r.mode === mode).moves);

test('全卷校书 · 每一节均有必经牌，章名、地址、图声与条件能对上', () => {
  const chapters = book.chapters;
  assert.equal(chapters.length, 186);
  assert.equal(E.acts.length, 12);
  assert.equal(E.factions.length, 12);
  assert.equal(E.people.length, 5);
  assert.equal(E.cards.length, new Set(E.cards.map(c => c.id)).size);
  assert.equal(E.cards.length, new Set(E.cards.map(c => c.title)).size);
  assert.equal(E.cards.length, new Set(E.cards.map(c => c.body)).size);
  for (const [i, ch] of chapters.entries()) {
    const vol = i < 3 ? 1 : 2, num = i < 3 ? 45 + i : i - 2;
    assert.equal(ch.url, 'https://lgqm.halu.lu/000' + vol + '/' + String(num).padStart(4, '0') + '/');
    assert.ok(ch.name && ch.core > 0);
    assert.equal(book.cards.filter(c => c.ch === i && c.cond === '*').length, ch.core);
  }
  const artwork = [...E.cards.map(c => c.art), ...Object.values(book.portraits),
    ...Object.values(book.alternates).flat(), ...Object.values(book.endings).map(e => e.art)];
  for (const file of new Set(artwork)) {
    assert.ok(fs.statSync(path.join(__dirname, '../assets/prints', file + '.webp')).size > 512, file);
  }
  for (const [id, sound] of Object.entries(book.sounds)) {
    assert.ok(E.source(id), id);
    assert.ok(fs.existsSync(path.join(__dirname, '../assets/audio', 'fx-' + sound + '.mp3')), sound);
  }
  for (const [i,c] of book.cards.entries()) {
    if (c.cond.length > 2) assert.ok(book.cards.findIndex(x => x.id === c.cond.slice(0,-1)) < i && E.source(c.cond.slice(0,-1)));
    if (c.cond.startsWith('+')) assert.equal(E.cards[c.mate].cond, '-' + c.cond[1]);
  }
});

function journey(leader, mode, commands) {
  const s = E.prepare(leader, mode);
  const ids = new Set(), delays = new Map();
  for (const cmd of commands) {
    if (cmd !== 'L' && cmd !== 'R') {
      E.execute(s, cmd);
      continue;
    }
    const card = E.at(s), p = E.preview(s,cmd), previous = s.history.at(-1);
    assert.ok(!ids.has(card.id), '重发 ' + card.id);
    if (card.mate != null) assert.ok(!ids.has(E.cards[card.mate].id));
    if (card.special === 'risk') {
      const events = delays.get(s.act) || [];
      assert.ok(events.length < 2, '一幕最多两次险情');
      if (events.length) assert.ok(s.history.length - events.at(-1) > E.rules.rest);
      events.push(s.history.length);
      delays.set(s.act, events);
    }
    ids.add(card.id);
    const trust = { ...s.trust };
    E.execute(s, cmd);
    const h = s.history.at(-1);
    assert.equal(h.id, card.id);
    assert.notEqual(h.art, previous?.art, '相邻同画 ' + card.id);
    for (const k of E.reserves) {
      assert.equal(s.reserve[k] - h.before[k], p.shown[k] || 0, '预览不符 ' + card.id + k);
      assert.equal(s.reserve[k] - h.before[k], (h.fx[k] || 0) + (h.adjust[k] || 0));
    }
    for (const k of E.factions) assert.equal(s.trust[k] - trust[k], p.trust[k] || 0);
    if (p.hit.length) {
      assert.equal(s.phase, 'lost');
      assert.equal(E.endings[s.ending].kind, 'risk');
      assert.deepEqual(s.loss.hit, p.hit);
      assert.deepEqual(h.adjust, {});
    } else assert.ok(E.reserves.every(k => s.reserve[k] > 0 && s.reserve[k] < 100));
  }
  return s;
}

for (const p of E.people) for (const mode of ['core','full']) {
  test(p.name + ' / ' + mode + '　能走完十二幕，不求宽限，不漏章，不重发', () => {
    const s = journey(p.id, mode, standard(p.id, mode));
    assert.equal(s.ending,'home');
    assert.equal(s.summary.length,12);
    assert.ok(s.summary.every(q => q.grade === 3 && !q.asked.length && !q.trouble && !q.brink));
    const main = book.cards.filter(c => c.cond === '*').map(c => c.id);
    assert.deepEqual(s.history.map(h => h.id).filter(id => E.source(id).cond === '*'), main);
    if (mode === 'core') assert.equal(s.history.length, main.length);
    else for (const key of Object.keys(book.threads)) assert.ok(s.picks[key+'a']);
    assert.deepEqual(E.save(E.restore(E.save(s))), E.save(s));
  });
}

test('偏航 · 每幕八种触线、四种岔史，加上别传和补救收尾都可达', () => {
  assert.deepEqual(Object.keys(deviations).sort(), [...Object.keys(E.endings),'return'].sort());
  const visited = {risk:0, branch:0, aside:0};
  for (const [ending, { leader, mode, cut, rest }] of Object.entries(deviations)) {
    const steps = standard(leader, mode).slice(0,cut).concat(decode(rest));
    const s = journey(leader, mode, steps);
    assert.equal(s.ending, ending);
    assert.equal(E.restore(E.save(s)).ending, ending);
    if (ending === 'return') {
      assert.equal(s.phase, 'end');
      assert.ok(s.summary.some(r => r.asked.length || r.brink || r.trouble || r.grade < 3));
      continue;
    }
    const entry = E.endings[ending];
    assert.equal(s.phase,entry.kind==='aside'?'aside':'lost');
    assert.equal(s.act,entry.act);
    visited[entry.kind]++;
    if (entry.kind === 'risk') {
      assert.equal(s.reserve[entry.key], entry.high ? 100 : 0);
      assert.equal(s.loss.mark, s.history.at(-1).id);
      const back = E.undo(s);
      assert.equal(back.phase,'play');
      assert.equal(E.at(back).id, s.loss.mark);
      E.execute(back,s.history.at(-1).side);
      assert.equal(back.ending, ending);
    } else if(entry.kind==='branch'){
      const end = E.atChoice(s, s.branch.id);
      assert.equal(E.at(end).id, s.branch.id);
      assert.equal(s.history.length - s.branch.at,3);
    } else {
      const {id,side}=s.history.at(-1),end=E.atChoice(s,id);
      assert.equal(E.at(end).exit[side],ending);
      E.execute(end,side==='L'?'R':'L');
      assert.notEqual(end.ending,ending);
      const before=E.save(s),reserve={...s.reserve},trust={...s.trust};
      assert.deepEqual(E.allowed(s),['C']);
      assert.equal(s.loss,null);
      assert.equal(s.branch,null);
      assert.throws(()=>E.execute(s,'N'));
      E.execute(s,'C');
      assert.equal(s.ending,null);
      assert.equal(s.phase,'play');
      assert.notEqual(E.at(s).id,id);
      assert.equal(s.history.length,before.seen);
      assert.deepEqual(s.reserve,reserve);
      assert.deepEqual(s.trust,trust);
      assert.deepEqual(E.save(E.undo(s)),E.save(E.atChoice(s,id)));
      assert.deepEqual(E.save(E.restore(E.save(s))),E.save(s));
      assert.throws(()=>E.execute(s,'C'));
    }
  }
  assert.deepEqual(visited,{risk:96, branch:48, aside:15});
});

test('临时求援使士气 64 → 82 → 75，当手回落，仍须记入第六幕险账', () => {
  const s = E.prepare('wude','full');
  let changed = false;
  for (const cmd of standard('wude','full')) {
    const id = E.at(s)?.id;
    if (id === 'B066e' && cmd === 'A乡') continue;
    if (id === 'B065c' && cmd === 'L') {
      assert.equal(s.reserve.气,64);
      E.execute(s,'A乡');
      assert.equal(s.reserve.气,82);
      assert.equal(s.brink,id);
      assert.equal(E.restore(E.save(s)).brink,id);
      changed = true;
    }
    E.execute(s,cmd);
    if (id === 'B065c') assert.equal(s.reserve.气,75);
    if (s.act===6&&s.phase==='report') break;
  }
  assert.ok(changed);
  assert.equal(s.summary[5].brink,'B065c');
  assert.equal(s.summary[5].grade,2);
  assert.equal(s.summary[5].handoff[0].key,'物');
  // 交班后初值已变，不能再照抄无险过关的后半卷。往后按实发的牌重新选路。
  const {follow}=require('../../../tools/sail_balance.cjs');
  while(E.allowed(s).length)E.execute(s,follow(s));
  assert.equal(s.ending,'return');
  assert.equal(E.restore(E.save(s)).ending, 'return');
});

test('坏自动档原件隔离一次，新开局和读档不改原文', () => {
  const map = new Map();
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k => map.get(k) ?? null,
    setItem:(k,v) => map.set(k,v),
    removeItem:k => map.delete(k)
  }});
  try {
    const store = SailSave.createStore(E);
    const broken = '{"save":{"stamp":"lgqm.sail.1",';
    map.set('lgqm:sail:1:slotauto',broken);
    assert.equal(store.hasAuto(),true);
    assert.equal(store.load('auto'),null);
    store.quarantine();
    store.quarantine();
    store.write('auto',E.prepare('wendsi','full'));
    assert.equal(store.load('auto').initial,'wendsi');
    const reopen = SailSave.createStore(E);
    assert.deepEqual(reopen.rejects().map(x => x.text), [broken]);
  } finally {
    if (old) Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage;
  }
});

test('群邀请只出现在封面和题记，离开游戏在新标签打开', () => {
  const code = fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
  assert.match(code,/const invite='https:\/\/qm\.qq\.com\/q\/KmuwMgAzse'/);
  assert.match(code,/href="\$\{invite\}" target="_blank" rel="noopener noreferrer" aria-label="加入 QQ 群"/);
  assert.equal(code.match(/\$\{community\((?:true)?\)\}/g).length,2);
  const block = (from,to) => code.slice(code.indexOf('function '+from+'('), code.indexOf('function '+to+'('));
  assert.ok(block('front','header').includes('community(true)'));
  assert.ok(block('about','resultPanel').includes('community()'));
});
