/* 在仓库根目录运行 node --test game/sail/tests/compat.test.cjs
 * 只读本地卡包。全部书签放在本次测试的内存里，不接触玩家存档。 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../book/collection.js');
require('../src/preview.js');
require('../src/engine.js');
require('../src/saves.js');
const B = globalThis.SailBook;
const E = globalThis.SailEngine.createEngine(B);
const { createStore } = globalThis.SailSave;
const sides = ['L', 'R'];

function roundTrip(s) {
  const file = E.save(s);
  const r = E.restore(JSON.stringify(file));
  assert.deepEqual(E.save(r), file);
  // 新开局没有显式 edition，第一次读取才写入。其他字段（含牌序游标）应完全相同。
  assert.deepEqual(r, { ...s, edition: file.edition });
  return r;
}

// 根据眼下的牌选路。新增插话或两案调换位置都不要求改写新局的行动串。
function choose(s) {
  const card = E.at(s);
  function score(side) {
    const p = E.preview(s, side);
    if (p.hit.length || card.exit?.[side]) return -1e6;
    if (side === card.restore) return 1e5;
    let points = 0;
    for (const k of E.reserves) points -= (s.reserve[k] + (p.delta[k] || 0) - 50) ** 2;
    for (const k of E.currentAct(s).target) points += 35 * Math.min(E.rules.ally, s.trust[k] + (p.trust[k] || 0));
    return points;
  }
  return score('L') >= score('R') ? 'L' : 'R';
}

for (const leader of ['wunanhai', 'wude', 'beiwei', 'maqianzhu', 'wendsi']) {
  for (const mode of ['core', 'full']) {
    test(leader + ' / ' + mode + '　两幕内存读、预览、纪事与撤回一致', () => {
      let s = E.prepare(leader, mode);
      const seen = new Set();
      const start = E.save(s);
      const face = E.at(s).id;
      assert.equal(E.person(s).id, leader);
      assert.equal(s.pace, mode);
      assert.equal(E.canUse(s), true);
      E.execute(s, 'P');
      assert.equal(E.at(s).id, face);
      assert.equal(s.events.at(-1).type, 'skill');
      assert.equal(E.canUse(s), false);
      assert.throws(() => E.execute(s, 'P'));
      s = roundTrip(s);
      let last;
      while (s.phase === 'play' || s.phase === 'report') {
        if (s.phase === 'report') {
          s = roundTrip(s);
          if (s.act === 2) break;
          E.execute(s, 'N');
          assert.equal(s.act, 2);
          assert.equal(s.used, false);
          assert.equal(s.called, '');
          assert.deepEqual(E.save(E.bookmark(s, 2)), E.save(s));
          continue;
        }
        const card = E.at(s);
        assert.ok(!seen.has(card.id), '重发 ' + card.id);
        seen.add(card.id);
        assert.ok(seen.size <= E.cards.length);
        if (!card.special && mode === 'core') assert.equal(card.cond, '*');
        if (card.mate != null) assert.ok(!seen.has(E.cards[card.mate].id));
        if (card.thread && !card.id.endsWith('a')) assert.ok(s.picks[card.thread + 'a']);
        if (seen.size % 17 === 0 || card.special) s = roundTrip(s);
        const side = choose(s);
        const p = E.preview(s, side);
        const before = { ...s.reserve }, trust = { ...s.trust };
        last = E.save(s);
        E.execute(s, side);
        assert.equal(s.history.at(-1).id, card.id);
        assert.equal(s.history.at(-1).side, side);
        for (const k of E.reserves) {
          const value = Math.min(E.rules.ceiling, Math.max(E.rules.floor, before[k] + (p.delta[k] || 0)));
          assert.equal(s.reserve[k], value, card.id + ' ' + k);
        }
        for (const k of E.factions) assert.equal(s.trust[k], trust[k] + (p.trust[k] || 0));
      }
      assert.ok(seen.size > 1);
      assert.equal(seen.size, s.history.length);
      const end = roundTrip(s);
      assert.deepEqual(E.save(E.bookmark(end, 1)), start);
      assert.deepEqual(E.save(E.atChoice(end, last.face)), last);
      const back = E.undo(end);
      assert.deepEqual(E.save(back), last);
      E.execute(back, end.history.at(-1).side);
      assert.deepEqual(E.save(back), E.save(end));
    });
  }
}

test('篇幅从下一张起生效，连续切换不叠加，不补发已跳过的牌', () => {
  const s = E.prepare('maqianzhu', 'full');
  while (s.phase === 'play' && E.at(s).cond === '*') E.execute(s, choose(s));
  const face = E.at(s);
  assert.ok(face && !face.special && face.cond !== '*');
  const count = s.actions.length;
  for (const cmd of ['Mcore', 'Mfull', 'Mcore']) {
    E.execute(s, cmd);
    assert.equal(E.at(s).id, face.id);
    assert.equal(s.actions.length, count + 1);
  }
  const copy = roundTrip(s);
  E.execute(copy, choose(copy));
  assert.equal(copy.history.at(-1).id, face.id);
  assert.equal(E.at(copy).cond, '*');
  const coreIndex = copy.idx;
  E.execute(copy, 'Mfull');
  assert.equal(copy.idx, coreIndex);
  E.execute(copy, choose(copy));
  assert.ok(copy.idx > coreIndex);
  roundTrip(copy);
});

// 试玩精简版按旧主线顺序发牌，旧编号只从随包保留的底稿取。
// 行动串、所见张数和牌面固定，不用新算法反推旧版书签。
const oldCore = B.legacy.cards.filter(row => row[1] === '*').map(row => row[0]);
function oldFile(path, face, phase = 'play', fullIds) {
  const ids = fullIds || oldCore.slice(0, path.filter(cmd => sides.includes(cmd)).length);
  return {
    stamp: 'lgqm.sail.1', version: '1.0.0', leader: 'maqianzhu',
    mode: fullIds ? 'full' : 'core', path, phase, face,
    last: ids.at(-1) || '', seen: ids.length, ids
  };
}
const oldFirst = Array(13).fill('L');
const toWater = () => oldFile([...oldFirst, 'N', ...Array(17).fill('L')], 'B009d');
const toLimit = 'LLLLLLLRLLLLRNLLRLLLLLRLRLLRRRRLRLRLRLLL';

test('试玩零操作存档接入新增牌，直接走与保存后再走相同', () => {
  for (const side of sides) {
    const a = E.restore(oldFile([], 'A045a', 'play', []));
    const b = roundTrip(a);
    const fresh = E.prepare(a.initial, a.pace);
    for (const s of [a, b, fresh]) E.execute(s, side);
    assert.deepEqual(E.save(a), E.save(fresh));
    assert.deepEqual(E.save(a), E.save(b));
    roundTrip(a);
  }
});

test('试玩两张互斥牌均能准确接入，游标越过整对', () => {
  for (const [path, face] of [['LL', 'A045d'], ['RL', 'A045c']]) {
    const s = E.restore(oldFile([...path], face, 'play', ['A045a', 'A045b']));
    assert.equal(E.at(s).id, face);
    assert.equal(s.match.high, face === 'A045c');
    assert.equal(s.cursor, Math.max(s.idx, E.at(s).mate) + 1);
    const other = E.cards[E.at(s).mate].id;
    E.execute(s, choose(s));
    assert.notEqual(E.at(s)?.id, other);
    roundTrip(s);
  }
});

test('试玩旧前缀不被换挡合并，第一幕过关前仍须询问两家', () => {
  const d = oldFile([...oldFirst.slice(0, 10), 'Mfull'], 'A047j');
  const s = E.restore(d);
  assert.equal(E.at(s).special, 'faction');
  assert.equal(s.legacy, d.path.length);
  E.execute(s, 'Mcore');
  assert.deepEqual(s.actions, [...d.path, 'Mcore']);
  roundTrip(s);
});

test('试玩过幕先换篇幅再接续，回到第二幕开头保留旧交接单', () => {
  const s = E.restore(oldFile(oldFirst, '', 'report'));
  assert.equal(s.history.length, 13);
  assert.deepEqual(s.reserve, { 人: 39, 物: 55, 防: 57, 气: 48 });
  assert.equal(s.summary.at(-1).level, 1);
  assert.equal(s.summary.at(-1).grade, 2);
  assert.deepEqual(s.summary.at(-1).handoff, [
    { key: '人', delta: -E.rules.setback, text: B.acts[0].handoff[0].low }
  ]);
  E.execute(s, 'Mfull');
  E.execute(s, 'N');
  assert.deepEqual(s.reserve, { 人: 31, 物: 53, 防: 55, 气: 49 });
  const opening = E.save(s);
  E.execute(s, choose(s));
  assert.deepEqual(E.save(E.bookmark(roundTrip(s), 2)), opening);
  assert.throws(() => E.bookmark(s, 3));
});

test('试玩精简档可从已读锚点补读支线，原来的路线不变', () => {
  const s = E.restore(toWater());
  const before = E.save(s);
  const first = B.threads.S01.ids[0];
  const anchor = E.source(first).anchor;
  assert.equal(s.picks[first], undefined);
  const next = E.atChoice(s, anchor);
  assert.equal(E.at(next).id, anchor);
  E.execute(next, 'Mfull');
  E.execute(next, s.picks[anchor]);
  assert.equal(E.at(next).id, first);
  const r = roundTrip(next);
  E.execute(r, choose(r));
  assert.deepEqual(E.save(E.undo(r)), E.save(next));
  assert.deepEqual(E.save(s), before);
});

test('从试玩关口走岔，重载后既能退一手也能退到原岔口', () => {
  const s = E.restore(oldFile(oldFirst.slice(0, 10), 'A047j'));
  const gate = E.at(s);
  const opening = E.save(s);
  assert.equal(gate.special, 'faction');
  E.execute(s, gate.restore === 'L' ? 'R' : 'L');
  assert.equal(s.branch.id, gate.id);
  let previous;
  const visited = new Set();
  while (s.phase === 'play') {
    const c = E.at(s);
    assert.equal(c.special, 'branch');
    assert.ok(!visited.has(c.id));
    visited.add(c.id);
    previous = E.save(s);
    E.execute(s, choose(s));
  }
  assert.ok(visited.size > 0);
  const r = roundTrip(s);
  assert.equal(E.endings[r.ending].kind, 'branch');
  assert.deepEqual(E.save(E.undo(r)), previous);
  assert.deepEqual(E.save(E.atChoice(r, r.branch.id)), opening);
});

test('试玩差事开牌时已减半，同张求援、重载及重选都不加价', () => {
  const d = toWater();
  const s = E.restore(d);
  assert.deepEqual(s.history.map(h => h.id), d.ids);
  for (const h of s.history) assert.equal(E.cards[h.i].id, h.id);
  assert.deepEqual(s.reserve, { 人: 50, 物: 61, 防: 46, 气: 33 });
  assert.equal(s.trust.海, 59);
  assert.equal(E.canCall(s, '海'), true);
  assert.equal(E.due(s).bill, 9);
  E.execute(s, 'A海');
  assert.equal(s.trust.海, 59 - E.rules.call);
  assert.equal(s.reserve.防, 46 + E.rules.relief);
  assert.equal(E.factions.some(k => E.canCall(s, k)), false);
  assert.throws(() => E.execute(s, 'A海'));
  const r = roundTrip(s);
  for (const side of sides) assert.equal(E.preview(r, side).job.bill, 9);
  E.execute(r, choose(r));
  assert.equal(r.history.at(-1).job.bill, 9);
  assert.deepEqual(E.save(E.undo(r)), E.save(s));
  roundTrip(r);
});

test('余量偏高时求援改为请人接手，不重抽当前牌', () => {
  const s = E.restore(oldFile([...'LLLLLLLRLLLLRNLLRLL'], 'B003c'));
  assert.equal(s.reserve.防, 66);
  assert.equal(E.relief(s, '军'), -E.rules.relief);
  E.execute(s, 'A军');
  assert.equal(s.reserve.防, 66 - E.rules.relief);
  assert.equal(E.at(s).id, 'B003c');
  roundTrip(s);
});

test('试玩连续多手满额时，撤回退到实际可选的上一处', () => {
  const s = E.restore(oldFile([...toLimit], '', 'report'));
  assert.equal(s.phase, 'lost');
  assert.equal(s.reserve.防, 100);
  const r = E.undo(roundTrip(s));
  assert.equal(r.phase, 'play');
  assert.equal(E.at(r).id, 'B012f');
  assert.equal(r.reserve.防, 97);
  roundTrip(r);
});

test('试玩交班窗仍指向原牌，交班完成后能接着保存', () => {
  const path = toLimit + 'NRRRLRLRLRRLLLRRLRLLRLLRRLRLLLLLLLLR'
    + 'NRLRRLRLLRLLLLLLLLLLLLRLLRLLNLLRLLRLRLLRLLRRLRLLRLLLLLRLRRRRL';
  const s = E.restore(oldFile([...path], 'B059a', 'handover'));
  assert.equal(E.at(s).id, s.incident.id);
  assert.equal(E.cue(s), 'B059a');
  const r = roundTrip(s);
  E.execute(r, 'Hwunanhai');
  assert.equal(r.leader, 'wunanhai');
  assert.equal(r.reserve.气, 27);
  assert.equal(E.at(r).id, 'B059c');
  assert.equal(r.legacy, path.length + 1);
  roundTrip(r);
});

test('试玩卷末仍是试玩记录，不换算成新版的通关结局', () => {
  const path = [13, 26, 35, 27, 42, 32, 35, 40, 39, 38, 43, 27].map(n => 'L'.repeat(n)).join('N');
  const s = E.restore(oldFile([...path], '', 'end'));
  assert.equal(s.history.length, 397);
  assert.equal(s.history.at(-1).id, 'B183k');
  assert.equal(s.ending, 'preview');
  const jobs = s.history.filter(h => h.job);
  assert.equal(jobs.length, 42);
  for (const { id, job } of jobs) {
    const current = E.source(id).job;
    assert.equal(job.name, current.name, id);
    assert.equal(job.reply, current.reply, id);
  }
  assert.deepEqual(s.summary.flatMap(r => r.jobs), jobs.map(h => h.job));
  assert.equal(E.bookmark(s, 12).act, 12);
  roundTrip(s);
});

// 临时替换单一依赖，始终复原属性描述符，不调用宿主的存储接口。
function replaceDuring(obj, key, value, fn) {
  const original = Object.getOwnPropertyDescriptor(obj, key);
  Object.defineProperty(obj, key, { configurable: true, value });
  try { return fn(); }
  finally {
    if (original) Object.defineProperty(obj, key, original);
    else delete obj[key];
  }
}

function withStorage(fn) {
  const data = new Map();
  const kv = {
    readonly: false,
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) {
      if (this.readonly) throw new Error('配额已满');
      data.set(key, String(value));
    },
    removeItem(key) {
      if (this.readonly) throw new Error('无法写入');
      data.delete(key);
    }
  };
  return replaceDuring(globalThis, 'localStorage', kv, () => fn(kv));
}

test('试玩自动档原样备份，新自动档和三个手动书签互不覆盖', () => withStorage(kv => {
  const oldSlot = { time: 100, save: toWater() };
  kv.setItem('lgqm:sail:1:slotauto', JSON.stringify(oldSlot));
  const store = createStore(E);
  store.preserve();
  const s = store.load('auto');
  const files = [];
  for (const id of ['1', '2', '3', 'auto']) {
    E.execute(s, choose(s));
    assert.equal(store.write(id, s), true);
    files.push([id, E.save(s)]);
  }
  const reopened = createStore(E);
  reopened.preserve();
  assert.deepEqual(reopened.slot('preview'), oldSlot);
  assert.equal(E.at(reopened.load('preview')).id, 'B009d');
  for (const [id, file] of files) assert.deepEqual(E.save(reopened.load(id)), file);
  reopened.erase('2');
  assert.equal(reopened.load('2'), null);
  assert.deepEqual(reopened.slot('preview'), oldSlot);
}));

for (const atStart of [true, false]) {
  test((atStart ? '启动时' : '游玩中') + '存储变只读，仍能读取旧书签并在内存继续', () => withStorage(kv => {
    const s = E.prepare('wude', 'core');
    const before = E.save(s);
    const seed = createStore(E);
    seed.write('auto', s);
    seed.write('1', s);
    seed.remember(E.restore(oldFile([...toLimit], '', 'report')));
    const endings = seed.unlocked();
    assert.equal(endings.length, 1);
    kv.readonly = atStart;
    const store = createStore(E);
    assert.equal(store.persisted(), !atStart);
    assert.deepEqual(E.save(store.load('auto')), before);
    kv.readonly = true;
    E.execute(s, choose(s));
    assert.equal(store.write('auto', s), false);
    assert.equal(store.persisted(), false);
    assert.deepEqual(E.save(store.load('auto')), E.save(s));
    assert.deepEqual(E.save(store.load('1')), before);
    assert.deepEqual(store.unlocked(), endings);
    store.erase('1');
    assert.equal(store.load('1'), null);
    kv.readonly = false;
    const disk = createStore(E);
    assert.deepEqual(E.save(disk.load('1')), before);
    assert.deepEqual(E.save(disk.load('auto')), before);
  }));
}

// 在导出文件交给下载层之前截取真实 Blob。无须 DOM，也不会创建下载或定时任务。
function exported(store, state) {
  const stop = new Error('完成文件取样');
  let file;
  replaceDuring(URL, 'createObjectURL', blob => { file = blob; throw stop; }, () => {
    assert.throws(() => store.exportFile(state), err => err === stop);
  });
  assert.equal(file.type, 'application/json');
  return file;
}

test('导出再读入，兼容带 BOM 的文件和裸旧档，结局仅在确认导入时合并', async () => {
  const original = E.restore(toWater());
  const file = withStorage(() => {
    const store = createStore(E);
    store.remember(E.restore(oldFile([...toLimit], '', 'report')));
    return exported(store, original);
  });
  const text = await file.text();
  const envelope = JSON.parse(text);
  assert.deepEqual(envelope.save, E.save(original));
  assert.equal(envelope.unlocked.length, 1);
  withStorage(() => {
    const store = createStore(E);
    assert.deepEqual(E.save(store.readFile(JSON.stringify(toWater()))), E.save(original));
    assert.deepEqual(E.save(store.readFile('\uFEFF' + text)), E.save(original));
    const from = store.readFile(JSON.stringify({
      ...envelope, unlocked: [...envelope.unlocked, ...envelope.unlocked, '不存在的篇目']
    }));
    assert.deepEqual(store.unlocked(), []);
    store.include(from);
    store.include(from);
    assert.deepEqual(store.unlocked(), envelope.unlocked);
  });
});

test('非法指令、坏档、错误版本和篡改牌序都不覆盖已有自动档', () => withStorage(() => {
  const store = createStore(E);
  const s = E.restore(toWater());
  store.write('auto', s);
  const before = store.slot('auto');
  const good = before.save;
  for (const cmd of ['N', 'A?', 'Mslow', '', null, 'L'.repeat(30)]) {
    assert.throws(() => E.execute(s, cmd));
    assert.deepEqual(E.save(s), good);
  }
  const ids = good.ids.slice();
  ids[2] = ids[1];
  const bad = [
    { stamp: '' }, { version: '0.0.0' }, { leader: 'nobody' }, { mode: 'fast' },
    { prefix: -1 }, { prefix: 1.5 }, { prefix: good.path.length + 1 },
    { path: null }, { path: ['N'] }, { path: Array(4 * E.cards.length + 100).fill('L') },
    { ids }, { ids: null }, { phase: 'end' }, { seen: good.seen + 1 },
    { face: '不存在' }, { last: '' }, { outcome: 'home' }
  ];
  for (const patch of bad) {
    const text = JSON.stringify({ save: { ...good, ...patch }, unlocked: ['home'] });
    assert.throws(() => store.readFile(text), Object.keys(patch)[0]);
  }
  for (const text of ['', '{', 'null', '{}', JSON.stringify({ ...toWater(), ids })]) {
    assert.throws(() => store.readFile(text));
  }
  assert.deepEqual(store.slot('auto'), before);
  assert.deepEqual(store.unlocked(), []);
  assert.deepEqual(E.save(store.load('auto')), good);
}));
