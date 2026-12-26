#!/usr/bin/env node
/* 全卡实走。仓库根目录执行 node tools/sail_reach.cjs
 * 路线只是指令，不存入任何游戏状态。只认从头存读重演后，确实选过一手的牌。
 * 追加一个编号（如 B001e），打印首次到达这张牌的指令，供单独复现。 */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const base = path.join(__dirname, '../game/sail');
require(path.join(base, 'book/collection.js'));
require(path.join(base, 'src/preview.js'));
require(path.join(base, 'src/engine.js'));
const B = globalThis.SailBook, E = globalThis.SailEngine.createEngine(B);
const routes = require(path.join(base, 'tests/routes.json'));
// 只携带回航指令也能独立验牌。工程内附带的偏航指令在场时一并核对每个结局。
const endingFile = path.join(base, 'tests/deviations.json');
const deviations = require('node:fs').existsSync(endingFile) ? require(endingFile) : null;

const seen = new Set(), outcomes = new Set(), heads = E.acts.map(() => []);
const wanted = process.argv[2];
assert.equal(new Set(E.cards.map(c => c.id)).size, E.cards.length, '卡包存在同号牌');
if (wanted) assert(E.source(wanted), '未找到编号 ' + wanted);
let verified = 0, turns = 0, swaps = 0;
const missing = () => E.cards.filter(c => !seen.has(c.id));
function decode(code) {
  const commands = code.match(/A.|[LRPN]/gu) || [];
  assert.equal(commands.join(''), code, '指令不完整');
  return commands;
}
function verify(s, expect) {
  const text = JSON.stringify(E.save(s));
  const r = E.restore(text);
  assert.deepEqual(E.save(r), E.save(s), '重读书签有差异');
  // 新局首读补写版号，其余字段（含各幕结算、全部纪事、交情、牌序和余量）逐项比对。
  assert.deepEqual(r, {...s, edition: B.version}, '存读重演状态不一致');
  if (expect) assert.equal(r.ending, expect);
  if (r.ending) outcomes.add(r.ending);
  const ids = new Set();
  for (const [i, h] of r.history.entries()) {
    const prev = r.history[i - 1];
    const card = E.source(h.id);
    assert(card && card === E.cards[h.i], '纪事编号有误 ' + h.id);
    assert(!ids.has(h.id), '同局重发 ' + h.id);
    assert(h.art && h.art !== prev?.art, '连续重画 ' + prev?.id + ' / ' + h.id + ' ' + h.art);
    assert(!r.history.slice(Math.max(0,i-5),i).some(p=>p.art===h.art), '五张内撞画 ' + h.id + ' ' + h.art);
    assert.equal(h.art, E.illustration(r, card, i), '配图错误 ' + h.id);
    if (h.art !== card.art) swaps++;
    if (wanted === h.id && !seen.has(h.id)) {
      const point = E.atChoice(r, h.id);
      assert.equal(E.at(point).id, h.id);
      console.log('到达', h.id, point.initial, point.initialPace, point.actions.join(''), '选', h.side);
    }
    ids.add(h.id);
    seen.add(h.id);
  }
  verified++;
  turns += r.history.length;
}
// 见证路线从开局逐手执行，在每幕第一手留下只读副本。岔史指令沿用同一开局的前缀。
function fixtures() {
  const paths = new Map();
  for (const { leader, mode, moves } of routes) {
    const s = E.prepare(leader, mode), commands = decode(moves);
    paths.set(leader + mode, commands);
    if (mode === 'full') heads[0].push(copy(s));
    for (const cmd of commands) {
      E.execute(s, cmd);
      if (cmd === 'N' && mode === 'full') heads[s.act - 1].push(copy(s));
    }
    verify(s, 'home');
  }
  if (!deviations) {
    console.log('未附偏航指令，仅检验全卡和回航路径。');
    return;
  }
  for (const [id, { leader, mode, cut, rest }] of Object.entries(deviations)) {
    const p = paths.get(leader + mode), s = E.prepare(leader, mode);
    assert(Number.isInteger(cut) && cut >= 0 && cut <= p.length);
    for (const cmd of p.slice(0, cut).concat(decode(rest))) E.execute(s, cmd);
    verify(s, id);
  }
  for (const id of [...Object.keys(E.endings), 'home', 'return']) assert(outcomes.has(id), '缺结局 ' + id);
}
// 只在幕首复制。上幕已经裁定的纪事条目不会被引擎改写。
function copy(s) {
  assert(s.phase === 'play' && s.history.length === s.actStart && !s.checkpoint);
  const clone = {...s};
  for (const key of ['history','events','summary','actions']) clone[key] = s[key].slice();
  for (const key of ['reserve','trust','contacts','picks','greeted']) clone[key] = {...s[key]};
  clone.contactLog = Object.fromEntries(Object.entries(s.contactLog).map(([k, v]) => [k, v.slice()]));
  return clone;
}
// 以固定种子打散同分选项。选项的实际增减全取自游戏预览。
let seed = 1628;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function step(s, plan, target, noise) {
  const c = E.at(s), a = E.currentAct(s);
  if (c.special === 'branch') return c.links[0] === target?.id ? 'L' : 'R';
  if (c.special === 'settle' && target?.special) return c.restore === 'L' ? 'R' : 'L';
  if (c.restore) return c.restore;
  if (plan[c.id]) return plan[c.id];
  const focus = target?.cond.length === 2 ? target.cond[1] : target?.key;
  const sign = target?.high || target?.cond[0] === '+' ? 1 : -1;
  // 请人帮忙会花交情，可越过上一幕带来的高交情门槛。
  if (focus && sign < 0 && E.canCall(s, focus)) return 'A' + focus;
  const trial = target?.special && target.special !== 'risk';
  function score(side) {
    const p = E.preview(s,side);
    if (p.hit.length || c.exit?.[side]) return -1e8;
    let score = random() * noise;
    for (const key of E.reserves) {
      const v = s.reserve[key] + (p.delta[key] || 0);
      score -= (v - 51) ** 2 + 24 * Math.max(0, 21 - v, v - 79) ** 2;
      if (key === focus) score += (p.delta[key] || 0) * sign * 500;
    }
    for (const [key, change] of Object.entries(p.trust)) {
      if (key === focus) score += change * sign * 300;
      else if (trial && a.target.includes(key)) score -= change * 90;
      else if (a.target.includes(key) && !s.cleared) {
        score += 76 * (Math.min(s.trust[key] + change, 60) - Math.min(s.trust[key], 60));
      }
    }
    return score;
  }
  return score('L') > score('R') ? 'L' : 'R';
}
function playAct(start, plan, target, n) {
  const s = copy(start);
  while (s.phase === 'play') {
    const c = E.at(s);
    E.execute(s, step(s, plan, target, (n % 9) * 48));
    // 目标或同一门槛的另一面已选过，继续本局也无法再见，留待下一条路线。
    if (target && (c.id === target.id || (c.mate != null && E.cards[c.mate].id === target.id))) break;
  }
  return s;
}
// 从漏掉的后文逆推前置抉择。相容的放进同一趟航程，遇到相反的选项另走一次。
function chains() {
  const plans = [];
  for (let c of missing().filter(c => c.cond.length > 2)) {
    const force = {};
    while (c.cond.length > 2) {
      const earlier = c.cond.slice(0,-1);
      force[earlier] = c.cond.at(-1);
      c = E.source(earlier);
    }
    let batch = plans.find(p => Object.keys(force).every(k => !p[k] || p[k] === force[k]));
    if (!batch) plans.push(batch = {});
    Object.assign(batch, force);
  }
  for (const [i,plan] of plans.entries()) {
    let s = E.prepare(E.people[i % E.people.length].id, 'full');
    for (const a of E.acts) {
      let t;
      for (let n = 0; n < 40; n++) {
        t = playAct(s, plan, null, n);
        if (['report','end'].includes(t.phase)) break;
      }
      if (t.phase !== 'report') { verify(t); break; }
      s = E.execute(t, 'N');
    }
  }
}
// 其余目标逐幕试走。门槛看先前累积的交情，必要时提早到上一幕去偏帮。
function hunt(goal) {
  for (let prior = 0; prior < Math.min(goal.act, 2); prior++) {
    const headsHere = heads[goal.act - 1 - prior];
    for (let n = 0; n < 20; n++) {
      let s = headsHere[n % headsHere.length];
      if (prior) {
        s = playAct(s, {}, goal, n);
        if (s.phase !== 'report') continue;
        E.execute(s, 'N');
      }
      s = playAct(s, {}, goal, n);
      if (s.history.slice(s.actStart).some(h => !seen.has(h.id))) verify(s);
      if (seen.has(goal.id)) return;
    }
  }
}
fixtures();
console.log('基准路线重演', seen.size, '结局', outcomes.size);
chains();
console.log('支线重演', seen.size);
for (const c of missing()) if (!seen.has(c.id)) hunt(c);
const rest = missing();
console.log('卷内', B.cards.filter(c => seen.has(c.id)).length, '/', B.cards.length,
  '特殊', Object.keys(B.special).filter(k => seen.has(k)).length, '/', Object.keys(B.special).length);
console.log('存读重演', verified, '条，合计', turns, '手，备用画', swaps, '次，同局重牌、与前五张撞画均为 0。');
if (rest.length) {
  console.error('以下牌未找到见证，尚不能判定不可达', rest.map(c => c.id + '(' + c.cond + ')').join(' '));
  process.exitCode = 1;
}
